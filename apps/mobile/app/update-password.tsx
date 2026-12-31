import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button, TextInputField } from '../src/components/ui';
import { useAuth } from '../src/auth/auth-provider';
import { colors, spacing, typography } from '../src/theme/tokens';

export default function UpdatePasswordScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { client } = useAuth();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function updatePassword() {
    setError(null);
    if (password.length < 8) {
      setError(t('validation.required'));
      return;
    }
    if (!client) {
      setError(t('validation.generic'));
      return;
    }
    setBusy(true);
    try {
      const { error: updateError } = await client.auth.updateUser({ password });
      if (updateError) throw updateError;
      router.replace('/onboarding');
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : t('validation.generic'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.page}>
      <View style={styles.content}>
        <Text accessibilityRole="header" style={styles.heading}>
          {t('auth.updatePassword')}
        </Text>
        <TextInputField
          label={t('auth.password')}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
        />
        <Button
          label={busy ? t('auth.loading') : t('auth.updatePassword')}
          disabled={busy}
          onPress={() => void updatePassword()}
        />
        {error ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        ) : null}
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
  content: {
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
    gap: spacing.md,
  },
  heading: {
    color: colors.text,
    fontSize: typography.heading,
    fontWeight: '700',
  },
  error: {
    color: colors.danger,
    fontSize: typography.body,
    fontWeight: '700',
  },
});
