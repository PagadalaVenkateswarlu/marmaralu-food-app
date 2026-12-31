'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import {
  createIdempotencyKey,
  parseRupeesToPaise,
  PaymentAdjustmentDirectionSchema,
  PaymentAdjustmentTypeSchema,
  PaymentMethodSchema,
  PositiveMoneyPaiseSchema,
} from '@maramaralu/domain';
import type { PaymentMethod } from '@maramaralu/domain';
import { createPaymentAdjustment, getPaymentReconciliation } from '@maramaralu/supabase';
import {
  DEFAULT_LOCALE,
  formatLocaleCurrency,
  formatLocaleDateTime,
  isSupportedLocale,
} from '@maramaralu/i18n';

import { useAuth } from '../../auth/auth-provider';
import { Button, EmptyState, ErrorState, LoadingState, TextInput } from '../../components/ui';
import { getWebSupabaseEnv } from '../../lib/supabase/public-env';
import styles from './payment-reconciliation.module.css';

type AdjustmentForm = {
  type: 'refund' | 'correction';
  direction: 'debit' | 'credit';
  amount: string;
  method: PaymentMethod;
  reference: string;
  note: string;
};

const EMPTY_ADJUSTMENT: AdjustmentForm = {
  type: 'refund',
  direction: 'debit',
  amount: '',
  method: 'cash',
  reference: '',
  note: '',
};

function messageFromError(error: unknown): string {
  return error instanceof Error ? error.message : 'Payment reconciliation request failed.';
}

export function PaymentReconciliationWorkspace() {
  const { t, i18n } = useTranslation();
  const { client, status: authStatus } = useAuth();
  const locale = isSupportedLocale(i18n.resolvedLanguage) ? i18n.resolvedLanguage : DEFAULT_LOCALE;
  const [shopId, setShopId] = useState<string | null>(null);
  const [configurationError, setConfigurationError] = useState<string | null>(null);
  const [response, setResponse] = useState<Awaited<
    ReturnType<typeof getPaymentReconciliation>
  > | null>(null);
  const [form, setForm] = useState<AdjustmentForm>(EMPTY_ADJUSTMENT);
  const [activePaymentId, setActivePaymentId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [pendingPaymentId, setPendingPaymentId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [operationError, setOperationError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [reloadCounter, setReloadCounter] = useState(0);
  const idempotencyKeys = useRef(new Map<string, string>());

  const configureShop = useCallback(() => {
    try {
      const { defaultShopId } = getWebSupabaseEnv();
      if (!defaultShopId) throw new Error(t('payments.errorTitle'));
      setShopId(defaultShopId);
      setConfigurationError(null);
    } catch (configurationIssue) {
      setConfigurationError(messageFromError(configurationIssue));
      setIsLoading(false);
    }
  }, [t]);

  const loadReconciliation = useCallback(async () => {
    if (!client || !shopId) return;
    setIsLoading(true);
    setLoadError(null);
    try {
      const reconciliation = await getPaymentReconciliation(client, { shopId, limit: 100 });
      setResponse(reconciliation);
    } catch (loadIssue) {
      setLoadError(messageFromError(loadIssue));
      setResponse(null);
    } finally {
      setIsLoading(false);
    }
  }, [client, shopId]);

  useEffect(() => {
    configureShop();
  }, [configureShop]);

  useEffect(() => {
    if (client && shopId) void loadReconciliation();
  }, [client, loadReconciliation, reloadCounter, shopId]);

  function updateForm<K extends keyof AdjustmentForm>(key: K, value: AdjustmentForm[K]) {
    setForm((current) => ({
      ...current,
      [key]: value,
      ...(key === 'type' && value === 'refund' ? { direction: 'debit' as const } : {}),
    }));
  }

  async function submitAdjustment(event: FormEvent<HTMLFormElement>, paymentId: string) {
    event.preventDefault();
    if (!client || !shopId || pendingPaymentId) return;

    try {
      const type = PaymentAdjustmentTypeSchema.parse(form.type);
      const direction = PaymentAdjustmentDirectionSchema.parse(form.direction);
      const amountPaise = PositiveMoneyPaiseSchema.parse(parseRupeesToPaise(form.amount));
      const method = PaymentMethodSchema.parse(form.method);
      const payload = {
        shopId,
        paymentId,
        type,
        direction,
        amountPaise,
        method,
        ...(form.reference.trim() ? { reference: form.reference.trim() } : {}),
        note: form.note,
      };
      const payloadKey = JSON.stringify(payload);
      const idempotencyKey = idempotencyKeys.current.get(payloadKey) ?? createIdempotencyKey();
      idempotencyKeys.current.set(payloadKey, idempotencyKey);

      setPendingPaymentId(paymentId);
      setOperationError(null);
      setSuccessMessage(null);
      await createPaymentAdjustment(client, { ...payload, idempotencyKey });
      idempotencyKeys.current.delete(payloadKey);
      setForm(EMPTY_ADJUSTMENT);
      setActivePaymentId(null);
      setSuccessMessage(t('payments.adjustmentSaved'));
      await loadReconciliation();
    } catch (adjustmentIssue) {
      setOperationError(`${t('payments.adjustmentFailed')} ${messageFromError(adjustmentIssue)}`);
    } finally {
      setPendingPaymentId(null);
    }
  }

  const totals = response?.totals;

  return (
    <main className="ds-page">
      <section className={`ds-section ${styles.workspace}`}>
        <header className={styles.toolbar}>
          <div>
            <h1>{t('payments.title')}</h1>
            <p className="ds-muted">{t('payments.description')}</p>
            <p className={styles.help}>{t('payments.revenueTiming')}</p>
          </div>
          <Button
            type="button"
            variant="secondary"
            disabled={isLoading || authStatus === 'loading'}
            onClick={() => setReloadCounter((counter) => counter + 1)}
          >
            {t('payments.refresh')}
          </Button>
        </header>

        {configurationError ? (
          <ErrorState
            title={t('payments.errorTitle')}
            message={configurationError}
            retryLabel={t('payments.retry')}
            onRetry={configureShop}
          />
        ) : null}
        {authStatus === 'loading' || isLoading ? (
          <LoadingState label={t('payments.loading')} />
        ) : null}
        {loadError ? (
          <ErrorState
            title={t('payments.errorTitle')}
            message={loadError}
            retryLabel={t('payments.retry')}
            onRetry={() => setReloadCounter((counter) => counter + 1)}
          />
        ) : null}
        {operationError ? (
          <p className="ds-error" role="alert">
            {operationError}
          </p>
        ) : null}
        {successMessage ? (
          <p className={styles.success} role="status">
            {successMessage}
          </p>
        ) : null}

        {totals ? (
          <dl className={styles.totals}>
            {(
              [
                ['collectedPaise', totals.collectedPaise],
                ['cashCollectedPaise', totals.cashCollectedPaise],
                ['upiCollectedPaise', totals.upiCollectedPaise],
                ['otherCollectedPaise', totals.otherCollectedPaise],
                ['refundedPaise', totals.refundedPaise],
                ['correctionCreditsPaise', totals.correctionCreditsPaise],
                ['correctionDebitsPaise', totals.correctionDebitsPaise],
                ['netCollectedPaise', totals.netCollectedPaise],
              ] as const
            ).map(([key, amount]) => (
              <div key={key}>
                <dt>{t(`payments.${key}`)}</dt>
                <dd>{formatLocaleCurrency(amount, locale)}</dd>
              </div>
            ))}
            <div>
              <dt>{t('payments.completedPaymentCount')}</dt>
              <dd>{new Intl.NumberFormat(locale).format(totals.completedPaymentCount)}</dd>
            </div>
          </dl>
        ) : null}

        {!isLoading && !loadError && response?.entries.length === 0 ? (
          <EmptyState title={t('payments.empty')} description={t('payments.revenueTiming')} />
        ) : null}

        {response?.entries.length ? (
          <section className={styles.activity} aria-labelledby="payment-activity-title">
            <h2 id="payment-activity-title">{t('payments.activity')}</h2>
            <p className={styles.help}>{t('payments.activityLimit')}</p>
            <ol className={styles.entries}>
              {response.entries.map((entry) => {
                const isAdjustment = entry.entryType === 'adjustment';
                const canAdjust = entry.entryType === 'payment' && entry.status === 'completed';
                const occurredAt =
                  entry.entryType === 'payment'
                    ? (entry.paidAt ?? entry.recordedAt)
                    : entry.createdAt;
                const timestampLabel =
                  entry.entryType === 'payment' && entry.paidAt
                    ? t('payments.paidAt')
                    : t('payments.recordedAt');

                return (
                  <li className={styles.entry} key={`${entry.entryType}-${entry.id}`}>
                    <div className={styles.entryHeading}>
                      <div>
                        <h3>{entry.orderNumber}</h3>
                        <p>
                          {t('payments.customer')}: {entry.customerName}
                        </p>
                      </div>
                      <strong
                        className={isAdjustment && entry.direction === 'debit' ? styles.debit : ''}
                      >
                        {isAdjustment && entry.direction === 'debit' ? '−' : ''}
                        {formatLocaleCurrency(entry.amountPaise, locale)}
                      </strong>
                    </div>
                    <dl className={styles.entryDetails}>
                      <div>
                        <dt>{t('payments.order')}</dt>
                        <dd>
                          {isAdjustment
                            ? `${t(`payments.${entry.type}`)} · ${t(`payments.${entry.direction}`)}`
                            : t(`fulfilment.${entry.status}`)}
                        </dd>
                      </div>
                      <div>
                        <dt>{t('payments.method')}</dt>
                        <dd>{t(`fulfilment.${entry.method}`)}</dd>
                      </div>
                      <div>
                        <dt>{timestampLabel}</dt>
                        <dd>{formatLocaleDateTime(occurredAt, locale)}</dd>
                      </div>
                      <div>
                        <dt>{t('payments.recordedBy')}</dt>
                        <dd>{entry.recordedByName ?? '—'}</dd>
                      </div>
                      {entry.reference ? (
                        <div>
                          <dt>{t('payments.reference')}</dt>
                          <dd>{entry.reference}</dd>
                        </div>
                      ) : null}
                      {entry.note ? (
                        <div className={styles.fullWidth}>
                          <dt>{t('payments.note')}</dt>
                          <dd>{entry.note}</dd>
                        </div>
                      ) : null}
                    </dl>

                    {canAdjust ? (
                      <div className={styles.adjustment}>
                        {activePaymentId === entry.id ? (
                          <form
                            className={styles.form}
                            onSubmit={(event) => void submitAdjustment(event, entry.id)}
                          >
                            <div className={styles.selectField}>
                              <label className="ds-label" htmlFor={`${entry.id}-adjustment-type`}>
                                {t('payments.adjustmentType')}
                              </label>
                              <select
                                id={`${entry.id}-adjustment-type`}
                                className="ds-input"
                                value={form.type}
                                onChange={(event) => {
                                  const type = PaymentAdjustmentTypeSchema.parse(
                                    event.currentTarget.value,
                                  );
                                  updateForm('type', type);
                                }}
                              >
                                {(['refund', 'correction'] as const).map((type) => (
                                  <option key={type} value={type}>
                                    {t(`payments.${type}`)}
                                  </option>
                                ))}
                              </select>
                            </div>
                            {form.type === 'correction' ? (
                              <div className={styles.selectField}>
                                <label
                                  className="ds-label"
                                  htmlFor={`${entry.id}-adjustment-direction`}
                                >
                                  {t('payments.direction')}
                                </label>
                                <select
                                  id={`${entry.id}-adjustment-direction`}
                                  className="ds-input"
                                  value={form.direction}
                                  onChange={(event) =>
                                    updateForm(
                                      'direction',
                                      PaymentAdjustmentDirectionSchema.parse(
                                        event.currentTarget.value,
                                      ),
                                    )
                                  }
                                >
                                  {(['debit', 'credit'] as const).map((direction) => (
                                    <option key={direction} value={direction}>
                                      {t(`payments.${direction}`)}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            ) : null}
                            <TextInput
                              id={`${entry.id}-adjustment-amount`}
                              label={t('payments.amount')}
                              type="number"
                              inputMode="decimal"
                              min="0.01"
                              step="0.01"
                              required
                              value={form.amount}
                              onChange={(event) => updateForm('amount', event.currentTarget.value)}
                            />
                            <div className={styles.selectField}>
                              <label className="ds-label" htmlFor={`${entry.id}-adjustment-method`}>
                                {t('payments.method')}
                              </label>
                              <select
                                id={`${entry.id}-adjustment-method`}
                                className="ds-input"
                                value={form.method}
                                onChange={(event) =>
                                  updateForm(
                                    'method',
                                    PaymentMethodSchema.parse(event.currentTarget.value),
                                  )
                                }
                              >
                                {(['cash', 'upi', 'other'] as const).map((method) => (
                                  <option key={method} value={method}>
                                    {t(`fulfilment.${method}`)}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <TextInput
                              id={`${entry.id}-adjustment-reference`}
                              label={`${t('payments.reference')} (${t('fulfilment.referenceOptional')})`}
                              maxLength={120}
                              value={form.reference}
                              onChange={(event) =>
                                updateForm('reference', event.currentTarget.value)
                              }
                            />
                            <div className={styles.textAreaField}>
                              <label className="ds-label" htmlFor={`${entry.id}-adjustment-note`}>
                                {t('payments.adjustmentNote')}
                              </label>
                              <textarea
                                id={`${entry.id}-adjustment-note`}
                                className="ds-input"
                                maxLength={500}
                                required
                                value={form.note}
                                onChange={(event) => updateForm('note', event.currentTarget.value)}
                              />
                            </div>
                            <Button type="submit" disabled={pendingPaymentId !== null}>
                              {pendingPaymentId === entry.id
                                ? t('payments.savingAdjustment')
                                : t('payments.saveAdjustment')}
                            </Button>
                          </form>
                        ) : (
                          <Button
                            type="button"
                            variant="secondary"
                            disabled={pendingPaymentId !== null}
                            onClick={() => {
                              setForm(EMPTY_ADJUSTMENT);
                              setActivePaymentId(entry.id);
                            }}
                          >
                            {t('payments.addAdjustment')}
                          </Button>
                        )}
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ol>
          </section>
        ) : null}
      </section>
    </main>
  );
}
