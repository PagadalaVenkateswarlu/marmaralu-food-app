import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { SpeechLocale } from '@maramaralu/i18n';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { ExpoSpeechProvider } from '../../services/speech-provider';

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
  const [provider] = useState(() => new ExpoSpeechProvider());
  const [status, setStatus] = useState<'idle' | 'speaking' | 'paused' | 'unavailable'>('idle');
  const [localEnabled, setLocalEnabled] = useState(enabled);

  useEffect(() => {
    void AsyncStorage.getItem('maramaralu.voice-guidance').then((stored) => {
      setLocalEnabled(enabled && stored !== 'false');
    });
  }, [enabled]);

  useEffect(() => () => {
    void provider.stop();
  }, [provider]);

  if (!localEnabled) return null;

  async function speak() {
    await provider.stop();
    const result = await provider.speak({ text, locale });
    setStatus(result === 'spoken' ? 'speaking' : 'unavailable');
  }

  return (
    <View style={{ gap: 8 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={t('audio.readAloud')} onPress={() => void speak()} style={{ minHeight: 48, justifyContent: 'center' }}>
        <Text style={{ color: '#176b45', fontWeight: '700' }}>{t('audio.readAloud')}</Text>
      </Pressable>
      {status === 'speaking' ? (
        <Pressable accessibilityRole="button" onPress={() => void provider.pause().then(() => setStatus('paused'))}>
          <Text>{t('audio.stopReading')}</Text>
        </Pressable>
      ) : null}
      {status === 'paused' ? (
        <Pressable accessibilityRole="button" onPress={() => void provider.resume().then(() => setStatus('speaking'))}>
          <Text>{t('audio.readAloud')}</Text>
        </Pressable>
      ) : null}
      {status === 'speaking' || status === 'paused' ? (
        <Pressable accessibilityRole="button" onPress={() => void provider.stop().then(() => setStatus('idle'))}>
          <Text>{t('audio.stopReading')}</Text>
        </Pressable>
      ) : null}
      {status === 'unavailable' ? <Text style={{ color: '#59665f' }}>{t('audio.unavailable')}</Text> : null}
    </View>
  );
}
