'use client';

import { useMemo } from 'react';
import type { ReactNode } from 'react';

import { getPreferredLanguage, setPreferredLanguage } from '@maramaralu/supabase';
import type { ProfileLocalePreferenceStore } from '@maramaralu/i18n';

import { LanguageProvider } from '../i18n/language-provider';
import { ThemeProvider } from '../theme/theme-provider';
import { ShopSelectionProvider } from '../shop/shop-selection-provider';
import { AuthProvider, useAuth } from './auth-provider';
import { NotificationProvider } from './notification-provider';

function AuthenticatedLanguageProvider({ children }: { children: ReactNode }) {
  const { client, profile, user } = useAuth();
  const profilePreferences = useMemo<ProfileLocalePreferenceStore>(
    () => ({
      async getPreferredLocale(userId) {
        if (!client) return null;
        const locale = await getPreferredLanguage(client, userId);
        return locale === 'te' || locale === 'en' || locale === 'hi' ? locale : null;
      },
      async setPreferredLocale(userId, locale) {
        if (!client) throw new Error('Supabase is not configured.');
        await setPreferredLanguage(client, userId, locale);
      },
    }),
    [client],
  );

  return (
    <LanguageProvider
      profileId={profile && user ? user.id : undefined}
      profilePreferences={profilePreferences}
    >
      {children}
    </LanguageProvider>
  );
}

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <AuthProvider>
        <ShopSelectionProvider>
          <AuthenticatedLanguageProvider>
            <NotificationProvider>{children}</NotificationProvider>
          </AuthenticatedLanguageProvider>
        </ShopSelectionProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
