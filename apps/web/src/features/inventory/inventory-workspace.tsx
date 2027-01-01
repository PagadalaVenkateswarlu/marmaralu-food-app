'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { getLocalizedProductContent } from '@maramaralu/domain';
import type { ProductCategory, StockMovementReason } from '@maramaralu/domain';
import {
  archiveCatalogProduct,
  getInventoryAccess,
  getInventoryMovements,
  getInventorySnapshot,
  recordInventoryMovement,
} from '@maramaralu/supabase';
import type {
  InventoryAccess,
  InventoryMovementEntry,
  InventoryProduct,
} from '@maramaralu/supabase';
import {
  DEFAULT_LOCALE,
  formatLocaleCurrency,
  formatLocaleDateTime,
  formatLocaleNumber,
  isSupportedLocale,
} from '@maramaralu/i18n';
import type { LocaleCode } from '@maramaralu/i18n';

import { useAuth } from '../../auth/auth-provider';
import { useScopedShopSelection } from '../../shop/shop-selection-provider';
import {
  Button,
  ConfirmationDialog,
  EmptyState,
  ErrorState,
  LoadingState,
  TextInput,
} from '../../components/ui';
import { CatalogProductEditor } from './catalog-product-editor';
import styles from './inventory.module.css';

type InventoryTranslationKey =
  | 'inventory.purchase'
  | 'inventory.orderReservation'
  | 'inventory.orderRelease'
  | 'inventory.sale'
  | 'inventory.adjustment'
  | 'inventory.waste'
  | 'inventory.damage'
  | 'inventory.correction'
  | 'inventory.return'
  | 'catalog.baseUnit.gram'
  | 'catalog.baseUnit.piece';
type InventoryTranslate = (key: InventoryTranslationKey) => unknown;

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Inventory request failed.';
}

function getReasonLabel(reason: StockMovementReason, translate: InventoryTranslate): string {
  switch (reason) {
    case 'purchase':
      return String(translate('inventory.purchase'));
    case 'order_reservation':
      return String(translate('inventory.orderReservation'));
    case 'order_release':
      return String(translate('inventory.orderRelease'));
    case 'sale':
      return String(translate('inventory.sale'));
    case 'adjustment':
      return String(translate('inventory.adjustment'));
    case 'waste':
      return String(translate('inventory.waste'));
    case 'damage':
      return String(translate('inventory.damage'));
    case 'correction':
      return String(translate('inventory.correction'));
    case 'return':
      return String(translate('inventory.return'));
  }
}

function quantityLabel(
  amount: number,
  baseUnit: 'gram' | 'piece',
  locale: LocaleCode,
  translate: InventoryTranslate,
): string {
  const unitName =
    baseUnit === 'gram' ? translate('catalog.baseUnit.gram') : translate('catalog.baseUnit.piece');
  return `${formatLocaleNumber(amount, locale)} ${unitName}`;
}

export function InventoryWorkspace() {
  const { t, i18n } = useTranslation();
  const { client, memberships, status: authStatus } = useAuth();
  const { selectedShopId } = useScopedShopSelection(
    memberships.map((membership) => membership.shopId),
  );
  const locale = isSupportedLocale(i18n.resolvedLanguage) ? i18n.resolvedLanguage : DEFAULT_LOCALE;
  const [shopId, setShopId] = useState<string | null>(null);
  const [configurationError, setConfigurationError] = useState<string | null>(null);
  const [access, setAccess] = useState<InventoryAccess | null>(null);
  const [products, setProducts] = useState<InventoryProduct[]>([]);
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [movements, setMovements] = useState<InventoryMovementEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadCounter, setReloadCounter] = useState(0);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [creatingProduct, setCreatingProduct] = useState(false);
  const [productToArchive, setProductToArchive] = useState<InventoryProduct | null>(null);
  const [archiveError, setArchiveError] = useState<string | null>(null);
  const [operationError, setOperationError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSavingMovement, setIsSavingMovement] = useState(false);
  const [movementKey, setMovementKey] = useState<string | null>(null);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [selectedUnitId, setSelectedUnitId] = useState('');
  const [movementReason, setMovementReason] = useState<
    'adjustment' | 'waste' | 'damage' | 'correction'
  >('adjustment');
  const [movementDirection, setMovementDirection] = useState<'in' | 'out'>('in');
  const [movementQuantity, setMovementQuantity] = useState('');
  const [movementNote, setMovementNote] = useState('');

  const configureShop = useCallback(() => {
    if (!selectedShopId) {
      setConfigurationError(t('inventory.shopNotConfigured'));
      setIsLoading(false);
      return;
    }
    setShopId(selectedShopId);
    setConfigurationError(null);
  }, [selectedShopId, t]);

  useEffect(() => {
    configureShop();
  }, [configureShop]);

  const loadInventory = useCallback(async () => {
    if (!client || !shopId) return;
    setIsLoading(true);
    setLoadError(null);
    setOperationError(null);
    try {
      const nextAccess = await getInventoryAccess(client, shopId);
      setAccess(nextAccess);
      if (!nextAccess.canViewInventory) {
        setProducts([]);
        setCategories([]);
        setMovements([]);
        return;
      }
      const [snapshot, history] = await Promise.all([
        getInventorySnapshot(client, shopId),
        getInventoryMovements(client, shopId),
      ]);
      setProducts(snapshot.products);
      setCategories(snapshot.categories);
      setMovements(history);
    } catch (loadIssue) {
      setLoadError(errorMessage(loadIssue));
    } finally {
      setIsLoading(false);
    }
  }, [client, shopId]);

  useEffect(() => {
    if (client && shopId) void loadInventory();
  }, [client, shopId, reloadCounter, loadInventory]);

  const lowStockProducts = useMemo(
    () =>
      products.filter(
        ({ product, balance }) =>
          product.stockTracked &&
          balance !== null &&
          balance.availableToSell < product.lowStockThresholdBase,
      ),
    [products],
  );

  const filteredProducts = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase();
    return products.filter(({ product, category, balance }) => {
      if (categoryFilter && product.categoryId !== categoryFilter) return false;
      if (
        lowStockOnly &&
        (!product.stockTracked ||
          balance === null ||
          balance.availableToSell >= product.lowStockThresholdBase)
      ) {
        return false;
      }
      if (!normalizedSearch) return true;
      const localized = getLocalizedProductContent(product, locale);
      return [localized.name, localized.description, category?.name]
        .filter(Boolean)
        .some((value) => value?.toLocaleLowerCase().includes(normalizedSearch));
    });
  }, [categoryFilter, locale, lowStockOnly, products, search]);

  const trackableProducts = useMemo(
    () => products.filter(({ product }) => product.stockTracked && product.sellingUnits.length > 0),
    [products],
  );

  useEffect(() => {
    const selectedProduct = trackableProducts.find(
      ({ product }) => product.id === selectedProductId,
    );
    if (!selectedProduct) {
      const nextProduct = trackableProducts[0]?.product;
      setSelectedProductId(nextProduct?.id ?? '');
      setSelectedUnitId(nextProduct?.sellingUnits[0]?.id ?? '');
      setMovementKey(null);
      return;
    }
    if (!selectedProduct.product.sellingUnits.some((unit) => unit.id === selectedUnitId)) {
      setSelectedUnitId(selectedProduct.product.sellingUnits[0]?.id ?? '');
      setMovementKey(null);
    }
  }, [selectedProductId, selectedUnitId, trackableProducts]);

  const selectedProduct = trackableProducts.find(({ product }) => product.id === selectedProductId);
  const selectedUnit = selectedProduct?.product.sellingUnits.find(
    (unit) => unit.id === selectedUnitId,
  );

  function resetMovementKey() {
    setMovementKey(null);
    setOperationError(null);
    setSuccessMessage(null);
  }

  async function submitMovement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!client || !shopId || !selectedProduct || !selectedUnit || isSavingMovement) return;
    setIsSavingMovement(true);
    setOperationError(null);
    setSuccessMessage(null);
    const idempotencyKey = movementKey ?? crypto.randomUUID();
    setMovementKey(idempotencyKey);
    try {
      const quantity = Number(movementQuantity);
      const direction =
        movementReason === 'waste' || movementReason === 'damage' ? 'out' : movementDirection;
      await recordInventoryMovement(client, {
        shopId,
        productId: selectedProduct.product.id,
        sellingUnitId: selectedUnit.id,
        quantity,
        direction,
        reason: movementReason,
        note: movementNote,
        idempotencyKey,
      });
      setSuccessMessage(t('inventory.movementSaved'));
      setMovementKey(null);
      setMovementQuantity('');
      setMovementNote('');
      setReloadCounter((current) => current + 1);
    } catch (operationIssue) {
      setOperationError(errorMessage(operationIssue));
    } finally {
      setIsSavingMovement(false);
    }
  }

  async function confirmArchive() {
    if (!client || !shopId || !productToArchive) return;
    setArchiveError(null);
    try {
      await archiveCatalogProduct(client, shopId, productToArchive.product.id);
      setSuccessMessage(t('inventory.archiveConfirmed'));
      setProductToArchive(null);
      setReloadCounter((current) => current + 1);
    } catch (archiveIssue) {
      setArchiveError(errorMessage(archiveIssue));
      setProductToArchive(null);
    }
  }

  if (configurationError) {
    return (
      <main className="ds-page">
        <ErrorState
          title={t('inventory.errorTitle')}
          message={configurationError}
          retryLabel={t('inventory.retry')}
          onRetry={configureShop}
        />
      </main>
    );
  }

  if (authStatus === 'loading' || isLoading) {
    return (
      <main className="ds-page">
        <LoadingState label={t('inventory.loading')} />
      </main>
    );
  }

  if (!client || loadError) {
    return (
      <main className="ds-page">
        <ErrorState
          title={t('inventory.errorTitle')}
          message={loadError ?? t('validation.generic')}
          retryLabel={t('inventory.retry')}
          onRetry={() => setReloadCounter((current) => current + 1)}
        />
      </main>
    );
  }

  if (access && !access.canViewInventory) {
    return (
      <main className="ds-page">
        <ErrorState
          title={t('inventory.accessDenied')}
          message={t('inventory.accessDenied')}
          retryLabel={t('inventory.retry')}
          onRetry={() => setReloadCounter((current) => current + 1)}
        />
      </main>
    );
  }

  const editingProduct = products.find(({ product }) => product.id === editingProductId);
  const currentDirection =
    movementReason === 'waste' || movementReason === 'damage' ? 'out' : movementDirection;

  return (
    <main className={`ds-page ${styles.workspace}`}>
      <header className={styles.toolbar}>
        <div>
          <h1>{t('inventory.title')}</h1>
          <p className="ds-intro">{t('inventory.description')}</p>
        </div>
        <Button
          type="button"
          variant="secondary"
          disabled={isLoading}
          onClick={() => setReloadCounter((current) => current + 1)}
        >
          {t('inventory.refresh')}
        </Button>
      </header>

      {successMessage ? (
        <p role="status" aria-live="polite">
          {successMessage}
        </p>
      ) : null}
      {archiveError ? (
        <p className="ds-error" role="alert">
          {archiveError}
        </p>
      ) : null}

      {access?.canManageInventory && trackableProducts.length > 0 ? (
        <section className="ds-section ds-stack" aria-labelledby="inventory-movement-title">
          <h2 id="inventory-movement-title">{t('inventory.stockMovement')}</h2>
          <form className="ds-stack" onSubmit={(event) => void submitMovement(event)}>
            <div className={styles.formGrid}>
              <div className={styles.selectField}>
                <label className="ds-label" htmlFor="inventory-movement-product">
                  {t('inventory.chooseProduct')}
                </label>
                <select
                  id="inventory-movement-product"
                  className="ds-input"
                  value={selectedProductId}
                  onChange={(event) => {
                    setSelectedProductId(event.currentTarget.value);
                    resetMovementKey();
                  }}
                  required
                >
                  {trackableProducts.map(({ product }) => (
                    <option key={product.id} value={product.id}>
                      {getLocalizedProductContent(product, locale).name}
                    </option>
                  ))}
                </select>
              </div>
              <div className={styles.selectField}>
                <label className="ds-label" htmlFor="inventory-movement-unit">
                  {t('inventory.chooseUnit')}
                </label>
                <select
                  id="inventory-movement-unit"
                  className="ds-input"
                  value={selectedUnitId}
                  onChange={(event) => {
                    setSelectedUnitId(event.currentTarget.value);
                    resetMovementKey();
                  }}
                  required
                >
                  {(selectedProduct?.product.sellingUnits ?? []).map((unit) => (
                    <option key={unit.id} value={unit.id}>
                      {unit.name} · {formatLocaleNumber(unit.baseQuantityPerUnit, locale)}{' '}
                      {unit.baseUnit === 'gram'
                        ? t('catalog.baseUnit.gram')
                        : t('catalog.baseUnit.piece')}
                    </option>
                  ))}
                </select>
              </div>
              <TextInput
                id="inventory-movement-quantity"
                label={t('inventory.quantity')}
                type="number"
                min="0.000001"
                step="any"
                value={movementQuantity}
                onChange={(event) => {
                  setMovementQuantity(event.currentTarget.value);
                  resetMovementKey();
                }}
                required
              />
              <div className={styles.selectField}>
                <label className="ds-label" htmlFor="inventory-movement-reason">
                  {t('inventory.reason')}
                </label>
                <select
                  id="inventory-movement-reason"
                  className="ds-input"
                  value={movementReason}
                  onChange={(event) => {
                    const value = event.currentTarget.value;
                    if (
                      value !== 'adjustment' &&
                      value !== 'waste' &&
                      value !== 'damage' &&
                      value !== 'correction'
                    ) {
                      return;
                    }
                    setMovementReason(value);
                    const nextReason = value;
                    if (nextReason === 'waste' || nextReason === 'damage') {
                      setMovementDirection('out');
                    }
                    resetMovementKey();
                  }}
                >
                  {(['adjustment', 'waste', 'damage', 'correction'] as const).map(
                    (reason) => (
                      <option key={reason} value={reason}>
                        {t(`inventory.${reason}`)}
                      </option>
                    ),
                  )}
                </select>
              </div>
              <div className={styles.selectField}>
                <label className="ds-label" htmlFor="inventory-movement-direction">
                  {t('inventory.direction')}
                </label>
                <select
                  id="inventory-movement-direction"
                  className="ds-input"
                  value={currentDirection}
                  disabled={movementReason === 'waste' || movementReason === 'damage'}
                  onChange={(event) => {
                    setMovementDirection(event.currentTarget.value === 'out' ? 'out' : 'in');
                    resetMovementKey();
                  }}
                >
                  <option value="in">{t('inventory.stockIn')}</option>
                  <option value="out">{t('inventory.stockOut')}</option>
                </select>
              </div>
            </div>
            <div className={styles.selectField}>
              <label className="ds-label" htmlFor="inventory-movement-note">
                {t('inventory.note')}
              </label>
              <textarea
                id="inventory-movement-note"
                className={styles.textArea}
                maxLength={500}
                value={movementNote}
                onChange={(event) => {
                  setMovementNote(event.currentTarget.value);
                  resetMovementKey();
                }}
              />
            </div>
            {operationError ? (
              <p className="ds-error" role="alert">
                {operationError}
              </p>
            ) : null}
            <div>
              <Button type="submit" disabled={isSavingMovement || !selectedUnit}>
                {isSavingMovement ? t('inventory.savingMovement') : t('inventory.recordMovement')}
              </Button>
            </div>
          </form>
        </section>
      ) : null}

      {creatingProduct || editingProduct ? (
        <CatalogProductEditor
          key={editingProduct?.product.id ?? 'new'}
          client={client}
          shopId={shopId ?? ''}
          categories={categories}
          {...(editingProduct ? { product: editingProduct } : {})}
          onSaved={() => {
            setCreatingProduct(false);
            setEditingProductId(null);
            setSuccessMessage(t('inventory.productSaved'));
            setReloadCounter((current) => current + 1);
          }}
          onCancel={() => {
            setCreatingProduct(false);
            setEditingProductId(null);
          }}
        />
      ) : null}

      <section className="ds-section ds-stack" aria-labelledby="inventory-products-title">
        <div className={styles.sectionHeading}>
          <h2 id="inventory-products-title">{t('catalog.title')}</h2>
          {access?.isOwner ? (
            <Button
              type="button"
              onClick={() => {
                setEditingProductId(null);
                setCreatingProduct(true);
              }}
            >
              {t('inventory.newProduct')}
            </Button>
          ) : null}
        </div>
        {lowStockProducts.length > 0 ? (
          <p className={styles.alert} role="status">
            {t('inventory.lowStockAlerts')}: {formatLocaleNumber(lowStockProducts.length, locale)}
          </p>
        ) : null}
        <div className={styles.filters}>
          <div className={styles.filterField}>
            <TextInput
              id="inventory-search"
              label={t('inventory.search')}
              helperText={t('inventory.searchHelp')}
              type="search"
              value={search}
              onChange={(event) => setSearch(event.currentTarget.value)}
            />
          </div>
          <div className={`${styles.selectField} ${styles.filterField}`}>
            <label className="ds-label" htmlFor="inventory-category-filter">
              {t('inventory.category')}
            </label>
            <select
              id="inventory-category-filter"
              className="ds-input"
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.currentTarget.value)}
            >
              <option value="">{t('inventory.allCategories')}</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>
          <label className={styles.checkbox}>
            <input
              type="checkbox"
              checked={lowStockOnly}
              onChange={(event) => setLowStockOnly(event.currentTarget.checked)}
            />
            {t('inventory.lowStockOnly')}
          </label>
        </div>

        {filteredProducts.length === 0 ? (
          <EmptyState title={t('inventory.noProducts')} description={t('catalog.noProductsHelp')} />
        ) : (
          <div className={styles.products}>
            {filteredProducts.map(({ product, category, balance }) => {
              const localized = getLocalizedProductContent(product, locale);
              const isLow =
                product.stockTracked &&
                balance !== null &&
                balance.availableToSell < product.lowStockThresholdBase;
              return (
                <article className={styles.productCard} key={product.id}>
                  <div className={styles.cardHeading}>
                    <div>
                      <h3 className={styles.productTitle}>{localized.name}</h3>
                      <p className="ds-muted">{category?.name ?? ''}</p>
                    </div>
                    <span className={styles.status}>
                      {product.isAvailable
                        ? isLow
                          ? t('inventory.lowStock')
                          : t('inventory.active')
                        : t('inventory.archived')}
                    </span>
                  </div>
                  {localized.description ? <p>{localized.description}</p> : null}
                  <dl className={styles.stats}>
                    <div>
                      <dt>{t('inventory.onHand')}</dt>
                      <dd>
                        {!product.stockTracked
                          ? t('inventory.notTracked')
                          : balance
                            ? quantityLabel(balance.onHandQuantity, product.baseUnit, locale, t)
                            : t('inventory.notRecorded')}
                      </dd>
                    </div>
                    <div>
                      <dt>{t('inventory.reserved')}</dt>
                      <dd>
                        {!product.stockTracked
                          ? t('inventory.notTracked')
                          : balance
                            ? quantityLabel(balance.reservedQuantity, product.baseUnit, locale, t)
                            : t('inventory.notRecorded')}
                      </dd>
                    </div>
                    <div>
                      <dt>{t('inventory.available')}</dt>
                      <dd>
                        {!product.stockTracked
                          ? t('inventory.notTracked')
                          : balance
                            ? quantityLabel(balance.availableToSell, product.baseUnit, locale, t)
                            : t('inventory.notRecorded')}
                      </dd>
                    </div>
                    <div>
                      <dt>{t('inventory.lowStockThreshold')}</dt>
                      <dd>
                        {quantityLabel(product.lowStockThresholdBase, product.baseUnit, locale, t)}
                      </dd>
                    </div>
                  </dl>
                  {product.sellingUnits.length > 0 ? (
                    <ul>
                      {product.sellingUnits.map((unit) => (
                        <li key={unit.id}>
                          {unit.name} · {formatLocaleNumber(unit.baseQuantityPerUnit, locale)}{' '}
                          {unit.baseUnit === 'gram'
                            ? t('catalog.baseUnit.gram')
                            : t('catalog.baseUnit.piece')}{' '}
                          · {formatLocaleCurrency(unit.pricePaise, locale)}
                          {!unit.isActive ? ` · ${t('inventory.archived')}` : ''}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="ds-muted">{t('inventory.sellingUnits')}: 0</p>
                  )}
                  {access?.isOwner ? (
                    <div className="ds-row">
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => {
                          setCreatingProduct(false);
                          setEditingProductId(product.id);
                        }}
                      >
                        {t('inventory.editProduct')}
                      </Button>
                      {product.isAvailable ? (
                        <Button
                          type="button"
                          variant="danger"
                          onClick={() =>
                            setProductToArchive({
                              shopId: shopId ?? '',
                              product,
                              category,
                              balance,
                            })
                          }
                        >
                          {t('inventory.archiveProduct')}
                        </Button>
                      ) : null}
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="ds-section ds-stack" aria-labelledby="inventory-history-title">
        <h2 id="inventory-history-title">{t('inventory.history')}</h2>
        {movements.length === 0 ? (
          <EmptyState
            title={t('inventory.emptyHistory')}
            description={t('inventory.description')}
          />
        ) : (
          <ul className={styles.history}>
            {movements.map(({ movement, actorName }) => {
              const product = products.find((item) => item.product.id === movement.productId);
              const productName = product
                ? getLocalizedProductContent(product.product, locale).name
                : movement.productId;
              return (
                <li className={styles.historyItem} key={movement.id}>
                  <strong>
                    {productName} · {getReasonLabel(movement.reason, t)} ·{' '}
                    {movement.direction === 'in' ? t('inventory.stockIn') : t('inventory.stockOut')}
                  </strong>
                  <span>
                    {quantityLabel(movement.quantityBaseUnits, movement.baseUnit, locale, t)}
                    {movement.note ? ` · ${movement.note}` : ''}
                  </span>
                  <span className={styles.historyMeta}>
                    {actorName ?? t('inventory.actorUnknown')} ·{' '}
                    <time dateTime={movement.createdAt}>
                      {formatLocaleDateTime(movement.createdAt, locale)}
                    </time>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <ConfirmationDialog
        open={productToArchive !== null}
        title={t('inventory.archiveProduct')}
        description={t('inventory.archiveConfirmation')}
        confirmLabel={t('inventory.archiveProduct')}
        cancelLabel={t('actions.cancel')}
        onCancel={() => setProductToArchive(null)}
        onConfirm={() => void confirmArchive()}
      />
    </main>
  );
}
