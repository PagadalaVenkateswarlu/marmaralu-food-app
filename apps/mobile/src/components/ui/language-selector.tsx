import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { isSupportedLocale, localeMetadata, SUPPORTED_LOCALES } from '@maramaralu/i18n';
import { useLanguage } from '../../i18n/language-provider';
import { colors, radii, spacing, touchTarget, typography } from '../../theme/tokens';

export function LanguageSelector({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation();
  const { locale, ready, profileConnected, preferenceIssue, selectLocale } = useLanguage();
  const [selectionFailed, setSelectionFailed] = useState(false);
  const [selectionSaved, setSelectionSaved] = useState(false);

  async function handleSelect(value: string) {
    if (!isSupportedLocale(value)) return;
    setSelectionFailed(false);
    setSelectionSaved(false);
    try {
      await selectLocale(value);
      setSelectionSaved(true);
    } catch {
      setSelectionFailed(true);
    }
  }

  return (
    <View style={[styles.container, compact && styles.compactContainer]}>
      {!compact ? (
        <Text accessibilityRole="header" style={styles.heading}>
          {t('language.choose')}
        </Text>
      ) : null}
      <Text style={[styles.label, compact && styles.compactLabel]}>{t('language.label')}</Text>
      <View
        style={[styles.options, compact && styles.compactOptions]}
        accessibilityLabel={t('accessibility.languageSelector')}
      >
        {SUPPORTED_LOCALES.map((supportedLocale) => {
          const selected = locale === supportedLocale;
          return (
            <Pressable
              key={supportedLocale}
              accessibilityRole="button"
              accessibilityLabel={`${localeMetadata[supportedLocale].nativeName}${selected ? `, ${t('language.selected')}` : ''}`}
              accessibilityState={{ disabled: !ready, selected }}
              disabled={!ready}
              onPress={() => void handleSelect(supportedLocale)}
              style={[
                styles.option,
                compact && styles.compactOption,
                selected && styles.optionSelected,
              ]}
            >
              <Text style={[styles.optionText, selected && styles.optionTextSelected]}>
                {localeMetadata[supportedLocale].nativeName}
                {selected ? ' ✓' : ''}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {!compact ? (
        <>
          <Text style={styles.help}>{t('help.language')}</Text>
          <Text style={styles.note}>
            {profileConnected ? t('language.profileConnected') : t('language.profileNotConnected')}
          </Text>
        </>
      ) : null}
      {selectionSaved ? (
        <Text accessibilityLiveRegion="polite" style={styles.success}>
          {t('language.savedOnDevice')}
        </Text>
      ) : null}
      {preferenceIssue ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {preferenceIssue === 'profile'
            ? t('language.profileSyncFailed')
            : t('language.saveFailed')}
        </Text>
      ) : selectionFailed ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {t('language.saveFailed')}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    gap: spacing.sm,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.medium,
    backgroundColor: colors.background,
  },
  compactContainer: {
    width: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
  },
  heading: {
    color: colors.text,
    fontSize: typography.subheading,
    fontWeight: '700',
  },
  label: {
    color: colors.text,
    fontSize: typography.body,
    fontWeight: '700',
  },
  compactLabel: {
    color: colors.muted,
    fontSize: typography.small,
  },
  options: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  compactOptions: {
    flexWrap: 'nowrap',
    gap: spacing.xs,
  },
  option: {
    minHeight: touchTarget,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.small,
    backgroundColor: colors.surface,
  },
  compactOption: {
    minHeight: 36,
    paddingHorizontal: spacing.sm,
  },
  optionSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.successSurface,
  },
  optionText: {
    color: colors.text,
    fontSize: typography.body,
    fontWeight: '600',
  },
  optionTextSelected: {
    color: colors.primaryStrong,
  },
  help: {
    color: colors.muted,
    fontSize: typography.small,
    lineHeight: 20,
  },
  note: {
    color: colors.muted,
    fontSize: typography.small,
    lineHeight: 20,
  },
  error: {
    color: colors.danger,
    fontSize: typography.small,
    fontWeight: '700',
  },
  success: {
    color: colors.primaryStrong,
    fontSize: typography.small,
    fontWeight: '700',
  },
});
