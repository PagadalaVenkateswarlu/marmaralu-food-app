import {
  resolveUserRole,
  SaveMyProfileInputSchema,
  ShopMembershipAccessSchema,
  UserProfileSchema,
} from '@maramaralu/domain';
import type { LanguageCode, SaveMyProfileInput, UserRole } from '@maramaralu/domain';
import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from './database.types.ts';

const PROFILE_COLUMNS =
  'id, full_name, phone_number, email, preferred_language, fallback_languages, created_at, updated_at';

export interface AuthAccessSnapshot {
  profile: ReturnType<typeof UserProfileSchema.parse> | null;
  role: UserRole;
  memberships: ReturnType<typeof ShopMembershipAccessSchema.parse>[];
  pendingMemberships: ReturnType<typeof ShopMembershipAccessSchema.parse>[];
}

function toUtcIso(value: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) {
    throw new Error('Supabase returned an invalid profile timestamp.');
  }
  return date.toISOString();
}

export async function getAuthAccessSnapshot(
  client: SupabaseClient<Database>,
  userId: string,
): Promise<AuthAccessSnapshot> {
  const [profileResult, membershipResult] = await Promise.all([
    client.from('user_profiles').select(PROFILE_COLUMNS).eq('id', userId).maybeSingle(),
    client
      .from('shop_memberships')
      .select('shop_id, role, membership_status')
      .eq('user_id', userId)
      .in('membership_status', ['active', 'invited']),
  ]);

  if (profileResult.error) throw profileResult.error;
  if (membershipResult.error) throw membershipResult.error;

  const membershipRows = membershipResult.data ?? [];
  const memberships = membershipRows
    .filter(
      (membership) =>
        membership.membership_status === 'active' &&
        (membership.role === 'staff' || membership.role === 'owner'),
    )
    .map((membership) =>
      ShopMembershipAccessSchema.parse({
        shopId: membership.shop_id,
        role: membership.role,
      }),
    );
  const pendingMemberships = membershipRows
    .filter(
      (membership) =>
        membership.membership_status === 'invited' &&
        (membership.role === 'staff' || membership.role === 'owner'),
    )
    .map((membership) =>
      ShopMembershipAccessSchema.parse({
        shopId: membership.shop_id,
        role: membership.role,
      }),
    );
  const role = resolveUserRole(memberships.map((membership) => membership.role));

  if (!profileResult.data) {
    return { profile: null, role, memberships, pendingMemberships };
  }

  const row = profileResult.data;
  const profile = UserProfileSchema.parse({
    id: row.id,
    role,
    fullName: row.full_name,
    phoneNumber: row.phone_number,
    ...(row.email ? { email: row.email } : {}),
    languagePreferences: {
      preferredLanguage: row.preferred_language,
      fallbackLanguages: row.fallback_languages,
    },
    createdAt: toUtcIso(row.created_at),
    updatedAt: toUtcIso(row.updated_at),
  });

  return { profile, role, memberships, pendingMemberships };
}

export async function saveMyProfile(
  client: SupabaseClient<Database>,
  input: SaveMyProfileInput,
  defaultShopId?: string,
): Promise<void> {
  const profile = SaveMyProfileInputSchema.parse({
    ...input,
    shopId: input.shopId ?? (input.address ? defaultShopId : undefined),
  });
  const { error } = await client.rpc('save_my_profile', {
    p_full_name: profile.fullName,
    p_phone_number: profile.phoneNumber,
    p_email: profile.email ?? null,
    p_preferred_language: profile.preferredLanguage,
    p_fallback_languages: profile.fallbackLanguages,
    p_shop_id: profile.shopId ?? null,
    p_address: profile.address ? { ...profile.address } : null,
  });

  if (error) throw error;
}

export async function getPreferredLanguage(
  client: SupabaseClient<Database>,
  userId: string,
): Promise<LanguageCode | null> {
  const { data, error } = await client
    .from('user_profiles')
    .select('preferred_language')
    .eq('id', userId)
    .maybeSingle();

  if (error) throw error;
  return data?.preferred_language ?? null;
}

export async function setPreferredLanguage(
  client: SupabaseClient<Database>,
  userId: string,
  language: LanguageCode,
): Promise<void> {
  const { data, error } = await client
    .from('user_profiles')
    .update({ preferred_language: language })
    .eq('id', userId)
    .select('id')
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error('No profile was updated for the signed-in user.');
}

export async function getVoiceGuidancePreference(
  client: SupabaseClient<Database>,
  userId: string,
): Promise<boolean> {
  const { data, error } = await client
    .from('user_profiles')
    .select('voice_guidance_enabled')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw error;
  return data?.voice_guidance_enabled ?? true;
}

export async function saveVoiceGuidancePreference(
  client: SupabaseClient<Database>,
  enabled: boolean,
): Promise<void> {
  const { error } = await client.rpc('save_voice_guidance_preference', {
    p_enabled: enabled,
  });
  if (error) throw error;
}
