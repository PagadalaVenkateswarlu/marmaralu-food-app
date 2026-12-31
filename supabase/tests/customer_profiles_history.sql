begin;

create schema if not exists extensions;
create extension if not exists pgtap with schema extensions;

select extensions.plan(23);

insert into public.shops (id) values
  ('00000000-0000-4000-8000-000000000101'),
  ('00000000-0000-4000-8000-000000000102');

insert into public.shop_settings (shop_id, store_name, support_phone) values
  ('00000000-0000-4000-8000-000000000101', 'Test Mill', '+919876543210'),
  ('00000000-0000-4000-8000-000000000102', 'Other Mill', null);

insert into auth.users (
  id, aud, role, email, phone, phone_confirmed_at, encrypted_password,
  email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data
) values
  ('00000000-0000-4000-8000-000000000111', 'authenticated', 'authenticated', 'history-a@example.invalid', '+919876543211', now(), '', now(), now(), now(), '{}'::jsonb, '{}'::jsonb),
  ('00000000-0000-4000-8000-000000000112', 'authenticated', 'authenticated', 'history-b@example.invalid', '+919876543212', now(), '', now(), now(), now(), '{}'::jsonb, '{}'::jsonb),
  ('00000000-0000-4000-8000-000000000113', 'authenticated', 'authenticated', 'history-viewer@example.invalid', '+919876543213', now(), '', now(), now(), now(), '{}'::jsonb, '{}'::jsonb),
  ('00000000-0000-4000-8000-000000000114', 'authenticated', 'authenticated', 'history-owner@example.invalid', '+919876543214', now(), '', now(), now(), now(), '{}'::jsonb, '{}'::jsonb),
  ('00000000-0000-4000-8000-000000000115', 'authenticated', 'authenticated', 'history-manager@example.invalid', '+919876543215', now(), '', now(), now(), now(), '{}'::jsonb, '{}'::jsonb);

insert into public.user_profiles (id, full_name, phone_number, email) values
  ('00000000-0000-4000-8000-000000000111', 'Customer A', '+919876543211', 'history-a@example.invalid'),
  ('00000000-0000-4000-8000-000000000112', 'Customer B', '+919876543212', 'history-b@example.invalid'),
  ('00000000-0000-4000-8000-000000000113', 'Viewer', '+919876543213', 'history-viewer@example.invalid'),
  ('00000000-0000-4000-8000-000000000114', 'Owner', '+919876543214', 'history-owner@example.invalid'),
  ('00000000-0000-4000-8000-000000000115', 'Manager', '+919876543215', 'history-manager@example.invalid');

insert into public.shop_memberships (id, shop_id, user_id, role, membership_status) values
  ('00000000-0000-4000-8000-000000000131', '00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000113', 'staff', 'active'),
  ('00000000-0000-4000-8000-000000000132', '00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000114', 'owner', 'active'),
  ('00000000-0000-4000-8000-000000000133', '00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000115', 'staff', 'active');

insert into public.shop_membership_permissions (shop_id, membership_id, permission) values
  ('00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000131', 'view_customers'),
  ('00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000131', 'view_orders'),
  ('00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000131', 'view_payments'),
  ('00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000133', 'view_customers'),
  ('00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000133', 'manage_customers');

insert into public.customers (id, shop_id, user_id, full_name, phone_number) values
  ('00000000-0000-4000-8000-000000000141', '00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000111', 'Customer A', '+919876543211'),
  ('00000000-0000-4000-8000-000000000142', '00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000112', 'Customer B', '+919876543212'),
  ('00000000-0000-4000-8000-000000000143', '00000000-0000-4000-8000-000000000102', null, 'Other Shop Customer', '+919876543216');

insert into public.customer_addresses (
  id, shop_id, customer_id, address_line_1, locality, city, state, is_default
) values
  ('00000000-0000-4000-8000-000000000151', '00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000141', 'A House', 'Market', 'Vijayawada', 'Andhra Pradesh', true),
  ('00000000-0000-4000-8000-000000000152', '00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000142', 'B House', 'Market', 'Vijayawada', 'Andhra Pradesh', true);

insert into public.products (id, shop_id, name, base_unit) values
  ('00000000-0000-4000-8000-000000000161', '00000000-0000-4000-8000-000000000101', 'Rice', 'gram');
insert into public.product_selling_units (
  id, shop_id, product_id, code, name, base_quantity_per_unit, price_paise
) values
  ('00000000-0000-4000-8000-000000000162', '00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000161', 'kg', '1 kg', 1000, 10000);

insert into public.orders (
  id, shop_id, customer_id, order_number, status, reservation_status,
  pickup_date, pickup_start_time, pickup_end_time, subtotal_paise, total_paise, idempotency_key
) values
  ('00000000-0000-4000-8000-000000000171', '00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000141', 'SLM-0001', 'requested', 'none', current_date + 1, '10:00', '11:00', 10000, 10000, '00000000-0000-4000-8000-000000000181'),
  ('00000000-0000-4000-8000-000000000172', '00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000142', 'SLM-0002', 'requested', 'none', current_date + 1, '10:00', '11:00', 10000, 10000, '00000000-0000-4000-8000-000000000182');

insert into public.order_items (
  shop_id, order_id, product_id, selling_unit_id, product_name_snapshot,
  selling_unit_code_snapshot, selling_unit_name_snapshot, selling_unit_quantity,
  selling_unit_base_quantity, quantity_base_units, base_unit, unit_price_paise, line_total_paise
) values
  ('00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000171', '00000000-0000-4000-8000-000000000161', '00000000-0000-4000-8000-000000000162', 'Rice', 'kg', '1 kg', 1, 1000, 1000, 'gram', 10000, 10000),
  ('00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000172', '00000000-0000-4000-8000-000000000161', '00000000-0000-4000-8000-000000000162', 'Rice', 'kg', '1 kg', 1, 1000, 1000, 'gram', 10000, 10000);

insert into public.payments (
  shop_id, order_id, amount_paise, status, method, idempotency_key, paid_at
) values
  ('00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000171', 5000, 'completed', 'cash', '00000000-0000-4000-8000-000000000191', now()),
  ('00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000172', 5000, 'completed', 'cash', '00000000-0000-4000-8000-000000000192', now());

select extensions.is(
  (select count(*) from public.customers where id = '00000000-0000-4000-8000-000000000141' and phone_verified_at is not null),
  1::bigint,
  'verified Auth phone is recorded on the linked customer'
);
update auth.users
   set phone_confirmed_at = null
 where id = '00000000-0000-4000-8000-000000000111';
select extensions.is(
  (select count(*) from public.customers where id = '00000000-0000-4000-8000-000000000141' and phone_verified_at is null),
  1::bigint,
  'revoked Auth phone verification removes the searchable verified marker'
);

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000111', true);
set local role authenticated;
select extensions.is((select count(*) from public.customers), 1::bigint, 'customer sees only their own customer profile');
select extensions.is((select count(*) from public.customer_addresses), 1::bigint, 'customer sees only their own addresses');
select extensions.is((select count(*) from public.orders), 1::bigint, 'customer sees only their own orders');
select extensions.is((select count(*) from public.order_items), 1::bigint, 'customer sees only items from their own orders');
select extensions.is((select count(*) from public.payments), 1::bigint, 'customer sees only payments from their own orders');
select extensions.is((select count(*) from public.customer_internal_notes), 0::bigint, 'customer cannot read internal notes');
select extensions.throws_ok(
  $$select public.save_my_customer_address(
      '00000000-0000-4000-8000-000000000101',
      '00000000-0000-4000-8000-000000000152',
      '{"addressLine1":"Changed","locality":"Market","city":"Vijayawada","state":"Andhra Pradesh"}'::jsonb,
      true
    )$$,
  '42501',
  null,
  'customer cannot edit another customer address'
);
select public.save_my_customer_address(
  '00000000-0000-4000-8000-000000000101',
  null,
  '{"addressLine1":"A Second House","locality":"Market","city":"Vijayawada","state":"Andhra Pradesh"}'::jsonb,
  true
);
select extensions.is(
  (select count(*) from public.customer_addresses where customer_id = '00000000-0000-4000-8000-000000000141' and is_default),
  1::bigint,
  'saving a new default address clears the previous default atomically'
);
select public.delete_my_customer_address(
  '00000000-0000-4000-8000-000000000101',
  (select id from public.customer_addresses where customer_id = '00000000-0000-4000-8000-000000000141' and address_line_1 = 'A Second House')
);
select extensions.is(
  (select count(*) from public.customer_addresses where customer_id = '00000000-0000-4000-8000-000000000141' and address_line_1 = 'A Second House'),
  0::bigint,
  'customer can delete only their own address'
);
select extensions.throws_ok(
  $$select public.add_customer_internal_note(
      '00000000-0000-4000-8000-000000000101',
      '00000000-0000-4000-8000-000000000141',
      'Private note'
    )$$,
  '42501',
  null,
  'customer cannot create internal notes'
);

reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000113', true);
set local role authenticated;
select extensions.is(
  (select count(*) from public.customers where shop_id = '00000000-0000-4000-8000-000000000101'),
  2::bigint,
  'staff customer-view grant reads customers within the assigned shop'
);
select extensions.is(
  (select count(*) from public.customers where shop_id = '00000000-0000-4000-8000-000000000102'),
  0::bigint,
  'staff customer-view grant does not cross shops'
);
select extensions.is((select count(*) from public.customer_internal_notes), 0::bigint, 'view_customers alone does not reveal internal notes');
select extensions.throws_ok(
  $$select public.add_customer_internal_note(
      '00000000-0000-4000-8000-000000000101',
      '00000000-0000-4000-8000-000000000141',
      'Not authorized'
    )$$,
  '42501',
  null,
  'view_customers alone cannot add internal notes'
);
select extensions.is(
  (select count(*) from public.shop_settings where shop_id = '00000000-0000-4000-8000-000000000101' and support_phone = '+919876543210'),
  1::bigint,
  'approved public support phone is available to the customer-facing app'
);
update public.shop_settings
   set support_phone = '+919876543299'
 where shop_id = '00000000-0000-4000-8000-000000000101';
select extensions.is(
  (select support_phone from public.shop_settings where shop_id = '00000000-0000-4000-8000-000000000101'),
  '+919876543210',
  'staff cannot replace the approved support phone'
);

reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000114', true);
set local role authenticated;
update public.shop_settings
   set support_phone = '+919876543299'
 where shop_id = '00000000-0000-4000-8000-000000000101';
select extensions.is(
  (select support_phone from public.shop_settings where shop_id = '00000000-0000-4000-8000-000000000101'),
  '+919876543299',
  'owner can configure the public support phone'
);

reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000115', true);
set local role authenticated;
select extensions.is(
  public.add_customer_internal_note(
    '00000000-0000-4000-8000-000000000101',
    '00000000-0000-4000-8000-000000000141',
    'Customer prefers a morning pickup.'
  ) is not null,
  true,
  'manage_customers staff can create an internal note through the guarded operation'
);
select extensions.is((select count(*) from public.customer_internal_notes), 1::bigint, 'manager can read the inserted internal note');
reset role;
select extensions.is(
  (select count(*) from public.audit_events where entity_table = 'customer_internal_notes' and action = 'customer_internal_note_created'),
  1::bigint,
  'internal note creation writes an audit event'
);
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000115', true);
set local role authenticated;
select extensions.throws_ok(
  $$select public.add_customer_internal_note(
      '00000000-0000-4000-8000-000000000102',
      '00000000-0000-4000-8000-000000000143',
      'Cross-shop note'
    )$$,
  '42501',
  null,
  'manager cannot add notes to another shop'
);

select * from extensions.finish();
rollback;
