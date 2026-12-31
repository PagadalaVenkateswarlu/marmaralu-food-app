'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { CustomerOrderTracking } from '@maramaralu/domain';
import { getCustomerOrderTracking } from '@maramaralu/supabase';
import {
  formatLocaleCurrency,
  formatLocaleDateOnly,
  formatLocaleDateTime,
  formatLocaleNumber,
} from '@maramaralu/i18n';

import { useAuth } from '../../../auth/auth-provider';
import { ErrorState, LoadingState, StatusBadge } from '../../../components/ui';
import { useLanguage } from '../../../i18n/language-provider';
import { createWebSupabaseBrowserClient } from '../../../lib/supabase/client';
import { VoiceGuidanceButton } from '../../../components/voice-guidance-button';

export default function CustomerOrderPage() {
  const { t } = useTranslation();
  const { locale } = useLanguage();
  const { client, error: authError, profile, status } = useAuth();
  const { orderId } = useParams<{ orderId: string }>();
  const [tracking, setTracking] = useState<CustomerOrderTracking | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  const loadOrder = useCallback(async () => {
    if (status === 'loading') return;
    if (status !== 'authenticated' || !profile) {
      setError(authError ?? t('validation.generic'));
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      if (!client) throw new Error('Supabase is not configured for this application.');
      setTracking(await getCustomerOrderTracking(createWebSupabaseBrowserClient(), orderId));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : t('validation.generic'));
      setTracking(null);
    } finally {
      setLoading(false);
    }
  }, [authError, client, orderId, profile, status, t]);

  useEffect(() => {
    void loadOrder();
  }, [loadOrder, retry]);

  useEffect(() => {
    const onDataRefresh = () => setRetry((value) => value + 1);
    window.addEventListener('maramaralu:data-refresh', onDataRefresh);
    return () => window.removeEventListener('maramaralu:data-refresh', onDataRefresh);
  }, []);

  const order = tracking?.order ?? null;

  return (
    <main className="ds-page order-page">
      <p>
        <Link className="ds-home-link" href="/products">
          {t('catalog.title')}
        </Link>
      </p>
      {loading ? <LoadingState label={t('orderRequest.loading')} /> : null}
      {error ? (
        <ErrorState
          title={t('catalog.errorTitle')}
          message={error}
          retryLabel={t('catalog.retry')}
          onRetry={() => setRetry((value) => value + 1)}
        />
      ) : null}
      {!loading && !error && !tracking ? (
        <section className="ds-feedback" role="status">
          <p>{t('orderRequest.notFound')}</p>
        </section>
      ) : null}
      {!loading && !error && tracking && order ? (
        <article className="ds-section ds-stack">
          <p className="ds-eyebrow">{t('orderRequest.confirmationTitle')}</p>
          <h1>{t('orderRequest.tracking')}</h1>
          <div className="order-reference">
            <span>{t('orderRequest.orderReference')}</span>
            <strong>{order.orderNumber}</strong>
          </div>
          <StatusBadge label={t(`orderStatus.${order.status}`)} />
          <VoiceGuidanceButton
            text={`${t(`orderStatus.${order.status}`)}. ${order.orderNumber}. ${t('orderRequest.pickupDate')}: ${formatLocaleDateOnly(order.pickupWindow.pickupDate, locale)}.`}
            locale={locale}
          />
          <section className="order-tracking__section">
            <h2>{t('fulfilment.timeline')}</h2>
            <ol className="order-tracking__timeline">
              {tracking.timeline.map((event, index) => (
                <li key={`${event.status}-${event.occurredAt}-${index}`}>
                  <strong>{t(`orderStatus.${event.status}`)}</strong>
                  <time dateTime={event.occurredAt}>
                    {formatLocaleDateTime(event.occurredAt, locale)}
                  </time>
                </li>
              ))}
            </ol>
          </section>
          <section className="order-tracking__section">
            <h2>{t('orderRequest.pickupDetails')}</h2>
            <p>
              {t('orderRequest.pickupDate')}:&nbsp;
              {formatLocaleDateOnly(order.pickupWindow.pickupDate, locale)}
            </p>
            <p>
              {t('orderRequest.pickupWindow')}:&nbsp;
              {order.pickupWindow.startTime}–{order.pickupWindow.endTime}
            </p>
          </section>
          <section className="order-tracking__section">
            <h2>{t('orderRequest.items')}</h2>
            <ul className="order-tracking__items">
              {order.items.map((item) => (
                <li key={item.id}>
                  <span>
                    {item.productNameSnapshot} ·{' '}
                    {formatLocaleNumber(item.sellingUnitQuantity, locale)}{' '}
                    {item.sellingUnitNameSnapshot}
                  </span>
                  <strong>{formatLocaleCurrency(item.lineTotalPaise, locale)}</strong>
                </li>
              ))}
            </ul>
          </section>
          {order.customerNote ? (
            <section className="order-tracking__section">
              <h2>{t('orderRequest.customerNote')}</h2>
              <p>{order.customerNote}</p>
            </section>
          ) : null}
          <div className="order-total">
            <span>{t('orderRequest.confirmedTotal')}</span>
            <strong>{formatLocaleCurrency(order.totalPaise, locale)}</strong>
          </div>
          <Link className="ds-button ds-button--secondary ds-button--large" href="/products">
            {t('orderRequest.browseProducts')}
          </Link>
        </article>
      ) : null}
    </main>
  );
}
