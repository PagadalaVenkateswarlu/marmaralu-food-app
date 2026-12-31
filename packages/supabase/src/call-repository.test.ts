import assert from 'node:assert/strict';
import test from 'node:test';

import { isTerminalCallStatus } from './call-repository.ts';

test('accepted call is not terminal, while rejection and end are terminal', () => {
  assert.equal(isTerminalCallStatus('accepted'), false);
  assert.equal(isTerminalCallStatus('ringing'), false);
  assert.equal(isTerminalCallStatus('rejected'), true);
  assert.equal(isTerminalCallStatus('missed'), true);
  assert.equal(isTerminalCallStatus('ended'), true);
  assert.equal(isTerminalCallStatus('cancelled'), true);
});
