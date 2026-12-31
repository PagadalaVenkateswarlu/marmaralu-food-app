import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

import { createWebSupabaseServerClient } from '../../../lib/supabase/server';

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code');
  const requestedPath = request.nextUrl.searchParams.get('next');
  const nextPath =
    requestedPath?.startsWith('/') && !requestedPath.startsWith('//')
      ? requestedPath
      : '/onboarding';

  if (!code) {
    return NextResponse.redirect(new URL('/auth?error=callback', request.url));
  }

  const supabase = await createWebSupabaseServerClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(new URL('/auth?error=callback', request.url));
  }

  return NextResponse.redirect(new URL(nextPath, request.url));
}
