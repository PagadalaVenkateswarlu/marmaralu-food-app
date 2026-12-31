'use client';

import { createBrowserClient } from '@supabase/ssr';

import type { Database } from '@maramaralu/supabase';

import { getWebSupabaseEnv } from './public-env';

export function createWebSupabaseBrowserClient() {
  const { url, publishableKey } = getWebSupabaseEnv();
  return createBrowserClient<Database>(url, publishableKey);
}
