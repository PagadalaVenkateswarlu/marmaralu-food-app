'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import {
  canTransitionOrderStatus,
  OrderFulfilmentQueueInputSchema,
  PaymentMethodSchema,
  parseRupeesToPaise,
  PositiveMoneyPaiseSchema,
  summarizeOrderPayments,
} from '@maramaralu/domain';
import type {
  OrderFulfilmentOrder,
  OrderStatus,
  PaymentMethod,
  RecordPaymentInput,
  RecordPaymentStatus,
  UpdateOrderStatusInput,
} from '@maramaralu/domain';
import {
  getOrderFulfilmentQueue,
  OrderFulfilmentPermissionError,
  recordOrderPayment,
  transitionShopOrder,
} from '@maramaralu/supabase';
import {
  DEFAULT_LOCALE,
  formatLocaleCurrency,
  formatLocaleDateOnly,
  formatLocaleDateTime,
  formatLocaleNumber,
  isSupportedLocale,
} from '@maramaralu/i18n';

import { useAuth } from '../../auth/auth-provider';
import {
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  StatusBadge,
  TextInput,
} from '../../components/ui';
import { useScopedShopSelection } from '../../shop/shop-selection-provider';
import styles from './order-fulfilment.module.css';

type PaymentForm = {
  amount: string;
  method: PaymentMethod;
  status: RecordPaymentStatus;
  reference: string;
  note: string;
};

function messageFromError(error: unknown): string {
  return error instanceof Error ? error.message : 'Order fulfilment request failed.';
}

function statusTone(status: OrderStatus): 'success' | 'warning' | 'danger' | 'neutral' {
  if (status === 'rejected' || status === 'cancelled') return 'danger';
  if (status === 'requested' || status === 'accepted') return 'warning';
  if (status === 'preparing' || status === 'ready') return 'success';
  return 'neutral';
}

function paymentSummary(order: OrderFulfilmentOrder) {
  return summarizeOrderPayments(order.order.totalPaise, order.payments, order.adjustments);
}

function paymentFormFor(orderId: string, forms: Record<string, PaymentForm>): PaymentForm {
  return (
    forms[orderId] ?? {
      amount: '',
      method: 'cash',
      status: 'completed',
      reference: '',
      note: '',
    }
  );
}

export function OrderFulfilmentWorkspace() {
  const { t, i18n } = useTranslation();
  const { client, memberships, status: authStatus } = useAuth();
  const { selectedShopId } = useScopedShopSelection(
    memberships.map((membership) => membership.shopId),
  );
  const locale = isSupportedLocale(i18n.resolvedLanguage) ? i18n.resolvedLanguage : DEFAULT_LOCALE;
  const [shopId, setShopId] = useState<string | null>(null);
  const [configurationError, setConfigurationError] = useState<string | null>(null);
  const [shopName, setShopName] = useState('');
  const [orders, setOrders] = useState<OrderFulfilmentOrder[]>([]);
  const [canManageOrders, setCanManageOrders] = useState(false);
  const [canViewPayments, setCanViewPayments] = useState(false);
  const [canManagePayments, setCanManagePayments] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadCounter, setReloadCounter] = useState(0);
  const [pickupDate, setPickupDate] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | 'accepted' | 'preparing' | 'ready'>('');
  const [appliedFilters, setAppliedFilters] = useState<{
    pickupDate?: string;
    status?: 'accepted' | 'preparing' | 'ready';
  }>({});
  const [search, setSearch] = useState('');
  const [verifiedOrderIds, setVerifiedOrderIds] = useState<Record<string, boolean>>({});
  const [paymentForms, setPaymentForms] = useState<Record<string, PaymentForm>>({});
  const [pendingOrderId, setPendingOrderId] = useState<string | null>(null);
  const [operationError, setOperationError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [receiptOrderId, setReceiptOrderId] = useState<string | null>(null);
  const idempotencyKeys = useRef(new Map<string, string>());
  const paymentIdempotencyKeys = useRef(new Map<string, string>());

  const configureShop = useCallback(() => {
    if (!selectedShopId) {
      setConfigurationError(t('orderManagement.shopNotConfigured'));
      setIsLoading(false);
      return;
    }
    setShopId(selectedShopId);
    setConfigurationError(null);
  }, [selectedShopId, t]);

  useEffect(() => {
    configureShop();
  }, [configureShop]);

  const loadOrders = useCallback(async () => {
    if (!client || !shopId) return;
    setIsLoading(true);
    setLoadError(null);
    try {
      const queueInput = OrderFulfilmentQueueInputSchema.parse({
        shopId,
        ...appliedFilters,
        limit: 100,
      });
      const queue = await getOrderFulfilmentQueue(client, queueInput);
      setOrders(queue.orders);
      setShopName(queue.shopName);
      setCanManageOrders(queue.canManageOrders);
      setCanViewPayments(queue.canViewPayments);
      setCanManagePayments(queue.canManagePayments);
    } catch (loadIssue) {
      setLoadError(
        loadIssue instanceof OrderFulfilmentPermissionError
          ? loadIssue.permission === 'view_orders'
            ? t('fulfilment.noPermissionOrders')
            : t('fulfilment.noPermissionCustomers')
          : messageFromError(loadIssue),
      );
      setOrders([]);
    } finally {
      setIsLoading(false);
    }
  }, [appliedFilters, client, shopId, t]);

  useEffect(() => {
    if (client && shopId) void loadOrders();
  }, [client, loadOrders, reloadCounter, shopId]);

  const visibleOrders = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    if (!query) return orders;
    return orders.filter(
      ({ order, customerPhone }) =>
        order.orderNumber.toLocaleLowerCase().includes(query) ||
        customerPhone.replaceAll(/\s/gu, '').includes(query.replaceAll(/\s/gu, '')),
    );
  }, [orders, search]);

  function makeTransitionInput(
    order: OrderFulfilmentOrder['order'],
    nextStatus: 'preparing' | 'ready' | 'collected',
  ): UpdateOrderStatusInput {
    if (!shopId) throw new Error(t('orderManagement.shopNotConfigured'));
    if (!canTransitionOrderStatus(order.status, nextStatus)) {
      throw new Error(t('orderManagement.transitionFailed'));
    }
    const key = `${order.id}:${nextStatus}:${order.updatedAt}`;
    const idempotencyKey = idempotencyKeys.current.get(key) ?? crypto.randomUUID();
    idempotencyKeys.current.set(key, idempotencyKey);
    return {
      shopId,
      orderId: order.id,
      nextStatus,
      expectedUpdatedAt: order.updatedAt,
      idempotencyKey,
    };
  }

  const executeTransition = useCallback(
    async (
      order: OrderFulfilmentOrder['order'],
      nextStatus: 'preparing' | 'ready' | 'collected',
    ) => {
      if (!client || pendingOrderId || !canManageOrders) return;
      let input: UpdateOrderStatusInput;
      try {
        input = makeTransitionInput(order, nextStatus);
      } catch (transitionIssue) {
        setOperationError(messageFromError(transitionIssue));
        return;
      }
      setPendingOrderId(order.id);
      setOperationError(null);
      setSuccessMessage(null);
      try {
        await transitionShopOrder(client, input);
        idempotencyKeys.current.delete(`${order.id}:${nextStatus}:${order.updatedAt}`);
        if (nextStatus === 'collected') {
          setVerifiedOrderIds((current) => ({ ...current, [order.id]: false }));
          setSuccessMessage(`${t('fulfilment.collectionSucceeded')} ${order.orderNumber}`);
        } else {
          setSuccessMessage(`${t('orderManagement.transitionSucceeded')} ${order.orderNumber}`);
        }
        await loadOrders();
      } catch (transitionIssue) {
        setOperationError(messageFromError(transitionIssue));
      } finally {
        setPendingOrderId(null);
      }
    },
    [canManageOrders, client, loadOrders, pendingOrderId, t],
  );

  async function submitPayment(event: FormEvent<HTMLFormElement>, order: OrderFulfilmentOrder) {
    event.preventDefault();
    if (!client || !shopId || !canManagePayments || pendingOrderId) return;

    const form = paymentFormFor(order.order.id, paymentForms);
    let amountPaise: ReturnType<typeof PositiveMoneyPaiseSchema.parse>;
    try {
      amountPaise = PositiveMoneyPaiseSchema.parse(parseRupeesToPaise(form.amount));
      const parsedMethod = PaymentMethodSchema.parse(form.method);
      const payload = {
        shopId,
        orderId: order.order.id,
        amountPaise,
        method: parsedMethod,
        status: form.status,
        ...(form.reference.trim() ? { reference: form.reference.trim() } : {}),
        ...(form.note.trim() ? { note: form.note.trim() } : {}),
      };
      const payloadKey = JSON.stringify({
        orderId: payload.orderId,
        amountPaise: payload.amountPaise,
        method: payload.method,
        status: payload.status,
        reference: payload.reference ?? '',
        note: payload.note ?? '',
      });
      const idempotencyKey = paymentIdempotencyKeys.current.get(payloadKey) ?? crypto.randomUUID();
      paymentIdempotencyKeys.current.set(payloadKey, idempotencyKey);
      const input: RecordPaymentInput = {
        ...payload,
        idempotencyKey,
      };

      setPendingOrderId(order.order.id);
      setOperationError(null);
      setSuccessMessage(null);
      await recordOrderPayment(client, input);
      paymentIdempotencyKeys.current.delete(payloadKey);
      setPaymentForms((current) => ({
        ...current,
        [order.order.id]: { ...form, amount: '', reference: '' },
      }));
      setSuccessMessage(`${t('fulfilment.paymentSaved')} ${order.order.orderNumber}`);
      await loadOrders();
    } catch (paymentIssue) {
      setOperationError(`${t('fulfilment.paymentFailed')} ${messageFromError(paymentIssue)}`);
    } finally {
      setPendingOrderId(null);
    }
  }

  function submitFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAppliedFilters({
      ...(pickupDate ? { pickupDate } : {}),
      ...(statusFilter ? { status: statusFilter } : {}),
    });
  }

  function receiptText(order: OrderFulfilmentOrder): string {
    const paid = paymentSummary(order).paidPaise ?? 0;
    const lines = [
      shopName,
      t('fulfilment.receiptTitle'),
      `${t('orderManagement.orderReference')}: ${order.order.orderNumber}`,
      `${t('orderManagement.customer')}: ${order.customerName} (${order.customerPhone})`,
      `${t('orderManagement.pickup')}: ${formatLocaleDateOnly(order.order.pickupWindow.pickupDate, locale)} ${order.order.pickupWindow.startTime}–${order.order.pickupWindow.endTime}`,
      ...order.order.items.map(
        (item) =>
          `${item.productNameSnapshot} · ${formatLocaleNumber(item.sellingUnitQuantity, locale)} × ${item.sellingUnitNameSnapshot} — ${formatLocaleCurrency(item.lineTotalPaise, locale)}`,
      ),
      `${t('orderManagement.total')}: ${formatLocaleCurrency(order.order.totalPaise, locale)}`,
      t('fulfilment.paymentSummary'),
      ...(order.payments.length > 0
        ? order.payments.map(
            (payment) =>
              `${t(`fulfilment.${payment.status}`)} · ${t(`fulfilment.${payment.method}`)}: ${formatLocaleCurrency(payment.amountPaise, locale)}${payment.reference ? ` · ${payment.reference}` : ''}${payment.note ? ` · ${payment.note}` : ''} · ${formatLocaleDateTime(payment.paidAt ?? payment.createdAt, locale)}`,
          )
        : [t('fulfilment.noPayments')]),
      ...order.adjustments.map(
        (adjustment) =>
          `${t(`payments.${adjustment.type}`)} · ${t(`payments.${adjustment.direction}`)}: ${formatLocaleCurrency(adjustment.amountPaise, locale)} · ${adjustment.note} · ${formatLocaleDateTime(adjustment.createdAt, locale)}`,
      ),
      `${t('fulfilment.paidSoFar')}: ${formatLocaleCurrency(paid, locale)}`,
      `${t('fulfilment.balanceDue')}: ${formatLocaleCurrency(paymentSummary(order).balanceDuePaise ?? 0, locale)}`,
    ];
    return lines.join('\n');
  }

  async function shareReceipt(order: OrderFulfilmentOrder) {
    const text = receiptText(order);
    try {
      if (navigator.share) {
        await navigator.share({ title: t('fulfilment.receiptTitle'), text });
        return;
      }
      await navigator.clipboard.writeText(text);
      setSuccessMessage(t('fulfilment.shareReceipt'));
    } catch (shareIssue) {
      if (shareIssue instanceof DOMException && shareIssue.name === 'AbortError') return;
      setOperationError(messageFromError(shareIssue));
    }
  }

  const receiptOrder = orders.find(({ order }) => order.id === receiptOrderId) ?? null;

  return (
    <main className="ds-page">
      <section className={`ds-section ${styles.workspace} ${receiptOrder ? styles.noPrint : ''}`}>
        <div className={styles.toolbar}>
          <div>
            <h1>{t('fulfilment.title')}</h1>
            <p className="ds-muted">{t('fulfilment.description')}</p>
          </div>
          <Button
            type="button"
            variant="secondary"
            onClick={() => setReloadCounter((counter) => counter + 1)}
            disabled={isLoading || authStatus === 'loading'}
          >
            {t('orderManagement.refresh')}
          </Button>
        </div>

        {configurationError ? (
          <ErrorState
            title={t('orderManagement.loadError')}
            message={configurationError}
            retryLabel={t('orderManagement.retry')}
            onRetry={configureShop}
          />
        ) : null}
        {authStatus === 'loading' || isLoading ? (
          <LoadingState label={t('orderManagement.loading')} />
        ) : null}
        {loadError ? (
          <ErrorState
            title={t('orderManagement.loadError')}
            message={loadError}
            retryLabel={t('orderManagement.retry')}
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

        <form className={styles.filters} onSubmit={submitFilters}>
          <TextInput
            id="fulfilment-pickup-date"
            label={t('orderManagement.pickupDate')}
            type="date"
            value={pickupDate}
            onChange={(event) => setPickupDate(event.currentTarget.value)}
          />
          <div className={styles.selectField}>
            <label className="ds-label" htmlFor="fulfilment-status">
              {t('orderManagement.status')}
            </label>
            <select
              id="fulfilment-status"
              className="ds-input"
              value={statusFilter}
              onChange={(event) => {
                const value = event.currentTarget.value;
                setStatusFilter(
                  value === '' || value === 'accepted' || value === 'preparing' || value === 'ready'
                    ? value
                    : '',
                );
              }}
            >
              <option value="">{t('orderManagement.allStatuses')}</option>
              {(['accepted', 'preparing', 'ready'] as const).map((status) => (
                <option key={status} value={status}>
                  {t(`orderStatus.${status}`)}
                </option>
              ))}
            </select>
          </div>
          <Button type="submit">{t('orderManagement.applyFilters')}</Button>
        </form>

        <TextInput
          id="fulfilment-search"
          label={t('fulfilment.search')}
          helperText={t('fulfilment.searchHelp')}
          type="search"
          value={search}
          onChange={(event) => setSearch(event.currentTarget.value)}
        />

        {!isLoading && !loadError && visibleOrders.length === 0 ? (
          <EmptyState
            title={t('orderManagement.empty')}
            description={t('orderManagement.emptyDescription')}
          />
        ) : null}

        <div className={styles.orders}>
          {visibleOrders.map((entry) => {
            const { order, customerName, customerPhone, timeline, payments } = entry;
            const summary = paymentSummary(entry);
            const paidPaise = summary.paidPaise ?? 0;
            const balancePaise = summary.balanceDuePaise ?? 0;
            const paymentForm = paymentFormFor(order.id, paymentForms);
            const isPending = pendingOrderId === order.id;
            return (
              <article className={styles.orderCard} key={order.id}>
                <header className={styles.cardHeading}>
                  <div>
                    <p className={styles.eyebrow}>{t('orderManagement.orderReference')}</p>
                    <h2>{order.orderNumber}</h2>
                  </div>
                  <StatusBadge
                    label={t(`orderStatus.${order.status}`)}
                    tone={statusTone(order.status)}
                  />
                </header>

                <dl className={styles.details}>
                  <div>
                    <dt>{t('orderManagement.customer')}</dt>
                    <dd>
                      {customerName}
                      <a href={`tel:${customerPhone}`}>{customerPhone}</a>
                    </dd>
                  </div>
                  <div>
                    <dt>{t('orderManagement.pickup')}</dt>
                    <dd>
                      {formatLocaleDateOnly(order.pickupWindow.pickupDate, locale)}
                      <span>
                        {order.pickupWindow.startTime}–{order.pickupWindow.endTime}
                      </span>
                    </dd>
                  </div>
                  <div>
                    <dt>{t('orderManagement.total')}</dt>
                    <dd>{formatLocaleCurrency(order.totalPaise, locale)}</dd>
                  </div>
                </dl>

                <ul className={styles.itemList} aria-label={t('orderManagement.items')}>
                  {order.items.map((item) => (
                    <li key={item.id}>
                      <span>
                        {item.productNameSnapshot} ·{' '}
                        {formatLocaleNumber(item.sellingUnitQuantity, locale)} ×{' '}
                        {item.sellingUnitNameSnapshot}
                      </span>
                      <strong>{formatLocaleCurrency(item.lineTotalPaise, locale)}</strong>
                    </li>
                  ))}
                </ul>

                <section className={styles.timeline}>
                  <h3>{t('fulfilment.timeline')}</h3>
                  <ol>
                    {timeline.map((event, index) => (
                      <li key={`${event.status}-${event.occurredAt}-${index}`}>
                        <span>{t(`orderStatus.${event.status}`)}</span>
                        <time dateTime={event.occurredAt}>
                          {formatLocaleDateTime(event.occurredAt, locale)}
                        </time>
                        {event.status === 'ready' ? (
                          <span className="ds-muted">{t('fulfilment.readyAt')}</span>
                        ) : null}
                      </li>
                    ))}
                  </ol>
                </section>

                {!canManageOrders ? (
                  <p className="ds-muted">{t('fulfilment.noManageOrders')}</p>
                ) : (
                  <div className={styles.actions}>
                    {order.status === 'accepted' ? (
                      <Button
                        type="button"
                        disabled={pendingOrderId !== null}
                        onClick={() => void executeTransition(order, 'preparing')}
                      >
                        {t('orderManagement.prepare')}
                      </Button>
                    ) : null}
                    {order.status === 'preparing' ? (
                      <Button
                        type="button"
                        disabled={pendingOrderId !== null}
                        onClick={() => void executeTransition(order, 'ready')}
                      >
                        {t('orderManagement.markReady')}
                      </Button>
                    ) : null}
                    {order.status === 'ready' ? (
                      <>
                        <label className={styles.verify}>
                          <input
                            type="checkbox"
                            checked={verifiedOrderIds[order.id] ?? false}
                            onChange={(event) =>
                              setVerifiedOrderIds((current) => ({
                                ...current,
                                [order.id]: event.currentTarget.checked,
                              }))
                            }
                          />
                          <span>{t('fulfilment.verifyItems')}</span>
                        </label>
                        <p className={styles.notice}>
                          {t('fulfilment.partialCollectionUnsupported')}
                        </p>
                        <Button
                          type="button"
                          disabled={
                            pendingOrderId !== null || !(verifiedOrderIds[order.id] ?? false)
                          }
                          onClick={() => void executeTransition(order, 'collected')}
                        >
                          {t('fulfilment.collectAll')}
                        </Button>
                      </>
                    ) : null}
                  </div>
                )}

                <section className={styles.paymentSection}>
                  <div className={styles.sectionHeading}>
                    <h3>{t('fulfilment.paymentSummary')}</h3>
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={!canViewPayments}
                      onClick={() => setReceiptOrderId(order.id)}
                    >
                      {t('fulfilment.receipt')}
                    </Button>
                  </div>
                  {!canViewPayments ? (
                    <p className="ds-muted">{t('fulfilment.paymentAccessUnavailable')}</p>
                  ) : (
                    <>
                      <p>
                        {t('orderManagement.status')}:{' '}
                        {t(`payments.state.${summary.state ?? 'unpaid'}`)}
                      </p>
                      <p>
                        {t('fulfilment.paidSoFar')}: {formatLocaleCurrency(paidPaise, locale)}
                      </p>
                      {summary.refundedPaise ? (
                        <p>
                          {t('payments.refundedPaise')}:{' '}
                          {formatLocaleCurrency(summary.refundedPaise, locale)}
                        </p>
                      ) : null}
                      <p>
                        {t('fulfilment.balanceDue')}: {formatLocaleCurrency(balancePaise, locale)}
                      </p>
                      {payments.length === 0 ? <p>{t('fulfilment.noPayments')}</p> : null}
                      <ul className={styles.paymentList}>
                        {payments.map((payment) => (
                          <li key={payment.id}>
                            <span>
                              {t(`fulfilment.${payment.status}`)} ·{' '}
                              {t(`fulfilment.${payment.method}`)}
                              {payment.reference ? ` · ${payment.reference}` : ''}
                              {payment.note ? ` · ${payment.note}` : ''}
                              <small>
                                {formatLocaleDateTime(payment.paidAt ?? payment.createdAt, locale)}
                              </small>
                            </span>
                            <strong>{formatLocaleCurrency(payment.amountPaise, locale)}</strong>
                          </li>
                        ))}
                      </ul>
                      {entry.adjustments.map((adjustment) => (
                        <p key={adjustment.id}>
                          {t(`payments.${adjustment.type}`)} ·{' '}
                          {t(`payments.${adjustment.direction}`)} ·{' '}
                          {formatLocaleCurrency(adjustment.amountPaise, locale)} · {adjustment.note}{' '}
                          · {formatLocaleDateTime(adjustment.createdAt, locale)}
                        </p>
                      ))}
                    </>
                  )}
                  {order.status === 'ready' && !canManagePayments ? (
                    <p className="ds-muted">{t('fulfilment.noManagePayments')}</p>
                  ) : null}
                  {order.status === 'ready' && canManagePayments ? (
                    <form
                      className={styles.paymentForm}
                      onSubmit={(event) => void submitPayment(event, entry)}
                    >
                      <h4>{t('fulfilment.recordPayment')}</h4>
                      <TextInput
                        id={`${order.id}-payment-amount`}
                        label={t('fulfilment.amount')}
                        type="number"
                        inputMode="decimal"
                        min="0.01"
                        step="0.01"
                        required
                        value={paymentForm.amount}
                        onChange={(event) =>
                          setPaymentForms((current) => ({
                            ...current,
                            [order.id]: {
                              ...paymentForm,
                              amount: event.currentTarget.value,
                            },
                          }))
                        }
                      />
                      <div className={styles.selectField}>
                        <label className="ds-label" htmlFor={`${order.id}-payment-method`}>
                          {t('fulfilment.method')}
                        </label>
                        <select
                          id={`${order.id}-payment-method`}
                          className="ds-input"
                          value={paymentForm.method}
                          onChange={(event) =>
                            setPaymentForms((current) => ({
                              ...current,
                              [order.id]: {
                                ...paymentForm,
                                method: PaymentMethodSchema.parse(event.currentTarget.value),
                              },
                            }))
                          }
                        >
                          {(['cash', 'upi', 'other'] as const).map((method) => (
                            <option key={method} value={method}>
                              {t(`fulfilment.${method}`)}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className={styles.selectField}>
                        <label className="ds-label" htmlFor={`${order.id}-payment-status`}>
                          {t('fulfilment.status')}
                        </label>
                        <select
                          id={`${order.id}-payment-status`}
                          className="ds-input"
                          value={paymentForm.status}
                          onChange={(event) => {
                            const value = event.currentTarget.value;
                            if (value !== 'pending' && value !== 'completed' && value !== 'failed')
                              return;
                            setPaymentForms((current) => ({
                              ...current,
                              [order.id]: { ...paymentForm, status: value },
                            }));
                          }}
                        >
                          {(['pending', 'completed', 'failed'] as const).map((paymentStatus) => (
                            <option key={paymentStatus} value={paymentStatus}>
                              {t(`fulfilment.${paymentStatus}`)}
                            </option>
                          ))}
                        </select>
                      </div>
                      <TextInput
                        id={`${order.id}-payment-reference`}
                        label={`${t('fulfilment.reference')} (${t('fulfilment.referenceOptional')})`}
                        maxLength={120}
                        value={paymentForm.reference}
                        onChange={(event) =>
                          setPaymentForms((current) => ({
                            ...current,
                            [order.id]: {
                              ...paymentForm,
                              reference: event.currentTarget.value,
                            },
                          }))
                        }
                      />
                      <TextInput
                        id={`${order.id}-payment-note`}
                        label={`${t('payments.note')} (${t('fulfilment.referenceOptional')})`}
                        maxLength={500}
                        value={paymentForm.note}
                        onChange={(event) =>
                          setPaymentForms((current) => ({
                            ...current,
                            [order.id]: { ...paymentForm, note: event.currentTarget.value },
                          }))
                        }
                      />
                      <Button type="submit" disabled={pendingOrderId !== null}>
                        {isPending ? t('fulfilment.savingPayment') : t('fulfilment.savePayment')}
                      </Button>
                    </form>
                  ) : null}
                </section>
                {isPending ? <LoadingState label={t('orderManagement.loading')} /> : null}
              </article>
            );
          })}
        </div>
      </section>

      {receiptOrder ? (
        <section className={styles.receipt} aria-labelledby="fulfilment-receipt-title">
          <header className={styles.receiptHeader}>
            <div>
              <h2 id="fulfilment-receipt-title">{shopName}</h2>
              <p>{t('fulfilment.receiptTitle')}</p>
            </div>
            <div className={styles.receiptActions}>
              <Button type="button" onClick={() => window.print()}>
                {t('fulfilment.printReceipt')}
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => void shareReceipt(receiptOrder)}
              >
                {t('fulfilment.shareReceipt')}
              </Button>
              <Button type="button" variant="secondary" onClick={() => setReceiptOrderId(null)}>
                {t('orderManagement.dismiss')}
              </Button>
            </div>
          </header>
          <p>
            <strong>{t('orderManagement.orderReference')}:</strong> {receiptOrder.order.orderNumber}
          </p>
          <p>
            <strong>{t('orderManagement.customer')}:</strong> {receiptOrder.customerName} ·{' '}
            {receiptOrder.customerPhone}
          </p>
          <p>
            <strong>{t('orderManagement.pickup')}:</strong>{' '}
            {formatLocaleDateOnly(receiptOrder.order.pickupWindow.pickupDate, locale)} ·{' '}
            {receiptOrder.order.pickupWindow.startTime}–{receiptOrder.order.pickupWindow.endTime}
          </p>
          <ul className={styles.receiptItems}>
            {receiptOrder.order.items.map((item) => (
              <li key={item.id}>
                <span>
                  {item.productNameSnapshot} ·{' '}
                  {formatLocaleNumber(item.sellingUnitQuantity, locale)} ×{' '}
                  {item.sellingUnitNameSnapshot}
                </span>
                <strong>{formatLocaleCurrency(item.lineTotalPaise, locale)}</strong>
              </li>
            ))}
          </ul>
          <section className={styles.receiptPayments}>
            <h3>{t('fulfilment.paymentSummary')}</h3>
            {receiptOrder.payments.length === 0 ? <p>{t('fulfilment.noPayments')}</p> : null}
            {receiptOrder.payments.map((payment) => (
              <p key={payment.id}>
                <span>
                  {t(`fulfilment.${payment.status}`)} · {t(`fulfilment.${payment.method}`)}
                  {payment.reference ? ` · ${payment.reference}` : ''}
                  {payment.note ? ` · ${payment.note}` : ''}
                  {' · '}
                  {formatLocaleDateTime(payment.paidAt ?? payment.createdAt, locale)}
                </span>
                <strong>{formatLocaleCurrency(payment.amountPaise, locale)}</strong>
              </p>
            ))}
            {receiptOrder.adjustments.map((adjustment) => (
              <p key={adjustment.id}>
                <span>
                  {t(`payments.${adjustment.type}`)} · {t(`payments.${adjustment.direction}`)} ·{' '}
                  {adjustment.note} · {formatLocaleDateTime(adjustment.createdAt, locale)}
                </span>
                <strong>{formatLocaleCurrency(adjustment.amountPaise, locale)}</strong>
              </p>
            ))}
          </section>
          <div className={styles.receiptTotals}>
            <p>
              <span>{t('orderManagement.total')}</span>
              <strong>{formatLocaleCurrency(receiptOrder.order.totalPaise, locale)}</strong>
            </p>
            <p>
              <span>{t('fulfilment.paidSoFar')}</span>
              <strong>
                {formatLocaleCurrency(paymentSummary(receiptOrder).paidPaise ?? 0, locale)}
              </strong>
            </p>
            {paymentSummary(receiptOrder).refundedPaise ? (
              <p>
                <span>{t('payments.refundedPaise')}</span>
                <strong>
                  {formatLocaleCurrency(paymentSummary(receiptOrder).refundedPaise ?? 0, locale)}
                </strong>
              </p>
            ) : null}
            <p>
              <span>{t('fulfilment.balanceDue')}</span>
              <strong>
                {formatLocaleCurrency(paymentSummary(receiptOrder).balanceDuePaise ?? 0, locale)}
              </strong>
            </p>
          </div>
          <p className={styles.receiptTimestamp}>
            {formatLocaleDateTime(receiptOrder.order.createdAt, locale)}
          </p>
        </section>
      ) : null}
    </main>
  );
}
