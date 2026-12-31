import { Link } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { LanguageSelector } from '../src/components/ui';
import { colors, spacing, typography } from '../src/theme/tokens';

export default function SettingsScreen() {
  const { t } = useTranslation();

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.content}>
        <Text style={styles.eyebrow}>{t('app.customerOrdering')}</Text>
        <Text accessibilityRole="header" style={styles.heading}>
          {t('settings.title')}
        </Text>
        <Text style={styles.description}>{t('settings.description')}</Text>
        <Link href="/" asChild>
          <Pressable accessibilityRole="link" style={styles.backLink}>
            <Text style={styles.linkText}>{t('actions.backToStart')}</Text>
          </Pressable>
        </Link>
        <LanguageSelector />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: {
    flexGrow: 1,
    padding: spacing.md,
    backgroundColor: colors.background,
  },
  content: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xl,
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
  backLink: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  linkText: {
    color: colors.primaryStrong,
    fontSize: typography.body,
    fontWeight: '700',
  },
});
