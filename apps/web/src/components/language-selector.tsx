'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { isSupportedLocale, localeMetadata, SUPPORTED_LOCALES } from '@maramaralu/i18n';
import { useLanguage } from '../i18n/language-provider';

export function LanguageSelector() {
  const { t } = useTranslation();
  const { locale, ready, profileConnected, preferenceIssue, selectLocale } = useLanguage();
  const [selectionFailed, setSelectionFailed] = useState(false);
  const [selectionSaved, setSelectionSaved] = useState(false);

  async function handleChange(value: string) {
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
    <section className="language-preference" aria-labelledby="language-preference-heading">
      <h2 id="language-preference-heading">{t('language.choose')}</h2>
      <label className="language-preference__label" htmlFor="preferred-language">
        {t('language.label')}
      </label>
      <select
        id="preferred-language"
        aria-label={t('accessibility.languageSelector')}
        aria-describedby="language-preference-help language-preference-note"
        value={locale}
        disabled={!ready}
        onChange={(event) => void handleChange(event.currentTarget.value)}
      >
        {SUPPORTED_LOCALES.map((supportedLocale) => (
          <option key={supportedLocale} value={supportedLocale}>
            {localeMetadata[supportedLocale].nativeName}
          </option>
        ))}
      </select>
      <p className="language-preference__help" id="language-preference-help">
        {t('help.language')}
      </p>
      <p className="language-preference__note" id="language-preference-note">
        {profileConnected ? t('language.profileConnected') : t('language.profileNotConnected')}
      </p>
      {selectionSaved ? (
        <p className="language-preference__success" role="status" aria-live="polite">
          {t('language.savedOnDevice')}
        </p>
      ) : null}
      {preferenceIssue ? (
        <p className="language-preference__error" role="alert">
          {preferenceIssue === 'profile'
            ? t('language.profileSyncFailed')
            : t('language.saveFailed')}
        </p>
      ) : selectionFailed ? (
        <p className="language-preference__error" role="alert">
          {t('language.saveFailed')}
        </p>
      ) : null}
    </section>
  );
}
