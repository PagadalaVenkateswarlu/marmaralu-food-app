import assert from 'node:assert/strict';
import test from 'node:test';

import {
  MockSpeechProvider,
  localeToSpeechLocale,
  localeToSpeechTag,
} from './speech.ts';

test('voice guidance selects Telugu, English, Hindi, Odia and Bengali speech locales', () => {
  assert.equal(localeToSpeechLocale('te'), 'te');
  assert.equal(localeToSpeechLocale('en'), 'en');
  assert.equal(localeToSpeechLocale('hi'), 'hi');
  assert.equal(localeToSpeechLocale('or'), 'or');
  assert.equal(localeToSpeechLocale('bn'), 'bn');
  assert.equal(localeToSpeechLocale('unknown'), 'te');
  assert.equal(localeToSpeechTag('te'), 'te-IN');
  assert.equal(localeToSpeechTag('en'), 'en-US');
  assert.equal(localeToSpeechTag('hi'), 'hi-IN');
  assert.equal(localeToSpeechTag('or'), 'or-IN');
  assert.equal(localeToSpeechTag('bn'), 'bn-IN');
});

test('mock speech provider falls back gracefully when a voice is unavailable', async () => {
  const available = new MockSpeechProvider(true);
  const unavailable = new MockSpeechProvider(false);

  assert.equal(await available.speak({ text: 'Hello', locale: 'en' }), 'spoken');
  assert.equal(
    await unavailable.speak({ text: 'Hello', locale: 'te' }),
    'voice-unavailable',
  );
  await unavailable.stop();
});
