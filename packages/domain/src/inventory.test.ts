import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  CreateStockPurchaseInputSchema,
  ReceiveStockPurchaseInputSchema,
  RecordInventoryMovementInputSchema,
  SaveCatalogProductInputSchema,
} from './api.ts';
import { UnitConversionSchema } from './common.ts';
import { convertQuantity } from './rules.ts';

const shopId = '054c9817-e5bd-4c1a-9977-ade7b204a8e1';
const productId = '154c9817-e5bd-4c1a-9977-ade7b204a8e1';
const unitId = '254c9817-e5bd-4c1a-9977-ade7b204a8e1';
const key = '354c9817-e5bd-4c1a-9977-ade7b204a8e1';

test('inventory conversions use the selected unit factor and canonical base unit', () => {
  const kilograms = UnitConversionSchema.parse({
    code: 'kg',
    baseUnit: 'gram',
    baseQuantityPerUnit: 1000,
  });
  const grams = UnitConversionSchema.parse({
    code: 'g',
    baseUnit: 'gram',
    baseQuantityPerUnit: 1,
  });

  assert.equal(convertQuantity(1.25, kilograms, grams), 1250);
  assert.throws(() =>
    convertQuantity(1, kilograms, {
      code: 'piece',
      baseUnit: 'piece',
      baseQuantityPerUnit: 1,
    }),
  );
  assert.throws(() =>
    UnitConversionSchema.parse({
      code: 'bag',
      baseUnit: 'gram',
      baseQuantityPerUnit: 0,
    }),
  );
});

test('inventory movement inputs reject invalid reasons, quantities, and directions', () => {
  const valid = {
    shopId,
    productId,
    sellingUnitId: unitId,
    quantity: 2,
    direction: 'out',
    reason: 'damage',
    note: 'Torn bag',
    idempotencyKey: key,
  };
  assert.equal(RecordInventoryMovementInputSchema.parse(valid).reason, 'damage');
  assert.throws(() => RecordInventoryMovementInputSchema.parse({ ...valid, quantity: 0 }));
  assert.throws(() => RecordInventoryMovementInputSchema.parse({ ...valid, quantity: 0.0000001 }));
  assert.throws(() =>
    RecordInventoryMovementInputSchema.parse({ ...valid, quantity: 1_000_000_000_000 }),
  );
  assert.throws(() => RecordInventoryMovementInputSchema.parse({ ...valid, direction: 'in' }));
  assert.throws(() => RecordInventoryMovementInputSchema.parse({ ...valid, reason: 'purchase' }));
});

test('catalogue edits require unique selling-unit codes and matching base units', () => {
  const valid = {
    shopId,
    categoryId: null,
    name: 'Rice',
    baseUnit: 'gram',
    minOrderQuantityBase: 250,
    lowStockThresholdBase: 5000,
    isAvailable: true,
    stockTracked: true,
    sellingUnits: [
      {
        code: 'kg',
        name: '1 kg bag',
        baseUnit: 'gram',
        baseQuantityPerUnit: 1000,
        pricePaise: 6500,
        isActive: true,
      },
    ],
  } as const;
  assert.equal(SaveCatalogProductInputSchema.parse(valid).sellingUnits.length, 1);
  assert.throws(() =>
    SaveCatalogProductInputSchema.parse({
      ...valid,
      maxOrderQuantityBase: 100,
    }),
  );
  assert.throws(() =>
    SaveCatalogProductInputSchema.parse({
      ...valid,
      sellingUnits: [...valid.sellingUnits, { ...valid.sellingUnits[0], name: 'Large bag' }],
    }),
  );
  assert.throws(() =>
    SaveCatalogProductInputSchema.parse({
      ...valid,
      sellingUnits: [{ ...valid.sellingUnits[0], baseUnit: 'piece' }],
    }),
  );
  assert.throws(() =>
    SaveCatalogProductInputSchema.parse({
      ...valid,
      sellingUnits: [{ ...valid.sellingUnits[0], baseQuantityPerUnit: 0.0000001 }],
    }),
  );
});

test('purchase drafts keep amounts in integer paise and quantities positive', () => {
  const valid = {
    shopId,
    purchasedOn: '2026-12-31',
    supplierName: 'Local wholesaler',
    items: [
      {
        productId,
        sellingUnitId: unitId,
        quantity: 2,
        unitCostPaisePerBase: 6,
      },
    ],
    idempotencyKey: key,
  };
  assert.equal(CreateStockPurchaseInputSchema.parse(valid).items[0]?.quantity, 2);
  assert.throws(() =>
    CreateStockPurchaseInputSchema.parse({
      ...valid,
      items: [{ ...valid.items[0], unitCostPaisePerBase: 1.5 }],
    }),
  );
  assert.throws(() =>
    CreateStockPurchaseInputSchema.parse({
      ...valid,
      items: [{ ...valid.items[0], quantity: -1 }],
    }),
  );
  assert.throws(() =>
    CreateStockPurchaseInputSchema.parse({
      ...valid,
      items: [{ ...valid.items[0], quantity: 0.0000001 }],
    }),
  );
  assert.equal(
    ReceiveStockPurchaseInputSchema.parse({
      shopId,
      purchaseId: productId,
      idempotencyKey: key,
    }).purchaseId,
    productId,
  );
});

test('purchase drafts require a date and reject duplicate product-unit lines', () => {
  const valid = {
    shopId,
    purchasedOn: '2026-12-31',
    items: [
      {
        productId,
        sellingUnitId: unitId,
        quantity: 2,
        unitCostPaisePerBase: 6,
      },
    ],
    idempotencyKey: key,
  };
  assert.equal(CreateStockPurchaseInputSchema.parse(valid).purchasedOn, '2026-12-31');
  assert.throws(() =>
    CreateStockPurchaseInputSchema.parse({
      ...valid,
      items: [...valid.items, ...valid.items],
    }),
  );
  assert.throws(() =>
    CreateStockPurchaseInputSchema.parse({
      ...valid,
      purchasedOn: '2026-02-30',
    }),
  );
});
