import assert from 'node:assert/strict';
import test from 'node:test';

import {
  ShopConfigurationInputSchema,
  ShopOwnerApplicationInputSchema,
} from './index.ts';

const shopId = '00000000-0000-4000-8000-000000000701';

test('shop owner applications validate identity details and E.164 support phones', () => {
  assert.deepEqual(
    ShopOwnerApplicationInputSchema.parse({
      storeName: 'Example Foods',
      storeCity: 'Vijayawada',
      supportPhone: '+919876543210',
    }),
    {
      storeName: 'Example Foods',
      storeCity: 'Vijayawada',
      supportPhone: '+919876543210',
    },
  );
  assert.throws(() =>
    ShopOwnerApplicationInputSchema.parse({
      storeName: 'Example Foods',
      storeCity: 'Vijayawada',
      supportPhone: '9876543210',
    }),
  );
});

test('shop configuration validates language coverage and pickup rules', () => {
  const valid = {
    shopId,
    storeName: 'Example Foods',
    storeCity: 'Vijayawada',
    defaultLanguage: 'te',
    supportedLanguages: ['te', 'en'],
    supportPhone: null,
    pickup: {
      openingTime: '09:00',
      closingTime: '18:00',
      openWeekdays: [1, 2, 3, 4, 5, 6],
      pickupWindowMinutes: 30,
      minimumAdvanceNoticeMinutes: 60,
    },
  } as const;

  assert.equal(ShopConfigurationInputSchema.parse(valid).shopId, shopId);
  assert.throws(() =>
    ShopConfigurationInputSchema.parse({
      ...valid,
      defaultLanguage: 'hi',
    }),
  );
  assert.throws(() =>
    ShopConfigurationInputSchema.parse({
      ...valid,
      pickup: { ...valid.pickup, closingTime: '08:00' },
    }),
  );
});
