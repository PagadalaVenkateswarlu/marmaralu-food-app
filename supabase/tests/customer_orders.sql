begin;

create schema if not exists extensions;
create extension if not exists pgtap with schema extensions;

select extensions.plan(15);

insert into public.shops (id)
values ('00000000-0000-4000-8000-000000000201');

insert into public.shop_settings (
  shop_id,
  store_name,
  pickup_open_time,
  pickup_close_time,
  pickup_days,
  pickup_window_minutes,
  minimum_advance_notice_minutes
) values (
  '00000000-0000-4000-8000-000000000201',
  'Order test shop',
  '09:00',
  '17:00',
  array[0, 1, 2, 3, 4, 5, 6]::smallint[],
  30,
  0
);

insert into auth.users (
  id, aud, role, email, phone, encrypted_password, email_confirmed_at,
  phone_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data
) values
  (
    '00000000-0000-4000-8000-000000000211',
    'authenticated',
    'authenticated',
    'order-customer-a@example.invalid',
    '+919876543211',
    '',
    now(),
    now(),
    now(),
    now(),
    '{"provider":"phone","providers":["phone"]}',
    '{}'
  ),
  (
    '00000000-0000-4000-8000-000000000212',
    'authenticated',
    'authenticated',
    'order-customer-b@example.invalid',
    '+919876543212',
    '',
    now(),
    now(),
    now(),
    now(),
    '{"provider":"phone","providers":["phone"]}',
    '{}'
  );

insert into public.user_profiles (id, full_name, phone_number, email)
values
  (
    '00000000-0000-4000-8000-000000000211',
    'Order Customer A',
    '+919876543211',
    'order-customer-a@example.invalid'
  ),
  (
    '00000000-0000-4000-8000-000000000212',
    'Order Customer B',
    '+919876543212',
    'order-customer-b@example.invalid'
  );

insert into public.products (
  id,
  shop_id,
  name,
  base_unit,
  min_order_quantity_base,
  max_order_quantity_base
) values
  (
    '00000000-0000-4000-8000-000000000221',
    '00000000-0000-4000-8000-000000000201',
    'Test rice',
    'gram',
    500,
    1500
  ),
  (
    '00000000-0000-4000-8000-000000000222',
    '00000000-0000-4000-8000-000000000201',
    'Unavailable rice',
    'gram',
    500,
    1500
  );

insert into public.product_selling_units (
  id,
  shop_id,
  product_id,
  code,
  name,
  base_quantity_per_unit,
  price_paise
) values
  (
    '00000000-0000-4000-8000-000000000231',
    '00000000-0000-4000-8000-000000000201',
    '00000000-0000-4000-8000-000000000221',
    'pack_500g',
    '500 g',
    500,
    12500
  ),
  (
    '00000000-0000-4000-8000-000000000232',
    '00000000-0000-4000-8000-000000000201',
    '00000000-0000-4000-8000-000000000222',
    'pack_500g',
    '500 g',
    500,
    12500
  );

insert into public.inventory_balances (shop_id, product_id, on_hand_quantity)
values
  (
    '00000000-0000-4000-8000-000000000201',
    '00000000-0000-4000-8000-000000000221',
    5000
  );

update public.products
set is_available = false
where id = '00000000-0000-4000-8000-000000000222';

select extensions.throws_ok(
  $$
    update public.shop_settings
    set pickup_days = array[1, 1]::smallint[]
    where shop_id = '00000000-0000-4000-8000-000000000201'
  $$,
  '23514',
  null,
  'pickup schedule cannot contain duplicate weekdays'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000211","phone":"+919876543211","role":"authenticated"}',
  true
);
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000211', true);
select set_config('request.jwt.claim.phone', '+919876543211', true);
set local role authenticated;

select extensions.is(
  (
    public.create_customer_order(
      '00000000-0000-4000-8000-000000000201',
      '[{"productId":"00000000-0000-4000-8000-000000000221","sellingUnitId":"00000000-0000-4000-8000-000000000231","sellingUnitQuantity":1}]'::jsonb,
      (now() at time zone 'Asia/Kolkata')::date + 1,
      '10:00',
      '10:30',
      null,
      '00000000-0000-4000-8000-000000000241'
    ) -> 'order' ->> 'status'
  ),
  'requested',
  'customer order request starts in requested state'
);

select extensions.is(
  (
    public.create_customer_order(
      '00000000-0000-4000-8000-000000000201',
      '[{"productId":"00000000-0000-4000-8000-000000000221","sellingUnitId":"00000000-0000-4000-8000-000000000231","sellingUnitQuantity":1}]'::jsonb,
      (now() at time zone 'Asia/Kolkata')::date + 1,
      '10:00',
      '10:30',
      null,
      '00000000-0000-4000-8000-000000000241'
    ) -> 'order' ->> 'id'
  ),
  (
    public.create_customer_order(
      '00000000-0000-4000-8000-000000000201',
      '[{"productId":"00000000-0000-4000-8000-000000000221","sellingUnitId":"00000000-0000-4000-8000-000000000231","sellingUnitQuantity":1}]'::jsonb,
      (now() at time zone 'Asia/Kolkata')::date + 1,
      '10:00',
      '10:30',
      null,
      '00000000-0000-4000-8000-000000000241'
    ) -> 'order' ->> 'id'
  ),
  'same idempotency key and payload return the original order'
);

select extensions.throws_ok(
  $$
    select public.create_customer_order(
      '00000000-0000-4000-8000-000000000201',
      '[{"productId":"00000000-0000-4000-8000-000000000221","sellingUnitId":"00000000-0000-4000-8000-000000000231","sellingUnitQuantity":1}]'::jsonb,
      (now() at time zone 'Asia/Kolkata')::date + 1,
      '10:00',
      '10:30',
      'Changed request',
      '00000000-0000-4000-8000-000000000241'
    )
  $$,
  '22023',
  null,
  'an idempotency key cannot silently be reused with changed request data'
);

select extensions.is(
  (select count(*) from public.orders),
  1::bigint,
  'retrying a request does not create a duplicate order'
);

select extensions.throws_ok(
  $$
    select public.create_customer_order(
      '00000000-0000-4000-8000-000000000201',
      '[{"productId":"00000000-0000-4000-8000-000000000221","sellingUnitId":"00000000-0000-4000-8000-000000000231","sellingUnitQuantity":1}]'::jsonb,
      (now() at time zone 'Asia/Kolkata')::date - 1,
      '10:00',
      '10:30',
      null,
      '00000000-0000-4000-8000-000000000242'
    )
  $$,
  '22023',
  null,
  'past pickup dates are rejected by the database'
);

select extensions.throws_ok(
  $$
    select public.create_customer_order(
      '00000000-0000-4000-8000-000000000201',
      '[{"productId":"00000000-0000-4000-8000-000000000221","sellingUnitId":"00000000-0000-4000-8000-000000000231","sellingUnitQuantity":0}]'::jsonb,
      (now() at time zone 'Asia/Kolkata')::date + 1,
      '10:00',
      '10:30',
      null,
      '00000000-0000-4000-8000-000000000243'
    )
  $$,
  '22023',
  null,
  'non-positive quantities are rejected by the database'
);

select extensions.throws_ok(
  $$
    select public.create_customer_order(
      '00000000-0000-4000-8000-000000000201',
      '[{"productId":"00000000-0000-4000-8000-000000000221","sellingUnitId":"00000000-0000-4000-8000-000000000231","sellingUnitQuantity":4}]'::jsonb,
      (now() at time zone 'Asia/Kolkata')::date + 1,
      '10:00',
      '10:30',
      null,
      '00000000-0000-4000-8000-000000000244'
    )
  $$,
  '22023',
  null,
  'quantities above the configured product maximum are rejected'
);

select extensions.throws_ok(
  $$
    select public.create_customer_order(
      '00000000-0000-4000-8000-000000000201',
      '[{"productId":"00000000-0000-4000-8000-000000000222","sellingUnitId":"00000000-0000-4000-8000-000000000232","sellingUnitQuantity":1}]'::jsonb,
      (now() at time zone 'Asia/Kolkata')::date + 1,
      '10:00',
      '10:30',
      null,
      '00000000-0000-4000-8000-000000000245'
    )
  $$,
  '22023',
  null,
  'products made unavailable after browsing are rejected'
);

select extensions.throws_ok(
  $$
    update public.orders
    set status = 'accepted'
    where order_number like 'ORD-%'
  $$,
  '42501',
  null,
  'customers cannot directly update order status'
);

select extensions.throws_ok(
  $$
    insert into public.orders (shop_id)
    values ('00000000-0000-4000-8000-000000000201')
  $$,
  '42501',
  null,
  'customers cannot directly insert orders'
);

select extensions.throws_ok(
  $$
    insert into public.order_items (shop_id)
    values ('00000000-0000-4000-8000-000000000201')
  $$,
  '42501',
  null,
  'customers cannot directly insert order items'
);

reset role;
select extensions.is(
  (
    select reserved_quantity
    from public.inventory_balances
    where product_id = '00000000-0000-4000-8000-000000000221'
  ),
  0::numeric,
  'requested orders do not reserve inventory'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000212","phone":"+919876543212","role":"authenticated"}',
  true
);
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000212', true);
select set_config('request.jwt.claim.phone', '+919876543212', true);
set local role authenticated;

select extensions.is(
  (select count(*) from public.orders),
  0::bigint,
  'another customer cannot read the first customers order'
);
select extensions.is(
  (select count(*) from public.order_items),
  0::bigint,
  'another customer cannot read the first customers order items'
);

select * from extensions.finish();
rollback;
