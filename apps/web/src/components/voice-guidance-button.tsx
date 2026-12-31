'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  BrowserSpeechProvider,
  localeToSpeechLocale,
  type SpeechLocale,
} from '@maramaralu/i18n';

export function VoiceGuidanceButton({
  text,
  locale,
  enabled = true,
}: {
  text: string;
  locale: SpeechLocale;
  enabled?: boolean;
}) {
  const { t } = useTranslation();
  const [provider] = useState(() => new BrowserSpeechProvider());
  const [status, setStatus] = useState<'idle' | 'speaking' | 'paused' | 'unavailable'>('idle');
  const [localEnabled, setLocalEnabled] = useState(enabled);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const stored = window.localStorage.getItem('maramaralu.voice-guidance');
    setLocalEnabled(enabled && stored !== 'false');
  }, [enabled]);

  useEffect(() => () => {
    void provider.stop();
  }, [provider]);

  if (!localEnabled) return null;

  async function speak() {
    setStatus('idle');
    await provider.stop();
    const result = await provider.speak({
      text,
      locale: localeToSpeechLocale(locale),
    });
    setStatus(result === 'spoken' ? 'speaking' : 'unavailable');
  }

  async function pause() {
    await provider.pause();
    setStatus('paused');
  }

  async function resume() {
    await provider.resume();
    setStatus('speaking');
  }

  async function stop() {
    await provider.stop();
    setStatus('idle');
  }

  return (
    <span className="ds-stack" aria-live="polite">
      <button
        type="button"
        className="ds-button ds-button--secondary ds-button--small"
        onClick={() => void speak()}
        aria-label={t('audio.readAloud')}
      >
        {t('audio.readAloud')}
      </button>
      {status === 'speaking' ? (
        <>
          <button type="button" className="ds-button ds-button--secondary ds-button--small" onClick={() => void pause()}>{t('audio.stopReading')}</button>
          <button type="button" className="ds-button ds-button--secondary ds-button--small" onClick={() => void stop()}>{t('audio.stopReading')}</button>
        </>
      ) : null}
      {status === 'paused' ? (
        <button type="button" className="ds-button ds-button--secondary ds-button--small" onClick={() => void resume()}>{t('audio.readAloud')}</button>
      ) : null}
      {status === 'unavailable' ? <span className="ds-muted">{t('audio.unavailable')}</span> : null}
    </span>
  );
}
