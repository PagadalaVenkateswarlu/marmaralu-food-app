import assert from 'node:assert/strict';
import { test } from 'node:test';

import { UnitConversionSchema } from './common.ts';
import {
  CreateOrderInputSchema,
  OrderAvailabilitySchema,
  OrderFulfilmentQueueInputSchema,
  OrderReviewQueueInputSchema,
  PaymentReconciliationInputSchema,
  RecordPaymentInputSchema,
  CreatePaymentAdjustmentInputSchema,
  SaveCustomerAddressInputSchema,
  SearchShopCustomersInputSchema,
  UpdateOrderStatusInputSchema,
  UpdateOrderStatusResponseSchema,
} from './api.ts';
import {
  canTransitionOrderStatus,
  calculateSellingEstimate,
  convertQuantity,
  formatMoneyPaise,
  getFinancialDateRange,
  getAvailablePickupWindows,
  getShopDate,
  assertPickupWindowAvailable,
  addOrderDraftItem,
  createOrderDraft,
  getSellingUnitQuantityBounds,
  getLocalizedProductContent,
  parseRupeesToPaise,
  removeOrderDraftItem,
  summarizeOrderPayments,
  transitionOrderStatus,
  updateOrderDraftItemQuantity,
} from './rules.ts';
import {
  PaymentAdjustmentSchema,
  PaymentSchema,
  ProductSchema,
  ProductSellingUnitSchema,
} from './models.ts';

test('validates order creation API inputs without accepting client prices', () => {
  const validInput = {
    shopId: '054c9817-e5bd-4c1a-9977-ade7b204a8e1',
    items: [
      {
        productId: '054c9817-e5bd-4c1a-9977-ade7b204a8e1',
        sellingUnitId: '054c9817-e5bd-4c1a-9977-ade7b204a8e1',
        sellingUnitQuantity: 2,
      },
    ],
    pickupWindow: {
      pickupDate: '2026-12-31',
      startTime: '10:00',
      endTime: '11:00',
    },
    idempotencyKey: '054c9817-e5bd-4c1a-9977-ade7b204a8e1',
  };

  assert.equal(CreateOrderInputSchema.parse(validInput).items[0]?.sellingUnitQuantity, 2);
  assert.throws(() =>
    CreateOrderInputSchema.parse({
      ...validInput,
      items: [{ ...validInput.items[0], sellingUnitQuantity: 0 }],
    }),
  );
  assert.throws(() =>
    CreateOrderInputSchema.parse({
      ...validInput,
      items: [{ ...validInput.items[0], unitPricePaise: 100 }],
    }),
  );
});

test('validates fulfilment filters and payment records at the API boundary', () => {
  const shopId = '054c9817-e5bd-4c1a-9977-ade7b204a8e1';
  const orderId = '154c9817-e5bd-4c1a-9977-ade7b204a8e1';
  const idempotencyKey = '254c9817-e5bd-4c1a-9977-ade7b204a8e1';

  assert.deepEqual(OrderFulfilmentQueueInputSchema.parse({ shopId }), { shopId, limit: 100 });
  assert.deepEqual(PaymentReconciliationInputSchema.parse({ shopId }), { shopId, limit: 100 });
  assert.throws(() => OrderFulfilmentQueueInputSchema.parse({ shopId, status: 'requested' }));
  assert.throws(() => PaymentReconciliationInputSchema.parse({ shopId, limit: 201 }));
  const validPayment = {
    shopId,
    orderId,
    amountPaise: 100,
    method: 'cash',
    status: 'completed',
    idempotencyKey,
  };
  assert.equal(RecordPaymentInputSchema.parse(validPayment).amountPaise, 100);
  assert.throws(() => RecordPaymentInputSchema.parse({ ...validPayment, amountPaise: 0 }));
  assert.throws(() => RecordPaymentInputSchema.parse({ ...validPayment, status: 'refunded' }));
  assert.throws(() => RecordPaymentInputSchema.parse({ ...validPayment, shopId: 'not-a-uuid' }));
  assert.throws(() =>
    CreatePaymentAdjustmentInputSchema.parse({
      shopId,
      paymentId: orderId,
      type: 'refund',
      direction: 'credit',
      amountPaise: 1,
      method: 'cash',
      note: 'Wrong direction',
      idempotencyKey,
    }),
  );
  assert.equal(
    CreatePaymentAdjustmentInputSchema.parse({
      shopId,
      paymentId: orderId,
      type: 'refund',
      direction: 'debit',
      amountPaise: 1,
      method: 'cash',
      note: 'Return',
      idempotencyKey,
    }).amountPaise,
    1,
  );
});

test('derives payment balances from completed payments and immutable adjustments', () => {
  const payment = (id: string, amountPaise: number) =>
    PaymentSchema.parse({
      id,
      orderId: '154c9817-e5bd-4c1a-9977-ade7b204a8e1',
      amountPaise,
      status: 'completed' as const,
      method: 'cash' as const,
      recordedBy: null,
      paidAt: '2026-12-31T10:00:00.000Z',
      createdAt: '2026-12-31T10:00:00.000Z',
    });
  const refund = PaymentAdjustmentSchema.parse({
    id: '454c9817-e5bd-4c1a-9977-ade7b204a8e1',
    paymentId: '254c9817-e5bd-4c1a-9977-ade7b204a8e1',
    orderId: '154c9817-e5bd-4c1a-9977-ade7b204a8e1',
    type: 'refund' as const,
    direction: 'debit' as const,
    amountPaise: 400,
    method: 'cash' as const,
    note: 'Returned item',
    recordedBy: null,
    createdAt: '2026-12-31T11:00:00.000Z',
  });

  assert.equal(summarizeOrderPayments(1_000, [], []).state, 'unpaid');
  assert.equal(
    summarizeOrderPayments(1_000, [payment('254c9817-e5bd-4c1a-9977-ade7b204a8e1', 400)], []).state,
    'partially_paid',
  );
  assert.equal(
    summarizeOrderPayments(
      1_000,
      [
        payment('254c9817-e5bd-4c1a-9977-ade7b204a8e1', 400),
        payment('354c9817-e5bd-4c1a-9977-ade7b204a8e1', 600),
      ],
      [],
    ).state,
    'paid',
  );

  const partialRefund = summarizeOrderPayments(
    1_000,
    [payment('254c9817-e5bd-4c1a-9977-ade7b204a8e1', 1_000)],
    [refund],
  );
  assert.equal(partialRefund.state, 'partially_refunded');
  assert.equal(partialRefund.paidPaise, 600);
  assert.equal(partialRefund.refundedPaise, 400);
  assert.equal(partialRefund.balanceDuePaise, 400);

  assert.equal(
    summarizeOrderPayments(
      1_000,
      [payment('254c9817-e5bd-4c1a-9977-ade7b204a8e1', 1_000)],
      [PaymentAdjustmentSchema.parse({ ...refund, amountPaise: 1_000 })],
    ).state,
    'refunded',
  );
  assert.throws(
    () =>
      summarizeOrderPayments(1_000, [payment('254c9817-e5bd-4c1a-9977-ade7b204a8e1', 1_001)], []),
    RangeError,
  );
});

test('offers only scheduled pickup windows that meet shop-local date and notice rules', () => {
  const settings = {
    openingTime: '09:00',
    closingTime: '11:00',
    openWeekdays: [1, 2, 3, 4, 5],
    pickupWindowMinutes: 30,
    minimumAdvanceNoticeMinutes: 60,
  };
  const now = new Date('2026-12-31T03:30:00.000Z');
  const windows = getAvailablePickupWindows('2026-12-31', settings, now);

  assert.deepEqual(
    windows.map(({ startTime, endTime }) => [startTime, endTime]),
    [
      ['10:00', '10:30'],
      ['10:30', '11:00'],
    ],
  );
  assert.deepEqual(getAvailablePickupWindows('2026-12-30', settings, now), []);
  assert.deepEqual(getAvailablePickupWindows('2027-01-03', settings, now), []);
  assert.throws(
    () =>
      assertPickupWindowAvailable(
        { pickupDate: '2026-12-31', startTime: '09:00', endTime: '09:30' },
        settings,
        now,
      ),
    RangeError,
  );
});

test('merges order draft lines and preserves the retry key as cart contents change', () => {
  const shopId = '054c9817-e5bd-4c1a-9977-ade7b204a8e1';
  const productId = '154c9817-e5bd-4c1a-9977-ade7b204a8e1';
  const sellingUnitId = '254c9817-e5bd-4c1a-9977-ade7b204a8e1';
  const firstDraft = addOrderDraftItem(null, shopId, {
    productId,
    sellingUnitId,
    sellingUnitQuantity: 2,
  });
  const updatedDraft = addOrderDraftItem(firstDraft, shopId, {
    productId,
    sellingUnitId,
    sellingUnitQuantity: 1,
  });

  test('creates a fresh reorder draft with validated items and a new retry key', () => {
    const shopId = '054c9817-e5bd-4c1a-9977-ade7b204a8e1';
    const productId = '154c9817-e5bd-4c1a-9977-ade7b204a8e1';
    const sellingUnitId = '254c9817-e5bd-4c1a-9977-ade7b204a8e1';
    const items = [{ productId, sellingUnitId, sellingUnitQuantity: 2 }];
    const previous = addOrderDraftItem(null, shopId, items[0]!);
    const reordered = createOrderDraft(shopId, items);

    assert.equal(reordered.items[0]?.sellingUnitQuantity, 2);
    assert.notEqual(reordered.idempotencyKey, previous.idempotencyKey);
    assert.equal('pickupWindow' in reordered, false);
    assert.throws(() => createOrderDraft(shopId, []));
  });

  test('validates customer search and address management inputs', () => {
    const shopId = '054c9817-e5bd-4c1a-9977-ade7b204a8e1';
    const validAddress = {
      shopId,
      isDefault: true,
      address: {
        addressLine1: '12 Mill Road',
        locality: 'Market',
        city: 'Vijayawada',
        state: 'Andhra Pradesh',
      },
    };
    assert.equal(SaveCustomerAddressInputSchema.parse(validAddress).isDefault, true);
    assert.throws(() =>
      SaveCustomerAddressInputSchema.parse({
        ...validAddress,
        address: { ...validAddress.address, postalCode: '000000' },
      }),
    );
    assert.deepEqual(SearchShopCustomersInputSchema.parse({ shopId, query: 'Lakshmi' }), {
      shopId,
      query: 'Lakshmi',
      limit: 20,
    });
    assert.throws(() => SearchShopCustomersInputSchema.parse({ shopId, query: '  ' }));
  });

  assert.equal(firstDraft.items[0]?.sellingUnitQuantity, 2);
  assert.equal(updatedDraft.items[0]?.sellingUnitQuantity, 3);
  assert.equal(updatedDraft.idempotencyKey, firstDraft.idempotencyKey);
  assert.equal(
    updateOrderDraftItemQuantity(updatedDraft, productId, sellingUnitId, 4).items[0]
      ?.sellingUnitQuantity,
    4,
  );
  assert.equal(
    updateOrderDraftItemQuantity(updatedDraft, productId, sellingUnitId, 4).idempotencyKey,
    firstDraft.idempotencyKey,
  );
  assert.equal(removeOrderDraftItem(firstDraft, productId, sellingUnitId), null);
  assert.throws(() => updateOrderDraftItemQuantity(updatedDraft, productId, sellingUnitId, 0));
});

test('computes the shop-local date independently from the device timezone', () => {
  assert.equal(getShopDate(new Date('2026-12-31T18:45:00.000Z')), '2027-01-01');
  assert.throws(() => getShopDate(new Date(Number.NaN)), RangeError);
});

test('builds financial date presets with Asia/Kolkata calendar boundaries', () => {
  const now = new Date('2027-01-01T04:30:00.000Z');
  assert.deepEqual(getFinancialDateRange('today', now), {
    startDate: '2027-01-01',
    endDateExclusive: '2027-01-02',
  });
  assert.deepEqual(getFinancialDateRange('week', now), {
    startDate: '2026-12-28',
    endDateExclusive: '2027-01-04',
  });
  assert.deepEqual(getFinancialDateRange('month', now), {
    startDate: '2027-01-01',
    endDateExclusive: '2027-02-01',
  });
  assert.deepEqual(getFinancialDateRange('year', now), {
    startDate: '2027-01-01',
    endDateExclusive: '2028-01-01',
  });
});

test('converts selling quantities through their canonical base unit', () => {
  const kilogram = UnitConversionSchema.parse({
    code: 'kg',
    baseUnit: 'gram',
    baseQuantityPerUnit: 1000,
  });
  const gram = UnitConversionSchema.parse({
    code: 'g',
    baseUnit: 'gram',
    baseQuantityPerUnit: 1,
  });
  assert.equal(convertQuantity(1.25, kilogram, gram), 1250);
  assert.equal(convertQuantity(250, gram, kilogram), 0.25);
  assert.throws(() =>
    convertQuantity(1, kilogram, {
      code: 'piece',
      baseUnit: 'piece',
      baseQuantityPerUnit: 1,
    }),
  );
});

test('calculates pack estimates in integer paise and enforces product quantity bounds', () => {
  const sellingUnit = ProductSellingUnitSchema.parse({
    id: '054c9817-e5bd-4c1a-9977-ade7b204a8e1',
    code: 'pack_500g',
    name: '500 g',
    baseUnit: 'gram' as const,
    baseQuantityPerUnit: 500,
    pricePaise: 12500,
  });
  const product = ProductSchema.parse({
    id: '054c9817-e5bd-4c1a-9977-ade7b204a8e1',
    categoryId: null,
    name: 'Rice',
    baseUnit: 'gram' as const,
    sellingUnits: [sellingUnit],
    isAvailable: true,
    stockTracked: true,
    minOrderQuantityBase: 500,
    maxOrderQuantityBase: 2500,
    createdAt: '2026-12-31T08:00:00Z',
    updatedAt: '2026-12-31T08:00:00Z',
  });

  assert.deepEqual(calculateSellingEstimate(3, sellingUnit), {
    quantityBaseUnits: 1500,
    totalPaise: 37500,
  });
  assert.deepEqual(getSellingUnitQuantityBounds(product, sellingUnit), {
    minimum: 1,
    maximum: 5,
  });
  assert.throws(() => calculateSellingEstimate(0.5, sellingUnit));
  assert.throws(() => calculateSellingEstimate(Number.MAX_SAFE_INTEGER, sellingUnit));
});

test('uses localized product labels with language and base-name fallbacks', () => {
  const product = {
    name: 'Rice',
    description: 'Rice flakes',
    localizedContent: {
      te: { name: 'అటుకులు', description: 'బియ్యం అటుకులు' },
      en: { name: 'Flattened rice' },
    },
  };
  assert.deepEqual(getLocalizedProductContent(product, 'te'), {
    name: 'అటుకులు',
    description: 'బియ్యం అటుకులు',
  });
  assert.deepEqual(getLocalizedProductContent(product, 'hi'), {
    name: 'Flattened rice',
    description: 'Rice flakes',
  });
  assert.deepEqual(getLocalizedProductContent(product, 'or'), {
    name: 'Flattened rice',
    description: 'Rice flakes',
  });
  assert.deepEqual(getLocalizedProductContent(product, 'bn'), {
    name: 'Flattened rice',
    description: 'Rice flakes',
  });
});

test('formats and parses INR amounts without using floating-point storage', () => {
  const amount = parseRupeesToPaise('₹ 1,23,456.78');
  assert.equal(amount, 12345678);
  assert.match(formatMoneyPaise(amount), /1,23,456\.78/u);
  assert.equal(parseRupeesToPaise('12.5'), 1250);
  assert.equal(parseRupeesToPaise('12'), 1200);
  assert.equal(parseRupeesToPaise('0.01'), 1);
});

test('rejects invalid rupee input and values outside the safe paise range', () => {
  for (const invalidInput of ['-1', '1.234', '0.005', '1,,000', '₹', 'abc']) {
    assert.throws(() => parseRupeesToPaise(invalidInput), RangeError);
  }
  assert.throws(() => parseRupeesToPaise('90071992547409.92'), RangeError);
});

test('allows only valid forward order status transitions', () => {
  assert.equal(canTransitionOrderStatus('requested', 'accepted'), true);
  assert.equal(canTransitionOrderStatus('ready', 'collected'), true);
  assert.equal(canTransitionOrderStatus('accepted', 'cancelled'), true);
  assert.equal(canTransitionOrderStatus('preparing', 'cancelled'), true);
  assert.equal(canTransitionOrderStatus('ready', 'cancelled'), true);
  assert.equal(canTransitionOrderStatus('collected', 'accepted'), false);
  assert.equal(transitionOrderStatus('preparing', 'ready'), 'ready');
  assert.throws(() => transitionOrderStatus('requested', 'collected'), RangeError);
});

test('validates order transition reasons and rejects non-transition target states', () => {
  const validInput = {
    shopId: '054c9817-e5bd-4c1a-9977-ade7b204a8e1',
    orderId: '154c9817-e5bd-4c1a-9977-ade7b204a8e1',
    nextStatus: 'accepted',
    expectedUpdatedAt: '2026-12-31T10:00:00.000Z',
    idempotencyKey: '254c9817-e5bd-4c1a-9977-ade7b204a8e1',
  } as const;

  assert.equal(UpdateOrderStatusInputSchema.parse(validInput).nextStatus, 'accepted');
  assert.throws(() =>
    UpdateOrderStatusInputSchema.parse({ ...validInput, nextStatus: 'rejected' }),
  );
  assert.throws(() =>
    UpdateOrderStatusInputSchema.parse({
      ...validInput,
      nextStatus: 'cancelled',
      reason: '   ',
    }),
  );
  assert.equal(
    UpdateOrderStatusInputSchema.parse({
      ...validInput,
      nextStatus: 'rejected',
      reason: '  Product is unavailable  ',
    }).reason,
    'Product is unavailable',
  );
});

test('validates order review filters, stock snapshots, and idempotent transition responses', () => {
  const shopId = '054c9817-e5bd-4c1a-9977-ade7b204a8e1';
  const orderId = '154c9817-e5bd-4c1a-9977-ade7b204a8e1';

  assert.equal(OrderReviewQueueInputSchema.parse({ shopId }).limit, 100);
  assert.throws(() => OrderReviewQueueInputSchema.parse({ shopId, pickupDate: '2026-02-30' }));
  assert.throws(() =>
    OrderAvailabilitySchema.parse({
      productId: orderId,
      productName: 'Rice',
      baseUnit: 'gram',
      requestedQuantity: 500,
      stockTracked: true,
      availableToSell: null,
    }),
  );
  assert.equal(
    UpdateOrderStatusResponseSchema.parse({
      orderId,
      status: 'accepted',
      updatedAt: '2026-12-31T10:00:00.000Z',
      idempotent: true,
    }).idempotent,
    true,
  );
});
