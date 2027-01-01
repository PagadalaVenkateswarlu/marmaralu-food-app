import { z } from 'zod';
import type { SupabaseClient } from '@supabase/supabase-js';

import { DateOnlySchema, MoneyPaiseSchema, TimeOfDaySchema } from '@maramaralu/domain';

import type { Database } from './database.types.ts';

export interface InAppNotification {
  id: string;
  shopId: string;
  eventType: string;
  entityTable: string;
  entityId: string;
  payload: Record<string, unknown>;
  readAt: string | null;
  createdAt: string;
}

const OrderNotificationDetailsSchema = z
  .object({
    customerName: z.string().trim().min(1).max(120),
    customerPhone: z.string().regex(/^\+[1-9][0-9]{7,14}$/u),
    customerEmail: z.string().max(254).nullable(),
    customerNote: z.string().max(1000).nullable(),
    pickupDate: DateOnlySchema,
    pickupStartTime: TimeOfDaySchema,
    pickupEndTime: TimeOfDaySchema,
    pickupTimezone: z.string().trim().min(1).max(100),
    totalPaise: MoneyPaiseSchema,
    items: z
      .array(
        z
          .object({
            productName: z.string().trim().min(1).max(120),
            quantity: z.number().positive(),
            unitName: z.string().trim().min(1).max(60),
            lineTotalPaise: MoneyPaiseSchema,
          })
          .strict(),
      )
      .min(1)
      .max(50),
  })
  .strict();

export type OrderNotificationDetails = z.infer<typeof OrderNotificationDetailsSchema>;

export function parseOrderNotificationDetails(
  payload: Record<string, unknown>,
): OrderNotificationDetails | null {
  if (!('orderDetails' in payload)) return null;
  return OrderNotificationDetailsSchema.parse(payload.orderDetails);
}

export function getRealtimePayloadKey(
  table: 'in_app_notifications' | 'orders',
  recordId: string | null,
  commitTimestamp: string,
): string {
  if (table === 'in_app_notifications') {
    return recordId ? `notification:${recordId}` : `notification:${commitTimestamp}`;
  }
  return recordId ? `order:${recordId}:${commitTimestamp}` : `order:${commitTimestamp}`;
}

const NotificationSchema = z
  .object({
    id: z.string().uuid(),
    shopId: z.string().uuid(),
    eventType: z.string().trim().min(1).max(100),
    entityTable: z.string().trim().min(1).max(100),
    entityId: z.string().uuid(),
    payload: z.record(z.string(), z.unknown()),
    readAt: z.iso.datetime({ offset: true }).nullable(),
    createdAt: z.iso.datetime({ offset: true }),
  })
  .strict();

export async function listMyNotifications(
  client: SupabaseClient<Database>,
  limit = 50,
): Promise<InAppNotification[]> {
  const validLimit = z.number().int().min(1).max(100).parse(limit);
  const { data, error } = await client.rpc('list_my_notifications', {
    p_limit: validLimit,
  });
  if (error) throw error;
  if (!data) return [];

  const result = z.array(NotificationSchema).safeParse(data);
  if (!result.success) {
    throw new Error('Supabase returned invalid notifications.', { cause: result.error });
  }
  return result.data.map((notification) => ({
    id: notification.id,
    shopId: notification.shopId,
    eventType: notification.eventType,
    entityTable: notification.entityTable,
    entityId: notification.entityId,
    payload: notification.payload,
    readAt: notification.readAt,
    createdAt: notification.createdAt,
  }));
}

export async function markNotificationRead(
  client: SupabaseClient<Database>,
  notificationId: string,
): Promise<boolean> {
  const validId = z.string().uuid().parse(notificationId);
  const { data, error } = await client.rpc('mark_notification_read', {
    p_notification_id: validId,
  });
  if (error) throw error;
  return z.boolean().parse(data);
}

export async function markAllNotificationsRead(client: SupabaseClient<Database>): Promise<number> {
  const { data, error } = await client.rpc('mark_all_notifications_read');
  if (error) throw error;
  return z.number().int().nonnegative().parse(data);
}

export async function registerDevicePushToken(
  client: SupabaseClient<Database>,
  shopId: string,
  platform: 'ios' | 'android',
  token: string,
): Promise<string> {
  const valid = z
    .object({
      shopId: z.string().uuid(),
      platform: z.enum(['ios', 'android']),
      token: z.string().trim().min(8).max(4096),
    })
    .parse({ shopId, platform, token });
  const { data, error } = await client.rpc('register_device_push_token', {
    p_shop_id: valid.shopId,
    p_platform: valid.platform,
    p_token: valid.token,
  });
  if (error) throw error;
  return z.string().uuid().parse(data);
}

export async function removeDevicePushToken(
  client: SupabaseClient<Database>,
  shopId: string,
  token: string,
): Promise<boolean> {
  const valid = z
    .object({
      shopId: z.string().uuid(),
      token: z.string().trim().min(8).max(4096),
    })
    .parse({ shopId, token });
  const { data, error } = await client.rpc('remove_device_push_token', {
    p_shop_id: valid.shopId,
    p_token: valid.token,
  });
  if (error) throw error;
  return z.boolean().parse(data);
}
