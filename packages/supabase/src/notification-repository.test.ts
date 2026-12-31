import assert from 'node:assert/strict';
import test from 'node:test';

import { getRealtimePayloadKey } from './notification-repository.ts';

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
    getRealtimePayloadKey(
      'in_app_notifications',
      null,
      '2026-12-31T12:00:00Z',
    ),
    'notification:2026-12-31T12:00:00Z',
  );
});

test('order realtime payload keys identify the same authoritative row change', () => {
  const key = getRealtimePayloadKey(
    'orders',
    '00000000-0000-4000-8000-000000000802',
    '2026-12-31T12:01:00Z',
  );

  assert.equal(
    key,
    'order:00000000-0000-4000-8000-000000000802:2026-12-31T12:01:00Z',
  );
});
