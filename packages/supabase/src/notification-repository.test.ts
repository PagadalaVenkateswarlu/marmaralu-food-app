import assert from 'node:assert/strict';
import test from 'node:test';

import { getRealtimePayloadKey, parseOrderNotificationDetails } from './notification-repository.ts';

test('notification realtime payload keys deduplicate reconnect replay', () => {
  const first = getRealtimePayloadKey(
    'in_app_notifications',
    '00000000-0000-4000-8000-000000000801',
    '2026-12-31T12:00:00Z',
  );
  const replay = getRealtimePayloadKey(
    'in_app_notifications',
    '00000000-0000-4000-8000-000000000801',
    '2026-12-31T12:00:00Z',
  );

  assert.equal(first, replay);
  assert.equal(
    getRealtimePayloadKey('in_app_notifications', null, '2026-12-31T12:00:00Z'),
    'notification:2026-12-31T12:00:00Z',
  );
});

test('order realtime payload keys identify the same authoritative row change', () => {
  const key = getRealtimePayloadKey(
    'orders',
    '00000000-0000-4000-8000-000000000802',
    '2026-12-31T12:01:00Z',
  );

  assert.equal(key, 'order:00000000-0000-4000-8000-000000000802:2026-12-31T12:01:00Z');
});

test('parses complete staff order details and leaves customer payloads private', () => {
  const details = {
    customerName: 'Customer',
    customerPhone: '+919876543210',
    customerEmail: 'customer@example.invalid',
    customerNote: 'Call when ready.',
    pickupDate: '2027-01-02',
    pickupStartTime: '10:00',
    pickupEndTime: '10:30',
    pickupTimezone: 'Asia/Kolkata',
    totalPaise: 10000,
    items: [
      {
        productName: 'Rice flour',
        quantity: 2,
        unitName: '1 kg pack',
        lineTotalPaise: 10000,
      },
    ],
  };

  assert.deepEqual(parseOrderNotificationDetails({ orderDetails: details }), details);
  assert.equal(parseOrderNotificationDetails({ orderNumber: 'ORD-1' }), null);
});

test('rejects malformed staff order details instead of displaying unvalidated PII', () => {
  assert.throws(() =>
    parseOrderNotificationDetails({
      orderDetails: {
        customerPhone: 'not-a-phone',
      },
    }),
  );
});
