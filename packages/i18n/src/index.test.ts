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

test('fully translated launch locales contain each required translation', () => {
  for (const locale of ['te', 'en', 'hi'] as const) {
    assert.deepEqual(getMissingTranslationKeys(locale), [], `${locale} has missing translations`);
  }
});

test('launch locale validation and review status are explicit', () => {
  assert.deepEqual(SUPPORTED_LOCALES, ['te', 'en', 'hi', 'or', 'bn']);
  assert.equal(isSupportedLocale('te'), true);
  assert.equal(isSupportedLocale('or'), true);
  assert.equal(isSupportedLocale('bn'), true);
  assert.equal(isSupportedLocale('ta'), false);
  assert.equal(localeReviewStatus.te, 'needs-human-review');
  assert.equal(localeReviewStatus.hi, 'needs-human-review');
  assert.equal(localeReviewStatus.or, 'needs-human-review');
  assert.equal(localeReviewStatus.bn, 'needs-human-review');
  assert.ok(getMissingTranslationKeys('or').length > 0);
  assert.ok(getMissingTranslationKeys('bn').length > 0);
});

test('i18next instance changes language using shared dictionaries', async () => {
  const instance = createI18nInstance('te');
  assert.equal(instance.t('actions.continue'), 'కొనసాగించండి');
  await instance.changeLanguage('en');
  assert.equal(instance.t('actions.continue'), 'Continue');
});

test('Odia and Bengali use translated core screens with English fallback for unfinished copy', () => {
  const odia = createI18nInstance('or');
  assert.equal(odia.t('auth.title'), 'ସାଇନ୍ ଇନ୍');
  assert.equal(odia.t('payments.title'), 'Payment reconciliation');

  const bengali = createI18nInstance('bn');
  assert.equal(bengali.t('auth.title'), 'সাইন ইন');
  assert.equal(bengali.t('payments.title'), 'Payment reconciliation');
});

test('number, INR, date-only and timestamp formatting use the requested locale', () => {
  assert.equal(formatLocaleNumber(123456.5, 'en'), '1,23,456.5');
  assert.match(formatLocaleCurrency(123456, 'hi'), /₹/);
  assert.match(formatLocaleCurrency(123456, 'or'), /₹/);
  assert.match(formatLocaleCurrency(123456, 'bn'), /₹/);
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
