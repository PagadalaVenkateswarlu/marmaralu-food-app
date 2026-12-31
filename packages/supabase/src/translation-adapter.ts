export type TranslationLocale = 'te' | 'en' | 'hi';

export interface TranslationProviderResult {
  translatedText: string;
  provider: 'mock' | 'azure';
  model: string;
  characterCount: number;
  providerRequestId?: string;
}

export interface TranslationProviderError extends Error {
  code: 'invalid_target' | 'provider_error' | 'length_limit' | 'rate_limit';
}

export interface TranslationProvider {
  translate(input: {
    text: string;
    sourceLanguage: TranslationLocale;
    targetLanguage: TranslationLocale;
  }): Promise<TranslationProviderResult>;
}

const launchLocales = new Set<TranslationLocale>(['te', 'en', 'hi']);

export function assertSupportedTranslationPair(
  sourceLanguage: TranslationLocale,
  targetLanguage: TranslationLocale,
): void {
  if (!launchLocales.has(sourceLanguage) || !launchLocales.has(targetLanguage)) {
    throw Object.assign(new Error('Translation language is not enabled.'), {
      code: 'invalid_target',
    });
  }
  if (sourceLanguage === targetLanguage) {
    throw Object.assign(new Error('Source and target languages must differ.'), {
      code: 'invalid_target',
    });
  }
}

export function protectStructuredValues(text: string): {
  protectedText: string;
  values: string[];
} {
  const values: string[] = [];
  let protectedText = text;
  const token = (index: number): string => {
    let value = index;
    let letters = '';
    do {
      letters = String.fromCharCode(65 + (value % 26)) + letters;
      value = Math.floor(value / 26) - 1;
    } while (value >= 0);
    return `[[STRUCTURED_${letters}]]`;
  };
  const patterns = [
    /https?:\/\/[^\s]+/giu,
    /\bORD-[A-Z0-Z0-9-]+\b/giu,
    /\+\d{8,15}\b/gu,
    /(?:₹|Rs\.?|INR)\s*[0-9][0-9,]*(?:\.[0-9]{1,2})?/giu,
    /\b\d{4}-\d{2}-\d{2}\b/gu,
    /\b\d+(?:[.,]\d+)*\b/gu,
  ];
  for (const pattern of patterns) {
    protectedText = protectedText.replace(pattern, (value) => {
      const index = values.length;
      values.push(value);
      return token(index);
    });
  }
  return { protectedText, values };
}

export function restoreStructuredValues(
  translatedText: string,
  protectedValues: string[],
): string {
  let restored = translatedText;
  const token = (index: number): string => {
    let value = index;
    let letters = '';
    do {
      letters = String.fromCharCode(65 + (value % 26)) + letters;
      value = Math.floor(value / 26) - 1;
    } while (value >= 0);
    return `[[STRUCTURED_${letters}]]`;
  };
  protectedValues.forEach((value, index) => {
    restored = restored.replaceAll(token(index), value);
  });
  return restored;
}

export function numericPreservationValid(
  originalText: string,
  translatedText: string,
): boolean {
  const originalProtected = protectStructuredValues(originalText).values;
  const translatedProtected = protectStructuredValues(translatedText).values;
  if (originalProtected.length !== translatedProtected.length) return false;
  return originalProtected.every((value, index) => translatedProtected[index] === value);
}

export function getTranslationCacheKey(
  text: string,
  sourceLanguage: TranslationLocale,
  targetLanguage: TranslationLocale,
): string {
  return `${sourceLanguage}:${targetLanguage}:${text}`;
}

export class MockTranslationProvider implements TranslationProvider {
  private readonly translateText: (input: {
      text: string;
      sourceLanguage: TranslationLocale;
      targetLanguage: TranslationLocale;
    }) => Promise<TranslationProviderResult>;

  constructor(
    translateText: (input: {
      text: string;
      sourceLanguage: TranslationLocale;
      targetLanguage: TranslationLocale;
    }) => Promise<TranslationProviderResult> = async (input) => ({
      translatedText: `[${input.targetLanguage}] ${input.text}`,
      provider: 'mock',
      model: 'mock-v1',
      characterCount: input.text.length,
    }),
  ) {
    this.translateText = translateText;
  }

  async translate(input: {
    text: string;
    sourceLanguage: TranslationLocale;
    targetLanguage: TranslationLocale;
  }): Promise<TranslationProviderResult> {
    assertSupportedTranslationPair(input.sourceLanguage, input.targetLanguage);
    if (input.text.length > 10000) {
      throw Object.assign(new Error('Translation text exceeds the limit.'), {
        code: 'length_limit',
      });
    }
    return this.translateText(input);
  }
}
