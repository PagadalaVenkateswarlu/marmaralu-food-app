import assert from 'node:assert/strict';
import test from 'node:test';

import {
  createI18nInstance,
  formatLocaleCurrency,
  formatLocaleSignedCurrency,
  formatLocaleDateOnly,
  formatLocaleDateTime,
  formatLocaleNumber,
  getMissingTranslationKeys,
  isSupportedLocale,
  localeReviewStatus,
  SUPPORTED_LOCALES,
} from './index.ts';

test('every launch locale contains each required translation', () => {
  for (const locale of SUPPORTED_LOCALES) {
    assert.deepEqual(getMissingTranslationKeys(locale), [], `${locale} has missing translations`);
  }
});

test('launch locale validation and review status are explicit', () => {
  assert.equal(isSupportedLocale('te'), true);
  assert.equal(isSupportedLocale('ta'), false);
  assert.equal(localeReviewStatus.te, 'needs-human-review');
  assert.equal(localeReviewStatus.hi, 'needs-human-review');
});

test('i18next instance changes language using shared dictionaries', async () => {
  const instance = createI18nInstance('te');
  assert.equal(instance.t('actions.continue'), 'కొనసాగించండి');
  await instance.changeLanguage('en');
  assert.equal(instance.t('actions.continue'), 'Continue');
});

test('number, INR, date-only and timestamp formatting use the requested locale', () => {
  assert.equal(formatLocaleNumber(123456.5, 'en'), '1,23,456.5');
  assert.match(formatLocaleCurrency(123456, 'hi'), /₹/);
  assert.match(formatLocaleSignedCurrency(-123456, 'en'), /^-/);
  assert.match(formatLocaleDateOnly('2026-01-02', 'te'), /2026/);
  assert.match(formatLocaleDateTime('2025-12-31T20:00:00.000Z', 'en'), /2026/);
});

test('formatters reject invalid external values instead of displaying misleading output', () => {
  assert.throws(() => formatLocaleNumber(Number.NaN, 'en'), RangeError);
  assert.throws(() => formatLocaleCurrency(-1, 'en'), RangeError);
  assert.throws(() => formatLocaleDateOnly('2026-02-31', 'en'), RangeError);
  assert.throws(() => formatLocaleDateTime('not-a-date', 'en'), RangeError);
});
