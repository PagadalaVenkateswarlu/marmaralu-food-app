'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';

import { LanguageSelector } from '../../components/language-selector';

export default function SettingsPage() {
  const { t } = useTranslation();

  return (
    <main className="ds-page">
      <header className="ds-page-header">
        <p className="ds-eyebrow">{t('app.customerOrdering')}</p>
        <h1>{t('settings.title')}</h1>
        <p className="ds-intro">{t('settings.description')}</p>
        <p>
          <Link className="ds-home-link" href="/">
            {t('actions.backToStart')}
          </Link>
        </p>
      </header>
      <LanguageSelector />
    </main>
  );
}
