import assert from 'node:assert/strict';
import test from 'node:test';

import { getChatRealtimePayloadKey } from './chat-repository.ts';

test('chat realtime replay produces a stable deduplication key', () => {
  const first = getChatRealtimePayloadKey(
    '00000000-0000-4000-8000-000000000b01',
    '00000000-0000-4000-8000-000000000b02',
    '2026-12-31T12:30:00Z',
  );
  const replay = getChatRealtimePayloadKey(
    '00000000-0000-4000-8000-000000000b01',
    '00000000-0000-4000-8000-000000000b02',
    '2026-12-31T12:30:00Z',
  );
  assert.equal(first, replay);
});
