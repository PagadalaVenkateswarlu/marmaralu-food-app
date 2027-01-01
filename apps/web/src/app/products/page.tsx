'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  getLocalizedCategoryName,
  getLocalizedProductContent,
  getLocalizedSellingUnitName,
} from '@maramaralu/domain';
import { getCatalogCategories, getCatalogPage } from '@maramaralu/supabase';
import type { CatalogPage as CatalogPageData } from '@maramaralu/supabase';
import { formatLocaleCurrency } from '@maramaralu/i18n';

import { CatalogueAvailability } from '../../components/catalogue-availability';
import {
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  ProductCard,
  TextInput,
} from '../../components/ui';
import { useLanguage } from '../../i18n/language-provider';
import { createWebSupabaseBrowserClient } from '../../lib/supabase/client';
import { useShopSelection } from '../../shop/shop-selection-provider';
import type { ProductCategory } from '@maramaralu/domain';

export default function ProductsPage() {
  const { t } = useTranslation();
  const { locale } = useLanguage();
  const {
    shops,
    selectedShopId,
    isLoading: storesLoading,
    error: storesError,
    selectShop,
  } = useShopSelection();
  const [shopId, setShopId] = useState<string | null>(null);
  const [clientReady, setClientReady] = useState(false);
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [catalog, setCatalog] = useState<CatalogPageData | null>(null);
  const [categoryId, setCategoryId] = useState('');
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const requestRef = useRef(0);

  useEffect(() => {
    try {
      createWebSupabaseBrowserClient();
      setShopId(selectedShopId);
      setClientReady(!storesLoading);
      setError(
        storesError ??
          (!selectedShopId && !storesLoading ? t('catalog.shopNotConfigured') : null),
      );
    } catch (initError) {
      setError(initError instanceof Error ? initError.message : t('validation.generic'));
      setClientReady(true);
    }
  }, [selectedShopId, storesError, storesLoading, t]);

  useEffect(() => {
    if (!shopId) return;
    let active = true;
    const client = createWebSupabaseBrowserClient();
    void getCatalogCategories(client, shopId)
      .then((result) => {
        if (active) setCategories(result);
      })
      .catch((loadError: unknown) => {
        if (active)
          setError(loadError instanceof Error ? loadError.message : t('validation.generic'));
      });
    return () => {
      active = false;
    };
  }, [shopId, retry, t]);

  const loadProducts = useCallback(async () => {
    if (!shopId) return;
    const requestNumber = ++requestRef.current;
    setLoading(true);
    setError(null);
    try {
      const client = createWebSupabaseBrowserClient();
      const result = await getCatalogPage(client, {
        shopId,
        locale,
        ...(appliedSearch ? { search: appliedSearch } : {}),
        ...(categoryId ? { categoryId } : {}),
        page,
        pageSize: 18,
      });
      if (requestNumber === requestRef.current) setCatalog(result);
    } catch (loadError) {
      if (requestNumber === requestRef.current) {
        setError(loadError instanceof Error ? loadError.message : t('validation.generic'));
        setCatalog(null);
      }
    } finally {
      if (requestNumber === requestRef.current) setLoading(false);
    }
  }, [appliedSearch, categoryId, locale, page, shopId, t]);

  useEffect(() => {
    void loadProducts();
    return () => {
      requestRef.current += 1;
    };
  }, [loadProducts, retry]);

  return (
    <main className="ds-page catalogue-page">
      <header className="ds-page-header">
        <p className="ds-eyebrow">{t('app.welcome')}</p>
        <h1>{t('catalog.title')}</h1>
        {shops.length > 1 ? (
          <label className="shop-selector">
            <span>{t('tenant.shopLabel')}</span>
            <select
              aria-label={t('tenant.chooseShop')}
              value={selectedShopId ?? ''}
              onChange={(event) => {
                selectShop(event.currentTarget.value);
                setPage(1);
              }}
            >
              {!selectedShopId ? <option value="">{t('tenant.chooseShop')}</option> : null}
              {shops.map((shop) => (
                <option key={shop.id} value={shop.id}>
                  {shop.city ? `${shop.name} · ${shop.city}` : shop.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <Button
          variant="secondary"
          disabled={loading}
          onClick={() => setRetry((value) => value + 1)}
        >
          {t('catalog.refresh')}
        </Button>
      </header>

      <form
        className="catalogue-controls"
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          setPage(1);
          setAppliedSearch(search.trim());
        }}
      >
        <TextInput
          id="catalog-search"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.currentTarget.value)}
          label={t('catalog.search')}
          helperText={t('catalog.searchHelp')}
        />
        <Button type="submit">{t('catalog.search')}</Button>
      </form>

      <nav className="catalogue-categories" aria-label={t('catalog.allCategories')}>
        <button
          type="button"
          className="catalogue-category"
          aria-pressed={!categoryId}
          onClick={() => {
            setCategoryId('');
            setPage(1);
          }}
        >
          {t('catalog.allCategories')}
        </button>
        {categories.map((category) => (
          <button
            type="button"
            className="catalogue-category"
            key={category.id}
            aria-pressed={category.id === categoryId}
            onClick={() => {
              setCategoryId(category.id);
              setPage(1);
            }}
          >
            {getLocalizedCategoryName(category, locale)}
          </button>
        ))}
      </nav>

      {!clientReady || loading ? <LoadingState label={t('catalog.loading')} /> : null}
      {error ? (
        <ErrorState
          title={t('catalog.errorTitle')}
          message={error}
          retryLabel={t('catalog.retry')}
          onRetry={() => setRetry((value) => value + 1)}
        />
      ) : null}
      {!loading && !error && catalog?.products.length === 0 ? (
        <EmptyState title={t('catalog.noProducts')} description={t('catalog.noProductsHelp')} />
      ) : null}

      {!loading && !error && catalog?.products.length ? (
        <>
          <div className="catalogue-grid" aria-live="polite">
            {catalog.products.map(({ product, category, availability }) => {
              const label = getLocalizedProductContent(product, locale);
              const lowestUnit = product.sellingUnits.reduce((lowest, unit) =>
                unit.pricePaise < lowest.pricePaise ? unit : lowest,
              );
              return (
                <Link
                  className="catalogue-product-link"
                  href={`/products/${product.id}`}
                  key={product.id}
                  aria-label={`${t('catalog.viewProduct')}: ${label.name}`}
                >
                  <ProductCard
                    name={label.name}
                    description={label.description}
                    image={
                      product.imageUrl ? { src: product.imageUrl, alt: label.name } : undefined
                    }
                    imagePlaceholderAlt={t('catalog.imageUnavailable')}
                    imagePlaceholderCaption={t('catalog.imageUnavailable')}
                    priceLabel={`${getLocalizedSellingUnitName(lowestUnit, locale)} · ${formatLocaleCurrency(lowestUnit.pricePaise, locale)}`}
                    status={
                      <div className="catalogue-card-meta">
                        {category ? (
                          <span className="catalogue-category-label">
                            {getLocalizedCategoryName(category, locale)}
                          </span>
                        ) : null}
                        <CatalogueAvailability
                          availability={availability}
                          labels={{
                            available: t('catalog.status.available'),
                            lowStock: t('catalog.status.lowStock'),
                            outOfStock: t('catalog.status.outOfStock'),
                            untracked: t('catalog.status.untracked'),
                            unknown: t('catalog.status.unknown'),
                          }}
                        />
                      </div>
                    }
                  />
                </Link>
              );
            })}
          </div>
          <nav className="catalogue-pagination" aria-label={t('accessibility.navigation')}>
            <Button
              variant="secondary"
              disabled={page <= 1 || loading}
              onClick={() => setPage((value) => Math.max(1, value - 1))}
            >
              {t('catalog.previousPage')}
            </Button>
            <span>
              {t('catalog.page')} {page}
            </span>
            <Button
              variant="secondary"
              disabled={!catalog.hasMore || loading}
              onClick={() => setPage((value) => value + 1)}
            >
              {t('catalog.nextPage')}
            </Button>
          </nav>
        </>
      ) : null}
    </main>
  );
}
