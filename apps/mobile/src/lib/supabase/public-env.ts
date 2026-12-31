import { parseNativeSupabaseEnv } from '@maramaralu/supabase';

export function getNativeSupabaseEnv() {
  return parseNativeSupabaseEnv({
    EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
    EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    EXPO_PUBLIC_DEFAULT_SHOP_ID: process.env.EXPO_PUBLIC_DEFAULT_SHOP_ID,
  });
}
