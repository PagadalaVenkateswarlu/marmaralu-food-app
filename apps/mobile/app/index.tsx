import { Link } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { LanguageSelector } from '../src/components/ui';
import { colors, radii, spacing, typography } from '../src/theme/tokens';

export default function HomeScreen() {
  const { t } = useTranslation();

  return (
    <View style={styles.page}>
      <View style={styles.container}>
        <Text style={styles.brand}>{t('app.customerOrdering')}</Text>
        <Text accessibilityRole="header" style={styles.heading}>
          {t('app.welcome')}
        </Text>
        <Text style={styles.status}>{t('app.mobileReady')}</Text>
        <LanguageSelector />
        <View style={styles.links}>
          <Link href="/products" asChild>
            <Pressable accessibilityRole="link" style={styles.link}>
              <Text style={styles.linkText}>{t('catalog.title')}</Text>
            </Pressable>
          </Link>
          <Link href="/sign-in" asChild>
            <Pressable accessibilityRole="link" style={styles.link}>
              <Text style={styles.linkText}>{t('auth.title')}</Text>
            </Pressable>
          </Link>
          <Link href="./settings" asChild>
            <Pressable accessibilityRole="link" style={styles.link}>
              <Text style={styles.linkText}>{t('navigation.settings')}</Text>
            </Pressable>
          </Link>
          <Link href="/design-system" asChild>
            <Pressable accessibilityRole="link" style={styles.link}>
              <Text style={styles.linkText}>{t('actions.viewDesignSystem')}</Text>
            </Pressable>
          </Link>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.md,
    backgroundColor: colors.background,
  },
  container: {
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.large,
    backgroundColor: colors.surface,
  },
  brand: {
    color: colors.primaryStrong,
    fontSize: typography.body,
    fontWeight: '700',
  },
  heading: {
    color: colors.text,
    fontSize: typography.heading,
    fontWeight: '700',
    textAlign: 'center',
  },
  status: {
    color: colors.muted,
    fontSize: typography.body,
  },
  links: {
    width: '100%',
    gap: spacing.xs,
  },
  link: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  linkText: {
    color: colors.primaryStrong,
    fontSize: typography.body,
    fontWeight: '700',
  },
});
