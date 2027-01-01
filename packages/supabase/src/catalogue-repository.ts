import {
  CategoryLocalizedContentSchema,
  IdentifierSchema,
  LanguageCodeSchema,
  LocalizedSellingNamesSchema,
  ProductAvailabilitySchema,
  ProductCategorySchema,
  ProductLocalizedContentSchema,
  ProductSchema,
  ProductSellingUnitSchema,
} from '@maramaralu/domain';
import type {
  LanguageCode,
  Product,
  ProductAvailability,
  ProductCategory,
} from '@maramaralu/domain';
import { z } from 'zod';
import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database, Json } from './database.types.ts';

const CatalogQuerySchema = z
  .object({
    shopId: IdentifierSchema,
    locale: LanguageCodeSchema,
    search: z.string().trim().max(80).optional(),
    categoryId: IdentifierSchema.optional(),
    page: z.number().int().positive().default(1),
    pageSize: z.number().int().min(1).max(50).default(18),
    productId: IdentifierSchema.optional(),
    productIds: z.array(IdentifierSchema).min(1).max(50).optional(),
  })
  .strict();

const CATEGORY_COLUMNS =
  'id, shop_id, name, description, localized_content, is_active, created_at, updated_at';
const PRODUCT_COLUMNS =
  'id, shop_id, category_id, name, description, localized_content, image_url, min_order_quantity_base, max_order_quantity_base, base_unit, is_available, stock_tracked, created_at, updated_at';
const SELLING_UNIT_COLUMNS =
  'id, shop_id, product_id, code, name, localized_names, base_quantity_per_unit, price_paise, is_active, created_at, updated_at';

export interface CatalogProduct {
  product: Product;
  category: ProductCategory | null;
  availability: ProductAvailability;
}

export interface CatalogPage {
  products: CatalogProduct[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

function parseJsonContent<T>(schema: z.ZodType<T>, value: Json, fieldName: string): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw new Error(`Catalogue data contains invalid ${fieldName}.`, {
      cause: parsed.error,
    });
  }
  return parsed.data;
}

function toUtcIso(value: string): string {
  const timestamp = new Date(value);
  if (!Number.isFinite(timestamp.getTime())) {
    throw new Error('Supabase returned an invalid catalogue timestamp.');
  }
  return timestamp.toISOString();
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

function mapProduct(
  row: {
    id: string;
    category_id: string | null;
    name: string;
    description: string | null;
    localized_content: Json;
    image_url: string | null;
    min_order_quantity_base: number;
    max_order_quantity_base: number | null;
    base_unit: 'gram' | 'piece';
    is_available: boolean;
    stock_tracked: boolean;
    created_at: string;
    updated_at: string;
  },
  sellingUnits: Product['sellingUnits'],
): Product {
  return ProductSchema.parse({
    id: row.id,
    categoryId: row.category_id,
    name: row.name,
    ...(row.description === null ? {} : { description: row.description }),
    localizedContent: parseJsonContent(
      ProductLocalizedContentSchema,
      row.localized_content,
      'product translations',
    ),
    ...(row.image_url ? { imageUrl: row.image_url } : {}),
    minOrderQuantityBase: row.min_order_quantity_base,
    ...(row.max_order_quantity_base === null
      ? {}
      : { maxOrderQuantityBase: row.max_order_quantity_base }),
    baseUnit: row.base_unit,
    sellingUnits,
    isAvailable: row.is_available,
    stockTracked: row.stock_tracked,
    createdAt: toUtcIso(row.created_at),
    updatedAt: toUtcIso(row.updated_at),
  });
}

function mapSellingUnit(row: {
  id: string;
  code: string;
  name: string;
  localized_names: Json;
  base_quantity_per_unit: number;
  price_paise: number;
  base_unit: 'gram' | 'piece';
  is_active: boolean;
}) {
  return ProductSellingUnitSchema.parse({
    id: row.id,
    code: row.code,
    name: row.name,
    localizedNames: parseJsonContent(
      LocalizedSellingNamesSchema,
      row.localized_names,
      'selling unit translations',
    ),
    baseUnit: row.base_unit,
    baseQuantityPerUnit: row.base_quantity_per_unit,
    pricePaise: row.price_paise,
    isActive: row.is_active,
  });
}

function escapeSearchTerm(search: string): string {
  return search.replace(/[%,()\\".]/gu, '').trim();
}

export async function getCatalogCategories(
  client: SupabaseClient<Database>,
  shopId: string,
): Promise<ProductCategory[]> {
  const validShopId = IdentifierSchema.parse(shopId);
  const { data, error } = await client
    .from('product_categories')
    .select(CATEGORY_COLUMNS)
    .eq('shop_id', validShopId)
    .eq('is_active', true)
    .order('name', { ascending: true });

  if (error) throw error;
  return (data ?? []).map(mapCategory);
}

export async function getCatalogPage(
  client: SupabaseClient<Database>,
  input: z.input<typeof CatalogQuerySchema>,
): Promise<CatalogPage> {
  const queryInput = CatalogQuerySchema.parse(input);
  const from = (queryInput.page - 1) * queryInput.pageSize;
  const to = from + queryInput.pageSize - 1;
  let productQuery = client
    .from('products')
    .select(PRODUCT_COLUMNS, { count: 'exact' })
    .eq('shop_id', queryInput.shopId)
    .eq('is_available', true)
    .order('name', { ascending: true })
    .range(from, to);

  if (queryInput.categoryId) {
    productQuery = productQuery.eq('category_id', queryInput.categoryId);
  }
  if (queryInput.productId) {
    productQuery = productQuery.eq('id', queryInput.productId);
  }
  if (queryInput.productIds) {
    productQuery = productQuery.in('id', queryInput.productIds);
  }
  const search = queryInput.search ? escapeSearchTerm(queryInput.search) : '';
  if (search) {
    const pattern = `%${search}%`;
    productQuery = productQuery.or(
      `name.ilike.${pattern},localized_content->${queryInput.locale}->>name.ilike.${pattern}`,
    );
  }

  const { data: productRows, count, error: productError } = await productQuery;
  if (productError) throw productError;

  const rows = productRows ?? [];
  if (rows.length === 0) {
    return {
      products: [],
      total: count ?? 0,
      page: queryInput.page,
      pageSize: queryInput.pageSize,
      hasMore: false,
    };
  }

  const productIds = rows.map((row) => row.id);
  const shopId = queryInput.shopId;
  const [unitResult, categoryResult, availabilityResult] = await Promise.all([
    client
      .from('product_selling_units')
      .select(SELLING_UNIT_COLUMNS)
      .eq('shop_id', shopId)
      .eq('is_active', true)
      .in('product_id', productIds)
      .order('base_quantity_per_unit', { ascending: true }),
    client
      .from('product_categories')
      .select(CATEGORY_COLUMNS)
      .eq('shop_id', shopId)
      .eq('is_active', true)
      .in('id', [...new Set(rows.flatMap((row) => (row.category_id ? [row.category_id] : [])))]),
    client.rpc('get_public_product_availability', {
      p_shop_id: shopId,
      p_product_ids: productIds,
    }),
  ]);
  if (unitResult.error) throw unitResult.error;
  if (categoryResult.error) throw categoryResult.error;
  if (availabilityResult.error) throw availabilityResult.error;

  const unitRows = unitResult.data ?? [];
  const unitsByProduct = new Map<string, Product['sellingUnits']>();
  for (const unitRow of unitRows) {
    const productRow = rows.find((row) => row.id === unitRow.product_id);
    if (!productRow) continue;
    const unit = mapSellingUnit({ ...unitRow, base_unit: productRow.base_unit });
    const existing = unitsByProduct.get(unitRow.product_id) ?? [];
    unitsByProduct.set(unitRow.product_id, [...existing, unit]);
  }

  const categoriesById = new Map(
    (categoryResult.data ?? []).map((row) => {
      const category = mapCategory(row);
      return [category.id, category] as const;
    }),
  );
  const availabilityByProduct = new Map<string, ProductAvailability>();
  for (const row of availabilityResult.data ?? []) {
    availabilityByProduct.set(row.product_id, ProductAvailabilitySchema.parse(row.availability));
  }

  const products = rows.flatMap((row) => {
    const sellingUnits = unitsByProduct.get(row.id);
    if (!sellingUnits?.length) return [];
    const product = mapProduct(row, sellingUnits);
    return [
      {
        product,
        category: row.category_id ? (categoriesById.get(row.category_id) ?? null) : null,
        availability: availabilityByProduct.get(row.id) ?? 'unknown',
      },
    ];
  });
  const total = count ?? rows.length;

  return {
    products,
    total,
    page: queryInput.page,
    pageSize: queryInput.pageSize,
    hasMore: from + queryInput.pageSize < total,
  };
}

export async function getCatalogProduct(
  client: SupabaseClient<Database>,
  shopId: string,
  productId: string,
  locale: LanguageCode,
): Promise<CatalogProduct | null> {
  const page = await getCatalogPage(client, {
    shopId,
    productId,
    locale,
    page: 1,
    pageSize: 1,
  });
  return page.products[0] ?? null;
}
