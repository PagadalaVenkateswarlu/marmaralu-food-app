'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';

import { LanguageSelector } from '../components/language-selector';

export default function HomePage() {
  const { t } = useTranslation();

  return (
    <main className="home-page">
      <section className="status-card" aria-labelledby="welcome-heading">
        <p className="status">{t('app.customerOrdering')}</p>
        <h1 id="welcome-heading">{t('app.welcome')}</h1>
        <p className="muted">{t('app.webReady')}</p>
        <LanguageSelector />
        <nav className="home-navigation" aria-label={t('accessibility.navigation')}>
          <Link className="ds-home-link" href="/products">
            {t('catalog.title')}
          </Link>
          <Link className="ds-home-link" href="/auth">
            {t('auth.title')}
          </Link>
          <Link className="ds-home-link" href="/settings">
            {t('navigation.settings')}
          </Link>
          <Link className="ds-home-link" href="/design-system">
            {t('actions.viewDesignSystem')}
          </Link>
        </nav>
      </section>
    </main>
  );
}
