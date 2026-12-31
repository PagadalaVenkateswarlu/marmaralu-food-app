import { parseWebSupabaseEnv } from '@maramaralu/supabase';

export function getWebSupabaseEnv() {
  return parseWebSupabaseEnv({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    NEXT_PUBLIC_DEFAULT_SHOP_ID: process.env.NEXT_PUBLIC_DEFAULT_SHOP_ID,
  });
}
