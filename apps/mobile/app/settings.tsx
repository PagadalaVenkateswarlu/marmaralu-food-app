import { Link } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { LanguageSelector } from '../src/components/ui';
import { colors, spacing, typography } from '../src/theme/tokens';
import { useAuth } from '../src/auth/auth-provider';
import {
  getVoiceGuidancePreference,
  saveVoiceGuidancePreference,
} from '@maramaralu/supabase';

export default function SettingsScreen() {
  const { t } = useTranslation();
  const { client, user } = useAuth();
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void AsyncStorage.getItem('maramaralu.voice-guidance').then((stored) => {
      if (stored === 'false') setVoiceEnabled(false);
    });
    if (!client || !user) return;
    void getVoiceGuidancePreference(client, user.id)
      .then(setVoiceEnabled)
      .catch((issue) => setError(issue instanceof Error ? issue.message : t('validation.generic')));
  }, [client, t, user]);

  async function updateVoiceEnabled(enabled: boolean) {
    if (!client) return;
    setVoiceEnabled(enabled);
    await AsyncStorage.setItem('maramaralu.voice-guidance', enabled ? 'true' : 'false');
    try {
      await saveVoiceGuidancePreference(client, enabled);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : t('validation.generic'));
    }
  }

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
        <View style={styles.voiceSetting}>
          <View>
            <Text style={styles.settingTitle}>{t('settings.voiceGuidance')}</Text>
            <Text style={styles.description}>
              {voiceEnabled
                ? t('settings.voiceGuidanceEnabled')
                : t('settings.voiceGuidanceDisabled')}
            </Text>
          </View>
          <Switch
            accessibilityLabel={t('settings.voiceGuidance')}
            value={voiceEnabled}
            onValueChange={(value) => void updateVoiceEnabled(value)}
          />
        </View>
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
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
  voiceSetting: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  settingTitle: {
    color: colors.text,
    fontSize: typography.body,
    fontWeight: '700',
  },
  error: {
    color: colors.danger,
    fontSize: typography.body,
  },
});
