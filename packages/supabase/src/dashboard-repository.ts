import {
  IdentifierSchema,
  OwnerDashboardResponseSchema,
  ShopPermissionSchema,
  ShopStaffMemberSchema,
  IdempotencyKeySchema,
} from '@maramaralu/domain';
import type { OwnerDashboardResponse, ShopPermission, ShopStaffMember } from '@maramaralu/domain';
import { z } from 'zod';
import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database, Json } from './database.types.ts';

const EmailSchema = z.email();

export async function getMyShopPermissions(
  client: SupabaseClient<Database>,
  shopId: string,
): Promise<ShopPermission[]> {
  const validShopId = IdentifierSchema.parse(shopId);
  const permissions = ShopPermissionSchema.options;
  const checks = await Promise.all(
    permissions.map((requested_permission) =>
      client.rpc('has_shop_permission', {
        target_shop_id: validShopId,
        requested_permission,
      }),
    ),
  );
  const failedCheck = checks.find(({ error }) => error);
  if (failedCheck?.error) throw failedCheck.error;

  return permissions.filter((_, index) => checks[index]?.data === true);
}

function parseJson<T>(schema: z.ZodType<T>, value: Json, label: string): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new Error(`Supabase returned invalid ${label}.`, { cause: result.error });
  }
  return result.data;
}

export async function getOwnerDashboard(
  client: SupabaseClient<Database>,
  shopId: string,
): Promise<OwnerDashboardResponse> {
  const validShopId = IdentifierSchema.parse(shopId);
  const { data, error } = await client.rpc('get_owner_dashboard', {
    p_shop_id: validShopId,
  });
  if (error) throw error;
  if (!data) throw new Error('The owner dashboard did not return data.');
  return parseJson(OwnerDashboardResponseSchema, data, 'owner dashboard');
}

export async function listShopStaff(
  client: SupabaseClient<Database>,
  shopId: string,
): Promise<ShopStaffMember[]> {
  const validShopId = IdentifierSchema.parse(shopId);
  const { data, error } = await client.rpc('list_shop_staff', {
    p_shop_id: validShopId,
  });
  if (error) throw error;
  if (!data) throw new Error('Staff administration did not return data.');
  return parseJson(z.array(ShopStaffMemberSchema).max(500), data, 'staff administration');
}

export async function inviteShopStaff(
  client: SupabaseClient<Database>,
  input: {
    shopId: string;
    email: string;
    permissions: ShopPermission[];
    idempotencyKey: string;
  },
): Promise<{ membershipId: string; userId: string; status: 'invited' }> {
  const valid = z
    .object({
      shopId: IdentifierSchema,
      email: EmailSchema,
      permissions: z.array(ShopPermissionSchema).max(11),
      idempotencyKey: IdempotencyKeySchema,
    })
    .parse(input);

  const { data, error } = await client.rpc('invite_shop_staff', {
    p_shop_id: valid.shopId,
    p_email: valid.email,
    p_permissions: valid.permissions,
    p_idempotency_key: valid.idempotencyKey,
  });
  if (error) throw error;
  if (!data) throw new Error('Staff invitation did not return data.');

  return parseJson(
    z
      .object({
        membershipId: IdentifierSchema,
        userId: IdentifierSchema,
        status: z.literal('invited'),
      })
      .strict(),
    data,
    'staff invitation',
  );
}

export async function updateShopStaffPermissions(
  client: SupabaseClient<Database>,
  shopId: string,
  membershipId: string,
  permissions: ShopPermission[],
): Promise<void> {
  const valid = z
    .object({
      shopId: IdentifierSchema,
      membershipId: IdentifierSchema,
      permissions: z.array(ShopPermissionSchema).max(11),
    })
    .parse({ shopId, membershipId, permissions });

  const { error } = await client.rpc('update_shop_staff_permissions', {
    p_shop_id: valid.shopId,
    p_membership_id: valid.membershipId,
    p_permissions: valid.permissions,
  });
  if (error) throw error;
}

export async function suspendShopStaff(
  client: SupabaseClient<Database>,
  shopId: string,
  membershipId: string,
): Promise<void> {
  const valid = z
    .object({
      shopId: IdentifierSchema,
      membershipId: IdentifierSchema,
    })
    .parse({ shopId, membershipId });

  const { error } = await client.rpc('suspend_shop_staff', {
    p_shop_id: valid.shopId,
    p_membership_id: valid.membershipId,
  });
  if (error) throw error;
}
