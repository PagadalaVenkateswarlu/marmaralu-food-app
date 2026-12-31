import {
  CanonicalBaseUnitSchema,
  CategoryLocalizedContentSchema,
  IdentifierSchema,
  PositiveQuantitySchema,
  ProductCategorySchema,
  ProductLocalizedContentSchema,
  ProductSellingUnitSchema,
  RecordInventoryMovementInputSchema,
  RecordInventoryMovementResponseSchema,
  SaveCatalogProductInputSchema,
  StockBalanceSchema,
  StockMovementSchema,
} from '@maramaralu/domain';
import type {
  ProductCategory,
  ProductSellingUnit,
  StockBalance,
  StockMovement,
} from '@maramaralu/domain';
import { z } from 'zod';
import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database, Json } from './database.types.ts';

const InventoryProductFieldsSchema = z
  .object({
    id: IdentifierSchema,
    categoryId: IdentifierSchema.nullable(),
    name: z.string().trim().min(1).max(120),
    description: z.string().max(2000).optional(),
    localizedContent: ProductLocalizedContentSchema,
    imageUrl: z.string().url().optional(),
    baseUnit: CanonicalBaseUnitSchema,
    minOrderQuantityBase: PositiveQuantitySchema,
    maxOrderQuantityBase: PositiveQuantitySchema.nullable(),
    lowStockThresholdBase: PositiveQuantitySchema,
    sellingUnits: z.array(ProductSellingUnitSchema),
    isAvailable: z.boolean(),
    stockTracked: z.boolean(),
    createdAt: z.iso.datetime({ offset: false }),
    updatedAt: z.iso.datetime({ offset: false }),
  })
  .strict();

export interface InventoryProduct {
  shopId: string;
  product: z.infer<typeof InventoryProductFieldsSchema>;
  category: ProductCategory | null;
  balance: StockBalance | null;
}

export interface InventoryMovementEntry {
  movement: StockMovement;
  actorName: string | null;
}

export interface InventorySnapshot {
  products: InventoryProduct[];
  categories: ProductCategory[];
}

export interface InventoryAccess {
  isOwner: boolean;
  canViewInventory: boolean;
  canManageInventory: boolean;
}

const INVENTORY_PRODUCT_COLUMNS =
  'id, shop_id, category_id, name, description, localized_content, image_url, base_unit, min_order_quantity_base, max_order_quantity_base, low_stock_threshold_base, is_available, stock_tracked, created_at, updated_at';
const SELLING_UNIT_COLUMNS =
  'id, shop_id, product_id, code, name, localized_names, base_quantity_per_unit, price_paise, is_active, created_at, updated_at';

function parseJsonContent<T>(schema: z.ZodType<T>, value: Json, label: string): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw new Error(`Inventory data contains invalid ${label}.`, { cause: parsed.error });
  }
  return parsed.data;
}

function toUtcIso(value: string): string {
  const parsed = new Date(value);
  if (!Number.isFinite(parsed.getTime())) {
    throw new Error('Supabase returned an invalid inventory timestamp.');
  }
  return parsed.toISOString();
}

function mapCategory(row: {
  id: string;
  name: string;
  description: string | null;
  localized_content: Json;
  is_active: boolean;
}): ProductCategory {
  return ProductCategorySchema.parse({
    id: row.id,
    name: row.name,
    ...(row.description === null ? {} : { description: row.description }),
    localizedContent: parseJsonContent(
      CategoryLocalizedContentSchema,
      row.localized_content,
      'category translations',
    ),
    isActive: row.is_active,
  });
}

export async function getInventoryAccess(
  client: SupabaseClient<Database>,
  shopId: string,
): Promise<InventoryAccess> {
  const validShopId = IdentifierSchema.parse(shopId);
  const [ownerResult, viewResult, manageResult] = await Promise.all([
    client.rpc('is_shop_owner', { target_shop_id: validShopId }),
    client.rpc('has_shop_permission', {
      target_shop_id: validShopId,
      requested_permission: 'view_inventory',
    }),
    client.rpc('has_shop_permission', {
      target_shop_id: validShopId,
      requested_permission: 'manage_inventory',
    }),
  ]);
  if (ownerResult.error) throw ownerResult.error;
  if (viewResult.error) throw viewResult.error;
  if (manageResult.error) throw manageResult.error;

  const isOwner = z.boolean().parse(ownerResult.data);
  const canManage = z.boolean().parse(manageResult.data);
  return {
    isOwner,
    canManageInventory: isOwner || canManage,
    canViewInventory: isOwner || z.boolean().parse(viewResult.data) || canManage,
  };
}

export async function getInventorySnapshot(
  client: SupabaseClient<Database>,
  shopId: string,
): Promise<InventorySnapshot> {
  const validShopId = IdentifierSchema.parse(shopId);
  const {
    data: productRows,
    count,
    error: productError,
  } = await client
    .from('products')
    .select(INVENTORY_PRODUCT_COLUMNS, { count: 'exact' })
    .eq('shop_id', validShopId)
    .order('name', { ascending: true })
    .range(0, 999);
  if (productError) throw productError;
  if ((count ?? 0) > 1000) {
    throw new Error(
      'Inventory contains more than 1,000 products; contact support for paged inventory access.',
    );
  }

  const rows = productRows ?? [];
  const categoryQuery = client
    .from('product_categories')
    .select('id, shop_id, name, description, localized_content, is_active')
    .eq('shop_id', validShopId)
    .order('name', { ascending: true });
  if (rows.length === 0) {
    const { data, error } = await categoryQuery;
    if (error) throw error;
    return { products: [], categories: (data ?? []).map(mapCategory) };
  }

  const productIds = rows.map((row) => row.id);
  const [unitResult, categoryResult, balanceResult] = await Promise.all([
    client
      .from('product_selling_units')
      .select(SELLING_UNIT_COLUMNS)
      .eq('shop_id', validShopId)
      .in('product_id', productIds)
      .order('base_quantity_per_unit', { ascending: true }),
    categoryQuery,
    client
      .from('inventory_balances')
      .select('product_id, on_hand_quantity, reserved_quantity, available_to_sell, updated_at')
      .eq('shop_id', validShopId)
      .in('product_id', productIds),
  ]);
  if (unitResult.error) throw unitResult.error;
  if (categoryResult.error) throw categoryResult.error;
  if (balanceResult.error) throw balanceResult.error;

  const unitsByProduct = new Map<string, ProductSellingUnit[]>();
  for (const row of unitResult.data ?? []) {
    const productRow = rows.find((product) => product.id === row.product_id);
    if (!productRow) continue;
    const unit = ProductSellingUnitSchema.parse({
      id: row.id,
      code: row.code,
      name: row.name,
      localizedNames: parseJsonContent(
        z.partialRecord(
          z.enum(['te', 'en', 'hi', 'ta', 'kn', 'ml']),
          z.string().trim().min(1).max(60),
        ),
        row.localized_names,
        'selling unit translations',
      ),
      baseUnit: productRow.base_unit,
      baseQuantityPerUnit: row.base_quantity_per_unit,
      pricePaise: row.price_paise,
      isActive: row.is_active,
    });
    const existing = unitsByProduct.get(row.product_id) ?? [];
    unitsByProduct.set(row.product_id, [...existing, unit]);
  }

  const categoriesById = new Map(
    (categoryResult.data ?? []).map((row) => {
      const category = mapCategory(row);
      return [category.id, category] as const;
    }),
  );
  const balancesByProduct = new Map(
    (balanceResult.data ?? []).map((row) => [
      row.product_id,
      StockBalanceSchema.parse({
        productId: row.product_id,
        baseUnit: rows.find((product) => product.id === row.product_id)?.base_unit,
        onHandQuantity: row.on_hand_quantity,
        reservedQuantity: row.reserved_quantity,
        availableToSell: row.available_to_sell,
        updatedAt: toUtcIso(row.updated_at),
      }),
    ]),
  );

  return {
    categories: (categoryResult.data ?? []).map(mapCategory),
    products: rows.map((row) => {
      const product = InventoryProductFieldsSchema.parse({
        id: row.id,
        categoryId: row.category_id,
        name: row.name,
        ...(row.description === null ? {} : { description: row.description }),
        localizedContent: parseJsonContent(
          ProductLocalizedContentSchema,
          row.localized_content,
          'product translations',
        ),
        ...(row.image_url === null ? {} : { imageUrl: row.image_url }),
        baseUnit: row.base_unit,
        minOrderQuantityBase: row.min_order_quantity_base,
        maxOrderQuantityBase: row.max_order_quantity_base,
        lowStockThresholdBase: row.low_stock_threshold_base,
        sellingUnits: unitsByProduct.get(row.id) ?? [],
        isAvailable: row.is_available,
        stockTracked: row.stock_tracked,
        createdAt: toUtcIso(row.created_at),
        updatedAt: toUtcIso(row.updated_at),
      });
      return {
        shopId: validShopId,
        product,
        category: row.category_id ? (categoriesById.get(row.category_id) ?? null) : null,
        balance: balancesByProduct.get(row.id) ?? null,
      };
    }),
  };
}

export async function getInventoryMovements(
  client: SupabaseClient<Database>,
  shopId: string,
  limit = 50,
): Promise<InventoryMovementEntry[]> {
  const validShopId = IdentifierSchema.parse(shopId);
  const validLimit = z.number().int().min(1).max(100).parse(limit);
  const { data, error } = await client.rpc('get_inventory_movements', {
    p_shop_id: validShopId,
    p_limit: validLimit,
  });
  if (error) throw error;

  return (data ?? []).map((row) => ({
    movement: StockMovementSchema.parse({
      id: row.movement_id,
      shopId: row.shop_id,
      productId: row.product_id,
      actorId: row.actor_id,
      direction: row.direction,
      reason: row.reason,
      quantityBaseUnits: row.quantity_base_units,
      baseUnit: row.base_unit,
      entryUnitId: row.entry_unit_id,
      entryUnitQuantity: row.entry_unit_quantity,
      sourcePurchaseId: row.source_purchase_id,
      idempotencyKey: row.idempotency_key,
      ...(row.note === null ? {} : { note: row.note }),
      createdAt: toUtcIso(row.created_at),
    }),
    actorName: z.string().trim().min(1).max(120).nullable().parse(row.actor_name),
  }));
}

export async function recordInventoryMovement(
  client: SupabaseClient<Database>,
  input: z.input<typeof RecordInventoryMovementInputSchema>,
) {
  const validInput = RecordInventoryMovementInputSchema.parse(input);
  const { data, error } = await client.rpc('record_inventory_movement', {
    p_shop_id: validInput.shopId,
    p_product_id: validInput.productId,
    p_selling_unit_id: validInput.sellingUnitId,
    p_quantity: validInput.quantity,
    p_direction: validInput.direction,
    p_reason: validInput.reason,
    p_note: validInput.note ?? null,
    p_idempotency_key: validInput.idempotencyKey,
  });
  if (error) throw error;
  return RecordInventoryMovementResponseSchema.parse(data);
}

export async function saveCatalogProduct(
  client: SupabaseClient<Database>,
  input: z.input<typeof SaveCatalogProductInputSchema>,
): Promise<string> {
  const validInput = SaveCatalogProductInputSchema.parse(input);
  const productValues = {
    category_id: validInput.categoryId,
    name: validInput.name,
    description: validInput.description ?? null,
    localized_content: validInput.localizedContent ?? {},
    image_url: validInput.imageUrl ?? null,
    is_available: validInput.isAvailable,
    stock_tracked: validInput.stockTracked,
    min_order_quantity_base: validInput.minOrderQuantityBase,
    max_order_quantity_base: validInput.maxOrderQuantityBase ?? null,
    low_stock_threshold_base: validInput.lowStockThresholdBase,
  };
  let productId = validInput.productId;

  if (productId) {
    const { data: currentProduct, error: currentProductError } = await client
      .from('products')
      .select('base_unit')
      .eq('id', productId)
      .eq('shop_id', validInput.shopId)
      .maybeSingle();
    if (currentProductError) throw currentProductError;
    if (!currentProduct) throw new Error('The product is unavailable or you cannot edit it.');
    if (currentProduct.base_unit !== validInput.baseUnit) {
      throw new Error('A product base unit cannot be changed after creation.');
    }
    const { data, error } = await client
      .from('products')
      .update(productValues)
      .eq('id', productId)
      .eq('shop_id', validInput.shopId)
      .select('id')
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new Error('The product was not updated.');
  } else {
    const { data, error } = await client
      .from('products')
      .insert({
        ...productValues,
        shop_id: validInput.shopId,
        base_unit: validInput.baseUnit,
      })
      .select('id')
      .single();
    if (error) throw error;
    productId = data.id;
  }

  for (const unit of validInput.sellingUnits) {
    const unitValues = {
      name: unit.name,
      localized_names: unit.localizedNames ?? {},
      base_quantity_per_unit: unit.baseQuantityPerUnit,
      price_paise: unit.pricePaise,
      is_active: unit.isActive,
    };
    if (unit.id) {
      const { data, error } = await client
        .from('product_selling_units')
        .update(unitValues)
        .eq('id', unit.id)
        .eq('product_id', productId)
        .eq('shop_id', validInput.shopId)
        .select('id')
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error('A selling unit was not updated.');
    } else {
      const { error } = await client.from('product_selling_units').insert({
        ...unitValues,
        shop_id: validInput.shopId,
        product_id: productId,
        code: unit.code,
      });
      if (error) throw error;
    }
  }

  return productId;
}

export async function archiveCatalogProduct(
  client: SupabaseClient<Database>,
  shopId: string,
  productId: string,
): Promise<void> {
  const validShopId = IdentifierSchema.parse(shopId);
  const validProductId = IdentifierSchema.parse(productId);
  const { data, error } = await client
    .from('products')
    .update({ is_available: false })
    .eq('shop_id', validShopId)
    .eq('id', validProductId)
    .select('id')
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('The product was not archived.');
}
