begin;

create schema if not exists extensions;
create extension if not exists pgtap with schema extensions;

select extensions.plan(8);

insert into public.shops (id)
values ('00000000-0000-4000-8000-000000000101');

insert into public.product_categories (id, shop_id, name)
values ('00000000-0000-4000-8000-000000000102', '00000000-0000-4000-8000-000000000101', 'Staples');

insert into public.products (
  id, shop_id, category_id, name, base_unit, min_order_quantity_base, stock_tracked
) values
  ('00000000-0000-4000-8000-000000000103', '00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000102', 'In stock', 'gram', 100, true),
  ('00000000-0000-4000-8000-000000000104', '00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000102', 'Low stock', 'gram', 100, true),
  ('00000000-0000-4000-8000-000000000105', '00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000102', 'Out of stock', 'gram', 100, true),
  ('00000000-0000-4000-8000-000000000106', '00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000102', 'Unknown stock', 'gram', 100, true),
  ('00000000-0000-4000-8000-000000000107', '00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000102', 'Untracked', 'piece', 1, false),
  ('00000000-0000-4000-8000-000000000108', '00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000102', 'Below minimum', 'gram', 100, true);

insert into public.inventory_balances (shop_id, product_id, on_hand_quantity)
values
  ('00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000103', 1000),
  ('00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000104', 150),
  ('00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000105', 0),
  ('00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000108', 50);

set local role anon;

select extensions.is(
  (
    select count(*)
    from public.products
    where shop_id = '00000000-0000-4000-8000-000000000101'
  ),
  6::bigint,
  'anonymous users can browse active products'
);
select extensions.ok(
  not pg_catalog.has_table_privilege('anon', 'public.inventory_balances', 'SELECT'),
  'anonymous users cannot query inventory balances'
);
select extensions.is(
  (select availability from public.get_public_product_availability(
    '00000000-0000-4000-8000-000000000101',
    array['00000000-0000-4000-8000-000000000103']::uuid[]
  )),
  'available',
  'availability function returns coarse in-stock status'
);
select extensions.is(
  (select availability from public.get_public_product_availability(
    '00000000-0000-4000-8000-000000000101',
    array['00000000-0000-4000-8000-000000000104']::uuid[]
  )),
  'low_stock',
  'availability function identifies low stock without exposing quantity'
);
select extensions.is(
  (select availability from public.get_public_product_availability(
    '00000000-0000-4000-8000-000000000101',
    array['00000000-0000-4000-8000-000000000105']::uuid[]
  )),
  'out_of_stock',
  'availability function identifies zero stock'
);
select extensions.is(
  (select availability from public.get_public_product_availability(
    '00000000-0000-4000-8000-000000000101',
    array['00000000-0000-4000-8000-000000000108']::uuid[]
  )),
  'out_of_stock',
  'sellable stock below the minimum order quantity reports out of stock'
);
select extensions.is(
  (select availability from public.get_public_product_availability(
    '00000000-0000-4000-8000-000000000101',
    array['00000000-0000-4000-8000-000000000106']::uuid[]
  )),
  'unknown',
  'a missing inventory balance reports unknown availability'
);
select extensions.is(
  (select availability from public.get_public_product_availability(
    '00000000-0000-4000-8000-000000000101',
    array['00000000-0000-4000-8000-000000000107']::uuid[]
  )),
  'untracked',
  'products without stock tracking report untracked availability'
);

select * from extensions.finish();
rollback;
