import { z } from 'zod';

import {
  MoneyPaiseSchema,
  PositiveQuantitySchema,
  UnitConversionSchema,
  type UnitConversion,
  type MoneyPaise,
} from './common.ts';
import { OrderPaymentSummarySchema } from './api.ts';
import {
  OrderStatusSchema,
  OrderDraftItemSchema,
  OrderDraftSchema,
  MAX_ORDER_SELLING_UNIT_QUANTITY,
  PickupSchedulingSettingsSchema,
  ProductSchema,
  ProductSellingUnitSchema,
  ProductAvailabilitySchema,
  PickupWindowSchema,
  PaymentSchema,
  PaymentAdjustmentSchema,
  type OrderStatus,
  type ProductCategory,
  type Product,
  type ProductAvailability,
  type ProductSellingUnit,
  type PickupSchedulingSettings,
  type PickupWindow,
  type OrderDraft,
  type OrderDraftItem,
  type Payment,
  type PaymentAdjustment,
} from './models.ts';

const allowedOrderTransitions: Record<OrderStatus, readonly OrderStatus[]> = {
  requested: ['accepted', 'rejected', 'cancelled'],
  accepted: ['preparing', 'cancelled'],
  preparing: ['ready', 'cancelled'],
  ready: ['collected', 'cancelled'],
  collected: [],
  rejected: [],
  cancelled: [],
};

const rupeeAmountPattern = /^(?:\d+|\d{1,2}(?:,\d{2})*,\d{3}|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/;
const kolkataOffsetMinutes = 330;

function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

function minutesToTime(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const minute = minutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

function dateTimeInKolkata(date: string, time: string): number {
  return new Date(`${date}T${time}:00+05:30`).getTime();
}

export function getShopDate(now: Date = new Date()): string {
  if (!Number.isFinite(now.getTime())) throw new RangeError('Current time is invalid.');
  return new Date(now.getTime() + kolkataOffsetMinutes * 60_000).toISOString().slice(0, 10);
}

export type FinancialDatePreset = 'today' | 'week' | 'month' | 'year';

export function getFinancialDateRange(
  preset: FinancialDatePreset,
  now: Date = new Date(),
): { startDate: string; endDateExclusive: string } {
  const today = getShopDate(now);
  const shopDate = new Date(`${today}T00:00:00.000Z`);
  const endDateExclusive = addCalendarDays(today, 1);
  if (preset === 'today') return { startDate: today, endDateExclusive };

  if (preset === 'week') {
    const daysSinceMonday = (shopDate.getUTCDay() + 6) % 7;
    const startDate = addCalendarDays(today, -daysSinceMonday);
    return { startDate, endDateExclusive: addCalendarDays(startDate, 7) };
  }
  if (preset === 'month') {
    const startDate = `${today.slice(0, 7)}-01`;
    const nextMonth = new Date(`${startDate}T00:00:00.000Z`);
    nextMonth.setUTCMonth(nextMonth.getUTCMonth() + 1);
    const endDateExclusive = nextMonth.toISOString().slice(0, 10);
    return { startDate, endDateExclusive };
  }
  const startDate = `${today.slice(0, 4)}-01-01`;
  return { startDate, endDateExclusive: `${Number(today.slice(0, 4)) + 1}-01-01` };
}

export function addCalendarDays(dateOnly: string, days: number): string {
  const validDate = z.iso.date().parse(dateOnly);
  if (!Number.isInteger(days)) throw new RangeError('Calendar day offset must be an integer.');
  const date = new Date(`${validDate}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function getAvailablePickupWindows(
  pickupDate: string,
  settings: PickupSchedulingSettings,
  now: Date = new Date(),
): PickupWindow[] {
  const validDate = z.iso.date().parse(pickupDate);
  const validSettings = PickupSchedulingSettingsSchema.parse(settings);
  if (!Number.isFinite(now.getTime())) throw new RangeError('Current time is invalid.');

  const shopToday = getShopDate(now);
  const weekday = new Date(`${validDate}T00:00:00.000Z`).getUTCDay();
  if (validDate < shopToday || !validSettings.openWeekdays.includes(weekday)) return [];

  const opensAt = timeToMinutes(validSettings.openingTime);
  const closesAt = timeToMinutes(validSettings.closingTime);
  const minimumStart = now.getTime() + validSettings.minimumAdvanceNoticeMinutes * 60_000;
  const windows: PickupWindow[] = [];

  for (
    let start = opensAt;
    start + validSettings.pickupWindowMinutes <= closesAt;
    start += validSettings.pickupWindowMinutes
  ) {
    const startTime = minutesToTime(start);
    if (dateTimeInKolkata(validDate, startTime) < minimumStart) continue;
    windows.push({
      pickupDate: validDate,
      startTime,
      endTime: minutesToTime(start + validSettings.pickupWindowMinutes),
    });
  }
  return windows;
}

export function assertPickupWindowAvailable(
  pickupWindow: PickupWindow,
  settings: PickupSchedulingSettings,
  now: Date = new Date(),
): PickupWindow {
  const validWindow = PickupWindowSchema.parse(pickupWindow);
  if (
    !getAvailablePickupWindows(validWindow.pickupDate, settings, now).some(
      (window) =>
        window.startTime === validWindow.startTime && window.endTime === validWindow.endTime,
    )
  ) {
    throw new RangeError('Pickup time is not available for the selected date.');
  }
  return validWindow;
}

export function createIdempotencyKey(): string {
  const cryptoApi = globalThis.crypto;
  if (!cryptoApi?.getRandomValues) {
    throw new Error('Secure random number generation is unavailable on this device.');
  }
  const bytes = cryptoApi.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function addOrderDraftItem(
  currentDraft: OrderDraft | null,
  shopId: string,
  item: OrderDraftItem,
): OrderDraft {
  const validShopId = z.string().uuid().parse(shopId);
  const validItem = OrderDraftItemSchema.parse(item);
  const existingDraft = currentDraft ? OrderDraftSchema.parse(currentDraft) : null;
  const items = existingDraft?.shopId === validShopId ? [...existingDraft.items] : [];
  const existingIndex = items.findIndex(
    (currentItem) =>
      currentItem.productId === validItem.productId &&
      currentItem.sellingUnitId === validItem.sellingUnitId,
  );
  if (existingIndex < 0) {
    items.push(validItem);
  } else {
    items[existingIndex] = OrderDraftItemSchema.parse({
      ...items[existingIndex],
      sellingUnitQuantity:
        items[existingIndex]!.sellingUnitQuantity + validItem.sellingUnitQuantity,
    });
  }
  return OrderDraftSchema.parse({
    ...(existingDraft?.shopId === validShopId
      ? {
          ...(existingDraft.pickupWindow ? { pickupWindow: existingDraft.pickupWindow } : {}),
          ...(existingDraft.customerNote !== undefined
            ? { customerNote: existingDraft.customerNote }
            : {}),
        }
      : {}),
    shopId: validShopId,
    idempotencyKey:
      existingDraft?.shopId === validShopId ? existingDraft.idempotencyKey : createIdempotencyKey(),
    items,
  });
}

export function createOrderDraft(shopId: string, items: readonly OrderDraftItem[]): OrderDraft {
  if (items.length === 0) throw new RangeError('An order draft must contain at least one item.');
  return items.reduce<OrderDraft | null>(
    (draft, item) => addOrderDraftItem(draft, shopId, item),
    null,
  )!;
}

export function updateOrderDraftItemQuantity(
  draft: OrderDraft,
  productId: string,
  sellingUnitId: string,
  quantity: number,
): OrderDraft {
  const validDraft = OrderDraftSchema.parse(draft);
  const validProductId = z.string().uuid().parse(productId);
  const validSellingUnitId = z.string().uuid().parse(sellingUnitId);
  const validQuantity = OrderDraftItemSchema.shape.sellingUnitQuantity.parse(quantity);
  let updated = false;
  const items = validDraft.items.map((item) => {
    if (item.productId !== validProductId || item.sellingUnitId !== validSellingUnitId) return item;
    updated = true;
    return { ...item, sellingUnitQuantity: validQuantity };
  });
  if (!updated) throw new RangeError('Order item was not found in the draft.');
  return OrderDraftSchema.parse({
    ...validDraft,
    items,
  });
}

export function removeOrderDraftItem(
  draft: OrderDraft,
  productId: string,
  sellingUnitId: string,
): OrderDraft | null {
  const validDraft = OrderDraftSchema.parse(draft);
  const validProductId = z.string().uuid().parse(productId);
  const validSellingUnitId = z.string().uuid().parse(sellingUnitId);
  const items = validDraft.items.filter(
    (item) => item.productId !== validProductId || item.sellingUnitId !== validSellingUnitId,
  );
  if (items.length === validDraft.items.length) {
    throw new RangeError('Order item was not found in the draft.');
  }
  if (items.length === 0) return null;
  return OrderDraftSchema.parse({
    ...validDraft,
    items,
  });
}

export function updateOrderDraftDetails(
  draft: OrderDraft,
  details: { pickupWindow: PickupWindow | null; customerNote: string },
): OrderDraft {
  const validDraft = OrderDraftSchema.parse(draft);
  const draftWithoutPickupWindow = { ...validDraft };
  delete draftWithoutPickupWindow.pickupWindow;
  return OrderDraftSchema.parse({
    ...draftWithoutPickupWindow,
    ...(details.pickupWindow ? { pickupWindow: details.pickupWindow } : {}),
    customerNote: details.customerNote,
  });
}

export function canTransitionOrderStatus(
  currentStatus: OrderStatus,
  nextStatus: OrderStatus,
): boolean {
  OrderStatusSchema.parse(currentStatus);
  OrderStatusSchema.parse(nextStatus);
  return allowedOrderTransitions[currentStatus].includes(nextStatus);
}

// Shared validation supports client feedback; secure database operations must enforce transitions too.
export function transitionOrderStatus(
  currentStatus: OrderStatus,
  nextStatus: OrderStatus,
): OrderStatus {
  if (!canTransitionOrderStatus(currentStatus, nextStatus)) {
    throw new RangeError(`Cannot transition order from "${currentStatus}" to "${nextStatus}".`);
  }
  return nextStatus;
}

export function convertQuantity(
  quantity: number,
  fromUnit: UnitConversion,
  toUnit: UnitConversion,
): number {
  const validQuantity = PositiveQuantitySchema.parse(quantity);
  const validFromUnit = UnitConversionSchema.parse(fromUnit);
  const validToUnit = UnitConversionSchema.parse(toUnit);

  if (validFromUnit.baseUnit !== validToUnit.baseUnit) {
    throw new RangeError('Cannot convert between different canonical base units.');
  }

  const converted =
    (validQuantity * validFromUnit.baseQuantityPerUnit) / validToUnit.baseQuantityPerUnit;
  return PositiveQuantitySchema.parse(converted);
}

export function calculateSellingEstimate(
  quantity: number,
  sellingUnit: ProductSellingUnit,
): { quantityBaseUnits: number; totalPaise: MoneyPaise } {
  const validQuantity = z.number().int().positive().max(Number.MAX_SAFE_INTEGER).parse(quantity);
  const validUnit = ProductSellingUnitSchema.parse(sellingUnit);
  const quantityBaseUnits = PositiveQuantitySchema.parse(
    validQuantity * validUnit.baseQuantityPerUnit,
  );
  const totalPaise = MoneyPaiseSchema.parse(validQuantity * validUnit.pricePaise);
  return { quantityBaseUnits, totalPaise };
}

export function summarizeOrderPayments(
  orderTotalPaise: number,
  payments: readonly Payment[],
  adjustments: readonly PaymentAdjustment[],
) {
  const validOrderTotal = MoneyPaiseSchema.parse(orderTotalPaise);
  const validPayments = payments.map((payment) => PaymentSchema.parse(payment));
  const validAdjustments = adjustments.map((adjustment) =>
    PaymentAdjustmentSchema.parse(adjustment),
  );
  const collectedPaise = validPayments.reduce(
    (total, payment) => total + (payment.status === 'completed' ? payment.amountPaise : 0),
    0,
  );
  const adjustmentCreditsPaise = validAdjustments.reduce(
    (total, adjustment) => total + (adjustment.direction === 'credit' ? adjustment.amountPaise : 0),
    0,
  );
  const adjustmentDebitsPaise = validAdjustments.reduce(
    (total, adjustment) => total + (adjustment.direction === 'debit' ? adjustment.amountPaise : 0),
    0,
  );
  const refundedPaise = validAdjustments.reduce(
    (total, adjustment) =>
      total +
      (adjustment.type === 'refund' && adjustment.direction === 'debit'
        ? adjustment.amountPaise
        : 0),
    0,
  );
  const paidPaise = MoneyPaiseSchema.parse(
    collectedPaise + adjustmentCreditsPaise - adjustmentDebitsPaise,
  );
  if (paidPaise > validOrderTotal) {
    throw new RangeError('Net payments cannot exceed the order total.');
  }

  const state =
    validOrderTotal === 0 || paidPaise === validOrderTotal
      ? 'paid'
      : refundedPaise > 0 && paidPaise === 0
        ? 'refunded'
        : refundedPaise > 0
          ? 'partially_refunded'
          : paidPaise === 0
            ? 'unpaid'
            : 'partially_paid';

  return OrderPaymentSummarySchema.parse({
    state,
    paidPaise,
    refundedPaise,
    balanceDuePaise: validOrderTotal - paidPaise,
    statuses: validPayments.map((payment) => payment.status),
    paymentCount: validPayments.length,
    adjustmentCount: validAdjustments.length,
  });
}

export function getSellingUnitQuantityBounds(
  product: Product,
  sellingUnit: ProductSellingUnit,
): { minimum: number; maximum: number } {
  const validProduct = ProductSchema.parse(product);
  const validUnit = ProductSellingUnitSchema.parse(sellingUnit);
  if (validProduct.baseUnit !== validUnit.baseUnit) {
    throw new RangeError('Selling unit must use the product canonical base unit.');
  }

  const minimum = Math.max(
    1,
    Math.ceil(
      (validProduct.minOrderQuantityBase ?? validUnit.baseQuantityPerUnit) /
        validUnit.baseQuantityPerUnit,
    ),
  );
  const configuredMaximum = validProduct.maxOrderQuantityBase;
  const maximum =
    configuredMaximum === undefined
      ? MAX_ORDER_SELLING_UNIT_QUANTITY
      : Math.min(
          MAX_ORDER_SELLING_UNIT_QUANTITY,
          Math.floor(configuredMaximum / validUnit.baseQuantityPerUnit),
        );

  if (maximum < minimum) {
    throw new RangeError('This selling unit cannot satisfy the product order quantity limits.');
  }
  return { minimum, maximum };
}

export function getLocalizedProductContent(
  product: Pick<Product, 'name' | 'description' | 'localizedContent'>,
  locale: string,
): { name: string; description?: string } {
  const validLocale = z.enum(['te', 'en', 'hi', 'ta', 'kn', 'ml']).parse(locale);
  const localized =
    product.localizedContent?.[validLocale] ??
    product.localizedContent?.en ??
    product.localizedContent?.te;
  return {
    name: localized?.name ?? product.name,
    ...((localized?.description ?? product.description)
      ? { description: localized?.description ?? product.description }
      : {}),
  };
}

export function getLocalizedCategoryName(
  category: Pick<ProductCategory, 'name' | 'localizedContent'>,
  locale: string,
): string {
  const validLocale = z.enum(['te', 'en', 'hi', 'ta', 'kn', 'ml']).parse(locale);
  return (
    category.localizedContent?.[validLocale]?.name ??
    category.localizedContent?.en?.name ??
    category.localizedContent?.te?.name ??
    category.name
  );
}

export function getLocalizedSellingUnitName(
  sellingUnit: ProductSellingUnit,
  locale: string,
): string {
  const validLocale = z.enum(['te', 'en', 'hi', 'ta', 'kn', 'ml']).parse(locale);
  return (
    sellingUnit.localizedNames?.[validLocale] ??
    sellingUnit.localizedNames?.en ??
    sellingUnit.localizedNames?.te ??
    sellingUnit.name
  );
}

export function parseProductAvailability(value: unknown): ProductAvailability {
  return ProductAvailabilitySchema.parse(value);
}

export function formatMoneyPaise(amountPaise: MoneyPaise, locale = 'en-IN'): string {
  const validAmount = MoneyPaiseSchema.parse(amountPaise);
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'INR',
  }).format(validAmount / 100);
}

export function parseRupeesToPaise(input: string): MoneyPaise {
  const normalized = input.trim().replace(/^₹\s*/u, '');
  if (!rupeeAmountPattern.test(normalized)) {
    throw new RangeError('Enter a non-negative rupee amount with at most two decimal places.');
  }

  const [wholeRupees, fractionalPaise = ''] = normalized.split('.');
  const paise =
    BigInt(wholeRupees.replaceAll(',', '')) * 100n + BigInt(fractionalPaise.padEnd(2, '0') || '0');

  if (paise > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new RangeError('Rupee amount exceeds the supported paise range.');
  }

  return MoneyPaiseSchema.parse(Number(paise));
}

export const QuantityConversionInputSchema = z
  .object({
    quantity: PositiveQuantitySchema,
    fromUnit: UnitConversionSchema,
    toUnit: UnitConversionSchema,
  })
  .strict()
  .refine((input) => input.fromUnit.baseUnit === input.toUnit.baseUnit, {
    message: 'Conversion units must use the same canonical base unit.',
    path: ['toUnit'],
  });
