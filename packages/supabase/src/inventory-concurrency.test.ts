import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';

import { createClient } from '@supabase/supabase-js';

import { getInventorySnapshot, recordInventoryMovement } from './inventory-repository.ts';
import type { Database } from './database.types.ts';

const supabaseUrl = process.env.INVENTORY_TEST_SUPABASE_URL;
const publishableKey = process.env.INVENTORY_TEST_PUBLISHABLE_KEY;
const staffAccessToken = process.env.INVENTORY_TEST_STAFF_ACCESS_TOKEN;
const shopId = process.env.INVENTORY_TEST_SHOP_ID;
const productId = process.env.INVENTORY_TEST_PRODUCT_ID;
const sellingUnitId = process.env.INVENTORY_TEST_SELLING_UNIT_ID;
const concurrencyTestConfigured =
  Boolean(supabaseUrl) &&
  Boolean(publishableKey) &&
  Boolean(staffAccessToken) &&
  Boolean(shopId) &&
  Boolean(productId) &&
  Boolean(sellingUnitId);

test(
  'concurrent inventory RPCs serialize updates without losing stock movements',
  { skip: !concurrencyTestConfigured, timeout: 30_000 },
  async () => {
    if (
      !supabaseUrl ||
      !publishableKey ||
      !staffAccessToken ||
      !shopId ||
      !productId ||
      !sellingUnitId
    ) {
      throw new Error('Inventory concurrency test configuration is incomplete.');
    }

    const client = createClient<Database>(supabaseUrl, publishableKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
      global: {
        headers: { Authorization: `Bearer ${staffAccessToken}` },
      },
    });
    const snapshot = await getInventorySnapshot(client, shopId);
    const product = snapshot.products.find(({ product: item }) => item.id === productId);
    const unit = product?.product.sellingUnits.find(
      (sellingUnit) => sellingUnit.id === sellingUnitId,
    );
    assert.ok(product?.product.stockTracked, 'test product must track stock');
    assert.ok(unit, 'test selling unit must belong to the test product');

    const baseQuantity = 0.001;
    const expectedDelta = baseQuantity * unit.baseQuantityPerUnit * 2;
    const initialOnHand = product.balance?.onHandQuantity ?? 0;
    const idempotencyKeys = [randomUUID(), randomUUID()];

    const results = await Promise.all(
      idempotencyKeys.map((idempotencyKey) =>
        recordInventoryMovement(client, {
          shopId,
          productId,
          sellingUnitId,
          quantity: baseQuantity,
          direction: 'in',
          reason: 'correction',
          note: 'Concurrency integration test',
          idempotencyKey,
        }),
      ),
    );
    assert.equal(
      results.every((result) => !result.idempotent),
      true,
    );

    const [{ data: movementRows, error: movementError }, updatedSnapshot] = await Promise.all([
      client
        .from('stock_movements')
        .select('id')
        .eq('shop_id', shopId)
        .in('idempotency_key', idempotencyKeys),
      getInventorySnapshot(client, shopId),
    ]);
    if (movementError) throw movementError;
    assert.equal(movementRows?.length, 2, 'both concurrent calls must append one movement row');
    const updatedProduct = updatedSnapshot.products.find(
      ({ product: item }) => item.id === productId,
    );
    assert.ok(updatedProduct?.balance);
    assert.ok(
      Math.abs(updatedProduct.balance.onHandQuantity - initialOnHand - expectedDelta) <= 0.000001,
      'both serialized movements must be reflected in the final balance',
    );
  },
);
