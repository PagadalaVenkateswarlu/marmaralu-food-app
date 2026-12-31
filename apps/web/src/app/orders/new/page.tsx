'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import {
  CreateOrderInputSchema,
  MoneyPaiseSchema,
  assertPickupWindowAvailable,
  calculateSellingEstimate,
  getAvailablePickupWindows,
  getLocalizedProductContent,
  getLocalizedSellingUnitName,
  getSellingUnitQuantityBounds,
  getShopDate,
} from '@maramaralu/domain';
import type { OrderDraft, PickupSchedulingSettings, PickupWindow } from '@maramaralu/domain';
import {
  createCustomerOrder,
  getCatalogPage,
  getCustomerOrderByIdempotencyKey,
  getPickupSchedulingSettings,
} from '@maramaralu/supabase';
import type { CatalogProduct } from '@maramaralu/supabase';
import { formatLocaleCurrency } from '@maramaralu/i18n';

import { Button, ErrorState, LoadingState, QuantityStepper } from '../../../components/ui';
import { useAuth } from '../../../auth/auth-provider';
import {
  clearWebOrderDraft,
  getWebOrderDraft,
  removeWebOrderDraftItem,
  updateWebOrderDraftDetails,
  updateWebOrderDraftItemQuantity,
} from '../../../features/orders/order-draft-storage';
import { useLanguage } from '../../../i18n/language-provider';
import { createWebSupabaseBrowserClient } from '../../../lib/supabase/client';

interface DraftLine {
  product: CatalogProduct | null;
  sellingUnitId: string;
  productId: string;
  quantity: number;
  error: 'unavailable' | 'quantity' | null;
}

export default function NewOrderPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { locale } = useLanguage();
  const { client: authClient, error: authError, profile, status } = useAuth();
  const [draft, setDraft] = useState<OrderDraft | null>(null);
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [schedule, setSchedule] = useState<PickupSchedulingSettings | null>(null);
  const [pickupDate, setPickupDate] = useState(getShopDate);
  const [customerNote, setCustomerNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const requestInFlight = useRef(false);

  const loadOrderReview = useCallback(async () => {
    if (status === 'loading') return;
    if (status !== 'authenticated' || !profile) {
      setLoadError(authError ?? t('validation.generic'));
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      const currentDraft = getWebOrderDraft();
      if (!currentDraft) {
        setDraft(null);
        setProducts([]);
        setSchedule(null);
        return;
      }
      if (!authClient) throw new Error('Supabase is not configured for this application.');

      const browserClient = createWebSupabaseBrowserClient();
      const productIds = [...new Set(currentDraft.items.map((item) => item.productId))];
      const [pickupSettings, catalogPage] = await Promise.all([
        getPickupSchedulingSettings(browserClient, currentDraft.shopId),
        getCatalogPage(browserClient, {
          shopId: currentDraft.shopId,
          productIds,
          locale,
          page: 1,
          pageSize: Math.min(50, productIds.length),
        }),
      ]);
      setDraft(currentDraft);
      setProducts(catalogPage.products);
      setSchedule(pickupSettings);
      setCustomerNote(currentDraft.customerNote ?? '');
      setPickupDate(currentDraft.pickupWindow?.pickupDate ?? getShopDate());
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : t('validation.generic'));
    } finally {
      setLoading(false);
    }
  }, [authClient, authError, locale, profile, status, t]);

  useEffect(() => {
    void loadOrderReview();
  }, [loadOrderReview, retry]);

  const lines = useMemo<DraftLine[]>(() => {
    if (!draft) return [];
    return draft.items.map((item) => {
      const product = products.find((candidate) => candidate.product.id === item.productId) ?? null;
      const unit = product?.product.sellingUnits.find(
        (candidate) => candidate.id === item.sellingUnitId,
      );
      if (!product || !unit || !product.product.isAvailable) {
        return {
          productId: item.productId,
          sellingUnitId: item.sellingUnitId,
          quantity: item.sellingUnitQuantity,
          product,
          error: 'unavailable',
        };
      }
      try {
        const bounds = getSellingUnitQuantityBounds(product.product, unit);
        return {
          productId: item.productId,
          sellingUnitId: item.sellingUnitId,
          quantity: item.sellingUnitQuantity,
          product,
          error:
            item.sellingUnitQuantity < bounds.minimum || item.sellingUnitQuantity > bounds.maximum
              ? 'quantity'
              : null,
        };
      } catch {
        return {
          productId: item.productId,
          sellingUnitId: item.sellingUnitId,
          quantity: item.sellingUnitQuantity,
          product,
          error: 'quantity',
        };
      }
    });
  }, [draft, products]);

  const estimatePaise = useMemo(() => {
    if (!lines.length || lines.some((line) => line.error)) return null;
    try {
      const total = lines.reduce((sum, line) => {
        const unit = line.product?.product.sellingUnits.find(
          (candidate) => candidate.id === line.sellingUnitId,
        );
        if (!unit) throw new RangeError('Selling unit is unavailable.');
        return sum + calculateSellingEstimate(line.quantity, unit).totalPaise;
      }, 0);
      return MoneyPaiseSchema.parse(total);
    } catch {
      return null;
    }
  }, [lines]);

  const availableWindows = useMemo(() => {
    if (!schedule) return [];
    try {
      return getAvailablePickupWindows(pickupDate, schedule);
    } catch {
      return [];
    }
  }, [pickupDate, schedule]);
  const selectedWindow = draft?.pickupWindow ?? null;
  const selectedWindowAvailable = Boolean(
    selectedWindow &&
    selectedWindow.pickupDate === pickupDate &&
    availableWindows.some(
      (window) =>
        window.startTime === selectedWindow.startTime && window.endTime === selectedWindow.endTime,
    ),
  );
  const canSubmit = Boolean(
    draft &&
    profile &&
    schedule &&
    selectedWindowAvailable &&
    estimatePaise !== null &&
    !lines.some((line) => line.error) &&
    !submitting,
  );

  function persistDetails(window: PickupWindow | null, note = customerNote) {
    if (!draft) return null;
    const updatedDraft = updateWebOrderDraftDetails(draft, {
      pickupWindow: window,
      customerNote: note,
    });
    setDraft(updatedDraft);
    return updatedDraft;
  }

  function updateQuantity(line: DraftLine, quantity: number) {
    if (!draft) return;
    try {
      setDraft(
        updateWebOrderDraftItemQuantity(draft, line.productId, line.sellingUnitId, quantity),
      );
      setSubmitError(null);
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : t('validation.generic'));
    }
  }

  function removeLine(line: DraftLine) {
    if (!draft) return;
    try {
      setDraft(removeWebOrderDraftItem(draft, line.productId, line.sellingUnitId));
      setSubmitError(null);
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : t('validation.generic'));
    }
  }

  async function submitOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit || !draft || !profile || !schedule || requestInFlight.current) return;
    requestInFlight.current = true;
    setSubmitting(true);
    setSubmitError(null);
    try {
      if (!selectedWindow) throw new Error(t('orderRequest.chooseWindow'));
      const pickupWindow = assertPickupWindowAvailable(selectedWindow, schedule);
      const persistedDraft = persistDetails(pickupWindow);
      if (!persistedDraft) throw new Error(t('orderRequest.empty'));
      const input = CreateOrderInputSchema.parse({
        shopId: persistedDraft.shopId,
        items: persistedDraft.items,
        pickupWindow,
        ...(customerNote.trim() ? { customerNote: customerNote.trim() } : {}),
        idempotencyKey: persistedDraft.idempotencyKey,
      });
      const order = await createCustomerOrder(createWebSupabaseBrowserClient(), input);
      clearWebOrderDraft();
      router.replace(`/orders/${order.id}`);
    } catch (error) {
      const requestError =
        error instanceof Error ? error.message : t('orderRequest.submissionError');
      if (draft) {
        try {
          const existingOrder = await getCustomerOrderByIdempotencyKey(
            createWebSupabaseBrowserClient(),
            draft.shopId,
            draft.idempotencyKey,
          );
          if (existingOrder) {
            router.replace(`/orders/${existingOrder.id}`);
            return;
          }
        } catch (lookupError) {
          const lookupMessage =
            lookupError instanceof Error ? lookupError.message : t('validation.generic');
          setSubmitError(`${requestError} ${lookupMessage}`);
          return;
        }
      }
      setSubmitError(requestError);
    } finally {
      requestInFlight.current = false;
      setSubmitting(false);
    }
  }

  return (
    <main className="ds-page order-page">
      <p>
        <Link className="ds-home-link" href="/products">
          {t('catalog.title')}
        </Link>
      </p>
      <header className="ds-page-header">
        <h1>{t('orderRequest.title')}</h1>
      </header>
      {loading ? <LoadingState label={t('orderRequest.loading')} /> : null}
      {loadError ? (
        <ErrorState
          title={t('catalog.errorTitle')}
          message={loadError}
          retryLabel={t('catalog.retry')}
          onRetry={() => setRetry((value) => value + 1)}
        />
      ) : null}
      {!loading && !loadError && !draft ? (
        <section className="ds-feedback ds-stack">
          <h2>{t('orderRequest.empty')}</h2>
          <p>{t('orderRequest.emptyHelp')}</p>
          <Link className="ds-button ds-button--primary ds-button--large" href="/products">
            {t('orderRequest.browseProducts')}
          </Link>
        </section>
      ) : null}
      {!loading && !loadError && draft ? (
        <>
          <section className="ds-section ds-stack">
            <h2>{t('fields.phoneNumber')}</h2>
            <p className="order-customer">
              <strong>{profile?.fullName ?? ''}</strong>
              <span>{profile?.phoneNumber ?? ''}</span>
            </p>
            {lines.map((line) => {
              const product = line.product?.product;
              const unit = product?.sellingUnits.find(
                (candidate) => candidate.id === line.sellingUnitId,
              );
              const productLabel = product ? getLocalizedProductContent(product, locale) : null;
              const unitLabel = unit ? getLocalizedSellingUnitName(unit, locale) : '';
              let bounds = { minimum: 1, maximum: 1 };
              if (product && unit) {
                try {
                  bounds = getSellingUnitQuantityBounds(product, unit);
                } catch {
                  bounds = { minimum: 1, maximum: 1 };
                }
              }
              return (
                <article className="order-item" key={`${line.productId}:${line.sellingUnitId}`}>
                  {product?.imageUrl ? (
                    <Image src={product.imageUrl} alt="" width={96} height={96} unoptimized />
                  ) : (
                    <div className="order-item__placeholder" aria-hidden="true">
                      {productLabel?.name.slice(0, 1) ?? '?'}
                    </div>
                  )}
                  <div className="order-item__content">
                    <h3>{productLabel?.name ?? t('catalog.notFound')}</h3>
                    <p className="ds-muted">{unitLabel}</p>
                    {line.error ? (
                      <p className="ds-error" role="alert">
                        {t(
                          line.error === 'unavailable'
                            ? 'orderRequest.unavailableProduct'
                            : 'orderRequest.invalidQuantity',
                        )}
                      </p>
                    ) : unit ? (
                      <p>{formatLocaleCurrency(unit.pricePaise, locale)}</p>
                    ) : null}
                    {product && unit && line.error !== 'unavailable' ? (
                      <QuantityStepper
                        label={t('catalog.quantity')}
                        locale={locale}
                        accessibilityLabels={{
                          increase: t('accessibility.increaseQuantity'),
                          decrease: t('accessibility.decreaseQuantity'),
                        }}
                        value={line.quantity}
                        min={bounds.minimum}
                        max={bounds.maximum}
                        disabled={submitting}
                        unitLabel={unitLabel}
                        onValueChange={(quantity) => updateQuantity(line, quantity)}
                      />
                    ) : null}
                    <Button
                      type="button"
                      variant="secondary"
                      buttonSize="small"
                      disabled={submitting}
                      onClick={() => removeLine(line)}
                    >
                      {t('orderRequest.removeItem')}
                    </Button>
                  </div>
                </article>
              );
            })}
            <div className="order-total" aria-live="polite">
              <span>{t('orderRequest.estimatedTotal')}</span>
              <strong>
                {estimatePaise === null ? '—' : formatLocaleCurrency(estimatePaise, locale)}
              </strong>
              <p className="ds-muted">
                {estimatePaise === null
                  ? t('orderRequest.estimateUnavailable')
                  : t('catalog.availabilityEstimate')}
              </p>
            </div>
          </section>

          <form className="ds-section ds-stack" onSubmit={(event) => void submitOrder(event)}>
            <h2>{t('orderRequest.pickupDetails')}</h2>
            {!schedule ? (
              <p className="ds-error" role="alert">
                {t('orderRequest.schedulingUnavailable')}
              </p>
            ) : null}
            <div className="ds-field">
              <label className="ds-label" htmlFor="order-pickup-date">
                {t('orderRequest.pickupDate')}
              </label>
              <input
                className="ds-input"
                id="order-pickup-date"
                type="date"
                min={getShopDate()}
                disabled={submitting}
                required
                value={pickupDate}
                onChange={(event) => {
                  setPickupDate(event.target.value);
                  persistDetails(null);
                  setSubmitError(null);
                }}
              />
            </div>
            <fieldset className="ds-field order-window-fieldset">
              <legend className="ds-label">{t('orderRequest.pickupWindow')}</legend>
              {availableWindows.length ? (
                <div className="ds-row">
                  {availableWindows.map((window) => {
                    const selected =
                      selectedWindow?.pickupDate === window.pickupDate &&
                      selectedWindow.startTime === window.startTime &&
                      selectedWindow.endTime === window.endTime;
                    return (
                      <button
                        aria-pressed={selected}
                        className="order-window"
                        key={`${window.startTime}-${window.endTime}`}
                        onClick={() => {
                          persistDetails(window);
                          setSubmitError(null);
                        }}
                        type="button"
                        disabled={submitting}
                      >
                        {window.startTime}–{window.endTime}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="ds-muted">{t('orderRequest.noWindows')}</p>
              )}
            </fieldset>
            <div className="ds-field">
              <label className="ds-label" htmlFor="order-customer-note">
                {t('orderRequest.customerNote')}
              </label>
              <textarea
                className="ds-input order-note"
                id="order-customer-note"
                maxLength={1000}
                disabled={submitting}
                value={customerNote}
                aria-describedby="order-customer-note-help"
                onChange={(event) => setCustomerNote(event.target.value)}
              />
              <p className="ds-help" id="order-customer-note-help">
                {t('orderRequest.customerNoteOptional')}
              </p>
            </div>
            {submitError ? (
              <p className="ds-error" role="alert">
                {submitError}
              </p>
            ) : null}
            <Button type="submit" disabled={!canSubmit}>
              {submitting ? t('orderRequest.submitting') : t('orderRequest.submit')}
            </Button>
          </form>
        </>
      ) : null}
    </main>
  );
}
