'use client';

import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from './ui';
import { useAuth } from '../auth/auth-provider';
import { getOwnerDashboard } from '@maramaralu/supabase';
import type { OwnerDashboardResponse } from '@maramaralu/domain';
import { formatLocaleCurrency, type LocaleCode } from '@maramaralu/i18n';
import { getWebSupabaseEnv } from '../lib/supabase/public-env';
import styles from '../features/dashboard/dashboard.module.css';

export function OwnerDashboardEntry() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { client, profile } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [dashboard, setDashboard] = useState<OwnerDashboardResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [reloadCounter, setReloadCounter] = useState(0);

  const loadDashboard = useCallback(async () => {
    if (!client) return;
    setIsLoading(true);
    setError(null);
    try {
      const shopId = getWebSupabaseEnv().defaultShopId;
      if (!shopId) throw new Error(t('dashboard.accessDenied'));
      setDashboard(await getOwnerDashboard(client, shopId));
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : t('validation.generic'));
    } finally {
      setIsLoading(false);
    }
  }, [client, t]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard, reloadCounter]);

  useEffect(() => {
    const onDataRefresh = () => setReloadCounter((value) => value + 1);
    window.addEventListener('maramaralu:data-refresh', onDataRefresh);
    return () => window.removeEventListener('maramaralu:data-refresh', onDataRefresh);
  }, []);

  const locale = (i18n.resolvedLanguage ?? i18n.language) as LocaleCode;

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
            <p className="ds-eyebrow">{t('auth.ownerDashboard')}</p>
            <h1>{profile?.fullName ?? t('dashboard.title')}</h1>
          </div>
          <Button type="button" onClick={() => void signOut()}>
            {t('auth.signOut')}
          </Button>
        </header>

        {isLoading ? <p role="status">{t('auth.loading')}</p> : null}
        {error ? (
          <div className="ds-section ds-stack" role="alert">
            <p className="ds-error">{error}</p>
            <Button type="button" variant="secondary" onClick={() => setReloadCounter((value) => value + 1)}>
              {t('inventory.retry')}
            </Button>
          </div>
        ) : null}

        {dashboard ? (
          <>
            <div className={styles.cards}>
              {dashboard.cards.paidSalesTodayPaise !== null ? (
                <article className={styles.card}>
                  <span>{t('dashboard.paidSalesToday')}</span>
                  <strong>{formatLocaleCurrency(dashboard.cards.paidSalesTodayPaise, locale)}</strong>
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

            <nav className={styles.quickActions} aria-label={t('dashboard.quickActions')}>
              <Link className={styles.quickAction} href="/owner/orders">{t('orderManagement.title')}</Link>
              <Link className={styles.quickAction} href="/owner/inventory">{t('inventory.title')}</Link>
              <Link className={styles.quickAction} href="/owner/payments">{t('payments.title')}</Link>
              <Link className={styles.quickAction} href="/owner/finances">{t('finances.title')}</Link>
              <Link className={styles.quickAction} href="/owner/staff">{t('dashboard.staffAdministration')}</Link>
              <Link className={styles.quickAction} href="/staff/customers">{t('customerProfile.customerSearch')}</Link>
              <Link className={styles.quickAction} href="/staff/connect">Maramaralu Connect</Link>
            </nav>

            <div className={styles.layout}>
              <section className={styles.section} aria-labelledby="recent-orders">
                <h2 id="recent-orders">{t('dashboard.recentOrders')}</h2>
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

              <section className={styles.section} aria-labelledby="pickup-schedule">
                <h2 id="pickup-schedule">{t('dashboard.pickupSchedule')}</h2>
                {dashboard.todaysPickupSchedule.length === 0 ? (
                  <p className="ds-muted">{t('dashboard.noPickupSchedule')}</p>
                ) : (
                  <ul className={styles.entries}>
                    {dashboard.todaysPickupSchedule.map((order) => (
                      <li className={styles.entry} key={order.id}>
                        <strong>{order.orderNumber}</strong>
                        <span>{order.pickupStartTime}–{order.pickupEndTime}</span>
                        <span>{t(`orderStatus.${order.status}`)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {dashboard.inventorySummary ? (
                <section className={styles.section} aria-labelledby="inventory-summary">
                  <h2 id="inventory-summary">{t('dashboard.inventorySummary')}</h2>
                  <p>{dashboard.inventorySummary.totalProducts} {t('catalog.title')}</p>
                  <p>{dashboard.inventorySummary.lowStockProducts} {t('inventory.lowStock')}</p>
                  <p>{dashboard.inventorySummary.zeroStockProducts} {t('catalog.status.outOfStock')}</p>
                </section>
              ) : null}
            </div>
          </>
        ) : null}
      </section>
    </main>
  );
}
