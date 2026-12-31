import { Link } from 'expo-router';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  Button,
  ConfirmationDialog,
  EmptyState,
  ErrorState,
  IconLabel,
  LanguageSelector,
  LoadingState,
  PickupSelector,
  ProductCard,
  QuantityStepper,
  StatusBadge,
  TextInputField,
} from '../src/components/ui';
import { designSystemProductPreview } from '../src/demo/design-system-data';
import { useLanguage } from '../src/i18n/language-provider';
import { colors, radii, shadows, spacing, typography } from '../src/theme/tokens';

export default function DesignSystemScreen() {
  const { t } = useTranslation();
  const { locale } = useLanguage();
  const [quantity, setQuantity] = useState(1);
  const [productName, setProductName] = useState('');
  const [pickup, setPickup] = useState({ pickupDate: '', startTime: '', endTime: '' });
  const [dialogVisible, setDialogVisible] = useState(false);
  const [notice, setNotice] = useState('');

  return (
    <ScrollView
      contentContainerStyle={styles.scrollContent}
      style={styles.scroll}
      accessibilityLabel={t('demo.title')}
    >
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={styles.eyebrow}>{t('app.customerOrdering')}</Text>
          <Text accessibilityRole="header" style={styles.title}>
            {t('demo.title')}
          </Text>
          <Text style={styles.body}>{t('demo.intro')}</Text>
          <Text style={styles.notice}>{t('demo.previewNotice')}</Text>
          <Link href="/" asChild>
            <Pressable accessibilityRole="link" style={styles.backLink}>
              <Text style={styles.linkText}>{t('actions.backToStart')}</Text>
            </Pressable>
          </Link>
          <LanguageSelector />
        </View>

        <Section title={t('demo.sectionTokens')}>
          <View style={styles.swatches}>
            <ColorSwatch
              label={t('demo.tokenPrimary')}
              hex="#176B45"
              color={colors.primary}
              foreground={colors.surface}
            />
            <ColorSwatch label={t('demo.tokenAccent')} hex="#F3C84B" color={colors.accent} />
            <ColorSwatch label={t('demo.tokenSurface')} hex="#FFFFFF" color={colors.surface} />
            <ColorSwatch
              label={t('demo.tokenBackground')}
              hex="#F7F8F2"
              color={colors.background}
            />
            <ColorSwatch
              label={t('demo.tokenError')}
              hex="#9C2C25"
              color={colors.danger}
              foreground={colors.surface}
            />
          </View>
          <Text style={styles.body}>{t('demo.tokenBodyHelp')}</Text>
        </Section>

        <Section title={t('demo.sectionButtons')}>
          <View style={styles.row}>
            <Button
              label={t('actions.continue')}
              onPress={() => setNotice(t('demo.primaryButtonNotice'))}
            />
            <Button
              label={t('actions.viewDetails')}
              onPress={() => setNotice(t('demo.secondaryButtonNotice'))}
              variant="secondary"
            />
            <Button
              label={t('demo.removeSample')}
              onPress={() => setDialogVisible(true)}
              variant="danger"
            />
            <Button
              label={t('actions.unavailable')}
              onPress={() => undefined}
              disabled
              accessibilityHint={t('demo.unavailableHelp')}
            />
          </View>
          <View style={styles.row}>
            <IconLabel icon={<Text>✓</Text>} label={t('demo.ready')} />
            <IconLabel icon={<Text>!</Text>} label={t('demo.attention')} />
          </View>
          {notice ? (
            <Text accessibilityLiveRegion="polite" style={styles.notice}>
              {notice}
            </Text>
          ) : null}
        </Section>

        <Section title={t('demo.sectionInputs')}>
          <TextInputField
            label={t('fields.productName')}
            value={productName}
            onChangeText={setProductName}
            helperText={t('help.productName')}
            placeholder={t('demo.productPlaceholder')}
          />
          <TextInputField
            label={t('fields.phoneNumber')}
            value=""
            editable={false}
            error={t('validation.phoneNumber')}
          />
          <QuantityStepper
            label={t('demo.sampleQuantity')}
            locale={locale}
            accessibilityLabels={{
              increase: t('accessibility.increaseQuantity'),
              decrease: t('accessibility.decreaseQuantity'),
            }}
            value={quantity}
            onValueChange={setQuantity}
            min={1}
            max={10}
            unitLabel={t('demo.packUnit')}
          />
        </Section>

        <Section title={t('demo.sectionProductStatus')}>
          <ProductCard
            {...designSystemProductPreview}
            name={t('demo.sampleProductName')}
            description={t('demo.sampleProductDescription')}
            priceLabel={t('demo.priceExample')}
            imagePlaceholderAccessibilityLabel={t('demo.photoPlaceholderAlt')}
            imagePlaceholderCaption={t('demo.photoPlaceholder')}
          />
          <View style={styles.stateList}>
            <StatusBadge label={t('orderStatus.ready')} tone="success" />
            <StatusBadge label={t('demo.pendingStatus')} tone="warning" />
            <StatusBadge label={t('demo.failedStatus')} tone="danger" />
            <StatusBadge label={t('demo.unknownStatus')} tone="neutral" />
          </View>
        </Section>

        <Section title={t('demo.sectionPickup')}>
          <PickupSelector
            value={pickup}
            onChange={setPickup}
            labels={{
              window: t('fields.pickupWindow'),
              date: t('fields.pickupDate'),
              startTime: t('fields.pickupStartTime'),
              endTime: t('fields.pickupEndTime'),
              dateHelp: t('help.pickupWindow'),
              datePlaceholder: 'YYYY-MM-DD',
              timePlaceholder: 'HH:MM',
            }}
          />
        </Section>

        <Section title={t('demo.sectionStates')}>
          <LoadingState label={t('demo.loadingLabel')} />
          <EmptyState
            title={t('demo.emptyTitle')}
            description={t('demo.emptyDescription')}
            actionLabel={t('demo.emptyAction')}
            onAction={() => setNotice(t('demo.emptyActionNotice'))}
          />
          <ErrorState
            title={t('demo.errorTitle')}
            message={t('demo.errorMessage')}
            retryLabel={t('actions.retry')}
            onRetry={() => setNotice(t('demo.retryNotice'))}
          />
        </Section>
      </View>
      <ConfirmationDialog
        visible={dialogVisible}
        title={t('demo.dialogTitle')}
        description={t('demo.dialogDescription')}
        confirmLabel={t('demo.dialogConfirm')}
        onConfirm={() => {
          setDialogVisible(false);
          setNotice(t('demo.dialogNotice'));
        }}
        onDismiss={() => setDialogVisible(false)}
      />
    </ScrollView>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>
        {title}
      </Text>
      {children}
    </View>
  );
}

function ColorSwatch({
  label,
  hex,
  color,
  foreground = colors.text,
}: {
  label: string;
  hex: string;
  color: string;
  foreground?: string;
}) {
  return (
    <View style={[styles.swatch, { backgroundColor: color }]}>
      <Text style={[styles.swatchLabel, { color: foreground }]}>{label}</Text>
      <Text style={[styles.swatchHex, { color: foreground }]}>{hex}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    padding: spacing.md,
  },
  content: {
    width: '100%',
    maxWidth: 980,
    alignSelf: 'center',
    gap: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  header: {
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  eyebrow: {
    color: colors.primaryStrong,
    fontSize: typography.small,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  title: {
    color: colors.text,
    fontSize: typography.display,
    fontWeight: '700',
  },
  body: {
    color: colors.muted,
    fontSize: typography.body,
    lineHeight: 24,
  },
  notice: {
    padding: spacing.md,
    borderLeftWidth: 4,
    borderLeftColor: '#b18712',
    borderRadius: radii.small,
    backgroundColor: '#fff8df',
    color: colors.text,
    fontSize: typography.body,
    lineHeight: 24,
  },
  backLink: {
    minHeight: 48,
    alignSelf: 'flex-start',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  linkText: {
    color: colors.primaryStrong,
    fontSize: typography.body,
    fontWeight: '700',
  },
  section: {
    gap: spacing.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.large,
    backgroundColor: colors.surface,
    ...shadows.card,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: typography.subheading,
    fontWeight: '700',
  },
  swatches: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  swatch: {
    minWidth: 140,
    minHeight: 96,
    flexGrow: 1,
    justifyContent: 'space-between',
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.medium,
  },
  swatchLabel: {
    color: colors.text,
    fontSize: typography.body,
    fontWeight: '700',
  },
  swatchHex: {
    color: colors.text,
    fontSize: typography.small,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
  },
  stateList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
});
