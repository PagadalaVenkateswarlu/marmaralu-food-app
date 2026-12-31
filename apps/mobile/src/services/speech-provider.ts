import * as Speech from 'expo-speech';

import type { SpeechLocale, SpeechProvider } from '@maramaralu/i18n';
import { localeToSpeechTag } from '@maramaralu/i18n';

export class ExpoSpeechProvider implements SpeechProvider {
  async speak(input: {
    text: string;
    locale: SpeechLocale;
    rate?: number;
  }): Promise<'spoken' | 'voice-unavailable'> {
    const voices = await Speech.getAvailableVoicesAsync();
    const tag = localeToSpeechTag(input.locale);
    const matching = voices.find((voice) =>
      voice.language.toLowerCase().startsWith(tag.toLowerCase().slice(0, 2)),
    );
    if (!matching) return 'voice-unavailable';
    await Speech.speak(input.text, {
      language: tag,
      voice: matching.identifier,
      rate: input.rate ?? 1,
    });
    return 'spoken';
  }

  async pause(): Promise<void> {
    await Speech.pause();
  }

  async resume(): Promise<void> {
    await Speech.resume();
  }

  async stop(): Promise<void> {
    await Speech.stop();
  }
}
