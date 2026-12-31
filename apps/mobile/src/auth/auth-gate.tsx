import { useEffect } from 'react';
import { useRouter, useSegments } from 'expo-router';
import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { canAccessProtectedArea } from '@maramaralu/domain';
import type { ProtectedArea } from '@maramaralu/domain';

import { useAuth } from './auth-provider';
import { Button } from '../components/ui';
import { colors, spacing, typography } from '../theme/tokens';

function redirectForRole(role: 'customer' | 'staff' | 'owner') {
  if (role === 'owner') return '/owner' as const;
  if (role === 'staff') return '/staff' as const;
  return '/account' as const;
}

export function AuthGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const segments = useSegments();
  const { error, profile, refresh, role, status, user } = useAuth();
  const { t } = useTranslation();
  const route = segments[0] ?? '';
  const protectedArea: ProtectedArea | null =
    route === 'account'
      ? 'account'
      : route === 'orders'
        ? 'orders'
        : route === 'staff'
          ? 'staff'
          : route === 'owner'
            ? 'owner'
            : null;
  const isOnboarding = route === 'onboarding';
  const isUpdatePassword = route === 'update-password';
  const requiresAuthentication = Boolean(protectedArea || isOnboarding || isUpdatePassword);

  useEffect(() => {
    if (status === 'loading') return;

    const isSignIn = route === 'sign-in';

    if ((protectedArea || isOnboarding || isUpdatePassword) && !user) {
      router.replace('/sign-in');
      return;
    }

    if (user && (isOnboarding || isSignIn)) {
      router.replace(profile ? redirectForRole(role) : '/onboarding');
      return;
    }

    if (user && !profile && protectedArea && !isOnboarding && !isUpdatePassword) {
      router.replace('/onboarding');
      return;
    }

    if (user && protectedArea && !canAccessProtectedArea(role, protectedArea)) {
      router.replace('/account');
    }
  }, [profile, role, route, router, status, user]);

  if (status === 'loading' && requiresAuthentication) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator accessibilityLabel={t('auth.loading')} color={colors.primary} />
        <Text style={styles.text}>{t('auth.loading')}</Text>
      </View>
    );
  }

  if (status === 'error' && requiresAuthentication) {
    return (
      <View style={styles.loading}>
        <Text accessibilityRole="alert" style={styles.text}>
          {error ?? t('validation.generic')}
        </Text>
        <Button label={t('actions.retry')} onPress={() => void refresh().catch(() => undefined)} />
      </View>
    );
  }

  return children;
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.background,
  },
  text: {
    color: colors.text,
    fontSize: typography.body,
  },
});
