import { canAccessProtectedArea } from '@maramaralu/domain';
import type { ProtectedArea } from '@maramaralu/domain';
import { getAuthAccessSnapshot } from '@maramaralu/supabase';
import { redirect } from 'next/navigation';

import { createWebSupabaseServerClient } from '../lib/supabase/server';

export async function requireProtectedArea(area: ProtectedArea) {
  const supabase = await createWebSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    if (userError.name === 'AuthSessionMissingError') redirect('/auth');
    throw userError;
  }
  if (!user) redirect('/auth');

  const access = await getAuthAccessSnapshot(supabase, user.id);
  if (!access.profile) redirect('/onboarding');
  if (!canAccessProtectedArea(access.role, area)) redirect('/account?access=denied');
  return access;
}
