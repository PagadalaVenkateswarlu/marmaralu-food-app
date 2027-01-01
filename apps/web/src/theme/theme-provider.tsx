'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

export type ThemeMode = 'light' | 'dark' | 'spice';

const PREFERRED_THEME_STORAGE_KEY = 'maramaralu.preferred-theme';

interface ThemeContextValue {
  theme: ThemeMode;
  ready: boolean;
  storageIssue: boolean;
  selectTheme(theme: ThemeMode): void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function isThemeMode(value: string | null): value is ThemeMode {
  return value === 'light' || value === 'dark' || value === 'spice';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<ThemeMode>('light');
  const [ready, setReady] = useState(false);
  const [storageIssue, setStorageIssue] = useState(false);

  useEffect(() => {
    let restoredTheme: ThemeMode = 'light';
    try {
      const storedTheme = window.localStorage.getItem(PREFERRED_THEME_STORAGE_KEY);
      if (isThemeMode(storedTheme)) restoredTheme = storedTheme;
    } catch {
      setStorageIssue(true);
    }

    document.documentElement.dataset.theme = restoredTheme;
    setTheme(restoredTheme);
    setReady(true);
  }, []);

  const selectTheme = useCallback((nextTheme: ThemeMode) => {
    document.documentElement.dataset.theme = nextTheme;
    setTheme(nextTheme);

    try {
      window.localStorage.setItem(PREFERRED_THEME_STORAGE_KEY, nextTheme);
      setStorageIssue(false);
    } catch {
      setStorageIssue(true);
    }
  }, []);

  const contextValue = useMemo(
    () => ({ theme, ready, storageIssue, selectTheme }),
    [ready, selectTheme, storageIssue, theme],
  );

  return <ThemeContext.Provider value={contextValue}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used inside ThemeProvider.');
  }
  return context;
}
