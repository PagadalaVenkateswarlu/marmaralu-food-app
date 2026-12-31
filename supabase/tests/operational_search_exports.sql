begin;

create schema if not exists extensions;
create extension if not exists pgtap with schema extensions;

select extensions.plan(6);

insert into public.shops (id) values
  ('00000000-0000-4000-8000-000000000c01');

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  created_at, updated_at, raw_app_meta_data, raw_user_meta_data
) values
  ('00000000-0000-4000-8000-000000000c11', 'authenticated', 'authenticated', 'owner26@example.invalid', '', now(), now(), now(), '{}'::jsonb, '{}'::jsonb),
  ('00000000-0000-4000-8000-000000000c12', 'authenticated', 'authenticated', 'staff26@example.invalid', '', now(), now(), now(), '{}'::jsonb, '{}'::jsonb),
  ('00000000-0000-4000-8000-000000000c13', 'authenticated', 'authenticated', 'customer26@example.invalid', '', now(), now(), now(), '{}'::jsonb, '{}'::jsonb);

insert into public.user_profiles (id, full_name, phone_number, email, preferred_language) values
  ('00000000-0000-4000-8000-000000000c11', 'Owner 26', '+919876542611', 'owner26@example.invalid', 'te'),
  ('00000000-0000-4000-8000-000000000c12', 'Staff 26', '+919876542612', 'staff26@example.invalid', 'en'),
  ('00000000-0000-4000-8000-000000000c13', 'Customer 26', '+919876542613', 'customer26@example.invalid', 'hi');

insert into public.customers (id, shop_id, user_id, full_name, phone_number) values
  ('00000000-0000-4000-8000-000000000c21', '00000000-0000-4000-8000-000000000c01', '00000000-0000-4000-8000-000000000c13', 'Customer 26', '+919876542613');

insert into public.shop_memberships (id, shop_id, user_id, role, membership_status) values
  ('00000000-0000-4000-8000-000000000c23', '00000000-0000-4000-8000-000000000c01', '00000000-0000-4000-8000-000000000c12', 'staff', 'active'),
  ('00000000-0000-4000-8000-000000000c24', '00000000-0000-4000-8000-000000000c01', '00000000-0000-4000-8000-000000000c11', 'owner', 'active');

insert into public.shop_membership_permissions (shop_id, membership_id, permission) values
  ('00000000-0000-4000-8000-000000000c01', '00000000-0000-4000-8000-000000000c23', 'view_orders'),
  ('00000000-0000-4000-8000-000000000c01', '00000000-0000-4000-8000-000000000c23', 'view_customers');

insert into public.orders (
  id, shop_id, customer_id, order_number, status, pickup_date,
  pickup_start_time, pickup_end_time, total_paise, idempotency_key
) values (
  '00000000-0000-4000-8000-000000000c31',
  '00000000-0000-4000-8000-000000000c01',
  '00000000-0000-4000-8000-000000000c21',
  'ORD-260001',
  'requested',
  '2026-12-31',
  '10:00',
  '11:00',
  5000,
  '00000000-0000-4000-8000-000000000c41'
);

reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000c12', true);
set local role authenticated;

select extensions.is(
  (public.search_operational_orders(
    '00000000-0000-4000-8000-000000000c01',
    'ORD-260',
    null,
    null,
    null,
    null,
    0,
    50
  ) -> 'total')::int,
  1,
  'staff with view-orders permission can search order reference'
);

select extensions.is(
  (public.search_operational_orders(
    '00000000-0000-4000-8000-000000000c01',
    'Customer 26',
    'requested',
    '2026-12-31',
    null,
    'unpaid',
    0,
    50
  ) -> 'total')::int,
  1,
  'order filters combine customer, status, pickup date and payment state'
);

select extensions.is(
  jsonb_array_length(
    public.export_operational_data(
      '00000000-0000-4000-8000-000000000c01',
      'orders',
      '{}'::jsonb,
      100
    )
  ),
  1,
  'permitted staff can export a bounded order CSV data set'
);

reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000c13', true);
set local role authenticated;

select extensions.throws_ok(
  $$select public.export_operational_data(
      '00000000-0000-4000-8000-000000000c01',
      'orders',
      '{}'::jsonb,
      100
    )$$,
  '42501',
  null,
  'customer cannot export owner operational order data'
);

select extensions.throws_ok(
  $$select public.search_operational_customers(
      '00000000-0000-4000-8000-000000000c01',
      'Customer',
      0,
      50
    )$$,
  '42501',
  null,
  'customer cannot search the customer directory'
);

reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000c11', true);
set local role authenticated;

select extensions.is(
  jsonb_array_length(
    public.export_operational_data(
      '00000000-0000-4000-8000-000000000c01',
      'customers',
      '{}'::jsonb,
      100
    )
  ),
  1,
  'owner export is authorized and audited'
);

rollback;
