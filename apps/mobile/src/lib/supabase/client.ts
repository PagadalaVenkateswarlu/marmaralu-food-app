import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

import { bindNativeAuthLifecycle, createNativeAuthOptions } from '@maramaralu/supabase';
import type { Database } from '@maramaralu/supabase';

import { getNativeSupabaseEnv } from './public-env';

let client: SupabaseClient<Database> | undefined;

export function getMobileSupabaseClient(): SupabaseClient<Database> {
  if (client) {
    return client;
  }

  const { url, publishableKey } = getNativeSupabaseEnv();
  client = createClient<Database>(url, publishableKey, createNativeAuthOptions(AsyncStorage));
  bindNativeAuthLifecycle(client.auth, AppState);

  return client;
}
