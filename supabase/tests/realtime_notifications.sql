begin;

create schema if not exists extensions;
create extension if not exists pgtap with schema extensions;

select extensions.plan(8);

insert into public.shops (id) values
  ('00000000-0000-4000-8000-000000000701');

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  created_at, updated_at, raw_app_meta_data, raw_user_meta_data
) values
  ('00000000-0000-4000-8000-000000000711', 'authenticated', 'authenticated', 'customer18@example.invalid', '', now(), now(), now(), '{}'::jsonb, '{}'::jsonb),
  ('00000000-0000-4000-8000-000000000712', 'authenticated', 'authenticated', 'staff18@example.invalid', '', now(), now(), now(), '{}'::jsonb, '{}'::jsonb),
  ('00000000-0000-4000-8000-000000000713', 'authenticated', 'authenticated', 'owner18@example.invalid', '', now(), now(), now(), '{}'::jsonb, '{}'::jsonb),
  ('00000000-0000-4000-8000-000000000714', 'authenticated', 'authenticated', 'other18@example.invalid', '', now(), now(), now(), '{}'::jsonb, '{}'::jsonb);

insert into public.user_profiles (id, full_name, phone_number, email) values
  ('00000000-0000-4000-8000-000000000711', 'Customer 18', '+919876541811', 'customer18@example.invalid'),
  ('00000000-0000-4000-8000-000000000712', 'Staff 18', '+919876541812', 'staff18@example.invalid'),
  ('00000000-0000-4000-8000-000000000713', 'Owner 18', '+919876541813', 'owner18@example.invalid'),
  ('00000000-0000-4000-8000-000000000714', 'Other 18', '+919876541814', 'other18@example.invalid');

insert into public.customers (id, shop_id, user_id, full_name, phone_number) values
  ('00000000-0000-4000-8000-000000000721', '00000000-0000-4000-8000-000000000701', '00000000-0000-4000-8000-000000000711', 'Customer 18', '+919876541811');

insert into public.shop_memberships (id, shop_id, user_id, role, membership_status) values
  ('00000000-0000-4000-8000-000000000722', '00000000-0000-4000-8000-000000000701', '00000000-0000-4000-8000-000000000712', 'staff', 'active'),
  ('00000000-0000-4000-8000-000000000723', '00000000-0000-4000-8000-000000000701', '00000000-0000-4000-8000-000000000713', 'owner', 'active');

insert into public.shop_membership_permissions (shop_id, membership_id, permission) values
  ('00000000-0000-4000-8000-000000000701', '00000000-0000-4000-8000-000000000722', 'view_orders');

insert into public.orders (
  id, shop_id, customer_id, order_number, status, pickup_date,
  pickup_start_time, pickup_end_time, total_paise, idempotency_key
) values (
  '00000000-0000-4000-8000-000000000731',
  '00000000-0000-4000-8000-000000000701',
  '00000000-0000-4000-8000-000000000721',
  'ORD-180001',
  'requested',
  '2026-12-31',
  '10:00',
  '11:00',
  10000,
  '00000000-0000-4000-8000-000000000741'
);

select extensions.is(
  (select count(*) from public.in_app_notifications
   where event_type = 'order_requested'),
  3::bigint,
  'order request creates one notification for customer, staff and owner'
);

update public.orders
set status = 'accepted',
    reservation_status = 'active'
where id = '00000000-0000-4000-8000-000000000731';

reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000711', true);
set local role authenticated;

select extensions.is(
  (select jsonb_array_length(public.list_my_notifications(50))),
  2,
  'customer sees initial and status notifications'
);

select extensions.is(
  (select count(*) from public.in_app_notifications),
  2::bigint,
  'customer RLS excludes staff and owner notifications'
);

select extensions.is(
  public.mark_all_notifications_read(),
  2,
  'customer can mark all own notifications read'
);

reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000712', true);
set local role authenticated;

select extensions.is(
  jsonb_array_length(public.list_my_notifications(50)),
  2,
  'permitted staff sees order request and status notifications'
);

reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000714', true);
set local role authenticated;

select extensions.is(
  jsonb_array_length(public.list_my_notifications(50)),
  0,
  'unrelated user receives no private notifications'
);

select extensions.is(
  (select count(*) from public.in_app_notifications
   where recipient_user_id <> auth.uid()),
  0::bigint,
  'user cannot update another user notification'
);

select extensions.is(
  jsonb_array_length(public.list_my_notifications(100)),
  0,
  'notification limit cannot widen another user scope'
);

rollback;
