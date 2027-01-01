import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Alert, AppState, FlatList, Linking, Modal, Pressable, Text, View } from 'react-native';
import { Platform } from 'react-native';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { formatMoneyPaise } from '@maramaralu/domain';
import { localeMetadata } from '@maramaralu/i18n';

import type { InAppNotification } from '@maramaralu/supabase';
import {
  getRealtimePayloadKey,
  listMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  parseOrderNotificationDetails,
  registerDevicePushToken,
  removeDevicePushToken,
  resolveNotificationTemplate,
} from '@maramaralu/supabase';
import type { NotificationLocale } from '@maramaralu/supabase';

import { useAuth } from './auth-provider';
import { useShopSelection } from '../shop/shop-selection-provider';

interface NotificationContextValue {
  notifications: InAppNotification[];
  unreadCount: number;
  refresh(): Promise<void>;
  markRead(notificationId: string): Promise<void>;
  markAllRead(): Promise<void>;
}

const NotificationContext = createContext<NotificationContextValue | null>(null);

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { client, user, status, role } = useAuth();
  const { selectedShopId } = useShopSelection();
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const [notifications, setNotifications] = useState<InAppNotification[]>([]);
  const [isOpen, setIsOpen] = useState(false);

  const refresh = useCallback(async () => {
    if (!client || status !== 'authenticated' || !user) return;
    setNotifications(await listMyNotifications(client));
  }, [client, status, user]);

  useEffect(() => {
    const responseSubscription = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        const data = response.notification.request.content.data;
        if (
          !data ||
          typeof data.entityId !== 'string' ||
          !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu.test(data.entityId) ||
          (data.entityTable !== 'orders' &&
            !(typeof data.eventType === 'string' && data.eventType.startsWith('order_')))
        ) {
          return;
        }

        if (role === 'customer') {
          router.push(`/orders/${data.entityId}`);
        } else {
          router.push(role === 'owner' ? '/owner' : '/staff');
        }
      },
    );

    return () => responseSubscription.remove();
  }, [role, router]);

  useEffect(() => {
    if (!client || !user || status !== 'authenticated' || !Device.isDevice) return;

    let active = true;
    let pushToken: string | null = null;
    const register = async () => {
      const permission = await Notifications.getPermissionsAsync();
      const granted = permission.granted
        ? permission
        : await Notifications.requestPermissionsAsync();
      if (!granted.granted) return;

      if (!selectedShopId) return;
      const projectId = Constants.easConfig?.projectId;
      const token = await Notifications.getExpoPushTokenAsync(
        projectId ? { projectId } : undefined,
      );
      if (!active) return;
      pushToken = token.data;
      await registerDevicePushToken(
        client,
        selectedShopId,
        Platform.OS === 'ios' ? 'ios' : 'android',
        pushToken,
      );
    };

    void register();

    return () => {
      active = false;
      if (pushToken) {
        try {
          if (selectedShopId) void removeDevicePushToken(client, selectedShopId, pushToken);
        } catch {
          // Best-effort cleanup; next registration revokes stale tokens.
        }
      }
    };
  }, [client, selectedShopId, status, user]);

  useEffect(() => {
    if (!client || !user || status !== 'authenticated') {
      setNotifications([]);
      return;
    }

    let active = true;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const seen = new Set<string>();

    const refetch = () => {
      if (!active) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        void refresh();
      }, 150);
    };

    void refresh();
    const channel = client
      .channel(`notifications:${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'in_app_notifications',
          filter: `recipient_user_id=eq.${user.id}`,
        },
        (payload) => {
          const record = 'record' in payload ? payload.record : null;
          const id =
            record && typeof record === 'object' && 'id' in record
              ? String(record.id)
              : payload.commit_timestamp;
          const key = getRealtimePayloadKey('in_app_notifications', id, payload.commit_timestamp);
          if (seen.has(key)) return;
          seen.add(key);
          refetch();
        },
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, (payload) => {
        const record = 'record' in payload ? payload.record : null;
        const id =
          record && typeof record === 'object' && 'id' in record
            ? String(record.id)
            : payload.commit_timestamp;
        const key = getRealtimePayloadKey('orders', id, payload.commit_timestamp);
        if (seen.has(key)) return;
        seen.add(key);
        refetch();
      })
      .subscribe((subscriptionStatus) => {
        if (subscriptionStatus === 'SUBSCRIBED' || subscriptionStatus === 'CHANNEL_ERROR')
          refetch();
      });

    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') refetch();
    });

    return () => {
      active = false;
      if (timer) clearTimeout(timer);
      subscription.remove();
      void client.removeChannel(channel);
    };
  }, [client, refresh, status, user]);

  const markRead = useCallback(
    async (notificationId: string) => {
      if (!client) return;
      await markNotificationRead(client, notificationId);
      setNotifications((current) =>
        current.map((notification) =>
          notification.id === notificationId
            ? { ...notification, readAt: new Date().toISOString() }
            : notification,
        ),
      );
    },
    [client],
  );

  const markAllRead = useCallback(async () => {
    if (!client) return;
    await markAllNotificationsRead(client);
    const readAt = new Date().toISOString();
    setNotifications((current) =>
      current.map((notification) => ({ ...notification, readAt: notification.readAt ?? readAt })),
    );
  }, [client]);

  const unreadCount = useMemo(
    () => notifications.filter((notification) => notification.readAt === null).length,
    [notifications],
  );
  const rawLocale = i18n.resolvedLanguage?.split('-')[0];
  const locale: NotificationLocale =
    rawLocale === 'en' || rawLocale === 'hi' || rawLocale === 'or' || rawLocale === 'bn'
      ? rawLocale
      : 'te';
  const currencyLocale = localeMetadata[locale].intlLocale;

  const openNotification = async (notification: InAppNotification) => {
    await markRead(notification.id);
    if (notification.entityTable !== 'orders') return;
    setIsOpen(false);
    if (role === 'customer') {
      router.push(`/orders/${notification.entityId}`);
    } else {
      router.push(role === 'owner' ? '/owner' : '/staff');
    }
  };

  const value = useMemo(
    () => ({ notifications, unreadCount, refresh, markRead, markAllRead }),
    [markAllRead, markRead, notifications, refresh, unreadCount],
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
      {status === 'authenticated' ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Notifications, ${unreadCount} unread`}
          onPress={() => setIsOpen(true)}
          style={{
            position: 'absolute',
            right: 16,
            bottom: 24,
            minWidth: 72,
            minHeight: 48,
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: 24,
            backgroundColor: '#176b45',
            zIndex: 50,
          }}
        >
          <Text style={{ color: '#fff', fontWeight: '800' }}>{unreadCount}</Text>
        </Pressable>
      ) : null}
      <Modal
        visible={isOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsOpen(false)}
      >
        <View
          style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(29,41,35,0.35)' }}
        >
          <View
            style={{
              maxHeight: '70%',
              padding: 16,
              borderTopLeftRadius: 20,
              borderTopRightRadius: 20,
              backgroundColor: '#fff',
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <Text style={{ fontSize: 20, fontWeight: '800' }}>Notifications</Text>
              <Pressable accessibilityRole="button" onPress={() => void markAllRead()}>
                <Text style={{ color: '#176b45', fontWeight: '700' }}>Mark all read</Text>
              </Pressable>
            </View>
            <FlatList
              data={notifications}
              keyExtractor={(item) => item.id}
              ListEmptyComponent={<Text>{t('dashboard.noNotifications')}</Text>}
              renderItem={({ item }) => (
                <View
                  style={{
                    paddingVertical: 10,
                    borderBottomWidth: 1,
                    borderBottomColor: '#dce4dc',
                  }}
                >
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => void openNotification(item)}
                    style={{ minHeight: 48, justifyContent: 'center' }}
                  >
                    {(() => {
                      const orderDetails = parseOrderNotificationDetails(item.payload);
                      const template = resolveNotificationTemplate(
                        locale,
                        orderDetails && item.eventType === 'order_requested'
                          ? 'order_requested_staff'
                          : item.eventType,
                      );
                      const orderNumber =
                        typeof item.payload.orderNumber === 'string'
                          ? item.payload.orderNumber
                          : null;
                      return (
                        <>
                          <Text style={{ fontWeight: item.readAt === null ? '800' : '400' }}>
                            {template.title}
                          </Text>
                          <Text style={{ color: '#625d68', marginTop: 2 }}>
                            {orderNumber ? `${orderNumber} · ` : ''}
                            {template.body}
                          </Text>
                        </>
                      );
                    })()}
                  </Pressable>
                  {(() => {
                    const details = parseOrderNotificationDetails(item.payload);
                    if (!details) return null;
                    return (
                      <View style={{ gap: 4, paddingBottom: 4 }}>
                        <Text>
                          {t('orderManagement.customer')}: {details.customerName}
                        </Text>
                        <Pressable
                          accessibilityRole="link"
                          onPress={() => {
                            void Linking.openURL(`tel:${details.customerPhone}`).catch(() => {
                              Alert.alert(t('fields.phoneNumber'), details.customerPhone);
                            });
                          }}
                        >
                          <Text
                            style={{
                              color: '#4935a3',
                              fontWeight: '700',
                              textDecorationLine: 'underline',
                            }}
                          >
                            {t('fields.phoneNumber')}: {details.customerPhone}
                          </Text>
                        </Pressable>
                        {details.customerEmail &&
                        /^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(details.customerEmail) ? (
                          <Text>
                            {t('auth.email')}: {details.customerEmail}
                          </Text>
                        ) : null}
                        <Text>
                          {t('orderManagement.pickup')}: {details.pickupDate},{' '}
                          {details.pickupStartTime}–{details.pickupEndTime} (
                          {details.pickupTimezone})
                        </Text>
                        <Text>{t('orderManagement.items')}:</Text>
                        {details.items.map((orderItem, index) => (
                          <Text key={`${orderItem.productName}-${index}`}>
                            - {orderItem.productName} x{' '}
                            {orderItem.quantity.toLocaleString(currencyLocale)} {orderItem.unitName}
                          </Text>
                        ))}
                        <Text>
                          {t('orderManagement.total')}:{' '}
                          {formatMoneyPaise(details.totalPaise, currencyLocale)}
                        </Text>
                        {details.customerNote ? (
                          <Text>
                            {t('orderRequest.customerNote')}: {details.customerNote}
                          </Text>
                        ) : null}
                      </View>
                    );
                  })()}
                </View>
              )}
            />
            <Pressable
              accessibilityRole="button"
              onPress={() => setIsOpen(false)}
              style={{
                marginTop: 12,
                minHeight: 48,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ fontWeight: '700' }}>Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const value = useContext(NotificationContext);
  if (!value) throw new Error('useNotifications must be used inside NotificationProvider.');
  return value;
}
