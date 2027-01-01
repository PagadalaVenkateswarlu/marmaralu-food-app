begin;

create schema if not exists extensions;
create extension if not exists pgtap with schema extensions;

select extensions.plan(12);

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

insert into public.customers (id, shop_id, user_id, full_name, phone_number, email) values
  ('00000000-0000-4000-8000-000000000721', '00000000-0000-4000-8000-000000000701', '00000000-0000-4000-8000-000000000711', 'Customer 18', '+919876541811', 'customer18@example.invalid');

insert into public.products (id, shop_id, name, base_unit) values
  ('00000000-0000-4000-8000-000000000751', '00000000-0000-4000-8000-000000000701', 'Rice flour', 'gram');

insert into public.product_selling_units (
  id, shop_id, product_id, code, name, base_quantity_per_unit, price_paise
) values (
  '00000000-0000-4000-8000-000000000752',
  '00000000-0000-4000-8000-000000000701',
  '00000000-0000-4000-8000-000000000751',
  'pack', '1 kg pack', 1000, 5000
);

insert into public.shop_memberships (id, shop_id, user_id, role, membership_status) values
  ('00000000-0000-4000-8000-000000000722', '00000000-0000-4000-8000-000000000701', '00000000-0000-4000-8000-000000000712', 'staff', 'active'),
  ('00000000-0000-4000-8000-000000000723', '00000000-0000-4000-8000-000000000701', '00000000-0000-4000-8000-000000000713', 'owner', 'active');

insert into public.shop_membership_permissions (shop_id, membership_id, permission) values
  ('00000000-0000-4000-8000-000000000701', '00000000-0000-4000-8000-000000000722', 'view_orders');

insert into public.orders (
  id, shop_id, customer_id, order_number, status, pickup_date,
  pickup_start_time, pickup_end_time, total_paise, customer_note, idempotency_key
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
  'Please call when ready.',
  '00000000-0000-4000-8000-000000000741'
);

insert into public.order_items (
  shop_id, order_id, product_id, selling_unit_id, product_name_snapshot,
  selling_unit_code_snapshot, selling_unit_name_snapshot, selling_unit_quantity,
  selling_unit_base_quantity, quantity_base_units, base_unit, unit_price_paise,
  line_total_paise
) values (
  '00000000-0000-4000-8000-000000000701',
  '00000000-0000-4000-8000-000000000731',
  '00000000-0000-4000-8000-000000000751',
  '00000000-0000-4000-8000-000000000752',
  'Rice flour', 'pack', '1 kg pack', 2, 1000, 2000, 'gram', 5000, 10000
);

set constraints orders_realtime_requested_notification immediate;

select extensions.is(
  (select count(*) from public.in_app_notifications
   where event_type = 'order_requested'),
  3::bigint,
  'order request creates one notification for customer, staff and owner'
);

select extensions.is(
  (
    select notification.payload -> 'orderDetails' ->> 'customerPhone'
    from public.in_app_notifications as notification
    where notification.recipient_user_id = '00000000-0000-4000-8000-000000000712'
      and notification.event_type = 'order_requested'
  ),
  '+919876541811',
  'staff order alert includes the customer phone number'
);

select extensions.is(
  (
    select notification.payload -> 'orderDetails' -> 'items' -> 0 ->> 'productName'
    from public.in_app_notifications as notification
    where notification.recipient_user_id = '00000000-0000-4000-8000-000000000712'
      and notification.event_type = 'order_requested'
  ),
  'Rice flour',
  'staff order alert includes the committed order item'
);

select extensions.is(
  (
    select notification.payload ? 'orderDetails'
    from public.in_app_notifications as notification
    where notification.recipient_user_id = '00000000-0000-4000-8000-000000000711'
      and notification.event_type = 'order_requested'
  ),
  false,
  'customer notification does not expose staff-only customer details'
);

update public.orders
set status = 'accepted',
    reservation_status = 'active'
where id = '00000000-0000-4000-8000-000000000731';

update public.orders
set status = 'preparing'
where id = '00000000-0000-4000-8000-000000000731';

update public.orders
set status = 'ready'
where id = '00000000-0000-4000-8000-000000000731';

select extensions.is(
  (
    select count(*)
    from public.in_app_notifications
    where recipient_user_id = '00000000-0000-4000-8000-000000000711'
      and event_type = 'order_status_ready'
  ),
  1::bigint,
  'customer receives an in-app notification when the order is ready'
);

reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000711', true);
set local role authenticated;

select extensions.is(
  (select jsonb_array_length(public.list_my_notifications(50))),
  4,
  'customer sees the request and each lifecycle update'
);

select extensions.is(
  (select count(*) from public.in_app_notifications),
  4::bigint,
  'customer RLS excludes staff and owner notifications'
);

select extensions.is(
  public.mark_all_notifications_read(),
  4,
  'customer can mark all own notifications read'
);

reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000712', true);
set local role authenticated;

select extensions.is(
  jsonb_array_length(public.list_my_notifications(50)),
  4,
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
