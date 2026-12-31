import {
  CustomerAddressSchema,
  CustomerDirectoryEntrySchema,
  CustomerInternalNoteInputSchema,
  CustomerInternalNoteSchema,
  CustomerShopContactSchema,
  DeleteCustomerAddressInputSchema,
  IdentifierSchema,
  SaveCustomerAddressInputSchema,
  SearchShopCustomersInputSchema,
  ShopCustomerHistoryResponseSchema,
} from '@maramaralu/domain';
import type {
  CustomerInternalNoteInput,
  DeleteCustomerAddressInput,
  SaveCustomerAddressInput,
  SearchShopCustomersInput,
} from '@maramaralu/domain';
import type { SupabaseClient } from '@supabase/supabase-js';

import { getOrderHistory } from './order-repository.ts';
import type { Database } from './database.types.ts';

const ADDRESS_COLUMNS =
  'id, label, address_line_1, address_line_2, locality, city, state, postal_code, delivery_notes, is_default';
const CUSTOMER_COLUMNS =
  'id, full_name, phone_number, email, preferred_language, phone_verified_at';
const NOTE_COLUMNS = 'id, shop_id, customer_id, author_name, note, created_at';
type ShopPermission = Database['public']['Enums']['shop_permission'];

function toUtcIso(value: string): string {
  const timestamp = new Date(value);
  if (!Number.isFinite(timestamp.getTime())) {
    throw new Error('Supabase returned an invalid customer timestamp.');
  }
  return timestamp.toISOString();
}

export class CustomerPermissionError extends Error {
  readonly permission: ShopPermission;

  constructor(permission: ShopPermission) {
    super(`The ${permission} permission is required for customer records.`);
    this.name = 'CustomerPermissionError';
    this.permission = permission;
  }
}

async function isShopOwner(client: SupabaseClient<Database>, shopId: string): Promise<boolean> {
  const { data, error } = await client.rpc('is_shop_owner', { target_shop_id: shopId });
  if (error) throw error;
  return data;
}

async function hasShopPermission(
  client: SupabaseClient<Database>,
  shopId: string,
  permission: ShopPermission,
): Promise<boolean> {
  const { data, error } = await client.rpc('has_shop_permission', {
    target_shop_id: shopId,
    requested_permission: permission,
  });
  if (error) throw error;
  return data;
}

async function requireCustomerAccess(
  client: SupabaseClient<Database>,
  shopId: string,
  permission: 'view_customers' | 'manage_customers',
): Promise<void> {
  const owner = await isShopOwner(client, shopId);
  if (owner || (await hasShopPermission(client, shopId, permission))) return;
  throw new CustomerPermissionError(permission);
}

function mapAddress(row: {
  id: string;
  label: string | null;
  address_line_1: string;
  address_line_2: string | null;
  locality: string;
  city: string;
  state: string;
  postal_code: string | null;
  delivery_notes: string | null;
  is_default: boolean;
}) {
  return CustomerAddressSchema.parse({
    id: row.id,
    ...(row.label ? { label: row.label } : {}),
    addressLine1: row.address_line_1,
    ...(row.address_line_2 ? { addressLine2: row.address_line_2 } : {}),
    locality: row.locality,
    city: row.city,
    state: row.state,
    ...(row.postal_code ? { postalCode: row.postal_code } : {}),
    ...(row.delivery_notes ? { deliveryNotes: row.delivery_notes } : {}),
    isDefault: row.is_default,
  });
}

export async function getMyCustomerAddresses(client: SupabaseClient<Database>, shopId: string) {
  const validShopId = IdentifierSchema.parse(shopId);
  const { data, error } = await client
    .from('customer_addresses')
    .select(ADDRESS_COLUMNS)
    .eq('shop_id', validShopId)
    .order('is_default', { ascending: false })
    .order('created_at', { ascending: true });
  if (error) throw error;
  return (data ?? []).map(mapAddress);
}

export async function saveMyCustomerAddress(
  client: SupabaseClient<Database>,
  input: SaveCustomerAddressInput,
): Promise<string> {
  const validInput = SaveCustomerAddressInputSchema.parse(input);
  const { data, error } = await client.rpc('save_my_customer_address', {
    p_shop_id: validInput.shopId,
    p_address_id: validInput.addressId ?? null,
    p_address: validInput.address,
    p_is_default: validInput.isDefault,
  });
  if (error) throw error;
  return IdentifierSchema.parse(data);
}

export async function deleteMyCustomerAddress(
  client: SupabaseClient<Database>,
  input: DeleteCustomerAddressInput,
): Promise<void> {
  const validInput = DeleteCustomerAddressInputSchema.parse(input);
  const { error } = await client.rpc('delete_my_customer_address', {
    p_shop_id: validInput.shopId,
    p_address_id: validInput.addressId,
  });
  if (error) throw error;
}

export async function getCustomerShopContact(client: SupabaseClient<Database>, shopId: string) {
  const validShopId = IdentifierSchema.parse(shopId);
  const { data, error } = await client
    .from('shop_settings')
    .select('shop_id, store_name, support_phone')
    .eq('shop_id', validShopId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return CustomerShopContactSchema.parse({
    shopId: data.shop_id,
    storeName: data.store_name,
    supportPhone: data.support_phone,
  });
}

function mapCustomer(row: {
  id: string;
  full_name: string;
  phone_number: string;
  email: string | null;
  preferred_language: Database['public']['Enums']['language_code'];
  phone_verified_at: string | null;
}) {
  return CustomerDirectoryEntrySchema.parse({
    id: row.id,
    fullName: row.full_name,
    phoneNumber: row.phone_number,
    email: row.email,
    preferredLanguage: row.preferred_language,
    phoneVerifiedAt: row.phone_verified_at ? toUtcIso(row.phone_verified_at) : null,
  });
}

export async function searchShopCustomers(
  client: SupabaseClient<Database>,
  input: SearchShopCustomersInput,
) {
  const validInput = SearchShopCustomersInputSchema.parse(input);
  await requireCustomerAccess(client, validInput.shopId, 'view_customers');
  const term = validInput.query.replace(/[%_*\\]/gu, '').trim();
  if (!term) throw new RangeError('Customer search must contain letters or digits.');
  const pattern = `%${term}%`;

  const [nameResult, phoneResult] = await Promise.all([
    client
      .from('customers')
      .select(CUSTOMER_COLUMNS)
      .eq('shop_id', validInput.shopId)
      .ilike('full_name', pattern)
      .order('full_name')
      .limit(validInput.limit),
    client
      .from('customers')
      .select(CUSTOMER_COLUMNS)
      .eq('shop_id', validInput.shopId)
      .ilike('phone_number', pattern)
      .not('phone_verified_at', 'is', null)
      .order('full_name')
      .limit(validInput.limit),
  ]);
  if (nameResult.error) throw nameResult.error;
  if (phoneResult.error) throw phoneResult.error;
  const rows = new Map<string, (typeof nameResult.data)[number]>();
  for (const customer of [...(nameResult.data ?? []), ...(phoneResult.data ?? [])]) {
    rows.set(customer.id, customer);
  }
  return [...rows.values()]
    .map(mapCustomer)
    .sort((left, right) => left.fullName.localeCompare(right.fullName))
    .slice(0, validInput.limit);
}

export async function getShopCustomerHistory(
  client: SupabaseClient<Database>,
  shopId: string,
  customerId: string,
) {
  const validShopId = IdentifierSchema.parse(shopId);
  const validCustomerId = IdentifierSchema.parse(customerId);
  await requireCustomerAccess(client, validShopId, 'view_customers');
  const owner = await isShopOwner(client, validShopId);
  const [canManageCustomers, canViewOrders, canManageOrders, canViewPayments, canManagePayments] =
    owner
      ? [true, true, true, true, true]
      : await Promise.all([
          hasShopPermission(client, validShopId, 'manage_customers'),
          hasShopPermission(client, validShopId, 'view_orders'),
          hasShopPermission(client, validShopId, 'manage_orders'),
          hasShopPermission(client, validShopId, 'view_payments'),
          hasShopPermission(client, validShopId, 'manage_payments'),
        ]);
  const { data: customerRow, error: customerError } = await client
    .from('customers')
    .select(CUSTOMER_COLUMNS)
    .eq('shop_id', validShopId)
    .eq('id', validCustomerId)
    .maybeSingle();
  if (customerError) throw customerError;
  if (!customerRow) throw new Error('Customer was not found in this shop.');

  const canReadOrders = owner || canViewOrders || canManageOrders;
  const canReadPayments = owner || canViewPayments || canManagePayments;
  const [history, noteResult] = await Promise.all([
    canReadOrders
      ? getOrderHistory(client, {
          shopId: validShopId,
          customerId: validCustomerId,
          limit: 100,
          includePayments: canReadPayments,
        })
      : Promise.resolve({ orders: [] }),
    owner || canManageCustomers
      ? client
          .from('customer_internal_notes')
          .select(NOTE_COLUMNS)
          .eq('shop_id', validShopId)
          .eq('customer_id', validCustomerId)
          .order('created_at', { ascending: false })
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (noteResult.error) throw noteResult.error;

  return ShopCustomerHistoryResponseSchema.parse({
    customer: mapCustomer(customerRow),
    canManageCustomers: owner || canManageCustomers,
    canViewOrders: canReadOrders,
    canViewPayments: canReadPayments,
    orders: history.orders,
    internalNotes: (noteResult.data ?? []).map((row) =>
      CustomerInternalNoteSchema.parse({
        id: row.id,
        shopId: row.shop_id,
        customerId: row.customer_id,
        authorName: row.author_name,
        note: row.note,
        createdAt: toUtcIso(row.created_at),
      }),
    ),
  });
}

export async function addCustomerInternalNote(
  client: SupabaseClient<Database>,
  input: CustomerInternalNoteInput,
): Promise<string> {
  const validInput = CustomerInternalNoteInputSchema.parse(input);
  const { data, error } = await client.rpc('add_customer_internal_note', {
    p_shop_id: validInput.shopId,
    p_customer_id: validInput.customerId,
    p_note: validInput.note,
  });
  if (error) throw error;
  return IdentifierSchema.parse(data);
}
