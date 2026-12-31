import assert from 'node:assert/strict';
import test from 'node:test';

import { parseNativeSupabaseEnv, parseWebSupabaseEnv } from './env.ts';

test('parses valid web and Expo public Supabase configuration', () => {
  assert.deepEqual(
    parseWebSupabaseEnv({
      NEXT_PUBLIC_SUPABASE_URL: 'https://project.example.supabase.co',
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
    }),
    {
      url: 'https://project.example.supabase.co',
      publishableKey: 'sb_publishable_test',
    },
  );
  assert.deepEqual(
    parseNativeSupabaseEnv({
      EXPO_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321',
      EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
    }),
    {
      url: 'http://127.0.0.1:54321',
      publishableKey: 'sb_publishable_test',
    },
  );
});

test('accepts an optional UUID shop context without requiring it for sign-in', () => {
  const shopId = 'c41b8424-ccce-4d64-9a9f-d321f81c2f77';

  assert.equal(
    parseWebSupabaseEnv({
      NEXT_PUBLIC_SUPABASE_URL: 'https://project.example.supabase.co',
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
      NEXT_PUBLIC_DEFAULT_SHOP_ID: shopId,
    }).defaultShopId,
    shopId,
  );
  assert.equal(
    parseNativeSupabaseEnv({
      EXPO_PUBLIC_SUPABASE_URL: 'https://project.example.supabase.co',
      EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
      EXPO_PUBLIC_DEFAULT_SHOP_ID: '',
    }).defaultShopId,
    undefined,
  );
});

test('rejects missing values, invalid URLs, and non-local HTTP URLs', () => {
  assert.throws(() => parseWebSupabaseEnv({}), /NEXT_PUBLIC_SUPABASE_URL/);
  assert.throws(
    () =>
      parseNativeSupabaseEnv({
        EXPO_PUBLIC_SUPABASE_URL: 'http://supabase.example.com',
        EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
      }),
    /HTTPS/,
  );
  assert.throws(
    () =>
      parseWebSupabaseEnv({
        NEXT_PUBLIC_SUPABASE_URL: 'https://project.example.supabase.co',
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'placeholder',
      }),
    /NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY/,
  );
  assert.throws(
    () =>
      parseWebSupabaseEnv({
        NEXT_PUBLIC_SUPABASE_URL: 'https://project.example.supabase.co',
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_do_not_use',
      }),
    /Supabase publishable key/,
  );
});

test('validation errors identify the variable without echoing its value', () => {
  const secretLikePlaceholder = 'not-a-real-key';

  assert.throws(
    () =>
      parseWebSupabaseEnv({
        NEXT_PUBLIC_SUPABASE_URL: 'not-a-url',
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: `sb_publishable_${secretLikePlaceholder}`,
      }),
    (error: unknown) => {
      assert.ok(error instanceof Error);
      assert.doesNotMatch(error.message, new RegExp(secretLikePlaceholder));
      return true;
    },
  );
});
