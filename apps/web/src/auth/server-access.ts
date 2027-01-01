import { canAccessProtectedArea } from '@maramaralu/domain';
import type { ProtectedArea, ShopPermission } from '@maramaralu/domain';
import { getAuthAccessSnapshot } from '@maramaralu/supabase';
import { redirect } from 'next/navigation';

import { createWebSupabaseServerClient } from '../lib/supabase/server';

async function getProtectedAreaContext(area: ProtectedArea) {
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
  if (!canAccessProtectedArea(access.role, area)) {
    redirect(access.role === 'owner' ? '/owner' : access.role === 'staff' ? '/staff' : '/account');
  }
  return { access, supabase };
}

export async function requireProtectedArea(area: ProtectedArea) {
  const { access } = await getProtectedAreaContext(area);
  return access;
}

export async function requireShopPermission(permissions: readonly ShopPermission[]) {
  if (permissions.length === 0) {
    throw new Error('At least one shop permission is required.');
  }

  const { access, supabase } = await getProtectedAreaContext('staff');
  if (access.role === 'owner') return access;

  const staffShopIds = access.memberships
    .filter((membership) => membership.role === 'staff')
    .map((membership) => membership.shopId);

  const checks = await Promise.all(
    staffShopIds.flatMap((target_shop_id) =>
      permissions.map((requested_permission) =>
        supabase.rpc('has_shop_permission', {
          target_shop_id,
          requested_permission,
        }),
      ),
    ),
  );
  const failedCheck = checks.find(({ error }) => error);
  if (failedCheck?.error) throw failedCheck.error;
  if (!checks.some(({ data }) => data)) redirect('/staff?access=denied');

  return access;
}
