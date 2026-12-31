import { z } from 'zod';

import {
  CreateOrderInputSchema,
  CreateOrderResponseSchema,
  CustomerOrderHistoryInputSchema,
  CustomerOrderHistoryResponseSchema,
  PaymentAdjustmentSchema,
  PaymentSchema,
  CustomerOrderTrackingSchema,
  IdentifierSchema,
  OrderSchema,
  summarizeOrderPayments,
  OrderFulfilmentQueueInputSchema,
  OrderFulfilmentQueueResponseSchema,
  OrderStatusTimelineEventSchema,
  OrderReviewQueueInputSchema,
  OrderReviewQueueResponseSchema,
  PickupSchedulingSettingsSchema,
  RecordPaymentInputSchema,
  RecordPaymentResponseSchema,
  UpdateOrderStatusInputSchema,
  UpdateOrderStatusResponseSchema,
} from '@maramaralu/domain';
import type {
  CreateOrderInput,
  CustomerOrderTracking,
  Order,
  OrderFulfilmentQueueInput,
  OrderFulfilmentQueueResponse,
  OrderReviewQueueInput,
  OrderReviewQueueResponse,
  PickupSchedulingSettings,
  RecordPaymentInput,
  RecordPaymentResponse,
  UpdateOrderStatusInput,
  UpdateOrderStatusResponse,
} from '@maramaralu/domain';
import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from './database.types.ts';

type OrderRow = Pick<
  Database['public']['Tables']['orders']['Row'],
  | 'id'
  | 'shop_id'
  | 'customer_id'
  | 'order_number'
  | 'status'
  | 'pickup_date'
  | 'pickup_start_time'
  | 'pickup_end_time'
  | 'subtotal_paise'
  | 'total_paise'
  | 'customer_note'
  | 'created_at'
  | 'updated_at'
>;
type OrderItemRow = Pick<
  Database['public']['Tables']['order_items']['Row'],
  | 'id'
  | 'order_id'
  | 'product_id'
  | 'selling_unit_id'
  | 'product_name_snapshot'
  | 'selling_unit_code_snapshot'
  | 'selling_unit_name_snapshot'
  | 'selling_unit_quantity'
  | 'selling_unit_base_quantity'
  | 'quantity_base_units'
  | 'base_unit'
  | 'unit_price_paise'
  | 'line_total_paise'
>;
type FulfilmentPaymentRow = Pick<
  Database['public']['Tables']['payments']['Row'],
  | 'id'
  | 'order_id'
  | 'amount_paise'
  | 'status'
  | 'method'
  | 'reference'
  | 'note'
  | 'recorded_by'
  | 'paid_at'
  | 'created_at'
>;
type HistoryPaymentRow = Pick<
  Database['public']['Tables']['payments']['Row'],
  | 'id'
  | 'order_id'
  | 'amount_paise'
  | 'status'
  | 'method'
  | 'reference'
  | 'note'
  | 'recorded_by'
  | 'paid_at'
  | 'created_at'
>;
type HistoryAdjustmentRow = Pick<
  Database['public']['Tables']['payment_adjustments']['Row'],
  | 'id'
  | 'payment_id'
  | 'order_id'
  | 'adjustment_type'
  | 'direction'
  | 'amount_paise'
  | 'method'
  | 'reference'
  | 'note'
  | 'recorded_by'
  | 'created_at'
>;

export class OrderFulfilmentPermissionError extends Error {
  readonly permission: 'view_orders' | 'view_customers';

  constructor(permission: 'view_orders' | 'view_customers') {
    super(`The ${permission} permission is required for order fulfilment.`);
    this.name = 'OrderFulfilmentPermissionError';
    this.permission = permission;
  }
}

const PICKUP_SETTINGS_COLUMNS =
  'pickup_open_time, pickup_close_time, pickup_days, pickup_window_minutes, minimum_advance_notice_minutes';
const ORDER_COLUMNS =
  'id, shop_id, customer_id, order_number, status, pickup_date, pickup_start_time, pickup_end_time, subtotal_paise, total_paise, customer_note, created_at, updated_at';
const ORDER_ITEM_COLUMNS =
  'id, order_id, product_id, selling_unit_id, product_name_snapshot, selling_unit_code_snapshot, selling_unit_name_snapshot, selling_unit_quantity, selling_unit_base_quantity, quantity_base_units, base_unit, unit_price_paise, line_total_paise';
const FULFILMENT_STATUSES = ['accepted', 'preparing', 'ready'] as const;

async function hasShopPermission(
  client: SupabaseClient<Database>,
  shopId: string,
  permission: Database['public']['Enums']['shop_permission'],
  isOwner: boolean,
): Promise<boolean> {
  if (isOwner) return true;
  const { data, error } = await client.rpc('has_shop_permission', {
    target_shop_id: shopId,
    requested_permission: permission,
  });
  if (error) throw error;
  return data;
}

function toUtcIso(value: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) {
    throw new Error('Supabase returned an invalid order timestamp.');
  }
  const utcTimestamp = value.match(/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(\.\d+)?(?:Z|\+00:00)$/u);
  return utcTimestamp ? `${utcTimestamp[1]}${utcTimestamp[2] ?? ''}Z` : date.toISOString();
}

function toTimeOfDay(value: string): string {
  return value.slice(0, 5);
}

function mapPaymentRow(payment: HistoryPaymentRow | FulfilmentPaymentRow) {
  return PaymentSchema.parse({
    id: payment.id,
    orderId: payment.order_id,
    amountPaise: payment.amount_paise,
    status: payment.status,
    method: payment.method,
    ...(payment.reference === null ? {} : { reference: payment.reference }),
    ...(payment.note === null ? {} : { note: payment.note }),
    recordedBy: payment.recorded_by,
    paidAt: payment.paid_at === null ? null : toUtcIso(payment.paid_at),
    createdAt: toUtcIso(payment.created_at),
  });
}

function mapPaymentAdjustmentRow(adjustment: HistoryAdjustmentRow) {
  return PaymentAdjustmentSchema.parse({
    id: adjustment.id,
    paymentId: adjustment.payment_id,
    orderId: adjustment.order_id,
    type: adjustment.adjustment_type,
    direction: adjustment.direction,
    amountPaise: adjustment.amount_paise,
    method: adjustment.method,
    ...(adjustment.reference === null ? {} : { reference: adjustment.reference }),
    note: adjustment.note,
    recordedBy: adjustment.recorded_by,
    createdAt: toUtcIso(adjustment.created_at),
  });
}

export async function getPickupSchedulingSettings(
  client: SupabaseClient<Database>,
  shopId: string,
): Promise<PickupSchedulingSettings | null> {
  const validShopId = z.string().uuid().parse(shopId);
  const { data, error } = await client
    .from('shop_settings')
    .select(PICKUP_SETTINGS_COLUMNS)
    .eq('shop_id', validShopId)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  const values = [
    data.pickup_open_time,
    data.pickup_close_time,
    data.pickup_days,
    data.pickup_window_minutes,
    data.minimum_advance_notice_minutes,
  ];
  if (values.every((value) => value === null)) return null;
  if (
    data.pickup_open_time === null ||
    data.pickup_close_time === null ||
    data.pickup_days === null ||
    data.pickup_window_minutes === null ||
    data.minimum_advance_notice_minutes === null
  ) {
    throw new Error('Shop pickup scheduling settings are incomplete.');
  }

  return PickupSchedulingSettingsSchema.parse({
    openingTime: toTimeOfDay(data.pickup_open_time),
    closingTime: toTimeOfDay(data.pickup_close_time),
    openWeekdays: data.pickup_days,
    pickupWindowMinutes: data.pickup_window_minutes,
    minimumAdvanceNoticeMinutes: data.minimum_advance_notice_minutes,
  });
}

function mapOrderItem(row: {
  id: string;
  product_id: string;
  selling_unit_id: string;
  product_name_snapshot: string;
  selling_unit_code_snapshot: string;
  selling_unit_name_snapshot: string;
  selling_unit_quantity: number;
  selling_unit_base_quantity: number;
  quantity_base_units: number;
  base_unit: 'gram' | 'piece';
  unit_price_paise: number;
  line_total_paise: number;
}) {
  return {
    id: row.id,
    productId: row.product_id,
    productNameSnapshot: row.product_name_snapshot,
    quantityBaseUnits: row.quantity_base_units,
    baseUnit: row.base_unit,
    sellingUnitId: row.selling_unit_id,
    sellingUnitCode: row.selling_unit_code_snapshot,
    sellingUnitNameSnapshot: row.selling_unit_name_snapshot,
    sellingUnitQuantity: row.selling_unit_quantity,
    sellingUnitBaseQuantity: row.selling_unit_base_quantity,
    unitPricePaise: row.unit_price_paise,
    lineTotalPaise: row.line_total_paise,
  };
}

function mapOrderRow(orderRow: OrderRow, itemRows: OrderItemRow[]): Order {
  return OrderSchema.parse({
    id: orderRow.id,
    orderNumber: orderRow.order_number,
    customerId: orderRow.customer_id,
    status: orderRow.status,
    items: itemRows.map(mapOrderItem),
    pickupWindow: {
      pickupDate: orderRow.pickup_date,
      startTime: toTimeOfDay(orderRow.pickup_start_time),
      endTime: toTimeOfDay(orderRow.pickup_end_time),
    },
    subtotalPaise: orderRow.subtotal_paise,
    totalPaise: orderRow.total_paise,
    ...(orderRow.customer_note === null ? {} : { customerNote: orderRow.customer_note }),
    createdAt: toUtcIso(orderRow.created_at),
    updatedAt: toUtcIso(orderRow.updated_at),
  });
}

export async function getOrderHistory(
  client: SupabaseClient<Database>,
  input: { shopId: string; customerId?: string; limit?: number; includePayments?: boolean },
): Promise<ReturnType<typeof CustomerOrderHistoryResponseSchema.parse>> {
  const validShopId = IdentifierSchema.parse(input.shopId);
  const validCustomerId =
    input.customerId === undefined ? undefined : IdentifierSchema.parse(input.customerId);
  const limit = z.number().int().min(1).max(100).default(50).parse(input.limit);
  const includePayments = input.includePayments ?? true;

  let orderQuery = client
    .from('orders')
    .select(ORDER_COLUMNS)
    .eq('shop_id', validShopId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (validCustomerId) orderQuery = orderQuery.eq('customer_id', validCustomerId);
  const { data: orderRows, error: orderError } = await orderQuery;
  if (orderError) throw orderError;
  if (!orderRows?.length) return CustomerOrderHistoryResponseSchema.parse({ orders: [] });

  const orderIds = orderRows.map((row) => row.id);
  const [itemResult, paymentResult, adjustmentResult] = await Promise.all([
    client
      .from('order_items')
      .select(ORDER_ITEM_COLUMNS)
      .eq('shop_id', validShopId)
      .in('order_id', orderIds)
      .order('created_at', { ascending: true }),
    includePayments
      ? client.from('payments').select('*').eq('shop_id', validShopId).in('order_id', orderIds)
      : Promise.resolve({ data: [] as HistoryPaymentRow[], error: null }),
    includePayments
      ? client
          .from('payment_adjustments')
          .select('*')
          .eq('shop_id', validShopId)
          .in('order_id', orderIds)
      : Promise.resolve({ data: [] as HistoryAdjustmentRow[], error: null }),
  ]);
  if (itemResult.error) throw itemResult.error;
  if (paymentResult.error) throw paymentResult.error;
  if (adjustmentResult.error) throw adjustmentResult.error;

  const itemsByOrder = new Map<string, OrderItemRow[]>();
  for (const item of itemResult.data ?? []) {
    const items = itemsByOrder.get(item.order_id) ?? [];
    items.push(item);
    itemsByOrder.set(item.order_id, items);
  }
  const paymentsByOrder = new Map<string, HistoryPaymentRow[]>();
  for (const payment of paymentResult.data ?? []) {
    const payments = paymentsByOrder.get(payment.order_id) ?? [];
    payments.push(payment);
    paymentsByOrder.set(payment.order_id, payments);
  }
  const adjustmentsByOrder = new Map<string, HistoryAdjustmentRow[]>();
  for (const adjustment of adjustmentResult.data ?? []) {
    const adjustments = adjustmentsByOrder.get(adjustment.order_id) ?? [];
    adjustments.push(adjustment);
    adjustmentsByOrder.set(adjustment.order_id, adjustments);
  }

  return CustomerOrderHistoryResponseSchema.parse({
    orders: orderRows.map((row) => {
      const order = mapOrderRow(row, itemsByOrder.get(row.id) ?? []);
      const payments = (paymentsByOrder.get(row.id) ?? []).map(mapPaymentRow);
      const adjustments = (adjustmentsByOrder.get(row.id) ?? []).map(mapPaymentAdjustmentRow);
      const summary = includePayments
        ? summarizeOrderPayments(order.totalPaise, payments, adjustments)
        : {
            state: null,
            paidPaise: null,
            refundedPaise: null,
            balanceDuePaise: null,
            statuses: [],
            paymentCount: 0,
            adjustmentCount: 0,
          };
      return {
        order,
        paymentSummary: summary,
      };
    }),
  });
}

export async function getCustomerOrderHistory(
  client: SupabaseClient<Database>,
  input: { shopId: string; limit?: number },
) {
  return getOrderHistory(client, CustomerOrderHistoryInputSchema.parse(input));
}

export async function createCustomerOrder(
  client: SupabaseClient<Database>,
  input: CreateOrderInput,
): Promise<Order> {
  const validInput = CreateOrderInputSchema.parse(input);
  const { data, error } = await client.rpc('create_customer_order', {
    p_shop_id: validInput.shopId,
    p_items: validInput.items.map((item) => ({
      productId: item.productId,
      sellingUnitId: item.sellingUnitId,
      sellingUnitQuantity: item.sellingUnitQuantity,
    })),
    p_pickup_date: validInput.pickupWindow.pickupDate,
    p_pickup_start_time: validInput.pickupWindow.startTime,
    p_pickup_end_time: validInput.pickupWindow.endTime,
    p_customer_note: validInput.customerNote ?? null,
    p_idempotency_key: validInput.idempotencyKey,
  });
  if (error) throw error;

  return CreateOrderResponseSchema.parse(data).order;
}

export async function getCustomerOrder(
  client: SupabaseClient<Database>,
  orderId: string,
): Promise<Order | null> {
  const validOrderId = z.string().uuid().parse(orderId);
  const { data: orderRow, error: orderError } = await client
    .from('orders')
    .select(ORDER_COLUMNS)
    .eq('id', validOrderId)
    .maybeSingle();
  if (orderError) throw orderError;
  if (!orderRow) return null;

  const { data: itemRows, error: itemError } = await client
    .from('order_items')
    .select(ORDER_ITEM_COLUMNS)
    .eq('order_id', orderRow.id)
    .eq('shop_id', orderRow.shop_id)
    .order('created_at', { ascending: true });
  if (itemError) throw itemError;

  return mapOrderRow(orderRow, itemRows ?? []);
}

export async function getCustomerOrderTracking(
  client: SupabaseClient<Database>,
  orderId: string,
): Promise<CustomerOrderTracking | null> {
  const order = await getCustomerOrder(client, orderId);
  if (!order) return null;

  const { data, error } = await client.rpc('get_customer_order_timeline', {
    p_order_id: order.id,
  });
  if (error) throw error;
  if (!data) throw new Error('Supabase returned an empty order timeline.');

  const timelineResponse = z
    .object({ events: z.array(OrderStatusTimelineEventSchema) })
    .strict()
    .parse(data);
  return CustomerOrderTrackingSchema.parse({ order, timeline: timelineResponse.events });
}

export async function getCustomerOrderByIdempotencyKey(
  client: SupabaseClient<Database>,
  shopId: string,
  idempotencyKey: string,
): Promise<Order | null> {
  const validShopId = IdentifierSchema.parse(shopId);
  const validKey = IdentifierSchema.parse(idempotencyKey);
  const { data, error } = await client
    .from('orders')
    .select('id')
    .eq('shop_id', validShopId)
    .eq('idempotency_key', validKey)
    .maybeSingle();
  if (error) throw error;
  return data ? getCustomerOrder(client, data.id) : null;
}

export async function getOrderReviewQueue(
  client: SupabaseClient<Database>,
  input: OrderReviewQueueInput,
): Promise<OrderReviewQueueResponse> {
  const validInput = OrderReviewQueueInputSchema.parse(input);
  let orderQuery = client
    .from('orders')
    .select('*')
    .eq('shop_id', validInput.shopId)
    .order('pickup_date', { ascending: true })
    .order('pickup_start_time', { ascending: true })
    .order('created_at', { ascending: true })
    .limit(validInput.limit);
  if (validInput.pickupDate) orderQuery = orderQuery.eq('pickup_date', validInput.pickupDate);
  if (validInput.status) orderQuery = orderQuery.eq('status', validInput.status);

  const { data: orderRows, error: orderError } = await orderQuery;
  if (orderError) throw orderError;
  if (!orderRows?.length) return OrderReviewQueueResponseSchema.parse({ orders: [] });

  const orderIds = orderRows.map(({ id }) => id);
  const customerIds = [...new Set(orderRows.map(({ customer_id }) => customer_id))];
  const { data: itemRows, error: itemError } = await client
    .from('order_items')
    .select('*')
    .eq('shop_id', validInput.shopId)
    .in('order_id', orderIds)
    .order('created_at', { ascending: true });
  if (itemError) throw itemError;

  const { data: customerRows, error: customerError } = await client
    .from('customers')
    .select('id, full_name, phone_number')
    .eq('shop_id', validInput.shopId)
    .in('id', customerIds);
  if (customerError) throw customerError;

  const productIds = [...new Set((itemRows ?? []).map(({ product_id }) => product_id))];
  const [{ data: productRows, error: productError }, { data: balanceRows, error: balanceError }] =
    await Promise.all([
      client
        .from('products')
        .select('id, name, base_unit, stock_tracked')
        .eq('shop_id', validInput.shopId)
        .in('id', productIds),
      client
        .from('inventory_balances')
        .select('product_id, available_to_sell')
        .eq('shop_id', validInput.shopId)
        .in('product_id', productIds),
    ]);
  if (productError) throw productError;
  if (balanceError) throw balanceError;

  const itemsByOrder = new Map<string, OrderItemRow[]>();
  for (const item of itemRows ?? []) {
    const items = itemsByOrder.get(item.order_id) ?? [];
    items.push(item);
    itemsByOrder.set(item.order_id, items);
  }
  const customersById = new Map((customerRows ?? []).map((customer) => [customer.id, customer]));
  const productsById = new Map((productRows ?? []).map((product) => [product.id, product]));
  const availableByProductId = new Map(
    (balanceRows ?? []).map((balance) => [balance.product_id, balance.available_to_sell]),
  );

  return OrderReviewQueueResponseSchema.parse({
    orders: orderRows.map((orderRow) => {
      const customer = customersById.get(orderRow.customer_id);
      if (!customer)
        throw new Error(`Customer profile for order ${orderRow.order_number} is missing.`);

      const orderItems = itemsByOrder.get(orderRow.id) ?? [];
      const aggregatedItems = new Map<string, { requestedQuantity: number; productName: string }>();
      for (const item of orderItems) {
        const aggregate = aggregatedItems.get(item.product_id) ?? {
          requestedQuantity: 0,
          productName: item.product_name_snapshot,
        };
        aggregate.requestedQuantity += item.quantity_base_units;
        aggregatedItems.set(item.product_id, aggregate);
      }

      const stockAvailability = [...aggregatedItems].map(([productId, aggregate]) => {
        const product = productsById.get(productId);
        if (!product)
          throw new Error(`Product ${productId} for order ${orderRow.order_number} is missing.`);
        return {
          productId,
          productName: aggregate.productName,
          baseUnit: product.base_unit,
          requestedQuantity: aggregate.requestedQuantity,
          stockTracked: product.stock_tracked,
          availableToSell: product.stock_tracked
            ? (availableByProductId.get(productId) ?? 0)
            : null,
        };
      });

      return {
        order: mapOrderRow(orderRow, orderItems),
        customerName: customer.full_name,
        customerPhone: customer.phone_number,
        stockAvailability,
      };
    }),
  });
}

export async function getOrderFulfilmentQueue(
  client: SupabaseClient<Database>,
  input: OrderFulfilmentQueueInput,
): Promise<OrderFulfilmentQueueResponse> {
  const validInput = OrderFulfilmentQueueInputSchema.parse(input);
  const { data: isOwner, error: ownerError } = await client.rpc('is_shop_owner', {
    target_shop_id: validInput.shopId,
  });
  if (ownerError) throw ownerError;

  const [
    hasViewOrders,
    canManageOrders,
    hasViewCustomers,
    hasManageCustomers,
    hasViewPayments,
    canManagePayments,
  ] = await Promise.all([
    hasShopPermission(client, validInput.shopId, 'view_orders', isOwner),
    hasShopPermission(client, validInput.shopId, 'manage_orders', isOwner),
    hasShopPermission(client, validInput.shopId, 'view_customers', isOwner),
    hasShopPermission(client, validInput.shopId, 'manage_customers', isOwner),
    hasShopPermission(client, validInput.shopId, 'view_payments', isOwner),
    hasShopPermission(client, validInput.shopId, 'manage_payments', isOwner),
  ]);
  const canViewOrders = hasViewOrders || canManageOrders;
  const canViewCustomers = hasViewCustomers || hasManageCustomers;
  const canViewPayments = hasViewPayments || canManagePayments;

  if (!canViewOrders) throw new OrderFulfilmentPermissionError('view_orders');
  if (!canViewCustomers) throw new OrderFulfilmentPermissionError('view_customers');

  let orderQuery = client
    .from('orders')
    .select('*')
    .eq('shop_id', validInput.shopId)
    .in('status', [...FULFILMENT_STATUSES])
    .order('pickup_date', { ascending: true })
    .order('pickup_start_time', { ascending: true })
    .order('created_at', { ascending: true })
    .limit(validInput.limit);
  if (validInput.pickupDate) orderQuery = orderQuery.eq('pickup_date', validInput.pickupDate);
  if (validInput.status) orderQuery = orderQuery.eq('status', validInput.status);

  const { data: orderRows, error: orderError } = await orderQuery;
  if (orderError) throw orderError;
  const { data: shopSettings, error: shopSettingsError } = await client
    .from('shop_settings')
    .select('store_name')
    .eq('shop_id', validInput.shopId)
    .maybeSingle();
  if (shopSettingsError) throw shopSettingsError;
  if (!shopSettings) throw new Error('Shop settings were not found.');
  if (!orderRows?.length) {
    return OrderFulfilmentQueueResponseSchema.parse({
      shopName: shopSettings.store_name,
      canManageOrders,
      canViewPayments,
      canManagePayments,
      orders: [],
    });
  }

  const orderIds = orderRows.map(({ id }) => id);
  const customerIds = [...new Set(orderRows.map(({ customer_id }) => customer_id))];
  const [{ data: itemRows, error: itemError }, { data: customerRows, error: customerError }] =
    await Promise.all([
      client
        .from('order_items')
        .select('*')
        .eq('shop_id', validInput.shopId)
        .in('order_id', orderIds)
        .order('created_at', { ascending: true }),
      client
        .from('customers')
        .select('id, full_name, phone_number')
        .eq('shop_id', validInput.shopId)
        .in('id', customerIds),
    ]);
  if (itemError) throw itemError;
  if (customerError) throw customerError;

  const [{ data: eventRows, error: eventError }, paymentResult, adjustmentResult] =
    await Promise.all([
      client
        .from('order_events')
        .select('order_id, to_status, actor_id, created_at')
        .eq('shop_id', validInput.shopId)
        .in('order_id', orderIds)
        .order('created_at', { ascending: true }),
      canViewPayments
        ? client
            .from('payments')
            .select('*')
            .eq('shop_id', validInput.shopId)
            .in('order_id', orderIds)
            .order('created_at', { ascending: true })
        : Promise.resolve({ data: [], error: null }),
      canViewPayments
        ? client
            .from('payment_adjustments')
            .select('*')
            .eq('shop_id', validInput.shopId)
            .in('order_id', orderIds)
            .order('created_at', { ascending: true })
        : Promise.resolve({ data: [], error: null }),
    ]);
  if (eventError) throw eventError;
  if (paymentResult.error) throw paymentResult.error;
  if (adjustmentResult.error) throw adjustmentResult.error;

  const itemsByOrder = new Map<string, OrderItemRow[]>();
  for (const item of itemRows ?? []) {
    const items = itemsByOrder.get(item.order_id) ?? [];
    items.push(item);
    itemsByOrder.set(item.order_id, items);
  }
  const customersById = new Map((customerRows ?? []).map((customer) => [customer.id, customer]));
  const eventsByOrder = new Map<
    string,
    { status: string; occurredAt: string; actorId: string | null }[]
  >();
  for (const event of eventRows ?? []) {
    const events = eventsByOrder.get(event.order_id) ?? [];
    events.push({
      status: event.to_status,
      occurredAt: toUtcIso(event.created_at),
      actorId: event.actor_id,
    });
    eventsByOrder.set(event.order_id, events);
  }
  const paymentsByOrder = new Map<string, FulfilmentPaymentRow[]>();
  for (const payment of paymentResult.data ?? []) {
    const payments = paymentsByOrder.get(payment.order_id) ?? [];
    payments.push(payment);
    paymentsByOrder.set(payment.order_id, payments);
  }
  const adjustmentsByOrder = new Map<string, HistoryAdjustmentRow[]>();
  for (const adjustment of adjustmentResult.data ?? []) {
    const adjustments = adjustmentsByOrder.get(adjustment.order_id) ?? [];
    adjustments.push(adjustment);
    adjustmentsByOrder.set(adjustment.order_id, adjustments);
  }

  return OrderFulfilmentQueueResponseSchema.parse({
    shopName: shopSettings.store_name,
    canManageOrders,
    canViewPayments,
    canManagePayments,
    orders: orderRows.map((orderRow) => {
      const customer = customersById.get(orderRow.customer_id);
      if (!customer)
        throw new Error(`Customer profile for order ${orderRow.order_number} is missing.`);
      const itemRowsForOrder = itemsByOrder.get(orderRow.id) ?? [];
      const timeline = [
        { status: 'requested', occurredAt: toUtcIso(orderRow.created_at) },
        ...(eventsByOrder.get(orderRow.id) ?? []),
      ];
      return {
        order: mapOrderRow(orderRow, itemRowsForOrder),
        customerName: customer.full_name,
        customerPhone: customer.phone_number,
        timeline,
        payments: (paymentsByOrder.get(orderRow.id) ?? []).map(mapPaymentRow),
        adjustments: (adjustmentsByOrder.get(orderRow.id) ?? []).map(mapPaymentAdjustmentRow),
      };
    }),
  });
}

export async function transitionShopOrder(
  client: SupabaseClient<Database>,
  input: UpdateOrderStatusInput,
): Promise<UpdateOrderStatusResponse> {
  const validInput = UpdateOrderStatusInputSchema.parse(input);
  const { data, error } = await client.rpc('transition_shop_order', {
    p_shop_id: validInput.shopId,
    p_order_id: validInput.orderId,
    p_next_status: validInput.nextStatus,
    p_expected_updated_at: validInput.expectedUpdatedAt,
    p_reason: validInput.reason ?? null,
    p_idempotency_key: validInput.idempotencyKey,
  });
  if (error) throw error;
  return UpdateOrderStatusResponseSchema.parse(data);
}

export async function recordOrderPayment(
  client: SupabaseClient<Database>,
  input: RecordPaymentInput,
): Promise<RecordPaymentResponse> {
  const validInput = RecordPaymentInputSchema.parse(input);
  const { data, error } = await client.rpc('record_order_payment', {
    p_shop_id: validInput.shopId,
    p_order_id: validInput.orderId,
    p_amount_paise: validInput.amountPaise,
    p_method: validInput.method,
    p_status: validInput.status,
    p_reference: validInput.reference ?? null,
    p_note: validInput.note ?? null,
    p_idempotency_key: validInput.idempotencyKey,
  });
  if (error) throw error;
  return RecordPaymentResponseSchema.parse(data);
}
