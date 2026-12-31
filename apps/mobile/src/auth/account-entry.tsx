import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '../components/ui';
import { useAuth } from './auth-provider';
import { colors, spacing, typography } from '../theme/tokens';

interface AccountEntryProps {
  roleName: string;
}

export function AccountEntry({ roleName }: AccountEntryProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const { client, pendingMemberships, profile } = useAuth();
  const [error, setError] = useState<string | null>(null);

  async function signOut() {
    if (!client) {
      setError(t('validation.generic'));
      return;
    }
    const { error: signOutError } = await client.auth.signOut();
    if (signOutError) {
      setError(signOutError.message);
      return;
    }
    router.replace('/sign-in');
  }

  return (
    <View style={styles.page}>
      <View style={styles.content}>
        <Text accessibilityRole="header" style={styles.heading}>
          {profile?.fullName ?? roleName}
        </Text>
        <Text style={styles.description}>{roleName}</Text>
        {profile ? <Text style={styles.description}>{profile.phoneNumber}</Text> : null}
        {pendingMemberships.length > 0 ? (
          <Text accessibilityLiveRegion="polite" style={styles.description}>
            {t('auth.invitePending')}
          </Text>
        ) : null}
        <Button
          label={t('navigation.settings')}
          variant="secondary"
          onPress={() => router.push('/settings')}
        />
        {error ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        ) : null}
        <Button label={t('auth.signOut')} onPress={() => void signOut()} />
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
    padding: spacing.lg,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  heading: {
    color: colors.text,
    fontSize: typography.heading,
    fontWeight: '700',
  },
  description: {
    color: colors.muted,
    fontSize: typography.body,
  },
  error: {
    color: colors.danger,
    fontSize: typography.body,
    fontWeight: '700',
  },
});
