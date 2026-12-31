import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { AppState, FlatList, Modal, Pressable, Text, View } from 'react-native';
import { Platform } from 'react-native';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';

import type { InAppNotification } from '@maramaralu/supabase';
import {
  getRealtimePayloadKey,
  listMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  registerDevicePushToken,
  removeDevicePushToken,
} from '@maramaralu/supabase';

import { useAuth } from './auth-provider';
import { getNativeSupabaseEnv } from '../lib/supabase/public-env';

interface NotificationContextValue {
  notifications: InAppNotification[];
  unreadCount: number;
  refresh(): Promise<void>;
  markRead(notificationId: string): Promise<void>;
  markAllRead(): Promise<void>;
}

const NotificationContext = createContext<NotificationContextValue | null>(null);

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { client, user, status } = useAuth();
  const [notifications, setNotifications] = useState<InAppNotification[]>([]);
  const [isOpen, setIsOpen] = useState(false);

  const refresh = useCallback(async () => {
    if (!client || status !== 'authenticated' || !user) return;
    setNotifications(await listMyNotifications(client));
  }, [client, status, user]);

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

      const shopId = getNativeSupabaseEnv().defaultShopId;
      if (!shopId) return;
      const projectId = Constants.easConfig?.projectId;
      const token = await Notifications.getExpoPushTokenAsync(
        projectId ? { projectId } : undefined,
      );
      if (!active) return;
      pushToken = token.data;
      await registerDevicePushToken(
        client,
        shopId,
        Platform.OS === 'ios' ? 'ios' : 'android',
        pushToken,
      );
    };

    void register();

    return () => {
      active = false;
      if (pushToken) {
        try {
          const shopId = getNativeSupabaseEnv().defaultShopId;
          if (shopId) void removeDevicePushToken(client, shopId, pushToken);
        } catch {
          // Best-effort cleanup; next registration revokes stale tokens.
        }
      }
    };
  }, [client, status, user]);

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
          const id = record && typeof record === 'object' && 'id' in record
            ? String(record.id)
            : payload.commit_timestamp;
          const key = getRealtimePayloadKey(
            'in_app_notifications',
            id,
            payload.commit_timestamp,
          );
          if (seen.has(key)) return;
          seen.add(key);
          refetch();
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders' },
        (payload) => {
          const record = 'record' in payload ? payload.record : null;
          const id = record && typeof record === 'object' && 'id' in record
            ? String(record.id)
            : payload.commit_timestamp;
          const key = getRealtimePayloadKey('orders', id, payload.commit_timestamp);
          if (seen.has(key)) return;
          seen.add(key);
          refetch();
        },
      )
      .subscribe((subscriptionStatus) => {
        if (subscriptionStatus === 'SUBSCRIBED' || subscriptionStatus === 'CHANNEL_ERROR') refetch();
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

  const markRead = useCallback(async (notificationId: string) => {
    if (!client) return;
    await markNotificationRead(client, notificationId);
    setNotifications((current) =>
      current.map((notification) =>
        notification.id === notificationId
          ? { ...notification, readAt: new Date().toISOString() }
          : notification,
      ),
    );
  }, [client]);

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
          <Text style={{ color: '#fff', fontWeight: '800' }}>
            {unreadCount}
          </Text>
        </Pressable>
      ) : null}
      <Modal visible={isOpen} transparent animationType="fade" onRequestClose={() => setIsOpen(false)}>
        <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(29,41,35,0.35)' }}>
          <View
            style={{
              maxHeight: '70%',
              padding: 16,
              borderTopLeftRadius: 20,
              borderTopRightRadius: 20,
              backgroundColor: '#fff',
            }}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 20, fontWeight: '800' }}>Notifications</Text>
              <Pressable accessibilityRole="button" onPress={() => void markAllRead()}>
                <Text style={{ color: '#176b45', fontWeight: '700' }}>Mark all read</Text>
              </Pressable>
            </View>
            <FlatList
              data={notifications}
              keyExtractor={(item) => item.id}
              ListEmptyComponent={<Text>No new notifications.</Text>}
              renderItem={({ item }) => (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void markRead(item.id)}
                  style={{
                    minHeight: 52,
                    justifyContent: 'center',
                    borderBottomWidth: 1,
                    borderBottomColor: '#dce4dc',
                  }}
                >
                  <Text style={{ fontWeight: item.readAt === null ? '800' : '400' }}>
                    {item.eventType}
                  </Text>
                </Pressable>
              )}
            />
            <Pressable accessibilityRole="button" onPress={() => setIsOpen(false)} style={{ marginTop: 12, minHeight: 48, alignItems: 'center', justifyContent: 'center' }}>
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
