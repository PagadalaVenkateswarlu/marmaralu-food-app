import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  CustomerProfileSchema,
  FinancialReportFiltersSchema,
  LanguagePreferencesSchema,
  OrderSchema,
  OrderStatusSchema,
  PaymentSchema,
  PickupWindowSchema,
  PhoneNumberSchema,
  ProductSchema,
  ReportFiltersSchema,
  ShopSettingsSchema,
  StockBalanceSchema,
  UserProfileSchema,
} from './index.ts';

const id = '054c9817-e5bd-4c1a-9977-ade7b204a8e1';
const timestamp = '2026-12-31T08:00:00Z';

test('accepts valid customer, user, and shop settings', () => {
  assert.equal(
    CustomerProfileSchema.parse({
      id,
      fullName: 'Lakshmi',
      phoneNumber: '+919876543210',
      preferredLanguage: 'te',
      createdAt: timestamp,
      updatedAt: timestamp,
    }).preferredLanguage,
    'te',
  );
  assert.equal(
    UserProfileSchema.parse({
      id,
      role: 'owner',
      fullName: 'Lakshmi',
      phoneNumber: '+919876543210',
      languagePreferences: { preferredLanguage: 'te', fallbackLanguages: ['en'] },
      createdAt: timestamp,
      updatedAt: timestamp,
    }).role,
    'owner',
  );
  assert.equal(
    ShopSettingsSchema.parse({
      id,
      storeName: 'Sri Lakshmi Mudi Mill',
      defaultLanguage: 'te',
      supportedLanguages: ['te', 'en'],
      currency: 'INR',
      timezone: 'Asia/Kolkata',
      pickup: {
        openingTime: '09:00',
        closingTime: '18:00',
        openWeekdays: [1, 2, 3, 4, 5, 6],
        pickupWindowMinutes: 30,
        minimumAdvanceNoticeMinutes: 120,
      },
      updatedAt: timestamp,
    }).storeName,
    'Sri Lakshmi Mudi Mill',
  );
});

test('rejects invalid shop pickup hours and duplicate weekdays', () => {
  const validPickup = {
    openingTime: '09:00',
    closingTime: '18:00',
    openWeekdays: [1, 2, 3],
    pickupWindowMinutes: 30,
    minimumAdvanceNoticeMinutes: 30,
  };
  assert.throws(() =>
    ShopSettingsSchema.parse({
      id,
      storeName: 'Sri Lakshmi Mudi Mill',
      defaultLanguage: 'te',
      supportedLanguages: ['te'],
      currency: 'INR',
      timezone: 'Asia/Kolkata',
      pickup: { ...validPickup, closingTime: '08:00' },
      updatedAt: timestamp,
    }),
  );
  assert.throws(() =>
    ShopSettingsSchema.parse({
      id,
      storeName: 'Sri Lakshmi Mudi Mill',
      defaultLanguage: 'te',
      supportedLanguages: ['te'],
      currency: 'INR',
      timezone: 'Asia/Kolkata',
      pickup: { ...validPickup, openWeekdays: [1, 1] },
      updatedAt: timestamp,
    }),
  );
});

test('rejects malformed IDs, non-E.164 phones, and non-UTC timestamps', () => {
  assert.throws(() => PhoneNumberSchema.parse('9876543210'));
  assert.throws(() =>
    CustomerProfileSchema.parse({
      id: 'not-an-id',
      fullName: 'Lakshmi',
      phoneNumber: '9876543210',
      preferredLanguage: 'te',
      createdAt: timestamp,
      updatedAt: timestamp,
    }),
  );
  assert.throws(() =>
    UserProfileSchema.parse({
      id,
      role: 'owner',
      fullName: 'Lakshmi',
      phoneNumber: '+919876543210',
      languagePreferences: { preferredLanguage: 'te', fallbackLanguages: [] },
      createdAt: '2026-12-31T08:00:00+05:30',
      updatedAt: timestamp,
    }),
  );
});

test('requires unique supported and fallback languages', () => {
  assert.throws(() =>
    LanguagePreferencesSchema.parse({
      preferredLanguage: 'te',
      fallbackLanguages: ['te'],
    }),
  );
  assert.throws(() =>
    ShopSettingsSchema.parse({
      id,
      storeName: 'Sri Lakshmi Mudi Mill',
      defaultLanguage: 'te',
      supportedLanguages: ['en'],
      currency: 'INR',
      timezone: 'Asia/Kolkata',
      updatedAt: timestamp,
    }),
  );
});

test('checks product selling units and stock balances against canonical units', () => {
  assert.throws(() =>
    ProductSchema.parse({
      id,
      categoryId: null,
      name: 'Rice flakes',
      baseUnit: 'gram',
      sellingUnits: [
        {
          id,
          code: 'piece',
          name: 'Piece',
          baseUnit: 'piece',
          baseQuantityPerUnit: 1,
          pricePaise: 100,
        },
      ],
      isAvailable: true,
      stockTracked: true,
      createdAt: timestamp,
      updatedAt: timestamp,
    }),
  );
  assert.throws(() =>
    StockBalanceSchema.parse({
      productId: id,
      baseUnit: 'gram',
      onHandQuantity: 100,
      reservedQuantity: 101,
      availableToSell: 0,
      updatedAt: timestamp,
    }),
  );
  assert.throws(() =>
    StockBalanceSchema.parse({
      productId: id,
      baseUnit: 'gram',
      onHandQuantity: 100,
      reservedQuantity: 20,
      availableToSell: 81,
      updatedAt: timestamp,
    }),
  );
});

test('validates date-only pickup windows and report date ranges', () => {
  assert.throws(() =>
    PickupWindowSchema.parse({
      pickupDate: '2026-02-30',
      startTime: '10:00',
      endTime: '11:00',
    }),
  );
  assert.throws(() =>
    PickupWindowSchema.parse({
      pickupDate: '2026-12-31',
      startTime: '11:00',
      endTime: '10:00',
    }),
  );
  assert.throws(() =>
    ReportFiltersSchema.parse({
      type: 'sales',
      startDate: '2026-12-31',
      endDate: '2026-12-30',
    }),
  );
  assert.equal(
    FinancialReportFiltersSchema.parse({
      shopId: id,
      startDate: '2026-12-31',
      endDateExclusive: '2027-01-01',
    }).endDateExclusive,
    '2027-01-01',
  );
  assert.throws(() =>
    FinancialReportFiltersSchema.parse({
      shopId: id,
      startDate: '2026-12-31',
      endDateExclusive: '2026-12-31',
    }),
  );
});

test('validates order statuses and requires at least one order item', () => {
  assert.throws(() => OrderStatusSchema.parse('unknown'));
  assert.throws(() =>
    OrderSchema.parse({
      id,
      orderNumber: 'SL-1',
      customerId: id,
      status: 'unknown',
      items: [],
      pickupWindow: {
        pickupDate: '2026-12-31',
        startTime: '10:00',
        endTime: '11:00',
      },
      subtotalPaise: 0,
      totalPaise: 0,
      createdAt: timestamp,
      updatedAt: timestamp,
    }),
  );
});

test('requires a paid timestamp only for completed or refunded payments', () => {
  assert.throws(() =>
    PaymentSchema.parse({
      id,
      orderId: id,
      amountPaise: 100,
      status: 'completed',
      method: 'upi',
      recordedBy: null,
      paidAt: null,
      createdAt: timestamp,
    }),
  );
  assert.equal(
    PaymentSchema.parse({
      id,
      orderId: id,
      amountPaise: 100,
      status: 'completed',
      method: 'upi',
      recordedBy: null,
      paidAt: timestamp,
      createdAt: timestamp,
    }).status,
    'completed',
  );
});
