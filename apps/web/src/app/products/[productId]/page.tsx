'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useParams } from 'next/navigation';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  calculateSellingEstimate,
  getLocalizedCategoryName,
  getLocalizedProductContent,
  getLocalizedSellingUnitName,
  getSellingUnitQuantityBounds,
} from '@maramaralu/domain';
import { getCatalogProduct } from '@maramaralu/supabase';
import type { CatalogProduct } from '@maramaralu/supabase';
import { formatLocaleCurrency, formatLocaleNumber } from '@maramaralu/i18n';

import { CatalogueAvailability } from '../../../components/catalogue-availability';
import {
  Button,
  ErrorState,
  LoadingState,
  QuantityStepper,
  StatusBadge,
} from '../../../components/ui';
import { addWebOrderDraftItem } from '../../../features/orders/order-draft-storage';
import { useLanguage } from '../../../i18n/language-provider';
import { createWebSupabaseBrowserClient } from '../../../lib/supabase/client';
import { VoiceGuidanceButton } from '../../../components/voice-guidance-button';
import { useShopSelection } from '../../../shop/shop-selection-provider';

export default function ProductDetailPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { locale } = useLanguage();
  const { selectedShopId } = useShopSelection();
  const params = useParams<{ productId: string }>();
  const [item, setItem] = useState<CatalogProduct | null>(null);
  const [selectedUnitId, setSelectedUnitId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [shopId, setShopId] = useState<string | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [addingToOrder, setAddingToOrder] = useState(false);
  const requestRef = useRef(0);

  const loadProduct = useCallback(async () => {
    const requestNumber = ++requestRef.current;
    setLoading(true);
    setError(null);
    try {
      if (!selectedShopId) throw new Error(t('catalog.shopNotConfigured'));
      setShopId(selectedShopId);
      const client = createWebSupabaseBrowserClient();
      const result = await getCatalogProduct(client, selectedShopId, params.productId, locale);
      if (requestNumber !== requestRef.current) return;
      setItem(result);
      if (result?.product.sellingUnits[0]) {
        setSelectedUnitId(result.product.sellingUnits[0].id);
      }
    } catch (loadError) {
      if (requestNumber === requestRef.current) {
        setError(loadError instanceof Error ? loadError.message : t('validation.generic'));
        setItem(null);
      }
    } finally {
      if (requestNumber === requestRef.current) setLoading(false);
    }
  }, [locale, params.productId, selectedShopId, t]);

  useEffect(() => {
    void loadProduct();
    return () => {
      requestRef.current += 1;
    };
  }, [loadProduct, retry]);

  const selectedUnit = item?.product.sellingUnits.find((unit) => unit.id === selectedUnitId);
  const bounds = useMemo(() => {
    if (!item || !selectedUnit) return null;
    try {
      return { bounds: getSellingUnitQuantityBounds(item.product, selectedUnit), error: null };
    } catch (boundsError) {
      return {
        bounds: null,
        error: boundsError instanceof Error ? boundsError.message : t('validation.generic'),
      };
    }
  }, [item, selectedUnit, t]);
  const quantityBounds = bounds?.bounds ?? null;
  const estimate =
    selectedUnit && quantityBounds && item?.availability !== 'out_of_stock'
      ? calculateSellingEstimate(
          Math.min(quantityBounds.maximum, Math.max(quantityBounds.minimum, quantity)),
          selectedUnit,
        )
      : null;
  const label = item ? getLocalizedProductContent(item.product, locale) : null;

  useEffect(() => {
    if (!quantityBounds) return;
    setQuantity((value) =>
      Math.min(quantityBounds.maximum, Math.max(quantityBounds.minimum, value)),
    );
  }, [quantityBounds]);

  return (
    <main className="ds-page product-detail-page">
      <p>
        <Link className="ds-home-link" href="/products">
          {t('catalog.title')}
        </Link>
      </p>
      {loading ? <LoadingState label={t('catalog.loading')} /> : null}
      {error ? (
        <ErrorState
          title={t('catalog.errorTitle')}
          message={error}
          retryLabel={t('catalog.retry')}
          onRetry={() => setRetry((value) => value + 1)}
        />
      ) : null}
      {!loading && !error && !item ? (
        <section className="ds-feedback">
          <p>{t('catalog.notFound')}</p>
        </section>
      ) : null}
      {!loading && !error && item && label ? (
        <article className="product-detail">
          <div className="product-detail__image">
            {item.product.imageUrl ? (
              <Image
                src={item.product.imageUrl}
                alt={label.name}
                fill
                sizes="(max-width: 48rem) 100vw, 40rem"
                unoptimized
              />
            ) : (
              <div role="img" aria-label={t('catalog.imageUnavailable')}>
                <span>{t('catalog.imageUnavailable')}</span>
              </div>
            )}
          </div>
          <div className="product-detail__content">
            <p className="ds-eyebrow">{t('catalog.productDetails')}</p>
            <h1>{label.name}</h1>
            <VoiceGuidanceButton
              text={`${label.name}. ${label.description ?? ''}`}
              locale={locale}
            />
            {label.description ? <p className="ds-muted">{label.description}</p> : null}
            {item.category ? (
              <StatusBadge label={getLocalizedCategoryName(item.category, locale)} />
            ) : null}
            <CatalogueAvailability
              availability={item.availability}
              labels={{
                available: t('catalog.status.available'),
                lowStock: t('catalog.status.lowStock'),
                outOfStock: t('catalog.status.outOfStock'),
                untracked: t('catalog.status.untracked'),
                unknown: t('catalog.status.unknown'),
              }}
            />
            <fieldset className="catalogue-unit-options">
              <legend>{t('catalog.chooseUnit')}</legend>
              {item.product.sellingUnits.map((unit) => (
                <button
                  type="button"
                  className="catalogue-unit-option"
                  aria-pressed={unit.id === selectedUnitId}
                  key={unit.id}
                  onClick={() => {
                    setSelectedUnitId(unit.id);
                    setQuantity(1);
                  }}
                >
                  {getLocalizedSellingUnitName(unit, locale)} ·{' '}
                  {formatLocaleCurrency(unit.pricePaise, locale)}
                </button>
              ))}
            </fieldset>
            {bounds?.error ? (
              <section className="ds-feedback" role="alert">
                <p>{bounds.error}</p>
              </section>
            ) : selectedUnit && quantityBounds && item.availability !== 'out_of_stock' ? (
              <QuantityStepper
                label={t('catalog.quantity')}
                locale={locale}
                accessibilityLabels={{
                  increase: t('accessibility.increaseQuantity'),
                  decrease: t('accessibility.decreaseQuantity'),
                }}
                value={quantity}
                min={quantityBounds.minimum}
                max={quantityBounds.maximum}
                unitLabel={getLocalizedSellingUnitName(selectedUnit, locale)}
                onValueChange={setQuantity}
              />
            ) : item.availability === 'out_of_stock' ? (
              <p className="ds-muted">{t('catalog.status.outOfStock')}</p>
            ) : null}
            <div className="product-detail__estimate" aria-live="polite">
              <span>{t('catalog.estimatedTotal')}</span>
              <strong>{estimate ? formatLocaleCurrency(estimate.totalPaise, locale) : '—'}</strong>
              {estimate ? (
                <span>
                  {formatLocaleNumber(estimate.quantityBaseUnits, locale)}{' '}
                  {t(`catalog.baseUnit.${item.product.baseUnit}`)}
                </span>
              ) : null}
            </div>
            <p className="ds-preview-notice">{t('catalog.availabilityEstimate')}</p>
            {draftError ? (
              <p className="ds-error" role="alert">
                {draftError}
              </p>
            ) : null}
            {item.availability !== 'out_of_stock' && selectedUnit && quantityBounds ? (
              <Button
                type="button"
                disabled={!shopId || addingToOrder}
                onClick={() => {
                  if (!shopId || addingToOrder) return;
                  setAddingToOrder(true);
                  setDraftError(null);
                  try {
                    addWebOrderDraftItem(shopId, {
                      productId: item.product.id,
                      sellingUnitId: selectedUnit.id,
                      sellingUnitQuantity: quantity,
                    });
                    router.push('/orders/new');
                  } catch (addError) {
                    setDraftError(
                      addError instanceof Error ? addError.message : t('validation.generic'),
                    );
                    setAddingToOrder(false);
                  }
                }}
              >
                {addingToOrder ? t('orderRequest.adding') : t('orderRequest.addToOrder')}
              </Button>
            ) : null}
            <p className="ds-muted">
              {t('catalog.minimumOrder')}:{' '}
              {formatLocaleNumber(item.product.minOrderQuantityBase ?? 1, locale)}{' '}
              {t(`catalog.baseUnit.${item.product.baseUnit}`)}
              {item.product.maxOrderQuantityBase !== undefined
                ? ` · ${t('catalog.maximumOrder')}: ${formatLocaleNumber(item.product.maxOrderQuantityBase, locale)} ${t(`catalog.baseUnit.${item.product.baseUnit}`)}`
                : ''}
            </p>
          </div>
        </article>
      ) : null}
    </main>
  );
}
