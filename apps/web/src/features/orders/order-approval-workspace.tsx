'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { canTransitionOrderStatus, OrderStatusSchema } from '@maramaralu/domain';
import type {
  OrderReview,
  OrderStatus,
  OrderTransitionTarget,
  UpdateOrderStatusInput,
} from '@maramaralu/domain';
import { getOrderReviewQueue, transitionShopOrder } from '@maramaralu/supabase';
import {
  exportOperationalData,
  searchOperationalOrders,
  toCsv,
} from '@maramaralu/supabase';
import {
  DEFAULT_LOCALE,
  formatLocaleCurrency,
  formatLocaleDateOnly,
  formatLocaleNumber,
  isSupportedLocale,
} from '@maramaralu/i18n';

import { useAuth } from '../../auth/auth-provider';
import { useScopedShopSelection } from '../../shop/shop-selection-provider';
import {
  Button,
  ConfirmationDialog,
  EmptyState,
  ErrorState,
  LoadingState,
  StatusBadge,
  TextInput,
} from '../../components/ui';
import styles from './order-approval.module.css';

type PendingConfirmation = {
  input: UpdateOrderStatusInput;
  orderNumber: string;
};

const orderStatuses: readonly OrderStatus[] = [
  'requested',
  'accepted',
  'preparing',
  'ready',
  'collected',
  'rejected',
  'cancelled',
];
const transitionTargets: readonly OrderTransitionTarget[] = [
  'accepted',
  'preparing',
  'ready',
  'collected',
  'rejected',
  'cancelled',
];

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Order request failed.';
}

function statusTone(status: OrderStatus): 'success' | 'warning' | 'danger' | 'neutral' {
  if (status === 'requested') return 'warning';
  if (status === 'rejected' || status === 'cancelled') return 'danger';
  if (status === 'accepted' || status === 'preparing' || status === 'ready') return 'success';
  return 'neutral';
}

function availableTransitions(status: OrderStatus): readonly OrderTransitionTarget[] {
  return transitionTargets.filter((nextStatus) => canTransitionOrderStatus(status, nextStatus));
}

export function OrderApprovalWorkspace() {
  const { t, i18n } = useTranslation();
  const { client, memberships, status: authStatus } = useAuth();
  const { selectedShopId } = useScopedShopSelection(
    memberships.map((membership) => membership.shopId),
  );
  const locale = isSupportedLocale(i18n.resolvedLanguage) ? i18n.resolvedLanguage : DEFAULT_LOCALE;
  const [shopId, setShopId] = useState<string | null>(null);
  const [configurationError, setConfigurationError] = useState<string | null>(null);
  const [orders, setOrders] = useState<OrderReview[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadCounter, setReloadCounter] = useState(0);
  const [pickupDate, setPickupDate] = useState('');
  const [statusFilter, setStatusFilter] = useState<OrderStatus | ''>('');
  const [appliedFilters, setAppliedFilters] = useState<{
    pickupDate?: string;
    status?: OrderStatus;
  }>({});
  const [operationalSearch, setOperationalSearch] = useState('');
  const [operationalPaymentState, setOperationalPaymentState] = useState<'unpaid' | 'partial' | 'paid' | ''>('');
  const [operationalOffset, setOperationalOffset] = useState(0);
  const [operationalRows, setOperationalRows] = useState<Array<Record<string, unknown>>>([]);
  const [operationalTotal, setOperationalTotal] = useState(0);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [reasonErrors, setReasonErrors] = useState<Record<string, string>>({});
  const [pendingConfirmation, setPendingConfirmation] = useState<PendingConfirmation | null>(null);
  const [pendingOrderId, setPendingOrderId] = useState<string | null>(null);
  const [operationError, setOperationError] = useState<string | null>(null);
  const [retryInput, setRetryInput] = useState<UpdateOrderStatusInput | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const idempotencyKeys = useRef(new Map<string, string>());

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
      const queue = await getOrderReviewQueue(client, {
        shopId,
        ...appliedFilters,
        limit: 100,
      });
      setOrders(queue.orders);
    } catch (loadIssue) {
      setLoadError(errorMessage(loadIssue));
    } finally {
      setIsLoading(false);
    }
  }, [appliedFilters, client, shopId]);

  useEffect(() => {
    if (client && shopId) void loadOrders();
  }, [client, loadOrders, reloadCounter, shopId]);

  useEffect(() => {
    if (!client || !shopId) return;
    const timer = window.setTimeout(() => {
      void searchOperationalOrders(client, {
        shopId,
        search: operationalSearch,
        status: statusFilter || undefined,
        pickupDate: pickupDate || undefined,
        paymentState: operationalPaymentState || undefined,
        offset: operationalOffset,
        limit: 50,
      }).then((result) => {
        setOperationalRows(result.rows);
        setOperationalTotal(result.total);
      }).catch((issue) => setLoadError(errorMessage(issue)));
    }, 300);
    return () => window.clearTimeout(timer);
  }, [client, operationalOffset, operationalPaymentState, operationalSearch, pickupDate, shopId, statusFilter]);

  function makeTransitionInput(
    order: OrderReview['order'],
    nextStatus: OrderTransitionTarget,
    reason?: string,
  ): UpdateOrderStatusInput {
    if (!shopId) throw new Error(t('orderManagement.shopNotConfigured'));
    const key = `${order.id}:${nextStatus}:${order.updatedAt}:${reason ?? ''}`;
    const idempotencyKey = idempotencyKeys.current.get(key) ?? crypto.randomUUID();
    idempotencyKeys.current.set(key, idempotencyKey);
    return {
      shopId,
      orderId: order.id,
      nextStatus,
      expectedUpdatedAt: order.updatedAt,
      ...(reason ? { reason } : {}),
      idempotencyKey,
    };
  }

  const executeTransition = useCallback(
    async (input: UpdateOrderStatusInput, orderNumber: string) => {
      if (!client || pendingOrderId) return;
      setPendingOrderId(input.orderId);
      setOperationError(null);
      setRetryInput(null);
      setSuccessMessage(null);
      try {
        await transitionShopOrder(client, input);
        const key = `${input.orderId}:${input.nextStatus}:${input.expectedUpdatedAt}:${input.reason ?? ''}`;
        idempotencyKeys.current.delete(key);
        setSuccessMessage(`${t('orderManagement.transitionSucceeded')} ${orderNumber}`);
        setReasons((current) => ({ ...current, [input.orderId]: '' }));
        setReasonErrors((current) => {
          const next = { ...current };
          delete next[input.orderId];
          return next;
        });
        await loadOrders();
      } catch (transitionIssue) {
        setOperationError(errorMessage(transitionIssue));
        setRetryInput(input);
        setReloadCounter((counter) => counter + 1);
      } finally {
        setPendingOrderId(null);
      }
    },
    [client, loadOrders, pendingOrderId, t],
  );

  function requestTransition(order: OrderReview['order'], nextStatus: OrderTransitionTarget) {
    if (nextStatus === 'rejected' || nextStatus === 'cancelled') {
      const reason = reasons[order.id]?.trim() ?? '';
      if (!reason) {
        setReasonErrors((current) => ({
          ...current,
          [order.id]: t('orderManagement.reasonRequired'),
        }));
        return;
      }
      const input = makeTransitionInput(order, nextStatus, reason);
      setPendingConfirmation({ input, orderNumber: order.orderNumber });
      return;
    }
    void executeTransition(makeTransitionInput(order, nextStatus), order.orderNumber);
  }

  async function downloadOperationalCsv() {
    if (!client || !shopId) return;
    try {
      const rows = await exportOperationalData(client, {
        shopId,
        exportType: 'orders',
        filters: {
          search: operationalSearch,
          status: statusFilter || null,
          pickupDate: pickupDate || null,
          paymentState: operationalPaymentState || null,
        },
        limit: 5000,
      });
      const csv = toCsv(
        ['Order Number', 'Status', 'Customer Name', 'Customer Phone', 'Pickup Date', 'Total Paise', 'Created At'],
        rows.map((row) => [
          row.orderNumber,
          row.status,
          row.customerName,
          row.customerPhone,
          row.pickupDate,
          row.totalPaise,
          row.createdAt,
        ]),
      );
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'orders.csv';
      link.click();
      URL.revokeObjectURL(url);
    } catch (issue) {
      setLoadError(errorMessage(issue));
    }
  }

  function submitFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAppliedFilters({
      ...(pickupDate ? { pickupDate } : {}),
      ...(statusFilter ? { status: statusFilter } : {}),
    });
  }

  function transitionLabel(status: OrderTransitionTarget): string {
    switch (status) {
      case 'accepted':
        return t('orderManagement.accept');
      case 'preparing':
        return t('orderManagement.prepare');
      case 'ready':
        return t('orderManagement.markReady');
      case 'collected':
        return t('orderManagement.collect');
      case 'rejected':
        return t('orderManagement.reject');
      case 'cancelled':
        return t('orderManagement.cancelOrder');
    }
  }

  return (
    <main className="ds-page">
      <section className={`ds-section ${styles.workspace}`}>
        <div className={styles.toolbar}>
          <div>
            <h1>{t('orderManagement.title')}</h1>
            <p className="ds-muted">{t('orderManagement.description')}</p>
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

        <div className="ds-section ds-stack" aria-label="Operational order search">
          <TextInput
            id="operational-order-search"
            label="Search order, customer or phone"
            value={operationalSearch}
            onChange={(event) => {
              setOperationalOffset(0);
              setOperationalSearch(event.target.value);
            }}
          />
          <div className={styles.filterRow}>
            <label className="ds-field">
              <span className="ds-label">Payment state</span>
              <select
                className="ds-input"
                value={operationalPaymentState}
                onChange={(event) => {
                  setOperationalOffset(0);
                  setOperationalPaymentState(event.target.value as 'unpaid' | 'partial' | 'paid' | '');
                }}
              >
                <option value="">Any payment state</option>
                <option value="unpaid">Unpaid</option>
                <option value="partial">Partially paid</option>
                <option value="paid">Paid</option>
              </select>
            </label>
            <Button type="button" variant="secondary" onClick={() => void downloadOperationalCsv()}>
              Export CSV
            </Button>
            <Button type="button" variant="secondary" onClick={() => window.print()}>
              Print pickup list
            </Button>
          </div>
          <p className="ds-muted">{operationalTotal} results</p>
          {operationalRows.length === 0 ? (
            <p className="ds-muted">No matching operational orders.</p>
          ) : (
            <ul className={styles.orderList}>
              {operationalRows.map((row) => (
                <li key={String(row.id)}>
                  <strong>{String(row.orderNumber)}</strong>
                  <span>{String(row.customerName)}</span>
                  <span>{String(row.status)}</span>
                  <span>{String(row.pickupDate)}</span>
                </li>
              ))}
            </ul>
          )}
          <div className={styles.filterRow}>
            <Button
              type="button"
              variant="secondary"
              disabled={operationalOffset === 0}
              onClick={() => setOperationalOffset((offset) => Math.max(0, offset - 50))}
            >
              Previous
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={operationalOffset + 50 >= operationalTotal}
              onClick={() => setOperationalOffset((offset) => offset + 50)}
            >
              Next
            </Button>
          </div>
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
          <div className={styles.alert} role="alert">
            <p>
              {t('orderManagement.transitionFailed')} {operationError}
            </p>
            {retryInput ? (
              <Button
                type="button"
                variant="secondary"
                disabled={pendingOrderId !== null}
                onClick={() => {
                  const review = orders.find(({ order }) => order.id === retryInput.orderId);
                  void executeTransition(
                    retryInput,
                    review?.order.orderNumber ?? retryInput.orderId,
                  );
                }}
              >
                {t('orderManagement.retryAction')}
              </Button>
            ) : null}
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setOperationError(null);
                setRetryInput(null);
              }}
            >
              {t('orderManagement.dismiss')}
            </Button>
          </div>
        ) : null}
        {successMessage ? (
          <p className={styles.success} role="status">
            {successMessage}
          </p>
        ) : null}

        <form className={styles.filters} onSubmit={submitFilters}>
          <TextInput
            id="order-pickup-date-filter"
            label={t('orderManagement.pickupDate')}
            type="date"
            value={pickupDate}
            onChange={(event) => setPickupDate(event.currentTarget.value)}
          />
          <div className={styles.selectField}>
            <label className="ds-label" htmlFor="order-status-filter">
              {t('orderManagement.status')}
            </label>
            <select
              id="order-status-filter"
              className="ds-input"
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(
                  event.currentTarget.value === ''
                    ? ''
                    : OrderStatusSchema.parse(event.currentTarget.value),
                )
              }
            >
              <option value="">{t('orderManagement.allStatuses')}</option>
              {orderStatuses.map((status) => (
                <option key={status} value={status}>
                  {t(`orderStatus.${status}`)}
                </option>
              ))}
            </select>
          </div>
          <Button type="submit">{t('orderManagement.applyFilters')}</Button>
        </form>

        {!isLoading && !loadError && orders.length === 0 ? (
          <EmptyState
            title={t('orderManagement.empty')}
            description={t('orderManagement.emptyDescription')}
          />
        ) : null}

        <div className={styles.orders}>
          {orders.map(({ order, customerName, customerPhone, stockAvailability }) => (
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

              <section
                className={styles.stockSection}
                aria-label={t('orderManagement.stockAvailability')}
              >
                <h3>{t('orderManagement.stockAvailability')}</h3>
                <ul className={styles.stockList}>
                  {stockAvailability.map((availability) => {
                    const unit = t(`catalog.baseUnit.${availability.baseUnit}`);
                    return (
                      <li key={availability.productId}>
                        <strong>{availability.productName}</strong>
                        <span>
                          {t('orderManagement.requestedQuantity')}:{' '}
                          {formatLocaleNumber(availability.requestedQuantity, locale)} {unit}
                        </span>
                        <span>
                          {availability.stockTracked
                            ? `${t('orderManagement.availableQuantity')}: ${formatLocaleNumber(
                                availability.availableToSell ?? 0,
                                locale,
                              )} ${unit}`
                            : t('orderManagement.notTracked')}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </section>

              {availableTransitions(order.status).length > 0 ? (
                <div className={styles.actions}>
                  {availableTransitions(order.status)
                    .filter((status) => status !== 'rejected' && status !== 'cancelled')
                    .map((status) => (
                      <Button
                        key={status}
                        type="button"
                        disabled={pendingOrderId !== null}
                        onClick={() => requestTransition(order, status)}
                      >
                        {transitionLabel(status)}
                      </Button>
                    ))}
                  {availableTransitions(order.status).some(
                    (status) => status === 'rejected' || status === 'cancelled',
                  ) ? (
                    <details className={styles.moreActions}>
                      <summary>{t('orderManagement.moreActions')}</summary>
                      <div className={styles.reasonAction}>
                        <TextInput
                          id={`${order.id}-transition-reason`}
                          label={t('orderManagement.reasonForChange')}
                          value={reasons[order.id] ?? ''}
                          error={reasonErrors[order.id]}
                          maxLength={500}
                          onChange={(event) => {
                            setReasons((current) => ({
                              ...current,
                              [order.id]: event.currentTarget.value,
                            }));
                            setReasonErrors((current) => {
                              const next = { ...current };
                              delete next[order.id];
                              return next;
                            });
                          }}
                        />
                        <div className={styles.reasonButtons}>
                          {availableTransitions(order.status)
                            .filter((status) => status === 'rejected' || status === 'cancelled')
                            .map((status) => (
                              <Button
                                type="button"
                                variant="danger"
                                key={status}
                                disabled={pendingOrderId !== null}
                                onClick={() => requestTransition(order, status)}
                              >
                                {transitionLabel(status)}
                              </Button>
                            ))}
                        </div>
                      </div>
                    </details>
                  ) : null}
                </div>
              ) : null}

              {pendingOrderId === order.id ? (
                <LoadingState label={t('orderManagement.loading')} />
              ) : null}
            </article>
          ))}
        </div>
      </section>

      <ConfirmationDialog
        open={pendingConfirmation !== null}
        title={t('orderManagement.confirmTitle')}
        description={t('orderManagement.confirmDescription')}
        confirmLabel={t('orderManagement.confirmAction')}
        cancelLabel={t('orderManagement.dismiss')}
        onCancel={() => setPendingConfirmation(null)}
        onConfirm={() => {
          if (!pendingConfirmation) return;
          const pending = pendingConfirmation;
          setPendingConfirmation(null);
          void executeTransition(pending.input, pending.orderNumber);
        }}
      />
    </main>
  );
}
