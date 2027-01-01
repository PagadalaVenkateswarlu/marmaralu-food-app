'use client';

import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from './ui';
import { useAuth } from '../auth/auth-provider';
import { getMyShopPermissions, getOwnerDashboard } from '@maramaralu/supabase';
import type { OwnerDashboardResponse, ShopPermission } from '@maramaralu/domain';
import { formatLocaleCurrency, type LocaleCode } from '@maramaralu/i18n';
import styles from '../features/dashboard/dashboard.module.css';
import { ShopSelector, useScopedShopSelection } from '../shop/shop-selection-provider';

const DASHBOARD_PERMISSIONS = new Set<ShopPermission>([
  'view_orders',
  'manage_orders',
  'view_inventory',
  'manage_inventory',
  'view_payments',
  'manage_payments',
]);

export function StaffDashboardEntry({ accessDenied = false }: { accessDenied?: boolean }) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { client, memberships, profile } = useAuth();
  const authorizedShopIds = memberships.map((membership) => membership.shopId);
  const { selectedShopId } = useScopedShopSelection(authorizedShopIds);
  const [error, setError] = useState<string | null>(null);
  const [dashboard, setDashboard] = useState<OwnerDashboardResponse | null>(null);
  const [permissions, setPermissions] = useState<ShopPermission[]>([]);
  const [shopRole, setShopRole] = useState<'staff' | 'owner' | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [reloadCounter, setReloadCounter] = useState(0);

  const loadDashboard = useCallback(async () => {
    if (!client) return;
    setIsLoading(true);
    setError(null);
    setDashboard(null);
    setPermissions([]);
    setShopRole(null);
    try {
      if (!selectedShopId) throw new Error(t('dashboard.accessDenied'));
      const membership = memberships.find(({ shopId }) => shopId === selectedShopId);
      if (!membership) throw new Error(t('dashboard.accessDenied'));
      setShopRole(membership.role);
      if (membership.role === 'staff') {
        const nextPermissions = await getMyShopPermissions(client, selectedShopId);
        setPermissions(nextPermissions);
        if (!nextPermissions.some((permission) => DASHBOARD_PERMISSIONS.has(permission))) return;
      }
      setDashboard(await getOwnerDashboard(client, selectedShopId));
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : t('validation.generic'));
    } finally {
      setIsLoading(false);
    }
  }, [client, memberships, selectedShopId, t]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard, reloadCounter]);

  useEffect(() => {
    const onDataRefresh = () => setReloadCounter((value) => value + 1);
    window.addEventListener('maramaralu:data-refresh', onDataRefresh);
    return () => window.removeEventListener('maramaralu:data-refresh', onDataRefresh);
  }, []);

  const locale = (i18n.resolvedLanguage ?? i18n.language) as LocaleCode;
  const canViewOrders =
    shopRole === 'owner' ||
    permissions.includes('view_orders') ||
    permissions.includes('manage_orders');
  const canViewInventory =
    shopRole === 'owner' ||
    permissions.includes('view_inventory') ||
    permissions.includes('manage_inventory');
  const canViewCustomers =
    shopRole === 'owner' ||
    permissions.includes('view_customers') ||
    permissions.includes('manage_customers');

  async function signOut() {
    setError(null);
    if (!client) {
      setError(t('validation.generic'));
      return;
    }
    const { error: signOutError } = await client.auth.signOut();
    if (signOutError) {
      setError(signOutError.message);
      return;
    }
    router.replace('/auth');
  }

  return (
    <main className="ds-page">
      <section className={styles.workspace} aria-busy={isLoading}>
        <header className={styles.header}>
          <div>
            <p className="ds-eyebrow">{t('auth.staffDashboard')}</p>
            <h1>{profile?.fullName ?? t('dashboard.title')}</h1>
          </div>
          <div className={styles.headerActions}>
            <ShopSelector allowedShopIds={authorizedShopIds} />
            <Button type="button" onClick={() => void signOut()}>
              {t('auth.signOut')}
            </Button>
          </div>
        </header>

        {isLoading ? <p role="status">{t('auth.loading')}</p> : null}
        {accessDenied ? (
          <p className="ds-error" role="alert">
            {t('dashboard.accessDenied')}
          </p>
        ) : null}
        {error ? (
          <div className="ds-section ds-stack" role="alert">
            <p className="ds-error">{error}</p>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setReloadCounter((value) => value + 1)}
            >
              {t('inventory.retry')}
            </Button>
          </div>
        ) : null}

        {shopRole === 'staff' && !isLoading && !error && !dashboard ? (
          <p className="ds-muted" role="status">
            {permissions.length === 0
              ? t('dashboard.staffNoPermissions')
              : t('dashboard.staffNoDashboardAccess')}
          </p>
        ) : null}

        {dashboard ? (
          <>
            <div className={styles.cards}>
              {dashboard.cards.paidSalesTodayPaise !== null ? (
                <article className={styles.card}>
                  <span>{t('dashboard.paidSalesToday')}</span>
                  <strong>
                    {formatLocaleCurrency(dashboard.cards.paidSalesTodayPaise, locale)}
                  </strong>
                </article>
              ) : null}
              {dashboard.cards.requestedOrders !== null ? (
                <article className={styles.card}>
                  <span>{t('dashboard.requestedOrders')}</span>
                  <strong>{dashboard.cards.requestedOrders}</strong>
                </article>
              ) : null}
              {dashboard.cards.activeOrders !== null ? (
                <article className={styles.card}>
                  <span>{t('dashboard.activeOrders')}</span>
                  <strong>{dashboard.cards.activeOrders}</strong>
                </article>
              ) : null}
              {dashboard.cards.readyOrders !== null ? (
                <article className={styles.card}>
                  <span>{t('dashboard.readyOrders')}</span>
                  <strong>{dashboard.cards.readyOrders}</strong>
                </article>
              ) : null}
              {dashboard.cards.lowStockProducts !== null ? (
                <article className={styles.card}>
                  <span>{t('dashboard.lowStockProducts')}</span>
                  <strong>{dashboard.cards.lowStockProducts}</strong>
                </article>
              ) : null}
              {dashboard.cards.unpaidOrPartiallyPaidOrders !== null ? (
                <article className={styles.card}>
                  <span>{t('dashboard.unpaidOrders')}</span>
                  <strong>{dashboard.cards.unpaidOrPartiallyPaidOrders}</strong>
                </article>
              ) : null}
            </div>

            <div className={styles.layout}>
              <section className={styles.section}>
                <h2>{t('dashboard.recentOrders')}</h2>
                {dashboard.recentOrders.length === 0 ? (
                  <p className="ds-muted">{t('dashboard.noRecentOrders')}</p>
                ) : (
                  <ul className={styles.entries}>
                    {dashboard.recentOrders.map((order) => (
                      <li className={styles.entry} key={order.id}>
                        <strong>{order.orderNumber}</strong>
                        <span>{t(`orderStatus.${order.status}`)}</span>
                        <span>{formatLocaleCurrency(order.totalPaise, locale)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              <section className={styles.section}>
                <h2>{t('dashboard.pickupSchedule')}</h2>
                {dashboard.todaysPickupSchedule.length === 0 ? (
                  <p className="ds-muted">{t('dashboard.noPickupSchedule')}</p>
                ) : (
                  <ul className={styles.entries}>
                    {dashboard.todaysPickupSchedule.map((order) => (
                      <li className={styles.entry} key={order.id}>
                        <strong>{order.orderNumber}</strong>
                        <span>
                          {order.pickupStartTime}–{order.pickupEndTime}
                        </span>
                        <span>{t(`orderStatus.${order.status}`)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </>
        ) : null}

        {!isLoading && !error && shopRole !== null ? (
          <nav className={styles.quickActions} aria-label={t('dashboard.quickActions')}>
            {canViewOrders ? (
              <Link className={styles.quickAction} href="/staff/orders">
                {t('fulfilment.title')}
              </Link>
            ) : null}
            {canViewInventory ? (
              <Link className={styles.quickAction} href="/staff/inventory">
                {t('inventory.title')}
              </Link>
            ) : null}
            {canViewCustomers ? (
              <Link className={styles.quickAction} href="/staff/customers">
                {t('customerProfile.customerSearch')}
              </Link>
            ) : null}
            <Link className={styles.quickAction} href="/staff/connect">
              Maramaralu Connect
            </Link>
          </nav>
        ) : null}
      </section>
    </main>
  );
}
