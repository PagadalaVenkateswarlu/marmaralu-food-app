import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';

import { createClient } from '@supabase/supabase-js';

import { getOrderReviewQueue, transitionShopOrder } from './order-repository.ts';
import type { Database } from './database.types.ts';

const supabaseUrl = process.env.ORDER_TEST_SUPABASE_URL;
const publishableKey = process.env.ORDER_TEST_PUBLISHABLE_KEY;
const staffAccessToken = process.env.ORDER_TEST_STAFF_ACCESS_TOKEN;
const shopId = process.env.ORDER_TEST_SHOP_ID;
const orderIds = [process.env.ORDER_TEST_FIRST_ORDER_ID, process.env.ORDER_TEST_SECOND_ORDER_ID];
const concurrencyTestConfigured =
  Boolean(supabaseUrl) &&
  Boolean(publishableKey) &&
  Boolean(staffAccessToken) &&
  Boolean(shopId) &&
  orderIds.every(Boolean);

test(
  'concurrent order acceptance cannot reserve the same final stock twice',
  { skip: !concurrencyTestConfigured, timeout: 30_000 },
  async () => {
    if (
      !supabaseUrl ||
      !publishableKey ||
      !staffAccessToken ||
      !shopId ||
      !orderIds[0] ||
      !orderIds[1]
    ) {
      throw new Error('Order concurrency test configuration is incomplete.');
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

    const initialQueue = await getOrderReviewQueue(client, {
      shopId,
      status: 'requested',
      limit: 100,
    });
    const orderReviews = orderIds.map((orderId) => {
      const review = initialQueue.orders.find(({ order }) => order.id === orderId);
      assert.ok(review, `requested order ${orderId} must be visible to the test staff member`);
      assert.equal(
        review.stockAvailability.length,
        1,
        'each fixture order must contain one product',
      );
      const [availability] = review.stockAvailability;
      assert.ok(availability?.stockTracked, 'fixture product must track stock');
      assert.equal(
        availability.availableToSell,
        availability.requestedQuantity,
        'the two fixture orders must compete for exactly the available final stock',
      );
      return review;
    });

    const results = await Promise.allSettled(
      orderReviews.map(({ order }) =>
        transitionShopOrder(client, {
          shopId,
          orderId: order.id,
          nextStatus: 'accepted',
          expectedUpdatedAt: order.updatedAt,
          idempotencyKey: randomUUID(),
        }),
      ),
    );
    const accepted = results.filter((result) => result.status === 'fulfilled');
    const rejected = results.filter((result) => result.status === 'rejected');
    assert.equal(accepted.length, 1, 'exactly one order can reserve the last available stock');
    assert.equal(rejected.length, 1, 'the competing order must fail without a reservation');
    const rejection = rejected[0];
    assert.ok(rejection?.status === 'rejected');
    assert.equal(
      typeof rejection.reason === 'object' &&
        rejection.reason !== null &&
        'code' in rejection.reason
        ? rejection.reason.code
        : null,
      '23514',
      'the losing acceptance must report insufficient stock',
    );

    const finalQueue = await getOrderReviewQueue(client, { shopId, limit: 100 });
    const finalStatuses = orderIds.map((orderId) => {
      const review = finalQueue.orders.find(({ order }) => order.id === orderId);
      assert.ok(review, `order ${orderId} must remain visible after the concurrent attempt`);
      return review.order.status;
    });
    assert.equal(finalStatuses.filter((status) => status === 'accepted').length, 1);
    assert.equal(finalStatuses.filter((status) => status === 'requested').length, 1);
  },
);
