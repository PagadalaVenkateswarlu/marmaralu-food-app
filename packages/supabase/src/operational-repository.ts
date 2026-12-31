import { z } from 'zod';
import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database, Json } from './database.types.ts';

const Identifier = z.string().uuid();

export function escapeCsvCell(value: unknown): string {
  let text =
    value === null || value === undefined
      ? ''
      : typeof value === 'string'
        ? value
        : String(value);
  if (/^[=+\-@\t\r]/u.test(text)) text = `'${text}`;
  if (/[",\n\r]/u.test(text)) text = `"${text.replaceAll('"', '""')}"`;
  return text;
}

export function toCsv(headers: string[], rows: readonly (readonly unknown[])[]): string {
  return [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ].join('\r\n');
}

export async function searchOperationalOrders(
  client: SupabaseClient<Database>,
  input: {
    shopId: string;
    search?: string;
    status?: string;
    pickupDate?: string;
    productId?: string;
    paymentState?: string;
    offset?: number;
    limit?: number;
  },
) {
  const valid = z
    .object({
      shopId: Identifier,
      search: z.string().trim().max(100).optional(),
      status: z.string().trim().max(20).optional(),
      pickupDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/u).optional(),
      productId: Identifier.optional(),
      paymentState: z.enum(['unpaid', 'partial', 'paid']).optional(),
      offset: z.number().int().nonnegative().max(100000).optional(),
      limit: z.number().int().min(1).max(100).optional(),
    })
    .parse(input);
  const { data, error } = await client.rpc('search_operational_orders', {
    p_shop_id: valid.shopId,
    p_search: valid.search ?? '',
    p_status: valid.status ?? null,
    p_pickup_date: valid.pickupDate ?? null,
    p_product_id: valid.productId ?? null,
    p_payment_state: valid.paymentState ?? null,
    p_offset: valid.offset ?? 0,
    p_limit: valid.limit ?? 50,
  });
  if (error) throw error;
  return z
    .object({
      total: z.number().int().nonnegative(),
      offset: z.number().int().nonnegative(),
      limit: z.number().int().positive(),
      rows: z.array(z.record(z.string(), z.unknown())),
    })
    .parse(data);
}

export async function searchOperationalProducts(
  client: SupabaseClient<Database>,
  input: {
    shopId: string;
    search?: string;
    categoryId?: string;
    lowStockOnly?: boolean;
    offset?: number;
    limit?: number;
  },
) {
  const valid = z
    .object({
      shopId: Identifier,
      search: z.string().trim().max(100).optional(),
      categoryId: Identifier.optional(),
      lowStockOnly: z.boolean().optional(),
      offset: z.number().int().nonnegative().max(100000).optional(),
      limit: z.number().int().min(1).max(100).optional(),
    })
    .parse(input);
  const { data, error } = await client.rpc('search_operational_products', {
    p_shop_id: valid.shopId,
    p_search: valid.search ?? '',
    p_category_id: valid.categoryId ?? null,
    p_low_stock_only: valid.lowStockOnly ?? false,
    p_offset: valid.offset ?? 0,
    p_limit: valid.limit ?? 50,
  });
  if (error) throw error;
  return z
    .object({
      total: z.number().int().nonnegative(),
      offset: z.number().int().nonnegative(),
      limit: z.number().int().positive(),
      rows: z.array(z.record(z.string(), z.unknown())),
    })
    .parse(data);
}

export async function searchOperationalCustomers(
  client: SupabaseClient<Database>,
  input: { shopId: string; search?: string; offset?: number; limit?: number },
) {
  const valid = z
    .object({
      shopId: Identifier,
      search: z.string().trim().max(100).optional(),
      offset: z.number().int().nonnegative().max(100000).optional(),
      limit: z.number().int().min(1).max(100).optional(),
    })
    .parse(input);
  const { data, error } = await client.rpc('search_operational_customers', {
    p_shop_id: valid.shopId,
    p_search: valid.search ?? '',
    p_offset: valid.offset ?? 0,
    p_limit: valid.limit ?? 50,
  });
  if (error) throw error;
  return z
    .object({
      total: z.number().int().nonnegative(),
      offset: z.number().int().nonnegative(),
      limit: z.number().int().positive(),
      rows: z.array(z.record(z.string(), z.unknown())),
    })
    .parse(data);
}

export async function exportOperationalData(
  client: SupabaseClient<Database>,
  input: {
    shopId: string;
    exportType: 'orders' | 'inventory' | 'customers';
    filters?: Record<string, unknown>;
    limit?: number;
  },
): Promise<Array<Record<string, unknown>>> {
  const valid = z
    .object({
      shopId: Identifier,
      exportType: z.enum(['orders', 'inventory', 'customers']),
      filters: z.record(z.string(), z.unknown()).optional(),
      limit: z.number().int().min(1).max(5000).optional(),
    })
    .parse(input);
  const { data, error } = await client.rpc('export_operational_data', {
    p_shop_id: valid.shopId,
    p_export_type: valid.exportType,
    p_filters: (valid.filters ?? {}) as Json,
    p_limit: valid.limit ?? 1000,
  });
  if (error) throw error;
  return z.array(z.record(z.string(), z.unknown())).parse(data);
}
