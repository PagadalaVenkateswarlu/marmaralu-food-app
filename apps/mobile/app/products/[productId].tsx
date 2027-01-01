import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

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

import { CatalogueAvailability } from '../../src/components/catalogue-availability';
import {
  Button,
  ErrorState,
  LoadingState,
  QuantityStepper,
  StatusBadge,
  VoiceGuidanceButton,
} from '../../src/components/ui';
import { addMobileOrderDraftItem } from '../../src/features/orders/order-draft-storage';
import { useLanguage } from '../../src/i18n/language-provider';
import { getMobileSupabaseClient } from '../../src/lib/supabase/client';
import { useShopSelection } from '../../src/shop/shop-selection-provider';
import { colors, radii, spacing, typography } from '../../src/theme/tokens';

export default function ProductDetailScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { locale } = useLanguage();
  const { selectedShopId } = useShopSelection();
  const { productId } = useLocalSearchParams<{ productId: string }>();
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
      const result = await getCatalogProduct(
        getMobileSupabaseClient(),
        selectedShopId,
        productId,
        locale,
      );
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
  }, [locale, productId, selectedShopId, t]);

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
    <ScrollView contentContainerStyle={styles.page}>
      <Link href="/products" asChild>
        <Pressable accessibilityRole="link" style={styles.backLink}>
          <Text style={styles.backText}>{t('catalog.title')}</Text>
        </Pressable>
      </Link>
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
        <View style={styles.feedback}>
          <Text>{t('catalog.notFound')}</Text>
        </View>
      ) : null}
      {!loading && !error && item && label ? (
        <View style={styles.content}>
          {item.product.imageUrl ? (
            <Image
              source={{ uri: item.product.imageUrl }}
              accessibilityLabel={label.name}
              resizeMode="cover"
              style={styles.image}
            />
          ) : (
            <View
              accessible
              accessibilityRole="image"
              accessibilityLabel={t('catalog.imageUnavailable')}
              style={[styles.image, styles.imagePlaceholder]}
            >
              <Text style={styles.imagePlaceholderText}>{t('catalog.imageUnavailable')}</Text>
            </View>
          )}
          <Text style={styles.eyebrow}>{t('catalog.productDetails')}</Text>
          <Text accessibilityRole="header" style={styles.heading}>
            {label.name}
          </Text>
          <VoiceGuidanceButton
            text={`${label.name}. ${label.description ?? ''}`}
            locale={locale}
          />
          {label.description ? <Text style={styles.description}>{label.description}</Text> : null}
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
          <View style={styles.unitOptions}>
            <Text style={styles.fieldLabel}>{t('catalog.chooseUnit')}</Text>
            {item.product.sellingUnits.map((unit) => (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: unit.id === selectedUnitId }}
                key={unit.id}
                onPress={() => {
                  setSelectedUnitId(unit.id);
                  setQuantity(1);
                }}
                style={[styles.unitOption, unit.id === selectedUnitId && styles.unitOptionSelected]}
              >
                <Text style={styles.unitOptionText}>
                  {getLocalizedSellingUnitName(unit, locale)} ·{' '}
                  {formatLocaleCurrency(unit.pricePaise, locale)}
                </Text>
              </Pressable>
            ))}
          </View>
          {bounds?.error ? (
            <View accessibilityRole="alert" style={styles.feedback}>
              <Text style={styles.errorText}>{bounds.error}</Text>
            </View>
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
            <Text style={styles.description}>{t('catalog.status.outOfStock')}</Text>
          ) : null}
          <View accessibilityLiveRegion="polite" style={styles.estimate}>
            <Text style={styles.estimateLabel}>{t('catalog.estimatedTotal')}</Text>
            <Text style={styles.estimateValue}>
              {estimate ? formatLocaleCurrency(estimate.totalPaise, locale) : '—'}
            </Text>
            {estimate ? (
              <Text style={styles.description}>
                {formatLocaleNumber(estimate.quantityBaseUnits, locale)}{' '}
                {t(`catalog.baseUnit.${item.product.baseUnit}`)}
              </Text>
            ) : null}
          </View>
          <Text style={styles.notice}>{t('catalog.availabilityEstimate')}</Text>
          {draftError ? (
            <Text accessibilityRole="alert" style={styles.errorText}>
              {draftError}
            </Text>
          ) : null}
          {item.availability !== 'out_of_stock' && selectedUnit && quantityBounds ? (
            <Button
              label={addingToOrder ? t('orderRequest.adding') : t('orderRequest.addToOrder')}
              disabled={!shopId || addingToOrder}
              onPress={() => {
                if (!shopId || addingToOrder) return;
                setAddingToOrder(true);
                setDraftError(null);
                void addMobileOrderDraftItem(shopId, {
                  productId: item.product.id,
                  sellingUnitId: selectedUnit.id,
                  sellingUnitQuantity: quantity,
                })
                  .then(() => router.push('/orders/new'))
                  .catch((addError: unknown) => {
                    setDraftError(
                      addError instanceof Error ? addError.message : t('validation.generic'),
                    );
                    setAddingToOrder(false);
                  });
              }}
            />
          ) : null}
          <Text style={styles.description}>
            {t('catalog.minimumOrder')}:{' '}
            {formatLocaleNumber(item.product.minOrderQuantityBase ?? 1, locale)}{' '}
            {t(`catalog.baseUnit.${item.product.baseUnit}`)}
            {item.product.maxOrderQuantityBase !== undefined
              ? ` · ${t('catalog.maximumOrder')}: ${formatLocaleNumber(item.product.maxOrderQuantityBase, locale)} ${t(`catalog.baseUnit.${item.product.baseUnit}`)}`
              : ''}
          </Text>
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: {
    flexGrow: 1,
    gap: spacing.md,
    padding: spacing.md,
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
  content: {
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  image: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: radii.medium,
    backgroundColor: colors.neutralSurface,
  },
  imagePlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  imagePlaceholderText: {
    color: colors.muted,
    fontSize: typography.body,
    textAlign: 'center',
  },
  eyebrow: {
    color: colors.primaryStrong,
    fontSize: typography.small,
    fontWeight: '700',
  },
  heading: {
    color: colors.text,
    fontSize: typography.heading,
    fontWeight: '700',
  },
  description: {
    color: colors.muted,
    fontSize: typography.body,
    lineHeight: 24,
  },
  unitOptions: {
    gap: spacing.sm,
  },
  fieldLabel: {
    color: colors.text,
    fontSize: typography.body,
    fontWeight: '700',
  },
  unitOption: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.small,
    backgroundColor: colors.surface,
  },
  unitOptionSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.successSurface,
  },
  unitOptionText: {
    color: colors.text,
    fontSize: typography.body,
    fontWeight: '700',
  },
  estimate: {
    gap: spacing.xs,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.medium,
    backgroundColor: colors.surface,
  },
  estimateLabel: {
    color: colors.muted,
    fontSize: typography.body,
  },
  estimateValue: {
    color: colors.text,
    fontSize: typography.heading,
    fontWeight: '700',
  },
  notice: {
    padding: spacing.md,
    borderLeftWidth: 4,
    borderLeftColor: colors.accent,
    borderRadius: radii.small,
    backgroundColor: colors.warningSurface,
    color: colors.text,
    fontSize: typography.body,
    lineHeight: 24,
  },
  feedback: {
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.medium,
    backgroundColor: colors.surface,
  },
  errorText: {
    color: colors.danger,
    fontSize: typography.body,
    fontWeight: '700',
  },
});
