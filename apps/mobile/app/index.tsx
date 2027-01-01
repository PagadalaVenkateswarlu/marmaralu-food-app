import { Link } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import servingImage from '../assets/storefront/muri-serving.webp';
import { LanguageSelector } from '../src/components/ui';
import { useShopSelection } from '../src/shop/shop-selection-provider';
import { colors, radii, shadows, spacing, typography } from '../src/theme/tokens';

export default function HomeScreen() {
  const { t } = useTranslation();
  const { shops, selectedShopId, isLoading, error, selectShop, retry } = useShopSelection();
  const selectedShop = shops.find((shop) => shop.id === selectedShopId) ?? null;

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.header}>
        <View style={styles.brand}>
          <View style={styles.brandMark} accessibilityElementsHidden importantForAccessibility="no">
            <Text style={styles.brandMarkText}>M</Text>
          </View>
          <View>
            <Text style={styles.brandName}>Maramaralu</Text>
            <Text style={styles.brandSubtitle}>Business Suite</Text>
          </View>
        </View>
        <LanguageSelector compact />
      </View>

      <View style={styles.storeChooser}>
        <Text style={styles.storeLabel}>{t('tenant.chooseShop')}</Text>
        {shops.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.storeChoices}
          >
            {shops.map((shop) => (
              <Pressable
                key={shop.id}
                accessibilityRole="button"
                accessibilityState={{ selected: selectedShopId === shop.id }}
                onPress={() => selectShop(shop.id)}
                style={[
                  styles.storeChoice,
                  selectedShopId === shop.id && styles.storeChoiceSelected,
                ]}
              >
                <Text style={styles.storeChoiceText}>
                  {shop.name}
                  {shop.city ? ` · ${shop.city}` : ''}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        ) : null}
        {isLoading ? <Text style={styles.storeStatus}>{t('auth.loading')}</Text> : null}
        {error ? (
          <Pressable accessibilityRole="button" onPress={retry}>
            <Text accessibilityRole="alert" style={styles.storeError}>
              {error} · {t('actions.retry')}
            </Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.hero}>
        <View style={styles.heroImage}>
          <Image
            source={servingImage}
            accessibilityLabel={t('app.imageUseNote')}
            resizeMode="cover"
            style={styles.image}
          />
          <View style={styles.imageNote}>
            <Text style={styles.imageNoteText}>{t('app.imageUseNote')}</Text>
          </View>
        </View>
        <View style={styles.heroContent}>
          <Text style={styles.eyebrow}>{t('app.customerOrdering')}</Text>
          <Text accessibilityRole="header" style={styles.heading}>
            {selectedShop?.name ?? t('app.storefrontHeadline')}
          </Text>
          <Text style={styles.description}>{t('app.storefrontDescription')}</Text>
          <View style={styles.primaryActions}>
            <Link href="/products" asChild>
              <Pressable accessibilityRole="link" style={[styles.action, styles.primaryAction]}>
                <Text style={[styles.actionText, styles.primaryActionText]}>
                  {t('catalog.title')}
                </Text>
              </Pressable>
            </Link>
            <Link href="/account" asChild>
              <Pressable accessibilityRole="link" style={[styles.action, styles.secondaryAction]}>
                <Text style={styles.actionText}>{t('customerProfile.orderHistory')}</Text>
              </Pressable>
            </Link>
          </View>
        </View>
      </View>

      <View style={styles.quickLinks}>
        <Link href="/sign-in" asChild>
          <Pressable accessibilityRole="link" style={styles.quickLink}>
            <Text style={styles.quickLinkText}>{t('auth.title')}</Text>
          </Pressable>
        </Link>
        <Link href="/settings" asChild>
          <Pressable accessibilityRole="link" style={styles.quickLink}>
            <Text style={styles.quickLinkText}>{t('navigation.settings')}</Text>
          </Pressable>
        </Link>
      </View>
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
  header: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  brandMark: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: radii.medium,
    backgroundColor: colors.primary,
  },
  brandMarkText: {
    color: colors.surface,
    fontSize: typography.small,
    fontWeight: '800',
  },
  brandName: {
    color: colors.text,
    fontSize: typography.body,
    fontWeight: '800',
  },
  brandSubtitle: {
    color: colors.muted,
    fontSize: typography.small,
  },
  storeChooser: { gap: spacing.sm },
  storeLabel: { color: colors.text, fontSize: typography.body, fontWeight: '700' },
  storeChoices: { gap: spacing.sm },
  storeChoice: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.small,
    backgroundColor: colors.surface,
  },
  storeChoiceSelected: { borderColor: colors.primary, backgroundColor: colors.successSurface },
  storeChoiceText: { color: colors.text, fontSize: typography.small, fontWeight: '700' },
  storeStatus: { color: colors.muted, fontSize: typography.small },
  storeError: { color: colors.danger, fontSize: typography.small, fontWeight: '700' },
  hero: {
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.large,
    backgroundColor: colors.surface,
    ...shadows.card,
  },
  heroImage: {
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: colors.neutralSurface,
  },
  image: {
    width: '100%',
    height: 220,
  },
  imageNote: {
    position: 'absolute',
    right: spacing.sm,
    bottom: spacing.sm,
    maxWidth: '90%',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radii.small,
    backgroundColor: 'rgba(255,255,255,0.94)',
  },
  imageNoteText: {
    color: colors.muted,
    fontSize: 12,
  },
  heroContent: {
    gap: spacing.sm,
    padding: spacing.lg,
  },
  eyebrow: {
    color: colors.primaryStrong,
    fontSize: typography.small,
    fontWeight: '700',
  },
  heading: {
    color: colors.text,
    fontSize: typography.heading,
    fontWeight: '800',
    lineHeight: 34,
  },
  description: {
    color: colors.muted,
    fontSize: typography.body,
    lineHeight: 24,
  },
  primaryActions: {
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  action: {
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radii.small,
  },
  primaryAction: {
    backgroundColor: colors.primary,
  },
  secondaryAction: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  actionText: {
    color: colors.primaryStrong,
    fontSize: typography.body,
    fontWeight: '700',
  },
  primaryActionText: {
    color: colors.surface,
  },
  quickLinks: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  quickLink: {
    minWidth: '45%',
    flexGrow: 1,
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.small,
    backgroundColor: colors.surface,
  },
  quickLinkText: {
    color: colors.primaryStrong,
    fontSize: typography.small,
    fontWeight: '700',
  },
});
