import {
  IdentifierSchema,
  ShopConfigurationInputSchema,
  ShopOwnerApplicationInputSchema,
  ShopOwnerApplicationSchema,
  ShopSettingsSchema,
} from '@maramaralu/domain';
import type {
  ShopConfigurationInput,
  ShopOwnerApplication,
  ShopOwnerApplicationInput,
  ShopSettings,
} from '@maramaralu/domain';
import { z } from 'zod';
import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from './database.types.ts';

const ShopStorefrontSchema = z
  .object({
    id: IdentifierSchema,
    name: z.string().trim().min(1).max(120),
    city: z.string().trim().max(100),
  })
  .strict();

export type ShopStorefront = z.infer<typeof ShopStorefrontSchema>;

function databaseTimeToTimeOfDay(value: string): string {
  return z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/).parse(value.slice(0, 5));
}

export async function listShopStorefronts(
  client: SupabaseClient<Database>,
): Promise<ShopStorefront[]> {
  const { data, error } = await client
    .from('shop_settings')
    .select('shop_id, store_name, store_city')
    .order('store_name');

  if (error) throw error;
  return z
    .array(
      z
        .object({
          shop_id: IdentifierSchema,
          store_name: z.string().trim().min(1).max(120),
          store_city: z.string().trim().max(100),
        })
        .strict(),
    )
    .parse(data ?? [])
    .map(({ shop_id, store_name, store_city }) =>
      ShopStorefrontSchema.parse({ id: shop_id, name: store_name, city: store_city }),
    );
}

export async function getShopSettings(
  client: SupabaseClient<Database>,
  shopId: string,
): Promise<ShopSettings> {
  const validShopId = IdentifierSchema.parse(shopId);
  const { data, error } = await client
    .from('shop_settings')
    .select(
      'shop_id, store_name, store_city, default_language, supported_languages, currency, timezone, pickup_open_time, pickup_close_time, pickup_days, pickup_window_minutes, minimum_advance_notice_minutes, support_phone, updated_at',
    )
    .eq('shop_id', validShopId)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('Store settings were not found.');

  const openingTime = data.pickup_open_time;
  const closingTime = data.pickup_close_time;
  const openWeekdays = data.pickup_days;
  const pickupWindowMinutes = data.pickup_window_minutes;
  const minimumAdvanceNoticeMinutes = data.minimum_advance_notice_minutes;
  const pickupIsUnconfigured =
    openingTime === null &&
    closingTime === null &&
    openWeekdays === null &&
    pickupWindowMinutes === null &&
    minimumAdvanceNoticeMinutes === null;
  const pickupIsConfigured =
    openingTime !== null &&
    closingTime !== null &&
    openWeekdays !== null &&
    pickupWindowMinutes !== null &&
    minimumAdvanceNoticeMinutes !== null;
  if (!pickupIsConfigured && !pickupIsUnconfigured) {
    throw new Error('Store pickup settings are incomplete.');
  }
  const pickup = pickupIsConfigured
    ? {
        openingTime: databaseTimeToTimeOfDay(openingTime),
        closingTime: databaseTimeToTimeOfDay(closingTime),
        openWeekdays,
        pickupWindowMinutes,
        minimumAdvanceNoticeMinutes,
      }
    : null;

  return ShopSettingsSchema.parse({
    id: data.shop_id,
    storeName: data.store_name,
    storeCity: data.store_city,
    defaultLanguage: data.default_language,
    supportedLanguages: data.supported_languages,
    currency: data.currency,
    timezone: data.timezone,
    supportPhone: data.support_phone,
    pickup,
    updatedAt: data.updated_at,
  });
}

export async function updateShopSettings(
  client: SupabaseClient<Database>,
  input: ShopConfigurationInput,
): Promise<void> {
  const valid = ShopConfigurationInputSchema.parse(input);
  const { data, error } = await client
    .from('shop_settings')
    .update({
      store_name: valid.storeName,
      store_city: valid.storeCity,
      default_language: valid.defaultLanguage,
      supported_languages: valid.supportedLanguages,
      support_phone: valid.supportPhone,
      pickup_open_time: valid.pickup?.openingTime ?? null,
      pickup_close_time: valid.pickup?.closingTime ?? null,
      pickup_days: valid.pickup?.openWeekdays ?? null,
      pickup_window_minutes: valid.pickup?.pickupWindowMinutes ?? null,
      minimum_advance_notice_minutes: valid.pickup?.minimumAdvanceNoticeMinutes ?? null,
    })
    .eq('shop_id', valid.shopId)
    .select('shop_id')
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('No store settings were updated for this account.');
}

export async function submitShopOwnerApplication(
  client: SupabaseClient<Database>,
  input: ShopOwnerApplicationInput,
): Promise<string> {
  const valid = ShopOwnerApplicationInputSchema.parse(input);
  const { data, error } = await client.rpc('submit_shop_owner_application', {
    p_store_name: valid.storeName,
    p_store_city: valid.storeCity,
    p_support_phone: valid.supportPhone ?? null,
  });
  if (error) throw error;
  return IdentifierSchema.parse(data);
}

export async function getMyShopOwnerApplications(
  client: SupabaseClient<Database>,
): Promise<ShopOwnerApplication[]> {
  const { data, error } = await client
    .from('shop_owner_applications')
    .select('id, store_name, store_city, support_phone, status, shop_id, created_at')
    .order('created_at', { ascending: false })
    .limit(20);
  if (error) throw error;
  return z
    .array(
      z
        .object({
          id: IdentifierSchema,
          store_name: z.string(),
          store_city: z.string(),
          support_phone: z.string().nullable(),
          status: z.enum(['pending', 'approved', 'rejected']),
          shop_id: IdentifierSchema.nullable(),
          created_at: z.iso.datetime(),
        })
        .strict(),
    )
    .parse(data ?? [])
    .map((row) =>
      ShopOwnerApplicationSchema.parse({
        id: row.id,
        storeName: row.store_name,
        storeCity: row.store_city,
        supportPhone: row.support_phone,
        status: row.status,
        shopId: row.shop_id,
        createdAt: row.created_at,
      }),
    );
}

export async function acceptShopStaffInvitation(
  client: SupabaseClient<Database>,
  shopId: string,
): Promise<void> {
  const { data, error } = await client.rpc('accept_shop_staff_invitation', {
    p_shop_id: IdentifierSchema.parse(shopId),
  });
  if (error) throw error;
  z
    .object({
      membershipId: IdentifierSchema,
      shopId: IdentifierSchema,
      status: z.literal('active'),
    })
    .strict()
    .parse(data);
}
