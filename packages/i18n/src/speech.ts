export type SpeechLocale = 'te' | 'en' | 'hi' | 'or' | 'bn';

export interface SpeechProvider {
  speak(input: {
    text: string;
    locale: SpeechLocale;
    rate?: number;
  }): Promise<'spoken' | 'voice-unavailable'>;
  pause(): Promise<void>;
  resume(): Promise<void>;
  stop(): Promise<void>;
}

export function localeToSpeechLocale(locale: string): SpeechLocale {
  switch (locale) {
    case 'en':
    case 'hi':
    case 'or':
    case 'bn':
    case 'te':
      return locale;
    default:
      return 'te';
  }
}

export function localeToSpeechTag(locale: SpeechLocale): string {
  switch (locale) {
    case 'te':
      return 'te-IN';
    case 'en':
      return 'en-US';
    case 'hi':
      return 'hi-IN';
    case 'or':
      return 'or-IN';
    case 'bn':
      return 'bn-IN';
  }
}

interface BrowserUtterance {
  lang: string;
  rate: number;
}

export class MockSpeechProvider implements SpeechProvider {
  private readonly voicesAvailable: boolean;

  constructor(voicesAvailable = true) {
    this.voicesAvailable = voicesAvailable;
  }

  async speak(input: {
    text: string;
    locale: SpeechLocale;
    rate?: number;
  }): Promise<'spoken' | 'voice-unavailable'> {
    if (!this.voicesAvailable || input.text.trim() === '') {
      return 'voice-unavailable';
    }
    return 'spoken';
  }

  async pause(): Promise<void> {}
  async resume(): Promise<void> {}
  async stop(): Promise<void> {}
}

export class BrowserSpeechProvider implements SpeechProvider {
  private getBrowserApi(): {
    speechSynthesis: {
      cancel(): void;
      pause(): void;
      resume(): void;
      speak(utterance: BrowserUtterance): void;
      getVoices(): Array<{ lang: string }>;
    };
    SpeechSynthesisUtterance: new (text: string) => BrowserUtterance;
  } | null {
    if (typeof globalThis === 'undefined') return null;
    const browser = globalThis as unknown as {
      speechSynthesis?: {
        cancel(): void;
        pause(): void;
        resume(): void;
        speak(utterance: BrowserUtterance): void;
        getVoices(): Array<{ lang: string }>;
      };
      SpeechSynthesisUtterance?: new (text: string) => BrowserUtterance;
    };
    if (!browser.speechSynthesis || !browser.SpeechSynthesisUtterance) return null;
    return {
      speechSynthesis: browser.speechSynthesis,
      SpeechSynthesisUtterance: browser.SpeechSynthesisUtterance,
    };
  }

  async speak(input: {
    text: string;
    locale: SpeechLocale;
    rate?: number;
  }): Promise<'spoken' | 'voice-unavailable'> {
    const browser = this.getBrowserApi();
    if (!browser) return 'voice-unavailable';

    browser.speechSynthesis.cancel();
    const tag = localeToSpeechTag(input.locale);
    const utterance = new browser.SpeechSynthesisUtterance(input.text);
    utterance.lang = tag;
    utterance.rate = input.rate ?? 1;
    const voices = browser.speechSynthesis.getVoices();
    const matching = voices.find((voice: { lang: string }) =>
      voice.lang.toLowerCase().startsWith(tag.toLowerCase().slice(0, 2)),
    );
    if (!matching) return 'voice-unavailable';
    browser.speechSynthesis.speak(utterance);
    return 'spoken';
  }

  async pause(): Promise<void> {
    this.getBrowserApi()?.speechSynthesis.pause();
  }

  async resume(): Promise<void> {
    this.getBrowserApi()?.speechSynthesis.resume();
  }

  async stop(): Promise<void> {
    this.getBrowserApi()?.speechSynthesis.cancel();
  }
}
