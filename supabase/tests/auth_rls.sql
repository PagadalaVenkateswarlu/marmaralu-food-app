begin;

create schema if not exists extensions;
create extension if not exists pgtap with schema extensions;

select extensions.plan(9);

insert into public.shops (id) values
  ('00000000-0000-4000-8000-000000000001'),
  ('00000000-0000-4000-8000-000000000002');

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  created_at, updated_at, raw_app_meta_data, raw_user_meta_data
) values
  ('00000000-0000-4000-8000-000000000011', 'authenticated', 'authenticated', 'customer-a@example.invalid', '', now(), now(), now(), '{}'::jsonb, '{}'::jsonb),
  ('00000000-0000-4000-8000-000000000012', 'authenticated', 'authenticated', 'customer-b@example.invalid', '', now(), now(), now(), '{}'::jsonb, '{}'::jsonb),
  ('00000000-0000-4000-8000-000000000013', 'authenticated', 'authenticated', 'staff@example.invalid', '', now(), now(), now(), '{}'::jsonb, '{}'::jsonb),
  ('00000000-0000-4000-8000-000000000014', 'authenticated', 'authenticated', 'owner@example.invalid', '', now(), now(), now(), '{}'::jsonb, '{}'::jsonb);

insert into public.user_profiles (id, full_name, phone_number, email) values
  ('00000000-0000-4000-8000-000000000011', 'Customer A', '+919876543211', 'customer-a@example.invalid'),
  ('00000000-0000-4000-8000-000000000012', 'Customer B', '+919876543212', 'customer-b@example.invalid'),
  ('00000000-0000-4000-8000-000000000013', 'Staff', '+919876543213', 'staff@example.invalid'),
  ('00000000-0000-4000-8000-000000000014', 'Owner', '+919876543214', 'owner@example.invalid');

insert into public.shop_memberships (id, shop_id, user_id, role, membership_status) values
  ('00000000-0000-4000-8000-000000000031', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000013', 'staff', 'active'),
  ('00000000-0000-4000-8000-000000000032', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000014', 'owner', 'active');

insert into public.shop_membership_permissions (shop_id, membership_id, permission) values
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000031', 'view_inventory');

insert into public.customers (id, shop_id, user_id, full_name, phone_number) values
  ('00000000-0000-4000-8000-000000000041', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000011', 'Customer A', '+919876543211'),
  ('00000000-0000-4000-8000-000000000042', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000012', 'Customer B', '+919876543212');

insert into public.products (id, shop_id, name, base_unit) values
  ('00000000-0000-4000-8000-000000000051', '00000000-0000-4000-8000-000000000001', 'Shop one product', 'gram'),
  ('00000000-0000-4000-8000-000000000052', '00000000-0000-4000-8000-000000000002', 'Shop two product', 'gram');

insert into public.inventory_balances (shop_id, product_id, on_hand_quantity) values
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000051', 10),
  ('00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000052', 10);

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000011', true);
set local role authenticated;
select extensions.is(
  (select count(*) from public.customers),
  1::bigint,
  'customer sees only their own customer record'
);
select extensions.is(
  (select count(*) from public.customers where user_id = '00000000-0000-4000-8000-000000000012'),
  0::bigint,
  'customer cannot read another customer record'
);
select extensions.is(
  (select count(*) from public.inventory_balances),
  0::bigint,
  'customer cannot read inventory balances'
);
select extensions.throws_ok(
  $$update public.shop_memberships set role = 'owner' where user_id = auth.uid()$$,
  '42501',
  null,
  'customer cannot change membership role'
);
select extensions.throws_ok(
  $$select public.save_my_profile(
      'Customer A',
      '+919000000000',
      'customer-a@example.invalid',
      'te',
      array[]::public.language_code[],
      null,
      null
    )$$,
  '22023',
  null,
  'customer cannot replace the verified Auth phone'
);

reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000013', true);
set local role authenticated;
select extensions.is(
  (select count(*) from public.shop_memberships),
  1::bigint,
  'staff can read their own membership but not the owner membership'
);
select extensions.is(
  (select count(*) from public.inventory_balances where shop_id = '00000000-0000-4000-8000-000000000001'),
  1::bigint,
  'staff permission grants inventory visibility in the assigned shop'
);
select extensions.is(
  (select count(*) from public.inventory_balances where shop_id = '00000000-0000-4000-8000-000000000002'),
  0::bigint,
  'staff cannot read another shop inventory'
);

reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000014', true);
set local role authenticated;
select extensions.is(
  (select count(*) from public.shop_memberships),
  2::bigint,
  'owner can read memberships in their own shop'
);

select * from extensions.finish();
rollback;
