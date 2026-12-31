import {
  AttachExpenseReceiptInputSchema,
  CreateExpenseInputSchema,
  CreateExpenseResponseSchema,
  CreateStockPurchaseInputSchema,
  FinancialReportFiltersSchema,
  FinancialReportResponseSchema,
  PurchaseIdInputSchema,
  PurchaseOperationResponseSchema,
} from '@maramaralu/domain';
import type {
  CreateExpenseInput,
  CreateStockPurchaseInput,
  Expense,
  FinancialReportResponse,
  Purchase,
} from '@maramaralu/domain';
import {
  ExpenseSchema,
  PurchaseSchema,
} from '@maramaralu/domain';
import { z } from 'zod';
import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from './database.types.ts';

const ExpenseRowSchema = z
  .object({
    id: z.string().uuid(),
    shop_id: z.string().uuid(),
    title: z.string(),
    category: z.enum(['rent', 'utilities', 'transport', 'supplies', 'wages', 'other']),
    amount_paise: z.number().int().safe(),
    payment_method: z.enum(['cash', 'upi', 'other']),
    incurred_at: z.string(),
    receipt_path: z.string().nullable(),
    note: z.string().nullable(),
    created_by: z.string().uuid().nullable(),
    created_at: z.string(),
  })
  .strict();

const PurchaseRowSchema = z
  .object({
    id: z.string().uuid(),
    shop_id: z.string().uuid(),
    supplier_name: z.string().nullable(),
    invoice_reference: z.string().nullable(),
    note: z.string().nullable(),
    status: z.enum(['draft', 'received', 'cancelled']),
    total_paise: z.number().int().safe(),
    purchased_at: z.string(),
    received_at: z.string().nullable(),
    created_by: z.string().uuid().nullable(),
    created_at: z.string(),
  })
  .strict();

const PurchaseItemRowSchema = z
  .object({
    id: z.string().uuid(),
    purchase_id: z.string().uuid(),
    product_id: z.string().uuid(),
    base_unit: z.enum(['gram', 'piece']),
    quantity_base_units: z.number().positive(),
    entry_unit_id: z.string().uuid().nullable(),
    entry_unit_quantity: z.number().positive().nullable(),
    unit_cost_paise: z.number().int().safe(),
    line_total_paise: z.number().int().safe(),
  })
  .strict();

export interface FinanceAccess {
  canViewFinances: boolean;
  canManageFinances: boolean;
  canManageInventory: boolean;
}

export interface FinanceWorkspace {
  purchases: Purchase[];
  expenses: Expense[];
}

function parseRpc<T>(schema: z.ZodType<T>, value: unknown, label: string): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw new Error(`The database returned an invalid ${label}.`, { cause: parsed.error });
  }
  return parsed.data;
}

function toUtcIso(value: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) {
    throw new Error('The database returned an invalid financial timestamp.');
  }
  return date.toISOString();
}

function mapExpense(value: unknown): Expense {
  const row = ExpenseRowSchema.parse(value);
  return ExpenseSchema.parse({
    id: row.id,
    shopId: row.shop_id,
    title: row.title,
    category: row.category,
    amountPaise: row.amount_paise,
    paymentMethod: row.payment_method,
    incurredAt: toUtcIso(row.incurred_at),
    receiptPath: row.receipt_path,
    ...(row.note === null ? {} : { note: row.note }),
    createdBy: row.created_by,
    createdAt: toUtcIso(row.created_at),
  });
}

export async function getFinanceAccess(
  client: SupabaseClient<Database>,
  shopId: string,
): Promise<FinanceAccess> {
  const validShopId = z.string().uuid().parse(shopId);
  const [owner, view, manage, inventory] = await Promise.all([
    client.rpc('is_shop_owner', { target_shop_id: validShopId }),
    client.rpc('has_shop_permission', {
      target_shop_id: validShopId,
      requested_permission: 'view_finances',
    }),
    client.rpc('has_shop_permission', {
      target_shop_id: validShopId,
      requested_permission: 'manage_finances',
    }),
    client.rpc('has_shop_permission', {
      target_shop_id: validShopId,
      requested_permission: 'manage_inventory',
    }),
  ]);
  if (owner.error) throw owner.error;
  if (view.error) throw view.error;
  if (manage.error) throw manage.error;
  if (inventory.error) throw inventory.error;
  const isOwner = z.boolean().parse(owner.data);
  const canManageFinances = isOwner || z.boolean().parse(manage.data);
  return {
    canViewFinances: isOwner || z.boolean().parse(view.data) || canManageFinances,
    canManageFinances,
    canManageInventory: isOwner || z.boolean().parse(inventory.data),
  };
}

export async function getFinanceWorkspace(
  client: SupabaseClient<Database>,
  shopId: string,
): Promise<FinanceWorkspace> {
  const validShopId = z.string().uuid().parse(shopId);
  const [purchaseResult, expenseResult] = await Promise.all([
    client
      .from('stock_purchases')
      .select(
        'id, shop_id, supplier_name, invoice_reference, note, status, total_paise, purchased_at, received_at, created_by, created_at',
      )
      .eq('shop_id', validShopId)
      .order('created_at', { ascending: false })
      .limit(100),
    client
      .from('expenses')
      .select(
        'id, shop_id, title, category, amount_paise, payment_method, incurred_at, receipt_path, note, created_by, created_at',
      )
      .eq('shop_id', validShopId)
      .order('incurred_at', { ascending: false })
      .limit(100),
  ]);
  if (purchaseResult.error) throw purchaseResult.error;
  if (expenseResult.error) throw expenseResult.error;

  const purchaseRows = (purchaseResult.data ?? []).map((row) => PurchaseRowSchema.parse(row));
  const purchaseIds = purchaseRows.map((row) => row.id);
  const purchaseItems: z.infer<typeof PurchaseItemRowSchema>[] = [];
  for (let offset = 0; offset < 5000 && purchaseIds.length > 0; offset += 1000) {
    const { data, error } = await client
      .from('stock_purchase_items')
      .select(
        'id, purchase_id, product_id, base_unit, quantity_base_units, entry_unit_id, entry_unit_quantity, unit_cost_paise, line_total_paise',
      )
      .eq('shop_id', validShopId)
      .in('purchase_id', purchaseIds)
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
      .range(offset, offset + 999);
    if (error) throw error;
    const page = (data ?? []).map((row) => PurchaseItemRowSchema.parse(row));
    purchaseItems.push(...page);
    if (page.length < 1000) break;
  }

  const itemsByPurchase = new Map<string, z.infer<typeof PurchaseItemRowSchema>[]>();
  for (const item of purchaseItems) {
    const items = itemsByPurchase.get(item.purchase_id) ?? [];
    items.push(item);
    itemsByPurchase.set(item.purchase_id, items);
  }

  return {
    purchases: purchaseRows.map((row) =>
      PurchaseSchema.parse({
        id: row.id,
        shopId: row.shop_id,
        ...(row.supplier_name === null ? {} : { supplierName: row.supplier_name }),
        ...(row.invoice_reference === null ? {} : { invoiceReference: row.invoice_reference }),
        ...(row.note === null ? {} : { note: row.note }),
        status: row.status,
        items: (itemsByPurchase.get(row.id) ?? []).map((item) => ({
          productId: item.product_id,
          quantityBaseUnits: item.quantity_base_units,
          baseUnit: item.base_unit,
          unitCostPaise: item.unit_cost_paise,
          lineTotalPaise: item.line_total_paise,
          entryUnitId: item.entry_unit_id,
          entryUnitQuantity: item.entry_unit_quantity,
        })),
        totalPaise: row.total_paise,
        purchasedAt: toUtcIso(row.purchased_at),
        receivedAt: row.received_at === null ? null : toUtcIso(row.received_at),
        createdBy: row.created_by,
        createdAt: toUtcIso(row.created_at),
      }),
    ),
    expenses: (expenseResult.data ?? []).map(mapExpense),
  };
}

export async function createStockPurchase(
  client: SupabaseClient<Database>,
  input: CreateStockPurchaseInput,
) {
  const validInput = CreateStockPurchaseInputSchema.parse(input);
  const { data, error } = await client.rpc('create_stock_purchase', {
    p_shop_id: validInput.shopId,
    p_supplier_name: validInput.supplierName ?? null,
    p_purchased_on: validInput.purchasedOn,
    p_invoice_reference: validInput.invoiceReference ?? null,
    p_note: validInput.note ?? null,
    p_items: validInput.items.map((item) => ({
      product_id: item.productId,
      selling_unit_id: item.sellingUnitId,
      quantity: item.quantity,
      unit_cost_paise_per_base: item.unitCostPaisePerBase,
    })),
    p_idempotency_key: validInput.idempotencyKey,
  });
  if (error) throw error;
  return parseRpc(PurchaseOperationResponseSchema, data, 'stock purchase');
}

export async function receiveStockPurchase(
  client: SupabaseClient<Database>,
  input: z.input<typeof PurchaseIdInputSchema>,
) {
  const validInput = PurchaseIdInputSchema.parse(input);
  const { data, error } = await client.rpc('receive_stock_purchase', {
    p_shop_id: validInput.shopId,
    p_purchase_id: validInput.purchaseId,
    p_idempotency_key: validInput.idempotencyKey,
  });
  if (error) throw error;
  return parseRpc(PurchaseOperationResponseSchema, data, 'purchase receipt');
}

export async function cancelStockPurchase(
  client: SupabaseClient<Database>,
  input: z.input<typeof PurchaseIdInputSchema>,
) {
  const validInput = PurchaseIdInputSchema.parse(input);
  const { data, error } = await client.rpc('cancel_stock_purchase', {
    p_shop_id: validInput.shopId,
    p_purchase_id: validInput.purchaseId,
    p_idempotency_key: validInput.idempotencyKey,
  });
  if (error) throw error;
  return parseRpc(PurchaseOperationResponseSchema, data, 'purchase cancellation');
}

export async function createShopExpense(
  client: SupabaseClient<Database>,
  input: CreateExpenseInput,
) {
  const validInput = CreateExpenseInputSchema.parse(input);
  const { data, error } = await client.rpc('create_shop_expense', {
    p_shop_id: validInput.shopId,
    p_title: validInput.title,
    p_category: validInput.category,
    p_amount_paise: validInput.amountPaise,
    p_incurred_on: validInput.incurredOn,
    p_payment_method: validInput.paymentMethod,
    p_note: validInput.note ?? null,
    p_idempotency_key: validInput.idempotencyKey,
  });
  if (error) throw error;
  return parseRpc(CreateExpenseResponseSchema, data, 'expense');
}

const ReceiptMimeTypeSchema = z.enum(['image/jpeg', 'image/png', 'application/pdf']);

export async function uploadExpenseReceipt(
  client: SupabaseClient<Database>,
  input: z.input<typeof AttachExpenseReceiptInputSchema>,
  file: File,
): Promise<void> {
  const validInput = AttachExpenseReceiptInputSchema.parse(input);
  const mimeType = ReceiptMimeTypeSchema.parse(file.type);
  if (file.size < 1 || file.size > 5 * 1024 * 1024) {
    throw new RangeError('Receipt files must be between 1 byte and 5 MB.');
  }
  const extension = mimeType === 'image/jpeg' ? 'jpg' : mimeType === 'image/png' ? 'png' : 'pdf';
  const receiptPath = `${validInput.shopId}/${validInput.expenseId}/${crypto.randomUUID()}.${extension}`;
  const { error: uploadError } = await client.storage
    .from('expense-receipts')
    .upload(receiptPath, file, { contentType: mimeType, upsert: false });
  if (uploadError) throw uploadError;

  const { error: attachError } = await client.rpc('attach_expense_receipt', {
    p_shop_id: validInput.shopId,
    p_expense_id: validInput.expenseId,
    p_receipt_path: receiptPath,
  });
  if (attachError) {
    const { error: cleanupError } = await client.storage
      .from('expense-receipts')
      .remove([receiptPath]);
    if (cleanupError) {
      throw new Error(
        `${attachError.message}; the uploaded receipt could not be removed: ${cleanupError.message}`,
        { cause: attachError },
      );
    }
    throw attachError;
  }
}

export async function getExpenseReceiptUrl(
  client: SupabaseClient<Database>,
  receiptPath: string,
): Promise<string> {
  const validPath = z.string().trim().min(1).max(512).parse(receiptPath);
  const { data, error } = await client.storage
    .from('expense-receipts')
    .createSignedUrl(validPath, 60);
  if (error) throw error;
  return z.string().url().parse(data.signedUrl);
}

export async function getFinancialReport(
  client: SupabaseClient<Database>,
  input: z.input<typeof FinancialReportFiltersSchema>,
): Promise<FinancialReportResponse> {
  const validInput = FinancialReportFiltersSchema.parse(input);
  const { data, error } = await client.rpc('get_financial_report', {
    p_shop_id: validInput.shopId,
    p_start_date: validInput.startDate,
    p_end_date_exclusive: validInput.endDateExclusive,
  });
  if (error) throw error;
  return parseRpc(FinancialReportResponseSchema, data, 'financial report');
}
