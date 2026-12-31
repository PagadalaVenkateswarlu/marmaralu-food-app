'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { I18nextProvider } from 'react-i18next';
import type { ReactNode } from 'react';

import {
  createI18nInstance,
  DEFAULT_LOCALE,
  isSupportedLocale,
  localeMetadata,
  PREFERRED_LOCALE_STORAGE_KEY,
} from '@maramaralu/i18n';
import type {
  LocaleCode,
  LocalePreferenceStorage,
  ProfileLocalePreferenceStore,
} from '@maramaralu/i18n';

type PreferenceIssue = 'local' | 'profile' | null;

interface LanguageContextValue {
  locale: LocaleCode;
  ready: boolean;
  profileConnected: boolean;
  preferenceIssue: PreferenceIssue;
  selectLocale(locale: LocaleCode): Promise<void>;
}

interface LanguageProviderProps {
  children: ReactNode;
  profileId?: string;
  profilePreferences?: ProfileLocalePreferenceStore;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

const devicePreferenceStorage: LocalePreferenceStorage = {
  async getPreferredLocale() {
    const storedLocale = window.localStorage.getItem(PREFERRED_LOCALE_STORAGE_KEY);
    return isSupportedLocale(storedLocale) ? storedLocale : null;
  },
  async setPreferredLocale(locale) {
    window.localStorage.setItem(PREFERRED_LOCALE_STORAGE_KEY, locale);
  },
};

export function LanguageProvider({
  children,
  profileId,
  profilePreferences,
}: LanguageProviderProps) {
  const [instance] = useState(() => createI18nInstance());
  const [locale, setLocale] = useState<LocaleCode>(DEFAULT_LOCALE);
  const [ready, setReady] = useState(false);
  const [preferenceIssue, setPreferenceIssue] = useState<PreferenceIssue>(null);

  useEffect(() => {
    let active = true;

    async function restorePreference() {
      let selectedLocale = DEFAULT_LOCALE;
      try {
        selectedLocale = (await devicePreferenceStorage.getPreferredLocale()) ?? DEFAULT_LOCALE;
      } catch {
        if (active) setPreferenceIssue('local');
      }

      if (profileId && profilePreferences) {
        try {
          const profileLocale = await profilePreferences.getPreferredLocale(profileId);
          if (profileLocale) {
            selectedLocale = profileLocale;
            try {
              await devicePreferenceStorage.setPreferredLocale(profileLocale);
            } catch {
              if (active) setPreferenceIssue('local');
            }
          }
        } catch {
          if (active) setPreferenceIssue('profile');
        }
      }

      try {
        await instance.changeLanguage(selectedLocale);
        if (active) {
          setLocale(selectedLocale);
          document.documentElement.lang = localeMetadata[selectedLocale].intlLocale.slice(0, 2);
        }
      } catch {
        if (active) setPreferenceIssue('local');
      } finally {
        if (active) setReady(true);
      }
    }

    void restorePreference();
    return () => {
      active = false;
    };
  }, [instance, profileId, profilePreferences]);

  const selectLocale = useCallback(
    async (nextLocale: LocaleCode) => {
      try {
        await devicePreferenceStorage.setPreferredLocale(nextLocale);
      } catch (error) {
        setPreferenceIssue('local');
        throw error;
      }

      await instance.changeLanguage(nextLocale);
      setLocale(nextLocale);
      document.documentElement.lang = localeMetadata[nextLocale].intlLocale.slice(0, 2);
      setPreferenceIssue(null);

      if (profileId && profilePreferences) {
        try {
          await profilePreferences.setPreferredLocale(profileId, nextLocale);
        } catch {
          setPreferenceIssue('profile');
        }
      }
    },
    [instance, profileId, profilePreferences],
  );

  const contextValue = useMemo(
    () => ({
      locale,
      ready,
      profileConnected: Boolean(profileId && profilePreferences),
      preferenceIssue,
      selectLocale,
    }),
    [locale, ready, profileId, profilePreferences, preferenceIssue, selectLocale],
  );

  return (
    <I18nextProvider i18n={instance}>
      <LanguageContext.Provider value={contextValue}>{children}</LanguageContext.Provider>
    </I18nextProvider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used inside LanguageProvider.');
  }
  return context;
}
