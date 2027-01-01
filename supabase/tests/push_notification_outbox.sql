begin;

create schema if not exists extensions;
create extension if not exists pgtap with schema extensions;

select extensions.plan(9);

insert into public.shops (id) values
  ('00000000-0000-4000-8000-000000000901');

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  created_at, updated_at, raw_app_meta_data, raw_user_meta_data
) values
  ('00000000-0000-4000-8000-000000000911', 'authenticated', 'authenticated', 'customer19@example.invalid', '', now(), now(), now(), '{}'::jsonb, '{}'::jsonb),
  ('00000000-0000-4000-8000-000000000912', 'authenticated', 'authenticated', 'staff19@example.invalid', '', now(), now(), now(), '{}'::jsonb, '{}'::jsonb),
  ('00000000-0000-4000-8000-000000000913', 'authenticated', 'authenticated', 'owner19@example.invalid', '', now(), now(), now(), '{}'::jsonb, '{}'::jsonb);

insert into public.user_profiles (id, full_name, phone_number, email, preferred_language) values
  ('00000000-0000-4000-8000-000000000911', 'Customer 19', '+919876541911', 'customer19@example.invalid', 'te'),
  ('00000000-0000-4000-8000-000000000912', 'Staff 19', '+919876541912', 'staff19@example.invalid', 'en'),
  ('00000000-0000-4000-8000-000000000913', 'Owner 19', '+919876541913', 'owner19@example.invalid', 'hi');

insert into public.customers (id, shop_id, user_id, full_name, phone_number) values
  ('00000000-0000-4000-8000-000000000921', '00000000-0000-4000-8000-000000000901', '00000000-0000-4000-8000-000000000911', 'Customer 19', '+919876541911');

insert into public.shop_memberships (id, shop_id, user_id, role, membership_status) values
  ('00000000-0000-4000-8000-000000000922', '00000000-0000-4000-8000-000000000901', '00000000-0000-4000-8000-000000000912', 'staff', 'active'),
  ('00000000-0000-4000-8000-000000000923', '00000000-0000-4000-8000-000000000901', '00000000-0000-4000-8000-000000000913', 'owner', 'active');

insert into public.shop_membership_permissions (shop_id, membership_id, permission) values
  ('00000000-0000-4000-8000-000000000901', '00000000-0000-4000-8000-000000000922', 'view_orders'),
  ('00000000-0000-4000-8000-000000000901', '00000000-0000-4000-8000-000000000922', 'view_payments'),
  ('00000000-0000-4000-8000-000000000901', '00000000-0000-4000-8000-000000000922', 'view_inventory');

insert into public.orders (
  id, shop_id, customer_id, order_number, status, pickup_date,
  pickup_start_time, pickup_end_time, total_paise, idempotency_key
) values (
  '00000000-0000-4000-8000-000000000931',
  '00000000-0000-4000-8000-000000000901',
  '00000000-0000-4000-8000-000000000921',
  'ORD-190001',
  'requested',
  '2026-12-31',
  '10:00',
  '11:00',
  10000,
  '00000000-0000-4000-8000-000000000941'
);

select extensions.is(
  (select count(*) from public.notification_outbox
   where event_type = 'order_requested'
     and channel = 'push'),
  2::bigint,
  'order request enqueues push outbox for staff and owner'
);

update public.orders
set status = 'accepted',
    reservation_status = 'active'
where id = '00000000-0000-4000-8000-000000000931';

select extensions.is(
  (select count(*) from public.notification_outbox
   where event_type = 'order_status_accepted'),
  3::bigint,
  'order acceptance enqueues customer, staff and owner push intents'
);

update public.orders
set status = 'preparing'
where id = '00000000-0000-4000-8000-000000000931';

update public.orders
set status = 'ready'
where id = '00000000-0000-4000-8000-000000000931';

select extensions.is(
  (select count(*) from public.notification_outbox
   where event_type = 'order_status_ready'),
  3::bigint,
  'ready status enqueues customer, staff and owner push intents'
);

insert into public.payments (
  id, shop_id, order_id, amount_paise, status, method, idempotency_key, paid_at
) values (
  '00000000-0000-4000-8000-000000000951',
  '00000000-0000-4000-8000-000000000901',
  '00000000-0000-4000-8000-000000000931',
  10000,
  'completed',
  'cash',
  '00000000-0000-4000-8000-000000000961',
  pg_catalog.now()
);

select extensions.is(
  (select count(*) from public.notification_outbox
   where event_type = 'payment_received'),
  3::bigint,
  'payment recording enqueues customer, staff and owner push intents'
);

insert into public.products (
  id, shop_id, name, base_unit, low_stock_threshold_base
) values (
  '00000000-0000-4000-8000-000000000971',
  '00000000-0000-4000-8000-000000000901',
  'Low Stock Item',
  'gram',
  100
);

insert into public.inventory_balances (
  shop_id, product_id, on_hand_quantity, reserved_quantity
) values (
  '00000000-0000-4000-8000-000000000901',
  '00000000-0000-4000-8000-000000000971',
  50,
  0
);

select extensions.is(
  (select count(*) from public.notification_outbox
   where event_type = 'low_stock'),
  2::bigint,
  'low stock enqueues owner and permitted staff push intents'
);

reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000911', true);
set local role authenticated;

select extensions.throws_ok(
  $$select count(*) from public.notification_outbox$$,
  '42501',
  null,
  'notification outbox is not readable by customer API roles'
);

select extensions.lives_ok(
  $$select public.save_notification_preferences(
      '00000000-0000-4000-8000-000000000901',
      false, false, false, false, false, false
    )$$,
  'customer can save notification preferences'
);

select extensions.is(
  (select count(*) from public.notification_preferences
   where user_id = auth.uid()
     and push_enabled = false),
  1::bigint,
  'notification preferences are stored per user and shop'
);

reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000913', true);
set local role authenticated;

select extensions.is(
  (select count(*) from public.notification_preferences),
  0::bigint,
  'user cannot read another user notification preferences'
);

rollback;
