'use client';

import { useCallback, useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import type { CustomerDirectoryEntry, ShopCustomerHistoryResponse } from '@maramaralu/domain';
import {
  addCustomerInternalNote,
  getShopCustomerHistory,
  searchShopCustomers,
} from '@maramaralu/supabase';
import { formatLocaleCurrency, localeMetadata } from '@maramaralu/i18n';

import { Button, ErrorState, LoadingState } from '../../components/ui';
import { useAuth } from '../../auth/auth-provider';
import { useLanguage } from '../../i18n/language-provider';
import { ShopSelector, useScopedShopSelection } from '../../shop/shop-selection-provider';

export function CustomerManagementWorkspace() {
  const { t } = useTranslation();
  const { client, memberships } = useAuth();
  const allowedShopIds = memberships.map((membership) => membership.shopId);
  const { selectedShopId } = useScopedShopSelection(allowedShopIds);
  const { locale } = useLanguage();
  const [customers, setCustomers] = useState<CustomerDirectoryEntry[]>([]);
  const [selected, setSelected] = useState<ShopCustomerHistoryResponse | null>(null);
  const [query, setQuery] = useState('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [savingNote, setSavingNote] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadCustomer = useCallback(
    async (customerId: string) => {
      if (!client) throw new Error(t('validation.generic'));
      if (!selectedShopId) throw new Error(t('customerProfile.loadError'));
      setNotice(null);
      setDetailLoading(true);
      setError(null);
      try {
        setSelected(await getShopCustomerHistory(client, selectedShopId, customerId));
      } finally {
        setDetailLoading(false);
      }
    },
    [client, selectedShopId, t],
  );

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!client) {
      setError(t('validation.generic'));
      return;
    }
    setLoading(true);
    setError(null);
    setNotice(null);
    setSelected(null);
    try {
      if (!selectedShopId) throw new Error(t('customerProfile.loadError'));
      setCustomers(await searchShopCustomers(client, { shopId: selectedShopId, query, limit: 30 }));
    } catch (searchError) {
      setCustomers([]);
      setError(searchError instanceof Error ? searchError.message : t('customerProfile.loadError'));
    } finally {
      setLoading(false);
    }
  }

  async function selectCustomer(customer: CustomerDirectoryEntry) {
    try {
      await loadCustomer(customer.id);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : t('customerProfile.loadError'));
    }
  }

  async function saveNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!client || !selected) return;
    setSavingNote(true);
    setError(null);
    setNotice(null);
    try {
      if (!selectedShopId) throw new Error(t('customerProfile.loadError'));
      await addCustomerInternalNote(client, {
        shopId: selectedShopId,
        customerId: selected.customer.id,
        note,
      });
      setNote('');
      await loadCustomer(selected.customer.id);
      setNotice(t('customerProfile.noteSaved'));
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : t('customerProfile.loadError'));
    } finally {
      setSavingNote(false);
    }
  }

  return (
    <main className="ds-page ds-stack">
      <header className="ds-page-header">
        <p className="ds-eyebrow">{t('auth.staffDashboard')}</p>
        <h1>{t('customerProfile.customerSearch')}</h1>
        <ShopSelector allowedShopIds={allowedShopIds} />
      </header>
      {error ? (
        <ErrorState
          title={t('customerProfile.loadError')}
          message={error}
          retryLabel={t('customerProfile.retry')}
          onRetry={() => {
            if (selected) void selectCustomer(selected.customer);
            else if (query.trim()) {
              const form = document.getElementById('customer-search-form');
              if (form instanceof HTMLFormElement) form.requestSubmit();
            }
          }}
        />
      ) : null}
      {notice ? (
        <p className="ds-success" role="status">
          {notice}
        </p>
      ) : null}
      <form
        id="customer-search-form"
        className="ds-section ds-stack"
        onSubmit={(event) => void search(event)}
      >
        <label className="ds-field">
          <span className="ds-label">{t('customerProfile.customerSearch')}</span>
          <input
            className="ds-input"
            autoComplete="off"
            maxLength={100}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <p className="ds-help">{t('customerProfile.customerSearchHelp')}</p>
        <Button type="submit" disabled={loading || query.trim().length === 0}>
          {loading ? t('customerProfile.loading') : t('customerProfile.searchCustomers')}
        </Button>
      </form>

      {loading ? <LoadingState label={t('customerProfile.loading')} /> : null}
      {!loading && customers.length === 0 && !error ? (
        <p className="ds-muted">{t('customerProfile.noCustomers')}</p>
      ) : null}
      <div className="ds-stack">
        {customers.map((customer) => (
          <button
            className="ds-feedback ds-stack"
            key={customer.id}
            type="button"
            aria-pressed={selected?.customer.id === customer.id}
            onClick={() => void selectCustomer(customer)}
          >
            <strong>{customer.fullName}</strong>
            <span>{customer.phoneNumber}</span>
            <span>
              {customer.phoneVerifiedAt
                ? t('customerProfile.verifiedPhone')
                : t('customerProfile.unverifiedPhone')}
            </span>
          </button>
        ))}
      </div>

      {detailLoading ? <LoadingState label={t('customerProfile.loading')} /> : null}
      {selected && !detailLoading ? (
        <section className="ds-section ds-stack" aria-labelledby="selected-customer-heading">
          <h2 id="selected-customer-heading">{selected.customer.fullName}</h2>
          <p>{selected.customer.phoneNumber}</p>
          <p>
            {selected.customer.phoneVerifiedAt
              ? t('customerProfile.verifiedPhone')
              : t('customerProfile.unverifiedPhone')}
          </p>

          <section className="ds-stack" aria-labelledby="customer-orders-heading">
            <h3 id="customer-orders-heading">{t('customerProfile.orderHistory')}</h3>
            {!selected.canViewOrders ? (
              <p className="ds-muted">{t('customerProfile.ordersUnavailable')}</p>
            ) : null}
            {selected.canViewOrders && selected.orders.length === 0 ? (
              <p className="ds-muted">{t('customerProfile.noOrders')}</p>
            ) : null}
            {selected.orders.map((entry) => (
              <article className="ds-feedback ds-stack" key={entry.order.id}>
                <h4>
                  {t('orderRequest.orderReference')}: {entry.order.orderNumber}
                </h4>
                <p>
                  {t(`orderStatus.${entry.order.status}`)} · {entry.order.pickupWindow.pickupDate} ·{' '}
                  {entry.order.pickupWindow.startTime}–{entry.order.pickupWindow.endTime}
                </p>
                <ul>
                  {entry.order.items.map((item) => (
                    <li key={item.id}>
                      {item.productNameSnapshot} — {item.sellingUnitQuantity} ×{' '}
                      {item.sellingUnitNameSnapshot}
                    </li>
                  ))}
                </ul>
                {selected.canViewPayments ? (
                  <p>
                    {t('customerProfile.paymentSummary')}:{' '}
                    {entry.paymentSummary.state
                      ? t(`payments.state.${entry.paymentSummary.state}`)
                      : '—'}{' '}
                    ·{' '}
                    {entry.paymentSummary.paidPaise === null
                      ? '—'
                      : formatLocaleCurrency(entry.paymentSummary.paidPaise, locale)}{' '}
                    · {t('customerProfile.due')}:{' '}
                    {entry.paymentSummary.balanceDuePaise === null
                      ? '—'
                      : formatLocaleCurrency(entry.paymentSummary.balanceDuePaise, locale)}
                  </p>
                ) : (
                  <p className="ds-muted">{t('customerProfile.paymentsUnavailable')}</p>
                )}
              </article>
            ))}
          </section>

          {selected.canManageCustomers ? (
            <section className="ds-stack" aria-labelledby="customer-notes-heading">
              <h3 id="customer-notes-heading">{t('customerProfile.internalNotes')}</h3>
              {selected.internalNotes.length === 0 ? (
                <p className="ds-muted">{t('customerProfile.noNotes')}</p>
              ) : null}
              {selected.internalNotes.map((internalNote) => (
                <article className="ds-feedback ds-stack" key={internalNote.id}>
                  <p>{internalNote.note}</p>
                  <small>
                    {internalNote.authorName} ·{' '}
                    {new Intl.DateTimeFormat(localeMetadata[locale].intlLocale, {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                      timeZone: 'Asia/Kolkata',
                    }).format(new Date(internalNote.createdAt))}
                  </small>
                </article>
              ))}
              <form className="ds-stack" onSubmit={(event) => void saveNote(event)}>
                <label className="ds-field">
                  <span className="ds-label">{t('customerProfile.internalNotes')}</span>
                  <textarea
                    className="ds-input"
                    maxLength={2000}
                    required
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                  />
                </label>
                <Button type="submit" disabled={savingNote || note.trim().length === 0}>
                  {savingNote ? t('customerProfile.saving') : t('customerProfile.addNote')}
                </Button>
              </form>
            </section>
          ) : null}
        </section>
      ) : null}
    </main>
  );
}
