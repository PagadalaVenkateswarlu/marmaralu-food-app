begin;

create schema if not exists extensions;
create extension if not exists pgtap with schema extensions;

select extensions.plan(30);

insert into public.shops (id) values
  ('00000000-0000-4000-8000-000000000301'),
  ('00000000-0000-4000-8000-000000000302');

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  created_at, updated_at, raw_app_meta_data, raw_user_meta_data
) values
  (
    '00000000-0000-4000-8000-000000000311',
    'authenticated',
    'authenticated',
    'inventory-staff@example.invalid',
    '',
    now(),
    now(),
    now(),
    '{}'::jsonb,
    '{}'::jsonb
  ),
  (
    '00000000-0000-4000-8000-000000000312',
    'authenticated',
    'authenticated',
    'inventory-viewer@example.invalid',
    '',
    now(),
    now(),
    now(),
    '{}'::jsonb,
    '{}'::jsonb
  ),
  (
    '00000000-0000-4000-8000-000000000313',
    'authenticated',
    'authenticated',
    'inventory-owner@example.invalid',
    '',
    now(),
    now(),
    now(),
    '{}'::jsonb,
    '{}'::jsonb
  );

insert into public.user_profiles (id, full_name, phone_number, email) values
  (
    '00000000-0000-4000-8000-000000000311',
    'Inventory Staff',
    '+919876543311',
    'inventory-staff@example.invalid'
  ),
  (
    '00000000-0000-4000-8000-000000000312',
    'Inventory Viewer',
    '+919876543312',
    'inventory-viewer@example.invalid'
  ),
  (
    '00000000-0000-4000-8000-000000000313',
    'Inventory Owner',
    '+919876543313',
    'inventory-owner@example.invalid'
  );

insert into public.shop_memberships (id, shop_id, user_id, role, membership_status) values
  (
    '00000000-0000-4000-8000-000000000321',
    '00000000-0000-4000-8000-000000000301',
    '00000000-0000-4000-8000-000000000311',
    'staff',
    'active'
  ),
  (
    '00000000-0000-4000-8000-000000000322',
    '00000000-0000-4000-8000-000000000301',
    '00000000-0000-4000-8000-000000000312',
    'staff',
    'active'
  ),
  (
    '00000000-0000-4000-8000-000000000323',
    '00000000-0000-4000-8000-000000000301',
    '00000000-0000-4000-8000-000000000313',
    'owner',
    'active'
  );

insert into public.shop_membership_permissions (shop_id, membership_id, permission) values
  (
    '00000000-0000-4000-8000-000000000301',
    '00000000-0000-4000-8000-000000000321',
    'view_inventory'
  ),
  (
    '00000000-0000-4000-8000-000000000301',
    '00000000-0000-4000-8000-000000000321',
    'manage_inventory'
  ),
  (
    '00000000-0000-4000-8000-000000000301',
    '00000000-0000-4000-8000-000000000322',
    'view_inventory'
  );

insert into public.products (
  id, shop_id, name, base_unit, min_order_quantity_base, low_stock_threshold_base,
  is_available
) values
  (
    '00000000-0000-4000-8000-000000000331',
    '00000000-0000-4000-8000-000000000301',
    'Inventory rice',
    'gram',
    100,
    500,
    true
  ),
  (
    '00000000-0000-4000-8000-000000000332',
    '00000000-0000-4000-8000-000000000302',
    'Other shop rice',
    'gram',
    100,
    500,
    false
  );

insert into public.product_selling_units (
  id, shop_id, product_id, code, name, base_quantity_per_unit, price_paise
) values
  (
    '00000000-0000-4000-8000-000000000341',
    '00000000-0000-4000-8000-000000000301',
    '00000000-0000-4000-8000-000000000331',
    'kg',
    '1 kilogram',
    1000,
    6500
  ),
  (
    '00000000-0000-4000-8000-000000000342',
    '00000000-0000-4000-8000-000000000302',
    '00000000-0000-4000-8000-000000000332',
    'kg',
    '1 kilogram',
    1000,
    6500
  );

insert into public.inventory_balances (
  shop_id, product_id, on_hand_quantity, reserved_quantity
) values (
  '00000000-0000-4000-8000-000000000301',
  '00000000-0000-4000-8000-000000000331',
  2000,
  500
);

select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000311","role":"authenticated"}',
  true
);
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000311', true);
set local role authenticated;

select extensions.is(
  (public.record_inventory_movement(
    '00000000-0000-4000-8000-000000000301',
    '00000000-0000-4000-8000-000000000331',
    '00000000-0000-4000-8000-000000000341',
    1.5,
    'in',
    'correction',
    'Received counted stock',
    '00000000-0000-4000-8000-000000000351'
  ) ->> 'onHandQuantity')::numeric,
  3500::numeric,
  'movement converts selling units to canonical grams and updates stock'
);

select extensions.is(
  public.record_inventory_movement(
    '00000000-0000-4000-8000-000000000301',
    '00000000-0000-4000-8000-000000000331',
    '00000000-0000-4000-8000-000000000341',
    1.5,
    'in',
    'correction',
    'Received counted stock',
    '00000000-0000-4000-8000-000000000351'
  ) ->> 'idempotent',
  'true',
  'retrying an identical movement is idempotent'
);

select extensions.is(
  (select count(*) from public.stock_movements
   where shop_id = '00000000-0000-4000-8000-000000000301'),
  1::bigint,
  'an idempotent retry does not duplicate the immutable ledger row'
);

select extensions.throws_ok(
  $$
    select public.record_inventory_movement(
      '00000000-0000-4000-8000-000000000301',
      '00000000-0000-4000-8000-000000000331',
      '00000000-0000-4000-8000-000000000341',
      1.5,
      'in',
      'correction',
      'Changed note',
      '00000000-0000-4000-8000-000000000351'
    )
  $$,
  '23505',
  null,
  'an idempotency key cannot be reused for changed movement data'
);

select extensions.throws_ok(
  $$
    select public.record_inventory_movement(
      '00000000-0000-4000-8000-000000000301',
      '00000000-0000-4000-8000-000000000331',
      '00000000-0000-4000-8000-000000000341',
      3.1,
      'out',
      'correction',
      null,
      '00000000-0000-4000-8000-000000000352'
    )
  $$,
  '23514',
  null,
  'a movement cannot reduce on-hand stock below reserved stock'
);

select extensions.is(
  (select on_hand_quantity from public.inventory_balances
   where shop_id = '00000000-0000-4000-8000-000000000301'
     and product_id = '00000000-0000-4000-8000-000000000331'),
  3500::numeric,
  'a rejected movement leaves the stock balance unchanged'
);

select extensions.throws_ok(
  $$
    select public.record_inventory_movement(
      '00000000-0000-4000-8000-000000000301',
      '00000000-0000-4000-8000-000000000331',
      '00000000-0000-4000-8000-000000000341',
      1,
      'in',
      'waste',
      null,
      '00000000-0000-4000-8000-000000000353'
    )
  $$,
  '22023',
  null,
  'waste cannot increase stock'
);

select extensions.throws_ok(
  $$
    select public.record_inventory_movement(
      '00000000-0000-4000-8000-000000000301',
      '00000000-0000-4000-8000-000000000331',
      '00000000-0000-4000-8000-000000000341',
      0.0000001,
      'in',
      'correction',
      null,
      '00000000-0000-4000-8000-000000000359'
    )
  $$,
  '22023',
  null,
  'movement quantity precision cannot exceed the database scale'
);

select extensions.is(
  public.create_stock_purchase(
    '00000000-0000-4000-8000-000000000301',
    'Rice supplier',
    '2026-12-31',
    null,
    null,
    '[{"product_id":"00000000-0000-4000-8000-000000000331","selling_unit_id":"00000000-0000-4000-8000-000000000341","quantity":1,"unit_cost_paise_per_base":6}]'::jsonb,
    '00000000-0000-4000-8000-000000000354'
  ) ->> 'totalPaise',
  '6000',
  'purchase draft uses the database conversion factor and integer-paise base cost'
);

select extensions.is(
  public.create_stock_purchase(
    '00000000-0000-4000-8000-000000000301',
    'Rice supplier',
    '2026-12-31',
    null,
    null,
    '[{"product_id":"00000000-0000-4000-8000-000000000331","selling_unit_id":"00000000-0000-4000-8000-000000000341","quantity":1,"unit_cost_paise_per_base":6}]'::jsonb,
    '00000000-0000-4000-8000-000000000354'
  ) ->> 'purchaseId',
  (select id::text from public.stock_purchases
   where shop_id = '00000000-0000-4000-8000-000000000301'
     and idempotency_key = '00000000-0000-4000-8000-000000000354'),
  'purchase draft retries return the original purchase'
);

select extensions.is(
  (select on_hand_quantity from public.inventory_balances
   where shop_id = '00000000-0000-4000-8000-000000000301'
     and product_id = '00000000-0000-4000-8000-000000000331'),
  3500::numeric,
  'creating a purchase draft does not change stock'
);

select extensions.is(
  public.receive_stock_purchase(
    '00000000-0000-4000-8000-000000000301',
    (select id from public.stock_purchases
     where shop_id = '00000000-0000-4000-8000-000000000301'
       and idempotency_key = '00000000-0000-4000-8000-000000000354'),
    '00000000-0000-4000-8000-000000000355'
  ) ->> 'status',
  'received',
  'receiving a draft adds stock and changes its status atomically'
);

select extensions.is(
  public.receive_stock_purchase(
    '00000000-0000-4000-8000-000000000301',
    (select id from public.stock_purchases
     where shop_id = '00000000-0000-4000-8000-000000000301'
       and idempotency_key = '00000000-0000-4000-8000-000000000354'),
    '00000000-0000-4000-8000-000000000355'
  ) ->> 'idempotent',
  'true',
  'repeated receipt with the same idempotency key cannot add stock twice'
);

select extensions.is(
  (select on_hand_quantity from public.inventory_balances
   where shop_id = '00000000-0000-4000-8000-000000000301'
     and product_id = '00000000-0000-4000-8000-000000000331'),
  4500::numeric,
  'a purchase receipt adds the converted base-unit quantity exactly once'
);

select extensions.throws_ok(
  $$
    select public.create_stock_purchase(
      '00000000-0000-4000-8000-000000000301',
      'Rice supplier',
      '2026-12-31',
      null,
      null,
      '[{"product_id":"00000000-0000-4000-8000-000000000331","selling_unit_id":"00000000-0000-4000-8000-000000000341","quantity":1,"unit_cost_paise_per_base":6,"unexpected":true}]'::jsonb,
      '00000000-0000-4000-8000-000000000356'
    )
  $$,
  '22023',
  null,
  'purchase drafts reject unexpected item fields'
);

select extensions.throws_ok(
  $$
    select public.create_stock_purchase(
      '00000000-0000-4000-8000-000000000301',
      'Rice supplier',
      '2026-12-31',
      null,
      null,
      '[{"product_id":"00000000-0000-4000-8000-000000000331","selling_unit_id":"00000000-0000-4000-8000-000000000341","quantity":1,"unit_cost_paise_per_base":6.5}]'::jsonb,
      '00000000-0000-4000-8000-000000000358'
    )
  $$,
  '22023',
  null,
  'purchase costs cannot round fractional paise'
);

select extensions.is(
  (select count(*) from public.stock_purchases
   where shop_id = '00000000-0000-4000-8000-000000000301'),
  1::bigint,
  'an idempotent purchase retry does not create a second purchase'
);

update public.products set name = 'Staff edit attempt'
where id = '00000000-0000-4000-8000-000000000331';
select extensions.is(
  (select name from public.products
   where id = '00000000-0000-4000-8000-000000000331'),
  'Inventory rice',
  'inventory staff cannot edit product details'
);

update public.product_selling_units set name = 'Staff unit edit attempt'
where id = '00000000-0000-4000-8000-000000000341';
select extensions.is(
  (select name from public.product_selling_units
   where id = '00000000-0000-4000-8000-000000000341'),
  '1 kilogram',
  'inventory staff cannot edit selling units'
);

select extensions.throws_ok(
  $$
    insert into public.stock_movements (
      shop_id, product_id, base_unit, direction, reason,
      quantity_base_units, idempotency_key
    ) values (
      '00000000-0000-4000-8000-000000000301',
      '00000000-0000-4000-8000-000000000331',
      'gram',
      'in',
      'correction',
      1,
      '00000000-0000-4000-8000-000000000355'
    )
  $$,
  '42501',
  null,
  'staff cannot insert stock movements directly'
);

select extensions.throws_ok(
  $$
    select public.record_inventory_movement(
      '00000000-0000-4000-8000-000000000302',
      '00000000-0000-4000-8000-000000000332',
      '00000000-0000-4000-8000-000000000342',
      1,
      'in',
      'correction',
      null,
      '00000000-0000-4000-8000-000000000356'
    )
  $$,
  '42501',
  null,
  'staff cannot change stock in another shop'
);

select extensions.is(
  (select actor_name from public.get_inventory_movements(
    '00000000-0000-4000-8000-000000000301',
    10
  ) where reason = 'correction' limit 1),
  'Inventory Staff',
  'inventory history returns actor names without exposing profile data'
);

select extensions.is(
  (select count(*) from public.audit_events
   where shop_id = '00000000-0000-4000-8000-000000000301'),
  0::bigint,
  'staff cannot read owner-only audit events'
);

reset role;
select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000313","role":"authenticated"}',
  true
);
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000313', true);
set local role authenticated;

update public.products set name = 'Owner updated rice'
where id = '00000000-0000-4000-8000-000000000331';
select extensions.is(
  (select name from public.products
   where id = '00000000-0000-4000-8000-000000000331'),
  'Owner updated rice',
  'shop owner can edit product details'
);

select extensions.is(
  (select count(*) from public.audit_events
   where shop_id = '00000000-0000-4000-8000-000000000301'),
  3::bigint,
  'stock movements, purchase drafts, and inventory edits write audit events'
);

reset role;
select extensions.throws_ok(
  $$
    update public.stock_movements
    set note = 'mutated history'
    where shop_id = '00000000-0000-4000-8000-000000000301'
  $$,
  '55000',
  'Stock movement history is immutable.',
  'stock movement rows cannot be updated even by a privileged database role'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000312","role":"authenticated"}',
  true
);
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000312', true);
set local role authenticated;

select extensions.throws_ok(
  $$
    select public.record_inventory_movement(
      '00000000-0000-4000-8000-000000000301',
      '00000000-0000-4000-8000-000000000331',
      '00000000-0000-4000-8000-000000000341',
      1,
      'in',
      'correction',
      null,
      '00000000-0000-4000-8000-000000000357'
    )
  $$,
  '42501',
  null,
  'view-only inventory staff cannot record a movement'
);

select extensions.is(
  (select count(*) from public.products
   where shop_id = '00000000-0000-4000-8000-000000000301'),
  1::bigint,
  'view-only staff can read inventory products in their assigned shop'
);

select extensions.is(
  (select count(*) from public.products
   where shop_id = '00000000-0000-4000-8000-000000000302'),
  0::bigint,
  'view-only staff cannot read products in another shop'
);

select extensions.ok(
  not pg_catalog.has_table_privilege('authenticated', 'public.products', 'DELETE'),
  'authenticated users cannot physically delete products instead of archiving them'
);

select * from extensions.finish();
rollback;
