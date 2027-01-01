'use client';

import { BellIcon } from '@heroicons/react/24/outline';
import { formatMoneyPaise } from '@maramaralu/domain';
import { localeMetadata } from '@maramaralu/i18n';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useId, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import type { InAppNotification } from '@maramaralu/supabase';
import {
  getRealtimePayloadKey,
  listMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  parseOrderNotificationDetails,
  resolveNotificationTemplate,
} from '@maramaralu/supabase';
import type { NotificationLocale } from '@maramaralu/supabase';

import { useAuth } from './auth-provider';
import styles from './notification-provider.module.css';

function notificationLocale(language: string | undefined): NotificationLocale {
  const baseLanguage = language?.split('-')[0];
  return baseLanguage === 'en' ||
    baseLanguage === 'hi' ||
    baseLanguage === 'or' ||
    baseLanguage === 'bn'
    ? baseLanguage
    : 'te';
}

function notificationDestination(
  notification: InAppNotification,
  role: 'customer' | 'staff' | 'owner',
): string | null {
  if (notification.entityTable !== 'orders') return null;
  if (role === 'customer') return `/orders/${encodeURIComponent(notification.entityId)}`;
  return role === 'owner' ? '/owner/orders' : '/staff/orders';
}

function NotificationEntry({
  notification,
  markRead,
  closePanel,
}: {
  notification: InAppNotification;
  markRead(notificationId: string): Promise<void>;
  closePanel(): void;
}) {
  const { t, i18n } = useTranslation();
  const { role } = useAuth();
  const router = useRouter();
  const locale = notificationLocale(i18n.resolvedLanguage);
  const currencyLocale = localeMetadata[locale].intlLocale;
  const orderDetails = parseOrderNotificationDetails(notification.payload);
  const template = resolveNotificationTemplate(
    locale,
    orderDetails && notification.eventType === 'order_requested'
      ? 'order_requested_staff'
      : notification.eventType,
  );
  const orderNumber =
    typeof notification.payload.orderNumber === 'string' ? notification.payload.orderNumber : null;

  const openNotification = async () => {
    await markRead(notification.id);
    const destination = notificationDestination(notification, role);
    if (destination) {
      closePanel();
      router.push(destination);
    }
  };

  return (
    <li>
      <button
        type="button"
        className={`${styles.entry} ${notification.readAt === null ? styles.entryUnread : ''}`}
        onClick={() => void openNotification()}
      >
        <strong>{template.title}</strong>
        <span className={styles.entrySummary}>
          {orderNumber ? `${orderNumber} · ` : ''}
          {template.body}
        </span>
      </button>
      {orderDetails ? (
        <div className={styles.entryDetails}>
          <span>
            <strong>{t('orderManagement.customer')}:</strong> {orderDetails.customerName}
          </span>
          <a href={`tel:${orderDetails.customerPhone}`}>
            {t('fields.phoneNumber')}: {orderDetails.customerPhone}
          </a>
          {orderDetails.customerEmail &&
          /^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(orderDetails.customerEmail) ? (
            <a href={`mailto:${orderDetails.customerEmail}`}>
              {t('auth.email')}: {orderDetails.customerEmail}
            </a>
          ) : null}
          <span>
            <strong>{t('orderManagement.pickup')}:</strong> {orderDetails.pickupDate},{' '}
            {orderDetails.pickupStartTime}–{orderDetails.pickupEndTime} (
            {orderDetails.pickupTimezone})
          </span>
          <ul className={styles.itemList}>
            {orderDetails.items.map((item, index) => (
              <li key={`${item.productName}-${index}`}>
                {item.productName} × {item.quantity.toLocaleString(currencyLocale)} {item.unitName}
              </li>
            ))}
          </ul>
          <span>
            <strong>{t('orderManagement.total')}:</strong>{' '}
            {formatMoneyPaise(orderDetails.totalPaise, currencyLocale)}
          </span>
          {orderDetails.customerNote ? (
            <span>
              <strong>{t('orderRequest.customerNote')}:</strong> {orderDetails.customerNote}
            </span>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

interface NotificationContextValue {
  notifications: InAppNotification[];
  unreadCount: number;
  refresh(): Promise<void>;
  markRead(notificationId: string): Promise<void>;
  markAllRead(): Promise<void>;
}

const NotificationContext = createContext<NotificationContextValue | null>(null);

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { client, user, status } = useAuth();
  const pathname = usePathname();
  const [notifications, setNotifications] = useState<InAppNotification[]>([]);
  const [isOpen, setIsOpen] = useState(false);

  const refresh = useCallback(async () => {
    if (!client || status !== 'authenticated' || !user) return;
    const next = await listMyNotifications(client);
    setNotifications(next);
  }, [client, status, user]);

  useEffect(() => {
    if (!client || !user || status !== 'authenticated') {
      setNotifications([]);
      return;
    }

    let active = true;
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    const seen = new Set<string>();

    const refetch = () => {
      if (!active) return;
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        void refresh();
        window.dispatchEvent(new CustomEvent('maramaralu:data-refresh'));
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
          const recordId =
            record && typeof record === 'object' && 'id' in record ? String(record.id) : null;
          const key = getRealtimePayloadKey(
            'in_app_notifications',
            recordId,
            payload.commit_timestamp,
          );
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
        if (subscriptionStatus === 'SUBSCRIBED' || subscriptionStatus === 'CHANNEL_ERROR') {
          refetch();
        }
      });

    const onVisibility = () => {
      if (document.visibilityState === 'visible') refetch();
    };
    const onFocus = () => refetch();
    const onOnline = () => refetch();

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onFocus);
    window.addEventListener('online', onOnline);

    return () => {
      active = false;
      if (debounceTimer) clearTimeout(debounceTimer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('online', onOnline);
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

  const value = useMemo(
    () => ({ notifications, unreadCount, refresh, markRead, markAllRead }),
    [markAllRead, markRead, notifications, refresh, unreadCount],
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
      {status === 'authenticated' && pathname !== '/demo' ? (
        <aside className={styles.center} aria-label={t('dashboard.notifications')}>
          <button
            type="button"
            className={styles.toggle}
            aria-expanded={isOpen}
            onClick={() => setIsOpen((current) => !current)}
          >
            {t('dashboard.notifications')} ({unreadCount})
          </button>
          {isOpen ? (
            <div className={styles.panel}>
              <div className={styles.panelHeader}>
                <strong>{t('dashboard.notifications')}</strong>
                <button
                  type="button"
                  className="ds-button ds-button--secondary ds-button--small"
                  onClick={() => void markAllRead()}
                >
                  {t('dashboard.markAllRead')}
                </button>
              </div>
              {notifications.length === 0 ? (
                <p className="ds-muted">{t('dashboard.noNotifications')}</p>
              ) : (
                <ul className={styles.entries}>
                  {notifications.map((notification) => (
                    <NotificationEntry
                      key={notification.id}
                      notification={notification}
                      markRead={markRead}
                      closePanel={() => setIsOpen(false)}
                    />
                  ))}
                </ul>
              )}
            </div>
          ) : null}
        </aside>
      ) : null}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const value = useContext(NotificationContext);
  if (!value) throw new Error('useNotifications must be used inside NotificationProvider.');
  return value;
}

export function NotificationBell({
  isAuthenticated,
  onSignInRequired,
}: {
  isAuthenticated: boolean;
  onSignInRequired(): void;
}) {
  const { t } = useTranslation();
  const { notifications, unreadCount, markRead, markAllRead } = useNotifications();
  const [isOpen, setIsOpen] = useState(false);
  const panelId = useId();

  return (
    <div
      className={styles.headerControl}
      onKeyDown={(event) => {
        if (event.key === 'Escape') setIsOpen(false);
      }}
    >
      <button
        aria-controls={panelId}
        aria-expanded={isAuthenticated && isOpen}
        aria-label={`${t('dashboard.notifications')} (${unreadCount})`}
        className={styles.headerBellButton}
        onClick={() => {
          if (!isAuthenticated) {
            onSignInRequired();
            return;
          }
          setIsOpen((current) => !current);
        }}
        type="button"
      >
        <BellIcon aria-hidden="true" className={styles.headerBellIcon} />
        {unreadCount > 0 ? (
          <span className={styles.headerUnreadBadge}>
            {unreadCount > 99 ? '99+' : unreadCount.toLocaleString()}
          </span>
        ) : null}
      </button>
      {isAuthenticated && isOpen ? (
        <div
          aria-label={t('dashboard.notifications')}
          className={styles.headerPanel}
          id={panelId}
          role="dialog"
        >
          <div className={styles.panelHeader}>
            <strong>{t('dashboard.notifications')}</strong>
            {unreadCount > 0 ? (
              <button
                className="ds-button ds-button--secondary ds-button--small"
                onClick={() => void markAllRead()}
                type="button"
              >
                {t('dashboard.markAllRead')}
              </button>
            ) : null}
          </div>
          {notifications.length === 0 ? (
            <p className="ds-muted">{t('dashboard.noNotifications')}</p>
          ) : (
            <ul className={styles.entries}>
              {notifications.map((notification) => (
                <NotificationEntry
                  key={notification.id}
                  notification={notification}
                  markRead={markRead}
                  closePanel={() => setIsOpen(false)}
                />
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
