alter table public.product_categories
  add column localized_content jsonb not null default '{}'::jsonb
    check (pg_catalog.jsonb_typeof(localized_content) = 'object');

alter table public.products
  add column localized_content jsonb not null default '{}'::jsonb
    check (pg_catalog.jsonb_typeof(localized_content) = 'object'),
  add column image_url text
    check (image_url is null or image_url ~ '^https?://[^[:space:]]+$'),
  add column min_order_quantity_base numeric(18, 6) not null default 1
    check (min_order_quantity_base > 0),
  add column max_order_quantity_base numeric(18, 6)
    check (max_order_quantity_base is null or max_order_quantity_base > 0),
  add constraint products_order_quantity_range_check
    check (
      max_order_quantity_base is null
      or max_order_quantity_base >= min_order_quantity_base
    );

alter table public.product_selling_units
  add column localized_names jsonb not null default '{}'::jsonb
    check (pg_catalog.jsonb_typeof(localized_names) = 'object');

create function public.get_public_product_availability(
  p_shop_id uuid,
  p_product_ids uuid[]
)
returns table(product_id uuid, availability text)
language sql
stable
security definer
set search_path = ''
set row_security = off
as $$
  select
    product.id,
    case
      when not product.stock_tracked then 'untracked'
      when balance.product_id is null then 'unknown'
      when balance.available_to_sell < product.min_order_quantity_base then 'out_of_stock'
      when balance.available_to_sell <= product.min_order_quantity_base * 2 then 'low_stock'
      else 'available'
    end
  from public.products as product
  left join public.inventory_balances as balance
    on balance.shop_id = product.shop_id
   and balance.product_id = product.id
  where product.shop_id = p_shop_id
    and product.is_available
    and product.id = any(p_product_ids)
    and pg_catalog.cardinality(p_product_ids) between 1 and 100;
$$;

revoke all on function public.get_public_product_availability(uuid, uuid[])
  from public, anon, authenticated;
grant execute on function public.get_public_product_availability(uuid, uuid[])
  to anon, authenticated;
