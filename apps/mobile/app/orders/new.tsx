import { Link, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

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
  removeOrderDraftItem,
  updateOrderDraftDetails,
  updateOrderDraftItemQuantity,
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

import { useAuth } from '../../src/auth/auth-provider';
import {
  Button,
  ErrorState,
  LoadingState,
  QuantityStepper,
  TextInputField,
} from '../../src/components/ui';
import {
  getMobileOrderDraft,
  clearMobileOrderDraft,
  updateMobileOrderDraftDetails,
} from '../../src/features/orders/order-draft-storage';
import { useLanguage } from '../../src/i18n/language-provider';
import { colors, radii, spacing, typography } from '../../src/theme/tokens';

interface DraftLine {
  product: CatalogProduct | null;
  sellingUnitId: string;
  productId: string;
  quantity: number;
  error: 'unavailable' | 'quantity' | null;
}

export default function NewOrderScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { locale } = useLanguage();
  const { client, error: authError, profile, status } = useAuth();
  const [draft, setDraft] = useState<OrderDraft | null>(null);
  const draftRef = useRef<OrderDraft | null>(null);
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [schedule, setSchedule] = useState<PickupSchedulingSettings | null>(null);
  const [pickupDate, setPickupDate] = useState(getShopDate);
  const [customerNote, setCustomerNote] = useState('');
  const noteRef = useRef('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const requestInFlight = useRef(false);
  const storageWrite = useRef<Promise<void>>(Promise.resolve());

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
      const currentDraft = await getMobileOrderDraft();
      if (!currentDraft) {
        draftRef.current = null;
        setDraft(null);
        setProducts([]);
        setSchedule(null);
        return;
      }
      if (!client) throw new Error('Supabase is not configured for this application.');

      const productIds = [...new Set(currentDraft.items.map((item) => item.productId))];
      const [pickupSettings, catalogPage] = await Promise.all([
        getPickupSchedulingSettings(client, currentDraft.shopId),
        getCatalogPage(client, {
          shopId: currentDraft.shopId,
          productIds,
          locale,
          page: 1,
          pageSize: Math.min(50, productIds.length),
        }),
      ]);
      draftRef.current = currentDraft;
      setDraft(currentDraft);
      setProducts(catalogPage.products);
      setSchedule(pickupSettings);
      noteRef.current = currentDraft.customerNote ?? '';
      setCustomerNote(noteRef.current);
      setPickupDate(currentDraft.pickupWindow?.pickupDate ?? getShopDate());
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : t('validation.generic'));
    } finally {
      setLoading(false);
    }
  }, [authError, client, locale, profile, status, t]);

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

  function setCurrentDraft(nextDraft: OrderDraft | null) {
    draftRef.current = nextDraft;
    setDraft(nextDraft);
    if (nextDraft) {
      storageWrite.current = storageWrite.current
        .catch((error: unknown) => {
          setSubmitError(error instanceof Error ? error.message : t('validation.generic'));
        })
        .then(async () => {
          const current = draftRef.current;
          if (!current) return;
          await updateMobileOrderDraftDetails(current, {
            pickupWindow: current.pickupWindow ?? null,
            customerNote: noteRef.current,
          });
        });
      void storageWrite.current.catch((error: unknown) =>
        setSubmitError(error instanceof Error ? error.message : t('validation.generic')),
      );
    } else {
      storageWrite.current = storageWrite.current
        .catch((error: unknown) => {
          setSubmitError(error instanceof Error ? error.message : t('validation.generic'));
        })
        .then(() => clearMobileOrderDraft())
        .catch((error: unknown) => {
          setSubmitError(error instanceof Error ? error.message : t('validation.generic'));
        });
    }
  }

  function persistDetails(window: PickupWindow | null) {
    const currentDraft = draftRef.current;
    if (!currentDraft) return;
    const updatedDraft = updateOrderDraftDetails(currentDraft, {
      pickupWindow: window,
      customerNote: noteRef.current,
    });
    setCurrentDraft(updatedDraft);
    setSubmitError(null);
  }

  function updateQuantity(line: DraftLine, quantity: number) {
    const currentDraft = draftRef.current;
    if (!currentDraft) return;
    try {
      setCurrentDraft(
        updateOrderDraftItemQuantity(currentDraft, line.productId, line.sellingUnitId, quantity),
      );
      setSubmitError(null);
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : t('validation.generic'));
    }
  }

  function removeLine(line: DraftLine) {
    const currentDraft = draftRef.current;
    if (!currentDraft) return;
    try {
      setCurrentDraft(removeOrderDraftItem(currentDraft, line.productId, line.sellingUnitId));
      setSubmitError(null);
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : t('validation.generic'));
    }
  }

  async function submitOrder() {
    const currentDraft = draftRef.current;
    if (
      !canSubmit ||
      !currentDraft ||
      !profile ||
      !client ||
      !schedule ||
      !selectedWindow ||
      requestInFlight.current
    )
      return;
    requestInFlight.current = true;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const pickupWindow = assertPickupWindowAvailable(selectedWindow, schedule);
      const persistedDraft = updateOrderDraftDetails(currentDraft, {
        pickupWindow,
        customerNote: noteRef.current,
      });
      draftRef.current = persistedDraft;
      setDraft(persistedDraft);
      await storageWrite.current;
      await storageWrite.current;
      await updateMobileOrderDraftDetails(persistedDraft, {
        pickupWindow,
        customerNote: noteRef.current,
      });
      const input = CreateOrderInputSchema.parse({
        shopId: persistedDraft.shopId,
        items: persistedDraft.items,
        pickupWindow,
        ...(noteRef.current.trim() ? { customerNote: noteRef.current.trim() } : {}),
        idempotencyKey: persistedDraft.idempotencyKey,
      });
      const order = await createCustomerOrder(client, input);
      await clearMobileOrderDraft();
      draftRef.current = null;
      setDraft(null);
      router.replace(`/orders/${order.id}`);
    } catch (error) {
      const requestError =
        error instanceof Error ? error.message : t('orderRequest.submissionError');
      try {
        const existingOrder = await getCustomerOrderByIdempotencyKey(
          client,
          currentDraft.shopId,
          currentDraft.idempotencyKey,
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
      setSubmitError(requestError);
    } finally {
      requestInFlight.current = false;
      setSubmitting(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Link href="/products" asChild>
        <Pressable accessibilityRole="link" style={styles.backLink}>
          <Text style={styles.backText}>{t('catalog.title')}</Text>
        </Pressable>
      </Link>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={styles.heading}>
          {t('orderRequest.title')}
        </Text>
      </View>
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
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('orderRequest.empty')}</Text>
          <Text style={styles.description}>{t('orderRequest.emptyHelp')}</Text>
          <Button
            label={t('orderRequest.browseProducts')}
            onPress={() => router.push('/products')}
          />
        </View>
      ) : null}
      {!loading && !loadError && draft ? (
        <>
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('fields.phoneNumber')}</Text>
            <Text style={styles.customerName}>{profile?.fullName ?? ''}</Text>
            <Text style={styles.description}>{profile?.phoneNumber ?? ''}</Text>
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
                <View key={`${line.productId}:${line.sellingUnitId}`} style={styles.orderItem}>
                  {product?.imageUrl ? (
                    <Image
                      source={{ uri: product.imageUrl }}
                      accessibilityLabel={productLabel?.name}
                      resizeMode="cover"
                      style={styles.productImage}
                    />
                  ) : (
                    <View accessible={false} style={[styles.productImage, styles.imagePlaceholder]}>
                      <Text style={styles.placeholderText}>
                        {productLabel?.name.slice(0, 1) ?? '?'}
                      </Text>
                    </View>
                  )}
                  <View style={styles.itemContent}>
                    <Text style={styles.itemTitle}>
                      {productLabel?.name ?? t('catalog.notFound')}
                    </Text>
                    <Text style={styles.description}>{unitLabel}</Text>
                    {line.error ? (
                      <Text accessibilityRole="alert" style={styles.errorText}>
                        {t(
                          line.error === 'unavailable'
                            ? 'orderRequest.unavailableProduct'
                            : 'orderRequest.invalidQuantity',
                        )}
                      </Text>
                    ) : unit ? (
                      <Text style={styles.description}>
                        {formatLocaleCurrency(unit.pricePaise, locale)}
                      </Text>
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
                      label={t('orderRequest.removeItem')}
                      variant="secondary"
                      disabled={submitting}
                      onPress={() => removeLine(line)}
                    />
                  </View>
                </View>
              );
            })}
            <View accessibilityLiveRegion="polite" style={styles.total}>
              <Text style={styles.description}>{t('orderRequest.estimatedTotal')}</Text>
              <Text style={styles.totalValue}>
                {estimatePaise === null ? '—' : formatLocaleCurrency(estimatePaise, locale)}
              </Text>
              <Text style={styles.description}>
                {estimatePaise === null
                  ? t('orderRequest.estimateUnavailable')
                  : t('catalog.availabilityEstimate')}
              </Text>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('orderRequest.pickupDetails')}</Text>
            {!schedule ? (
              <Text accessibilityRole="alert" style={styles.errorText}>
                {t('orderRequest.schedulingUnavailable')}
              </Text>
            ) : null}
            <TextInputField
              label={t('orderRequest.pickupDate')}
              value={pickupDate}
              placeholder="YYYY-MM-DD"
              maxLength={10}
              autoCapitalize="none"
              editable={!submitting}
              keyboardType="numbers-and-punctuation"
              onChangeText={(value) => {
                setPickupDate(value);
                persistDetails(null);
              }}
            />
            <Text style={styles.fieldLabel}>{t('orderRequest.pickupWindow')}</Text>
            {availableWindows.length ? (
              <View style={styles.windows}>
                {availableWindows.map((window) => {
                  const selected =
                    selectedWindow?.pickupDate === window.pickupDate &&
                    selectedWindow.startTime === window.startTime &&
                    selectedWindow.endTime === window.endTime;
                  return (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      disabled={submitting}
                      key={`${window.startTime}-${window.endTime}`}
                      onPress={() => persistDetails(window)}
                      style={[styles.window, selected && styles.windowSelected]}
                    >
                      <Text style={styles.windowText}>
                        {window.startTime}–{window.endTime}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : (
              <Text style={styles.description}>{t('orderRequest.noWindows')}</Text>
            )}
            <TextInputField
              label={t('orderRequest.customerNote')}
              helperText={t('orderRequest.customerNoteOptional')}
              value={customerNote}
              maxLength={1000}
              multiline
              editable={!submitting}
              onChangeText={(value) => {
                noteRef.current = value;
                setCustomerNote(value);
              }}
            />
            {submitError ? (
              <Text accessibilityRole="alert" style={styles.errorText}>
                {submitError}
              </Text>
            ) : null}
            <Button
              label={submitting ? t('orderRequest.submitting') : t('orderRequest.submit')}
              disabled={!canSubmit}
              onPress={() => void submitOrder()}
            />
          </View>
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: {
    flexGrow: 1,
    gap: spacing.md,
    padding: spacing.md,
    paddingBottom: spacing.xl,
    backgroundColor: colors.background,
  },
  backLink: {
    minHeight: 48,
    justifyContent: 'center',
  },
  backText: {
    color: colors.primaryStrong,
    fontSize: typography.body,
    fontWeight: '700',
  },
  header: {
    gap: spacing.sm,
  },
  heading: {
    color: colors.text,
    fontSize: typography.heading,
    fontWeight: '700',
  },
  section: {
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.medium,
    backgroundColor: colors.surface,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: typography.subheading,
    fontWeight: '700',
  },
  customerName: {
    color: colors.text,
    fontSize: typography.body,
    fontWeight: '700',
  },
  orderItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderColor: colors.border,
  },
  productImage: {
    width: 76,
    height: 76,
    borderRadius: radii.small,
    backgroundColor: colors.neutralSurface,
  },
  imagePlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderText: {
    color: colors.muted,
    fontSize: typography.heading,
  },
  itemContent: {
    flex: 1,
    gap: spacing.sm,
  },
  itemTitle: {
    color: colors.text,
    fontSize: typography.body,
    fontWeight: '700',
  },
  description: {
    color: colors.muted,
    fontSize: typography.body,
    lineHeight: 24,
  },
  errorText: {
    color: colors.danger,
    fontSize: typography.body,
    fontWeight: '700',
  },
  total: {
    gap: spacing.xs,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.small,
    backgroundColor: colors.neutralSurface,
  },
  totalValue: {
    color: colors.text,
    fontSize: typography.heading,
    fontWeight: '700',
  },
  fieldLabel: {
    color: colors.text,
    fontSize: typography.body,
    fontWeight: '700',
  },
  windows: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  window: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.small,
    backgroundColor: colors.surface,
  },
  windowSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.successSurface,
  },
  windowText: {
    color: colors.text,
    fontSize: typography.body,
    fontWeight: '700',
  },
});
