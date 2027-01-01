'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';

import { LanguageSelector } from '../../components/language-selector';
import { ThemeSelector } from '../../components/theme-selector';
import { useAuth } from '../../auth/auth-provider';
import { getVoiceGuidancePreference, saveVoiceGuidancePreference } from '@maramaralu/supabase';
import { useEffect, useState } from 'react';

export default function SettingsPage() {
  const { t } = useTranslation();
  const { client, user } = useAuth();
  const [enabled, setEnabled] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const localValue = window.localStorage.getItem('maramaralu.voice-guidance');
    if (localValue === 'false') setEnabled(false);
    if (!client || !user) return;
    void getVoiceGuidancePreference(client, user.id)
      .then(setEnabled)
      .catch((issue) => setError(issue instanceof Error ? issue.message : t('validation.generic')));
  }, [client, t, user]);

  async function updateEnabled(nextEnabled: boolean) {
    if (!client) return;
    setEnabled(nextEnabled);
    window.localStorage.setItem('maramaralu.voice-guidance', nextEnabled ? 'true' : 'false');
    try {
      await saveVoiceGuidancePreference(client, nextEnabled);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : t('validation.generic'));
    }
  }

  return (
    <main className="ds-page">
      <header className="ds-page-header">
        <p className="ds-eyebrow">{t('app.customerOrdering')}</p>
        <h1>{t('settings.title')}</h1>
        <p className="ds-intro">{t('settings.description')}</p>
        <p>
          <Link className="ds-home-link" href="/products">
            {t('actions.backToStart')}
          </Link>
        </p>
      </header>
      <LanguageSelector />
      <ThemeSelector />
      <section className="ds-section">
        <h2>{t('settings.voiceGuidance')}</h2>
        <label className="ds-label">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(event) => void updateEnabled(event.target.checked)}
          />
          {enabled ? t('settings.voiceGuidanceEnabled') : t('settings.voiceGuidanceDisabled')}
        </label>
        {error ? (
          <p className="ds-error" role="alert">
            {error}
          </p>
        ) : null}
      </section>
    </main>
  );
}
