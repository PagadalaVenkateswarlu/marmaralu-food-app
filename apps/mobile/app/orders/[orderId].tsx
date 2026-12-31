import { Link, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { CustomerOrderTracking } from '@maramaralu/domain';
import { getCustomerOrderTracking } from '@maramaralu/supabase';
import {
  formatLocaleCurrency,
  formatLocaleDateOnly,
  formatLocaleDateTime,
  formatLocaleNumber,
} from '@maramaralu/i18n';

import { useAuth } from '../../src/auth/auth-provider';
import { ErrorState, LoadingState, StatusBadge } from '../../src/components/ui';
import { useLanguage } from '../../src/i18n/language-provider';
import { colors, radii, spacing, typography } from '../../src/theme/tokens';

export default function CustomerOrderScreen() {
  const { t } = useTranslation();
  const { locale } = useLanguage();
  const { client, error: authError, profile, status } = useAuth();
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const [tracking, setTracking] = useState<CustomerOrderTracking | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  const loadOrder = useCallback(async () => {
    if (status === 'loading') return;
    if (status !== 'authenticated' || !profile) {
      setError(authError ?? t('validation.generic'));
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      if (!client) throw new Error('Supabase is not configured for this application.');
      setTracking(await getCustomerOrderTracking(client, orderId));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : t('validation.generic'));
      setTracking(null);
    } finally {
      setLoading(false);
    }
  }, [authError, client, orderId, profile, status, t]);

  useEffect(() => {
    void loadOrder();
  }, [loadOrder, retry]);

  const order = tracking?.order ?? null;

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Link href="/products" asChild>
        <Pressable accessibilityRole="link" style={styles.backLink}>
          <Text style={styles.backText}>{t('catalog.title')}</Text>
        </Pressable>
      </Link>
      {loading ? <LoadingState label={t('orderRequest.loading')} /> : null}
      {error ? (
        <ErrorState
          title={t('catalog.errorTitle')}
          message={error}
          retryLabel={t('catalog.retry')}
          onRetry={() => setRetry((value) => value + 1)}
        />
      ) : null}
      {!loading && !error && !tracking ? (
        <View accessibilityRole="alert" style={styles.section}>
          <Text style={styles.description}>{t('orderRequest.notFound')}</Text>
        </View>
      ) : null}
      {!loading && !error && tracking && order ? (
        <View style={styles.section}>
          <Text style={styles.eyebrow}>{t('orderRequest.confirmationTitle')}</Text>
          <Text accessibilityRole="header" style={styles.heading}>
            {t('orderRequest.tracking')}
          </Text>
          <View style={styles.reference}>
            <Text style={styles.description}>{t('orderRequest.orderReference')}</Text>
            <Text style={styles.referenceValue}>{order.orderNumber}</Text>
          </View>
          <StatusBadge label={t(`orderStatus.${order.status}`)} />
          <View style={styles.details}>
            <Text style={styles.sectionTitle}>{t('fulfilment.timeline')}</Text>
            {tracking.timeline.map((event, index) => (
              <View
                key={`${event.status}-${event.occurredAt}-${index}`}
                style={styles.timelineRow}
                accessibilityLabel={`${t(`orderStatus.${event.status}`)} ${formatLocaleDateTime(event.occurredAt, locale)}`}
              >
                <Text style={styles.description}>{t(`orderStatus.${event.status}`)}</Text>
                <Text style={styles.timelineDate}>
                  {formatLocaleDateTime(event.occurredAt, locale)}
                </Text>
              </View>
            ))}
          </View>
          <View style={styles.details}>
            <Text style={styles.sectionTitle}>{t('orderRequest.pickupDetails')}</Text>
            <Text style={styles.description}>
              {t('orderRequest.pickupDate')}:&nbsp;
              {formatLocaleDateOnly(order.pickupWindow.pickupDate, locale)}
            </Text>
            <Text style={styles.description}>
              {t('orderRequest.pickupWindow')}:&nbsp;
              {order.pickupWindow.startTime}–{order.pickupWindow.endTime}
            </Text>
          </View>
          <View style={styles.details}>
            <Text style={styles.sectionTitle}>{t('orderRequest.items')}</Text>
            {order.items.map((item) => (
              <View key={item.id} style={styles.itemRow}>
                <Text style={[styles.description, styles.itemName]}>
                  {item.productNameSnapshot} ·{' '}
                  {formatLocaleNumber(item.sellingUnitQuantity, locale)}{' '}
                  {item.sellingUnitNameSnapshot}
                </Text>
                <Text style={styles.itemPrice}>
                  {formatLocaleCurrency(item.lineTotalPaise, locale)}
                </Text>
              </View>
            ))}
          </View>
          {order.customerNote ? (
            <View style={styles.details}>
              <Text style={styles.sectionTitle}>{t('orderRequest.customerNote')}</Text>
              <Text style={styles.description}>{order.customerNote}</Text>
            </View>
          ) : null}
          <View style={styles.total}>
            <Text style={styles.description}>{t('orderRequest.confirmedTotal')}</Text>
            <Text style={styles.totalValue}>{formatLocaleCurrency(order.totalPaise, locale)}</Text>
          </View>
          <Link href="/products" asChild>
            <Pressable accessibilityRole="link" style={styles.browseButton}>
              <Text style={styles.browseButtonText}>{t('orderRequest.browseProducts')}</Text>
            </Pressable>
          </Link>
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
  reference: {
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: radii.small,
    backgroundColor: colors.neutralSurface,
  },
  referenceValue: {
    color: colors.text,
    fontSize: typography.subheading,
    fontWeight: '700',
  },
  details: {
    gap: spacing.sm,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderColor: colors.border,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: typography.body,
    fontWeight: '700',
  },
  description: {
    color: colors.muted,
    fontSize: typography.body,
    lineHeight: 24,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  itemName: {
    flex: 1,
  },
  itemPrice: {
    color: colors.text,
    fontSize: typography.body,
    fontWeight: '700',
  },
  timelineRow: {
    gap: spacing.xs,
    paddingVertical: spacing.xs,
  },
  timelineDate: {
    color: colors.muted,
    fontSize: typography.small,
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
  browseButton: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderWidth: 2,
    borderColor: colors.primary,
    borderRadius: radii.small,
    backgroundColor: colors.primary,
  },
  browseButtonText: {
    color: colors.surface,
    fontSize: typography.body,
    fontWeight: '700',
  },
});
