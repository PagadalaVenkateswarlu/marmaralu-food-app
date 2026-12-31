import assert from 'node:assert/strict';
import test from 'node:test';

import {
  bindNativeAuthLifecycle,
  createNativeAuthOptions,
  type AuthStorage,
  type AuthRefreshLifecycle,
} from './native-auth-options.ts';

test('configures persistent, auto-refreshed native sessions with injected storage', () => {
  const storage: AuthStorage = {
    getItem: async () => null,
    setItem: async () => undefined,
    removeItem: async () => undefined,
  };

  assert.deepEqual(createNativeAuthOptions(storage), {
    auth: {
      storage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });
});

test('starts token refresh only while the app is active and stops on cleanup', () => {
  const events: string[] = [];
  let stateListener: ((state: string) => void) | undefined;
  const auth: AuthRefreshLifecycle = {
    startAutoRefresh: () => events.push('start'),
    stopAutoRefresh: () => events.push('stop'),
  };
  const appState = {
    currentState: 'background',
    addEventListener: (_event: 'change', listener: (state: string) => void) => {
      stateListener = listener;
      return { remove: () => events.push('remove') };
    },
  };

  const cleanup = bindNativeAuthLifecycle(auth, appState);
  stateListener?.('active');
  stateListener?.('background');
  cleanup();

  assert.deepEqual(events, ['stop', 'start', 'stop', 'remove', 'stop']);
});

test('keeps auto-refresh stopped when the initial app state is unavailable', () => {
  const events: string[] = [];
  const auth: AuthRefreshLifecycle = {
    startAutoRefresh: () => events.push('start'),
    stopAutoRefresh: () => events.push('stop'),
  };
  const appState = {
    currentState: undefined,
    addEventListener: () => ({ remove: () => undefined }),
  };

  bindNativeAuthLifecycle(auth, appState);

  assert.deepEqual(events, ['stop']);
});
