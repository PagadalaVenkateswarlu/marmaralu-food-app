'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import {
  addCalendarDays,
  createIdempotencyKey,
  DateOnlySchema,
  ExpenseCategorySchema,
  getFinancialDateRange,
  getLocalizedProductContent,
  getShopDate,
  parseRupeesToPaise,
  PaymentMethodSchema,
  PositiveMoneyPaiseSchema,
} from '@maramaralu/domain';
import type { ExpenseCategory, PaymentMethod } from '@maramaralu/domain';
import {
  cancelStockPurchase,
  createShopExpense,
  createStockPurchase,
  getExpenseReceiptUrl,
  getFinanceAccess,
  getFinanceWorkspace,
  getFinancialReport,
  getInventorySnapshot,
  receiveStockPurchase,
  uploadExpenseReceipt,
} from '@maramaralu/supabase';
import type { FinanceAccess, FinanceWorkspace, InventoryProduct } from '@maramaralu/supabase';
import {
  DEFAULT_LOCALE,
  formatLocaleCurrency,
  formatLocaleDateTime,
  formatLocaleNumber,
  formatLocaleSignedCurrency,
  isSupportedLocale,
} from '@maramaralu/i18n';
import type { LocaleDictionary } from '@maramaralu/i18n';
import type { FinancialDatePreset, FinancialReportResponse } from '@maramaralu/domain';

import { useAuth } from '../../auth/auth-provider';
import { Button, EmptyState, ErrorState, LoadingState, TextInput } from '../../components/ui';
import { useScopedShopSelection } from '../../shop/shop-selection-provider';
import styles from './financial-workspace.module.css';

type PurchaseLineDraft = {
  productId: string;
  sellingUnitId: string;
  quantity: string;
  unitCostRupees: string;
};

type ExpenseForm = {
  title: string;
  category: ExpenseCategory;
  amountRupees: string;
  incurredOn: string;
  paymentMethod: PaymentMethod;
  note: string;
};

type PendingReceipt = {
  expenseId: string;
  file: File;
};

function createEmptyExpense(): ExpenseForm {
  return {
    title: '',
    category: 'other',
    amountRupees: '',
    incurredOn: getShopDate(),
    paymentMethod: 'cash',
    note: '',
  };
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Financial operation failed.';
}

function csvCell(value: string | number): string {
  const content = String(value).replace(/[\r\n]/g, ' ');
  const safe = /^[=+\-@]/.test(content) ? `'${content}` : content;
  return `"${safe.replaceAll('"', '""')}"`;
}

function downloadReportCsv(
  report: FinancialReportResponse,
  labels: { label: string; value: string }[],
) {
  const rows = [
    ['Metric', 'Value'],
    ...labels.map(({ label, value }) => [label, value]),
    [],
    ['Product', 'Base unit', 'Quantity base units', 'Sales paise', 'Estimated COGS paise'],
    ...report.products.map((product) => [
      product.productName,
      product.baseUnit,
      product.quantityBaseUnits,
      product.salesPaise,
      product.estimatedCogsPaise ?? '',
    ]),
  ];
  const csv = rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `business-report-${report.filters.startDate}-${report.filters.endDateExclusive}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function FinancialWorkspace() {
  const { t, i18n } = useTranslation();
  const { client, memberships, status: authStatus } = useAuth();
  const { selectedShopId } = useScopedShopSelection(
    memberships.map((membership) => membership.shopId),
  );
  const locale = isSupportedLocale(i18n.resolvedLanguage) ? i18n.resolvedLanguage : DEFAULT_LOCALE;
  const [shopId, setShopId] = useState<string | null>(null);
  const [configurationError, setConfigurationError] = useState<string | null>(null);
  const [access, setAccess] = useState<FinanceAccess | null>(null);
  const [products, setProducts] = useState<InventoryProduct[]>([]);
  const [workspace, setWorkspace] = useState<FinanceWorkspace | null>(null);
  const [report, setReport] = useState<FinancialReportResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [operationError, setOperationError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [reloadCounter, setReloadCounter] = useState(0);
  const [isSavingPurchase, setIsSavingPurchase] = useState(false);
  const [pendingPurchaseId, setPendingPurchaseId] = useState<string | null>(null);
  const [purchaseSupplier, setPurchaseSupplier] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(getShopDate());
  const [invoiceReference, setInvoiceReference] = useState('');
  const [purchaseNote, setPurchaseNote] = useState('');
  const [purchaseLines, setPurchaseLines] = useState<PurchaseLineDraft[]>([
    { productId: '', sellingUnitId: '', quantity: '', unitCostRupees: '' },
  ]);
  const [expenseForm, setExpenseForm] = useState<ExpenseForm>(createEmptyExpense);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptInputKey, setReceiptInputKey] = useState(0);
  const [pendingReceipt, setPendingReceipt] = useState<PendingReceipt | null>(null);
  const [isSavingExpense, setIsSavingExpense] = useState(false);
  const [openingReceiptId, setOpeningReceiptId] = useState<string | null>(null);
  const [preset, setPreset] = useState<FinancialDatePreset | 'custom'>('month');
  const [reportRange, setReportRange] = useState(() => getFinancialDateRange('month'));
  const [isRunningReport, setIsRunningReport] = useState(false);
  const purchaseKey = useRef<string | null>(null);
  const expenseKey = useRef<string | null>(null);
  const operationKeys = useRef(new Map<string, string>());

  const configureShop = useCallback(() => {
    if (!selectedShopId) {
      setConfigurationError(t('finances.errorTitle'));
      setIsLoading(false);
      return;
    }
    setShopId(selectedShopId);
    setConfigurationError(null);
  }, [selectedShopId, t]);

  const loadWorkspace = useCallback(async () => {
    if (!client || !shopId) return;
    setIsLoading(true);
    setLoadError(null);
    try {
      const nextAccess = await getFinanceAccess(client, shopId);
      setAccess(nextAccess);
      if (!nextAccess.canViewFinances && !nextAccess.canManageInventory) {
        setWorkspace({ purchases: [], expenses: [] });
        setProducts([]);
        return;
      }
      const [nextWorkspace, inventory] = await Promise.all([
        getFinanceWorkspace(client, shopId),
        nextAccess.canManageInventory ? getInventorySnapshot(client, shopId) : null,
      ]);
      setWorkspace(nextWorkspace);
      setProducts(inventory?.products ?? []);
    } catch (issue) {
      setLoadError(errorMessage(issue));
      setWorkspace(null);
    } finally {
      setIsLoading(false);
    }
  }, [client, shopId]);

  useEffect(() => {
    configureShop();
  }, [configureShop]);

  useEffect(() => {
    if (client && shopId) void loadWorkspace();
  }, [client, loadWorkspace, reloadCounter, shopId]);

  const productsById = useMemo(
    () => new Map(products.map((entry) => [entry.product.id, entry])),
    [products],
  );

  function resetPurchaseKey() {
    purchaseKey.current = null;
  }

  function updatePurchaseLine(index: number, patch: Partial<PurchaseLineDraft>) {
    resetPurchaseKey();
    setPurchaseLines((current) =>
      current.map((line, lineIndex) =>
        lineIndex === index
          ? {
              ...line,
              ...patch,
              ...(patch.productId
                ? {
                    sellingUnitId:
                      productsById.get(patch.productId)?.product.sellingUnits[0]?.id ?? '',
                  }
                : {}),
            }
          : line,
      ),
    );
  }

  async function submitPurchase(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!client || !shopId || !access?.canManageInventory || isSavingPurchase) return;
    setIsSavingPurchase(true);
    setOperationError(null);
    setSuccessMessage(null);
    try {
      const idempotencyKey = purchaseKey.current ?? createIdempotencyKey();
      purchaseKey.current = idempotencyKey;
      await createStockPurchase(client, {
        shopId,
        supplierName: purchaseSupplier,
        purchasedOn: purchaseDate,
        invoiceReference,
        note: purchaseNote,
        items: purchaseLines.map((line) => ({
          productId: line.productId,
          sellingUnitId: line.sellingUnitId,
          quantity: Number(line.quantity),
          unitCostPaisePerBase: parseRupeesToPaise(line.unitCostRupees),
        })),
        idempotencyKey,
      });
      purchaseKey.current = null;
      setPurchaseSupplier('');
      setPurchaseDate(getShopDate());
      setInvoiceReference('');
      setPurchaseNote('');
      setPurchaseLines([{ productId: '', sellingUnitId: '', quantity: '', unitCostRupees: '' }]);
      setSuccessMessage(t('finances.draftSaved'));
      setReloadCounter((count) => count + 1);
    } catch (issue) {
      setOperationError(errorMessage(issue));
    } finally {
      setIsSavingPurchase(false);
    }
  }

  async function changePurchaseStatus(purchaseId: string, operation: 'receive' | 'cancel') {
    if (!client || !shopId) return;
    setPendingPurchaseId(purchaseId);
    setOperationError(null);
    setSuccessMessage(null);
    try {
      const keyName = `${operation}:${purchaseId}`;
      const idempotencyKey = operationKeys.current.get(keyName) ?? createIdempotencyKey();
      operationKeys.current.set(keyName, idempotencyKey);
      const input = { shopId, purchaseId, idempotencyKey };
      if (operation === 'receive') await receiveStockPurchase(client, input);
      else await cancelStockPurchase(client, input);
      operationKeys.current.delete(keyName);
      setSuccessMessage(
        operation === 'receive' ? t('finances.purchaseReceived') : t('finances.purchaseCancelled'),
      );
      setReloadCounter((count) => count + 1);
    } catch (issue) {
      setOperationError(errorMessage(issue));
    } finally {
      setPendingPurchaseId(null);
    }
  }

  function updateExpenseForm<K extends keyof ExpenseForm>(key: K, value: ExpenseForm[K]) {
    expenseKey.current = null;
    setExpenseForm((current) => ({ ...current, [key]: value }));
  }

  async function attachPendingReceipt(item: PendingReceipt) {
    if (!client || !shopId) return;
    setIsSavingExpense(true);
    setOperationError(null);
    try {
      await uploadExpenseReceipt(client, { shopId, expenseId: item.expenseId }, item.file);
      setPendingReceipt(null);
      setReceiptFile(null);
      setReceiptInputKey((key) => key + 1);
      setExpenseForm(createEmptyExpense());
      setSuccessMessage(t('finances.expenseSaved'));
      setReloadCounter((count) => count + 1);
    } catch (issue) {
      setOperationError(`${t('finances.receiptUploadFailed')} ${errorMessage(issue)}`);
    } finally {
      setIsSavingExpense(false);
    }
  }

  async function submitExpense(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!client || !shopId || !access?.canManageFinances || isSavingExpense || pendingReceipt) return;
    setIsSavingExpense(true);
    setOperationError(null);
    setSuccessMessage(null);
    try {
      const idempotencyKey = expenseKey.current ?? createIdempotencyKey();
      expenseKey.current = idempotencyKey;
      const amountPaise = PositiveMoneyPaiseSchema.parse(
        parseRupeesToPaise(expenseForm.amountRupees),
      );
      const created = await createShopExpense(client, {
        shopId,
        title: expenseForm.title,
        category: ExpenseCategorySchema.parse(expenseForm.category),
        amountPaise,
        incurredOn: expenseForm.incurredOn,
        paymentMethod: PaymentMethodSchema.parse(expenseForm.paymentMethod),
        note: expenseForm.note,
        idempotencyKey,
      });
      expenseKey.current = null;
      if (receiptFile) {
        const pending = { expenseId: created.expenseId, file: receiptFile };
        setPendingReceipt(pending);
        setSuccessMessage(t('finances.expenseSaved'));
        await attachPendingReceipt(pending);
        return;
      }
      setExpenseForm(createEmptyExpense());
      setSuccessMessage(t('finances.expenseSaved'));
      setReloadCounter((count) => count + 1);
    } catch (issue) {
      setOperationError(errorMessage(issue));
    } finally {
      setIsSavingExpense(false);
    }
  }

  async function openReceipt(expenseId: string, receiptPath: string) {
    if (!client) return;
    setOpeningReceiptId(expenseId);
    setOperationError(null);
    try {
      const url = await getExpenseReceiptUrl(client, receiptPath);
      window.location.assign(url);
    } catch (issue) {
      setOperationError(errorMessage(issue));
    } finally {
      setOpeningReceiptId(null);
    }
  }

  function choosePreset(value: FinancialDatePreset) {
    setPreset(value);
    setReportRange(getFinancialDateRange(value));
    setReport(null);
  }

  function updateReportStartDate(value: string) {
    setPreset('custom');
    setReport(null);
    setReportRange((current) => ({ ...current, startDate: value }));
  }

  function updateReportLastDate(value: string) {
    setPreset('custom');
    setReport(null);
    setReportRange((current) => ({
      ...current,
      endDateExclusive: DateOnlySchema.safeParse(value).success ? addCalendarDays(value, 1) : '',
    }));
  }

  async function runReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!client || !shopId || !access?.canViewFinances || isRunningReport) return;
    setIsRunningReport(true);
    setOperationError(null);
    try {
      const nextReport = await getFinancialReport(client, { shopId, ...reportRange });
      setReport(nextReport);
    } catch (issue) {
      setOperationError(errorMessage(issue));
      setReport(null);
    } finally {
      setIsRunningReport(false);
    }
  }

  const reportLabels = report
    ? [
        { label: t('finances.orderCount'), value: String(report.totals.orderCount) },
        { label: t('finances.salesRevenue'), value: String(report.totals.salesRevenuePaise) },
        { label: t('finances.collected'), value: String(report.totals.cashCollectedPaise) },
        { label: t('finances.cashCollected'), value: String(report.totals.cashPaise) },
        { label: t('finances.upiCollected'), value: String(report.totals.upiPaise) },
        { label: t('finances.otherCollected'), value: String(report.totals.otherPaise) },
        { label: t('finances.refunds'), value: String(report.totals.refundedPaise) },
        { label: t('finances.netSales'), value: String(report.totals.netSalesPaise) },
        { label: t('finances.outstanding'), value: String(report.totals.outstandingPaise) },
        { label: t('finances.stockPurchases'), value: String(report.totals.stockPurchasesPaise) },
        { label: t('finances.operatingExpenses'), value: String(report.totals.operatingExpensesPaise) },
        { label: t('finances.estimatedCogs'), value: String(report.totals.estimatedCogsPaise ?? '') },
        {
          label: t('finances.estimatedGrossProfit'),
          value: String(report.totals.estimatedGrossProfitPaise ?? ''),
        },
        {
          label: t('finances.estimatedNetProfit'),
          value: String(report.totals.estimatedNetProfitPaise ?? ''),
        },
      ]
    : [];
  const reportTotals: { key: keyof LocaleDictionary['finances']; value: string }[] = report
    ? [
        { key: 'orderCount', value: formatLocaleNumber(report.totals.orderCount, locale) },
        { key: 'salesRevenue', value: formatLocaleCurrency(report.totals.salesRevenuePaise, locale) },
        { key: 'collected', value: formatLocaleCurrency(report.totals.cashCollectedPaise, locale) },
        { key: 'cashCollected', value: formatLocaleCurrency(report.totals.cashPaise, locale) },
        { key: 'upiCollected', value: formatLocaleCurrency(report.totals.upiPaise, locale) },
        { key: 'otherCollected', value: formatLocaleCurrency(report.totals.otherPaise, locale) },
        { key: 'refunds', value: formatLocaleCurrency(report.totals.refundedPaise, locale) },
        { key: 'netSales', value: formatLocaleSignedCurrency(report.totals.netSalesPaise, locale) },
        { key: 'outstanding', value: formatLocaleCurrency(report.totals.outstandingPaise, locale) },
        { key: 'stockPurchases', value: formatLocaleCurrency(report.totals.stockPurchasesPaise, locale) },
        { key: 'operatingExpenses', value: formatLocaleCurrency(report.totals.operatingExpensesPaise, locale) },
        {
          key: 'estimatedCogs',
          value: report.totals.estimatedCogsPaise === null
            ? t('finances.profitUnavailable')
            : formatLocaleCurrency(report.totals.estimatedCogsPaise, locale),
        },
        {
          key: 'estimatedGrossProfit',
          value: report.totals.estimatedGrossProfitPaise === null
            ? t('finances.profitUnavailable')
            : formatLocaleSignedCurrency(report.totals.estimatedGrossProfitPaise, locale),
        },
        {
          key: 'estimatedNetProfit',
          value: report.totals.estimatedNetProfitPaise === null
            ? t('finances.profitUnavailable')
            : formatLocaleSignedCurrency(report.totals.estimatedNetProfitPaise, locale),
        },
      ]
    : [];

  if (configurationError) {
    return (
      <main className="ds-page">
        <ErrorState
          title={t('finances.errorTitle')}
          message={configurationError}
          retryLabel={t('finances.retry')}
          onRetry={configureShop}
        />
      </main>
    );
  }

  if (authStatus === 'loading' || isLoading) {
    return (
      <main className="ds-page">
        <LoadingState label={t('finances.loading')} />
      </main>
    );
  }

  if (!client || loadError) {
    return (
      <main className="ds-page">
        <ErrorState
          title={t('finances.errorTitle')}
          message={loadError ?? t('validation.generic')}
          retryLabel={t('finances.retry')}
          onRetry={() => setReloadCounter((count) => count + 1)}
        />
      </main>
    );
  }

  if (!access || (!access.canViewFinances && !access.canManageInventory)) {
    return (
      <main className="ds-page">
        <ErrorState
          title={t('finances.accessDenied')}
          message={t('finances.accessDenied')}
          retryLabel={t('finances.retry')}
          onRetry={() => setReloadCounter((count) => count + 1)}
        />
      </main>
    );
  }

  return (
    <main className={`ds-page ${styles.workspace}`}>
      <header className={styles.toolbar}>
        <div>
          <h1>{t('finances.title')}</h1>
          <p className="ds-intro">{t('finances.description')}</p>
        </div>
        <Button
          type="button"
          variant="secondary"
          disabled={isLoading}
          onClick={() => setReloadCounter((count) => count + 1)}
        >
          {t('finances.refresh')}
        </Button>
      </header>

      {successMessage ? <p className={styles.success} role="status">{successMessage}</p> : null}
      {operationError ? <p className="ds-error" role="alert">{operationError}</p> : null}

      {access.canManageInventory ? (
        <>
          <section className={`ds-section ds-stack ${styles.section}`} aria-labelledby="purchase-form-title">
            <header>
              <h2 id="purchase-form-title">{t('finances.purchaseTitle')}</h2>
              <p className="ds-muted">{t('finances.purchaseDescription')}</p>
            </header>
            <form className="ds-stack" onSubmit={(event) => void submitPurchase(event)}>
              <div className={styles.formGrid}>
                <TextInput
                  id="purchase-supplier"
                  label={t('finances.supplier')}
                  value={purchaseSupplier}
                  maxLength={120}
                  onChange={(event) => {
                    setPurchaseSupplier(event.currentTarget.value);
                    resetPurchaseKey();
                  }}
                />
                <TextInput
                  id="purchase-date"
                  label={t('finances.purchaseDate')}
                  type="date"
                  value={purchaseDate}
                  required
                  onChange={(event) => {
                    setPurchaseDate(event.currentTarget.value);
                    resetPurchaseKey();
                  }}
                />
                <TextInput
                  id="purchase-invoice"
                  label={t('finances.invoiceReference')}
                  value={invoiceReference}
                  maxLength={120}
                  onChange={(event) => {
                    setInvoiceReference(event.currentTarget.value);
                    resetPurchaseKey();
                  }}
                />
              </div>
              {purchaseLines.map((line, index) => {
                const productEntry = productsById.get(line.productId);
                return (
                  <fieldset className={styles.purchaseLine} key={`purchase-line-${index}`}>
                    <legend>
                      {t('finances.product')} {formatLocaleNumber(index + 1, locale)}
                    </legend>
                    <div className={styles.formGrid}>
                      <div className={styles.field}>
                        <label className="ds-label" htmlFor={`purchase-product-${index}`}>
                          {t('finances.product')}
                        </label>
                        <select
                          id={`purchase-product-${index}`}
                          className="ds-input"
                          value={line.productId}
                          onChange={(event) =>
                            updatePurchaseLine(index, { productId: event.currentTarget.value })
                          }
                          required
                        >
                          <option value="">{t('finances.product')}</option>
                          {products
                            .filter(({ product }) => product.stockTracked)
                            .map(({ product }) => (
                              <option key={product.id} value={product.id}>
                                {getLocalizedProductContent(product, locale).name}
                              </option>
                            ))}
                        </select>
                      </div>
                      <div className={styles.field}>
                        <label className="ds-label" htmlFor={`purchase-unit-${index}`}>
                          {t('finances.unit')}
                        </label>
                        <select
                          id={`purchase-unit-${index}`}
                          className="ds-input"
                          value={line.sellingUnitId}
                          onChange={(event) =>
                            updatePurchaseLine(index, { sellingUnitId: event.currentTarget.value })
                          }
                          required
                          disabled={!productEntry}
                        >
                          <option value="">{t('finances.unit')}</option>
                          {(productEntry?.product.sellingUnits ?? []).map((unit) => (
                            <option key={unit.id} value={unit.id}>{unit.name}</option>
                          ))}
                        </select>
                      </div>
                      <TextInput
                        id={`purchase-quantity-${index}`}
                        label={t('finances.quantity')}
                        type="number"
                        min="0.000001"
                        step="any"
                        value={line.quantity}
                        required
                        onChange={(event) =>
                          updatePurchaseLine(index, { quantity: event.currentTarget.value })
                        }
                      />
                      <TextInput
                        id={`purchase-cost-${index}`}
                        label={t('finances.unitCost')}
                        helperText={t('finances.unitCostHelp')}
                        inputMode="decimal"
                        value={line.unitCostRupees}
                        required
                        onChange={(event) =>
                          updatePurchaseLine(index, { unitCostRupees: event.currentTarget.value })
                        }
                      />
                      {purchaseLines.length > 1 ? (
                        <Button
                          type="button"
                          variant="danger"
                          onClick={() => {
                            resetPurchaseKey();
                            setPurchaseLines((current) => current.filter((_, i) => i !== index));
                          }}
                        >
                          {t('finances.removeItem')}
                        </Button>
                      ) : null}
                    </div>
                  </fieldset>
                );
              })}
              <Button
                type="button"
                variant="secondary"
                disabled={purchaseLines.length >= 50}
                onClick={() => {
                  resetPurchaseKey();
                  setPurchaseLines((current) => [
                    ...current,
                    { productId: '', sellingUnitId: '', quantity: '', unitCostRupees: '' },
                  ]);
                }}
              >
                {t('finances.addItem')}
              </Button>
              <TextInput
                id="purchase-note"
                label={t('finances.note')}
                value={purchaseNote}
                maxLength={500}
                onChange={(event) => {
                  setPurchaseNote(event.currentTarget.value);
                  resetPurchaseKey();
                }}
              />
              <Button type="submit" disabled={isSavingPurchase || products.length === 0}>
                {isSavingPurchase ? t('finances.savingDraft') : t('finances.saveDraft')}
              </Button>
            </form>
          </section>

          <section className={`ds-section ds-stack ${styles.section}`} aria-labelledby="purchase-list-title">
            <h2 id="purchase-list-title">{t('finances.purchaseList')}</h2>
            {workspace?.purchases.length ? (
              <ul className={styles.entries}>
                {workspace.purchases.map((purchase) => (
                  <li className={styles.entry} key={purchase.id}>
                    <div className={styles.entryHeading}>
                      <div>
                        <h3>{purchase.supplierName || t('finances.purchaseTitle')}</h3>
                        <p>{formatLocaleDateTime(purchase.purchasedAt, locale)}</p>
                        {purchase.invoiceReference ? <p>{purchase.invoiceReference}</p> : null}
                      </div>
                      <strong>{formatLocaleCurrency(purchase.totalPaise, locale)}</strong>
                    </div>
                    <p className={styles.status}>{t(`finances.${purchase.status}`)}</p>
                    <ul>
                      {purchase.items.map((item, index) => {
                        const product = productsById.get(item.productId)?.product;
                        const unit = product?.sellingUnits.find(
                          (sellingUnit) => sellingUnit.id === item.entryUnitId,
                        );
                        return (
                          <li key={`${purchase.id}-${item.productId}-${index}`}>
                            {product
                              ? getLocalizedProductContent(product, locale).name
                              : item.productId}
                            {' · '}
                            {formatLocaleNumber(item.entryUnitQuantity ?? item.quantityBaseUnits, locale)}
                            {' '}
                            {unit?.name ?? t(`catalog.baseUnit.${item.baseUnit === 'gram' ? 'gram' : 'piece'}`)}
                            {' · '}
                            {formatLocaleCurrency(item.lineTotalPaise, locale)}
                          </li>
                        );
                      })}
                    </ul>
                    {access.canManageInventory && purchase.status === 'draft' ? (
                      <div className="ds-row">
                        <Button
                          type="button"
                          disabled={pendingPurchaseId !== null}
                          onClick={() => void changePurchaseStatus(purchase.id, 'receive')}
                        >
                          {pendingPurchaseId === purchase.id
                            ? t('finances.receivingStock')
                            : t('finances.receiveStock')}
                        </Button>
                        <Button
                          type="button"
                          variant="danger"
                          disabled={pendingPurchaseId !== null}
                          onClick={() => void changePurchaseStatus(purchase.id, 'cancel')}
                        >
                          {t('finances.cancelDraft')}
                        </Button>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState title={t('finances.noPurchases')} description={t('finances.purchaseDescription')} />
            )}
          </section>
        </>
      ) : null}

      {access.canManageFinances ? (
        <section className={`ds-section ds-stack ${styles.section}`} aria-labelledby="expense-form-title">
          <h2 id="expense-form-title">{t('finances.expensesTitle')}</h2>
          <form className="ds-stack" onSubmit={(event) => void submitExpense(event)}>
            <div className={styles.formGrid}>
              <TextInput
                id="expense-title"
                label={t('finances.expenseTitle')}
                value={expenseForm.title}
                maxLength={120}
                required
                disabled={pendingReceipt !== null}
                onChange={(event) => updateExpenseForm('title', event.currentTarget.value)}
              />
              <div className={styles.field}>
                <label className="ds-label" htmlFor="expense-category">{t('finances.category')}</label>
                <select
                  id="expense-category"
                  className="ds-input"
                  value={expenseForm.category}
                  disabled={pendingReceipt !== null}
                  onChange={(event) =>
                    updateExpenseForm('category', ExpenseCategorySchema.parse(event.currentTarget.value))
                  }
                >
                  {(['rent', 'utilities', 'transport', 'supplies', 'wages', 'other'] as const).map(
                    (category) => (
                      <option key={category} value={category}>
                        {t(`finances.${category === 'other' ? 'otherCategory' : category}`)}
                      </option>
                    ),
                  )}
                </select>
              </div>
              <TextInput
                id="expense-amount"
                label={t('finances.amount')}
                inputMode="decimal"
                value={expenseForm.amountRupees}
                required
                disabled={pendingReceipt !== null}
                onChange={(event) => updateExpenseForm('amountRupees', event.currentTarget.value)}
              />
              <TextInput
                id="expense-date"
                label={t('finances.expenseDate')}
                type="date"
                value={expenseForm.incurredOn}
                required
                disabled={pendingReceipt !== null}
                onChange={(event) => updateExpenseForm('incurredOn', event.currentTarget.value)}
              />
              <div className={styles.field}>
                <label className="ds-label" htmlFor="expense-method">{t('finances.method')}</label>
                <select
                  id="expense-method"
                  className="ds-input"
                  value={expenseForm.paymentMethod}
                  disabled={pendingReceipt !== null}
                  onChange={(event) =>
                    updateExpenseForm('paymentMethod', PaymentMethodSchema.parse(event.currentTarget.value))
                  }
                >
                  {(['cash', 'upi', 'other'] as const).map((method) => (
                    <option key={method} value={method}>{t(`finances.${method}`)}</option>
                  ))}
                </select>
              </div>
              <TextInput
                key={receiptInputKey}
                id="expense-receipt"
                label={t('finances.receipt')}
                helperText={t('finances.receiptHelp')}
                type="file"
                accept="image/jpeg,image/png,application/pdf"
                disabled={pendingReceipt !== null}
                onChange={(event) => setReceiptFile(event.currentTarget.files?.[0] ?? null)}
              />
            </div>
            <p className="ds-help">{t('finances.receiptOptional')}</p>
            <TextInput
              id="expense-note"
              label={t('finances.note')}
              value={expenseForm.note}
              maxLength={500}
              disabled={pendingReceipt !== null}
              onChange={(event) => updateExpenseForm('note', event.currentTarget.value)}
            />
            {pendingReceipt ? (
              <Button
                type="button"
                disabled={isSavingExpense}
                onClick={() => void attachPendingReceipt(pendingReceipt)}
              >
                {isSavingExpense ? t('finances.savingExpense') : t('finances.retryReceipt')}
              </Button>
            ) : (
              <Button type="submit" disabled={isSavingExpense}>
                {isSavingExpense ? t('finances.savingExpense') : t('finances.saveExpense')}
              </Button>
            )}
          </form>
          <div className={styles.section}>
            <h3>{t('finances.expensesTitle')}</h3>
            {workspace?.expenses.length ? (
              <ul className={styles.entries}>
                {workspace.expenses.map((expense) => (
                  <li className={styles.entry} key={expense.id}>
                    <div className={styles.entryHeading}>
                      <div>
                        <h4>{expense.title}</h4>
                        <p>
                          {t(`finances.${expense.category === 'other' ? 'otherCategory' : expense.category}`)}
                          {' · '}
                          {formatLocaleDateTime(expense.incurredAt, locale)}
                        </p>
                      </div>
                      <strong>{formatLocaleCurrency(expense.amountPaise, locale)}</strong>
                    </div>
                    <p className="ds-muted">
                      {t('finances.method')}: {t(`finances.${expense.paymentMethod}`)}
                      {' · '}
                      {t('finances.recordedBy')}: {expense.createdBy ?? t('inventory.actorUnknown')}
                    </p>
                    {expense.note ? <p>{expense.note}</p> : null}
                    {expense.receiptPath ? (
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={openingReceiptId === expense.id}
                        onClick={() =>
                          expense.receiptPath
                            ? void openReceipt(expense.id, expense.receiptPath)
                            : undefined
                        }
                      >
                        {openingReceiptId === expense.id ? t('finances.loading') : t('finances.viewReceipt')}
                      </Button>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState title={t('finances.noExpenses')} description={t('finances.expensesTitle')} />
            )}
          </div>
        </section>
      ) : null}

      {access.canViewFinances ? (
        <section className={`ds-section ds-stack ${styles.section}`} aria-labelledby="financial-report-title">
          <h2 id="financial-report-title">{t('finances.reportsTitle')}</h2>
          <form className="ds-stack" onSubmit={(event) => void runReport(event)}>
            <div className={styles.presets} role="group" aria-label={t('finances.reportsTitle')}>
              {(['today', 'week', 'month', 'year'] as const).map((value) => (
                <Button
                  key={value}
                  type="button"
                  variant={preset === value ? 'primary' : 'secondary'}
                  aria-pressed={preset === value}
                  onClick={() => choosePreset(value)}
                >
                  {t(`finances.${value}`)}
                </Button>
              ))}
              <Button
                type="button"
                variant={preset === 'custom' ? 'primary' : 'secondary'}
                aria-pressed={preset === 'custom'}
                onClick={() => {
                  setPreset('custom');
                  setReport(null);
                }}
              >
                {t('finances.custom')}
              </Button>
            </div>
            <div className={styles.formGrid}>
              <TextInput
                id="report-start-date"
                label={t('finances.startDate')}
                type="date"
                value={reportRange.startDate}
                required
                onChange={(event) => updateReportStartDate(event.currentTarget.value)}
              />
              <TextInput
                id="report-last-date"
                label={t('finances.lastIncludedDate')}
                helperText={t('finances.exclusiveEndHelp')}
                type="date"
                value={
                  DateOnlySchema.safeParse(reportRange.endDateExclusive).success
                    ? addCalendarDays(reportRange.endDateExclusive, -1)
                    : ''
                }
                min={reportRange.startDate}
                required
                onChange={(event) => updateReportLastDate(event.currentTarget.value)}
              />
            </div>
            <Button type="submit" disabled={isRunningReport}>
              {isRunningReport ? t('finances.runningReport') : t('finances.runReport')}
            </Button>
          </form>
          {report ? (
            <div className={styles.report}>
              <div className={styles.reportHeading}>
                <p className="ds-muted">
                  {t('finances.generatedAt')}: {formatLocaleDateTime(report.generatedAt, locale)}
                </p>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => downloadReportCsv(report, reportLabels)}
                >
                  {t('finances.exportCsv')}
                </Button>
              </div>
              <dl className={styles.totals}>
                {reportTotals.map((metric) => (
                  <div key={metric.key}>
                    <dt>{t(`finances.${metric.key}`)}</dt>
                    <dd>{metric.value}</dd>
                  </div>
                ))}
              </dl>
              <p className={styles.note}>
                {report.totals.costCoverage === 'recorded'
                  ? t('finances.costCoverageRecorded')
                  : t('finances.costCoverageIncomplete')}
                {' '}
                {t('finances.profitEstimateNote')}
              </p>
              {report.products.length ? (
                <div className={styles.productSales}>
                  <h3>{t('finances.productSales')}</h3>
                  <div className={styles.tableWrap}>
                    <table>
                      <thead>
                        <tr>
                          <th scope="col">{t('finances.productName')}</th>
                          <th scope="col">{t('finances.quantitySold')}</th>
                          <th scope="col">{t('finances.salesAmount')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.products.map((product) => (
                          <tr key={product.productId}>
                            <th scope="row">{product.productName}</th>
                            <td>
                              {formatLocaleNumber(product.quantityBaseUnits, locale)}{' '}
                              {t(`catalog.baseUnit.${product.baseUnit === 'gram' ? 'gram' : 'piece'}`)}
                            </td>
                            <td>{formatLocaleCurrency(product.salesPaise, locale)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <EmptyState title={t('finances.emptyReport')} description={t('finances.productSales')} />
              )}
            </div>
          ) : null}
        </section>
      ) : null}
    </main>
  );
}
