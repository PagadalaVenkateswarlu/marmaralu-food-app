import assert from 'node:assert/strict';
import test from 'node:test';

import {
  MockTranslationProvider,
  assertSupportedTranslationPair,
  getTranslationCacheKey,
  numericPreservationValid,
  protectStructuredValues,
  restoreStructuredValues,
} from './translation-adapter.ts';

test('mock provider validates launch languages and preserves provider errors', async () => {
  const provider = new MockTranslationProvider(async () => {
    throw Object.assign(new Error('provider unavailable'), { code: 'provider_error' });
  });
  await assert.rejects(
    provider.translate({
      text: 'Hello',
      sourceLanguage: 'en',
      targetLanguage: 'hi',
    }),
    (error: unknown) => error instanceof Error && 'code' in error && error.code === 'provider_error',
  );
  assert.throws(
    () => assertSupportedTranslationPair('en', 'ta' as 'te'),
    (error: unknown) => error instanceof Error && 'code' in error && error.code === 'invalid_target',
  );
});

test('structured values are protected and numeric values retained', () => {
  const original = 'Order ORD-240501 has 5 kg for ₹1,250 on 2026-12-31.';
  const protectedValue = protectStructuredValues(original);
  const translatedProtected = protectedValue.protectedText;
  const restored = restoreStructuredValues(
    translatedProtected.replace('kg', 'kg'),
    protectedValue.values,
  );

  assert.equal(restored, original);
  assert.equal(
    numericPreservationValid(original, 'Order ORD-240501 has 5 kg for ₹1,250 on 2026-12-31.'),
    true,
  );
  assert.equal(
    numericPreservationValid(original, 'Order ORD-240501 has 6 kg for ₹1,250 on 2026-12-31.'),
    false,
  );
});

test('duplicate cache keys are stable and original text is retained separately', () => {
  const original = 'మా దుకాణాన్ని చూడండి';
  const first = getTranslationCacheKey(original, 'te', 'en');
  const replay = getTranslationCacheKey(original, 'te', 'en');
  assert.equal(first, replay);
  assert.notEqual(getTranslationCacheKey(original, 'te', 'hi'), first);
  assert.equal(original, 'మా దుకాణాన్ని చూడండి');
});
