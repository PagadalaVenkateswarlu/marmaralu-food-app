'use client';

import { useId } from 'react';
import { useTranslation } from 'react-i18next';

import { useTheme } from '../theme/theme-provider';

export function ThemeSelector({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation();
  const { theme, ready, selectTheme, storageIssue } = useTheme();
  const selectId = useId();

  return (
    <section
      className={`theme-preference${compact ? ' theme-preference--compact' : ''}`}
      aria-labelledby={compact ? undefined : `${selectId}-heading`}
    >
      {!compact ? <h2 id={`${selectId}-heading`}>{t('settings.theme')}</h2> : null}
      <label className="theme-preference__label" htmlFor={selectId}>
        {t('settings.theme')}
      </label>
      <select
        id={selectId}
        aria-label={t('accessibility.themeSelector')}
        value={theme}
        disabled={!ready}
        onChange={(event) => {
          const value = event.currentTarget.value;
          if (value === 'light' || value === 'dark' || value === 'spice') selectTheme(value);
        }}
      >
        <option value="light">{t('settings.lightTheme')}</option>
        <option value="spice">{t('settings.spiceTheme')}</option>
        <option value="dark">{t('settings.darkTheme')}</option>
      </select>
      {storageIssue ? (
        <p className="theme-preference__error" role="alert">
          {t('settings.themeSaveFailed')}
        </p>
      ) : null}
    </section>
  );
}
