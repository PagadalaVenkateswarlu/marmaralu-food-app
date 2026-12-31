'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import type { InAppNotification } from '@maramaralu/supabase';
import {
  getRealtimePayloadKey,
  listMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '@maramaralu/supabase';

import { useAuth } from './auth-provider';
import styles from './notification-provider.module.css';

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
          const recordId = record && typeof record === 'object' && 'id' in record
            ? String(record.id)
            : null;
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
                <button type="button" className="ds-button ds-button--secondary ds-button--small" onClick={() => void markAllRead()}>
                  {t('dashboard.markAllRead')}
                </button>
              </div>
              {notifications.length === 0 ? (
                <p className="ds-muted">{t('dashboard.noNotifications')}</p>
              ) : (
                <ul className={styles.entries}>
                  {notifications.map((notification) => (
                    <li key={notification.id}>
                      <button
                        type="button"
                        className={`${styles.entry} ${notification.readAt === null ? styles.entryUnread : ''}`}
                        onClick={() => void markRead(notification.id)}
                      >
                        {notification.eventType}
                      </button>
                    </li>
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
