import { createServerClient } from '@supabase/ssr';
import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';

import type { Database } from '@maramaralu/supabase';

import { getWebSupabaseEnv } from './lib/supabase/public-env';

export async function proxy(request: NextRequest) {
  const { url, publishableKey } = getWebSupabaseEnv();
  let supabaseResponse = NextResponse.next({ request });
  const supabase = createServerClient<Database>(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options);
        });
        Object.entries(headers).forEach(([name, value]) => {
          supabaseResponse.headers.set(name, value);
        });
      },
    },
  });

  const { error } = await supabase.auth.getClaims();
  if (error) {
    throw error;
  }

  supabaseResponse.headers.set('x-robots-tag', 'noindex,nofollow,noarchive');

  return supabaseResponse;
}

export const config = {
  matcher: [
    '/account/:path*',
    '/auth/callback/:path*',
    '/auth/update-password/:path*',
    '/dashboard/:path*',
    '/orders/:path*',
    '/owner/:path*',
    '/staff/:path*',
    '/onboarding/:path*',
    '/connect/:path*',
    '/settings/:path*',
  ],
};
