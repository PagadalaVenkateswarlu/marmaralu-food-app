begin;

create schema if not exists extensions;
create extension if not exists pgtap with schema extensions;

select extensions.plan(86);

insert into public.shops (id) values
  ('00000000-0000-4000-8000-000000000501'),
  ('00000000-0000-4000-8000-000000000502');

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  created_at, updated_at, raw_app_meta_data, raw_user_meta_data
) values
  (
    '00000000-0000-4000-8000-000000000511',
    'authenticated',
    'authenticated',
    'order-manager@example.invalid',
    '',
    now(),
    now(),
    now(),
    '{}'::jsonb,
    '{}'::jsonb
  ),
  (
    '00000000-0000-4000-8000-000000000512',
    'authenticated',
    'authenticated',
    'order-viewer@example.invalid',
    '',
    now(),
    now(),
    now(),
    '{}'::jsonb,
    '{}'::jsonb
  ),
  (
    '00000000-0000-4000-8000-000000000513',
    'authenticated',
    'authenticated',
    'order-other-owner@example.invalid',
    '',
    now(),
    now(),
    now(),
    '{}'::jsonb,
    '{}'::jsonb
  ),
  (
    '00000000-0000-4000-8000-000000000514',
    'authenticated',
    'authenticated',
    'order-customer@example.invalid',
    '',
    now(),
    now(),
    now(),
    '{}'::jsonb,
    '{}'::jsonb
  ),
  (
    '00000000-0000-4000-8000-000000000516',
    'authenticated',
    'authenticated',
    'order-shop-owner@example.invalid',
    '',
    now(),
    now(),
    now(),
    '{}'::jsonb,
    '{}'::jsonb
  );

insert into public.user_profiles (id, full_name, phone_number, email) values
  (
    '00000000-0000-4000-8000-000000000511',
    'Order Manager',
    '+919876543511',
    'order-manager@example.invalid'
  ),
  (
    '00000000-0000-4000-8000-000000000512',
    'Order Viewer',
    '+919876543512',
    'order-viewer@example.invalid'
  ),
  (
    '00000000-0000-4000-8000-000000000513',
    'Other Shop Owner',
    '+919876543513',
    'order-other-owner@example.invalid'
  ),
  (
    '00000000-0000-4000-8000-000000000514',
    'Order Customer',
    '+919876543514',
    'order-customer@example.invalid'
  ),
  (
    '00000000-0000-4000-8000-000000000516',
    'Order Shop Owner',
    '+919876543516',
    'order-shop-owner@example.invalid'
  );

insert into public.shop_memberships (id, shop_id, user_id, role, membership_status) values
  (
    '00000000-0000-4000-8000-000000000521',
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000511',
    'staff',
    'active'
  ),
  (
    '00000000-0000-4000-8000-000000000522',
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000512',
    'staff',
    'active'
  ),
  (
    '00000000-0000-4000-8000-000000000523',
    '00000000-0000-4000-8000-000000000502',
    '00000000-0000-4000-8000-000000000513',
    'owner',
    'active'
  ),
  (
    '00000000-0000-4000-8000-000000000524',
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000516',
    'owner',
    'active'
  );

insert into public.shop_membership_permissions (shop_id, membership_id, permission) values
  (
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000521',
    'manage_orders'
  ),
  (
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000521',
    'view_inventory'
  ),
  (
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000521',
    'manage_payments'
  ),
  (
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000521',
    'view_payments'
  );

insert into public.customers (
  id, shop_id, user_id, full_name, phone_number, email
) values (
  '00000000-0000-4000-8000-000000000515',
  '00000000-0000-4000-8000-000000000501',
  '00000000-0000-4000-8000-000000000514',
  'Order Customer',
  '+919876543514',
  'order-customer@example.invalid'
);

insert into public.products (
  id, shop_id, name, base_unit, min_order_quantity_base, max_order_quantity_base
) values
  (
    '00000000-0000-4000-8000-000000000531',
    '00000000-0000-4000-8000-000000000501',
    'Order rice',
    'gram',
    1,
    100000
  ),
  (
    '00000000-0000-4000-8000-000000000532',
    '00000000-0000-4000-8000-000000000501',
    'Order lentils',
    'gram',
    1,
    100000
  );

insert into public.product_selling_units (
  id, shop_id, product_id, code, name, base_quantity_per_unit, price_paise
) values
  (
    '00000000-0000-4000-8000-000000000541',
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000531',
    'kg',
    '1 kg',
    1000,
    6500
  ),
  (
    '00000000-0000-4000-8000-000000000542',
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000532',
    'kg',
    '1 kg',
    1000,
    7200
  );

insert into public.inventory_balances (shop_id, product_id, on_hand_quantity) values
  (
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000531',
    1500
  ),
  (
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000532',
    500
  );

insert into public.orders (
  id, shop_id, customer_id, order_number, pickup_date,
  pickup_start_time, pickup_end_time, subtotal_paise, total_paise,
  idempotency_key, created_at, updated_at
) values
  (
    '00000000-0000-4000-8000-000000000551',
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000515',
    'SL-STATE-1',
    '2027-01-01',
    '10:00',
    '10:30',
    6500,
    6500,
    '00000000-0000-4000-8000-000000000561',
    '2025-01-01T00:00:00Z',
    '2025-01-01T00:00:00Z'
  ),
  (
    '00000000-0000-4000-8000-000000000552',
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000515',
    'SL-STATE-2',
    '2027-01-01',
    '10:30',
    '11:00',
    6500,
    6500,
    '00000000-0000-4000-8000-000000000562',
    '2025-01-01T00:00:00Z',
    '2025-01-01T00:00:00Z'
  ),
  (
    '00000000-0000-4000-8000-000000000553',
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000515',
    'SL-STATE-3',
    '2027-01-01',
    '11:00',
    '11:30',
    3250,
    3250,
    '00000000-0000-4000-8000-000000000563',
    '2025-01-01T00:00:00Z',
    '2025-01-01T00:00:00Z'
  ),
  (
    '00000000-0000-4000-8000-000000000554',
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000515',
    'SL-STATE-4',
    '2027-01-01',
    '11:30',
    '12:00',
    8825,
    8825,
    '00000000-0000-4000-8000-000000000564',
    '2025-01-01T00:00:00Z',
    '2025-01-01T00:00:00Z'
  );

insert into public.order_items (
  id, shop_id, order_id, product_id, selling_unit_id,
  product_name_snapshot, selling_unit_code_snapshot, selling_unit_name_snapshot,
  selling_unit_quantity, selling_unit_base_quantity, quantity_base_units, base_unit,
  unit_price_paise, line_total_paise
) values
  (
    '00000000-0000-4000-8000-000000000571',
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000551',
    '00000000-0000-4000-8000-000000000531',
    '00000000-0000-4000-8000-000000000541',
    'Order rice',
    'kg',
    '1 kg',
    1,
    1000,
    1000,
    'gram',
    6500,
    6500
  ),
  (
    '00000000-0000-4000-8000-000000000572',
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000552',
    '00000000-0000-4000-8000-000000000531',
    '00000000-0000-4000-8000-000000000541',
    'Order rice',
    'kg',
    '1 kg',
    1,
    1000,
    1000,
    'gram',
    6500,
    6500
  ),
  (
    '00000000-0000-4000-8000-000000000573',
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000553',
    '00000000-0000-4000-8000-000000000531',
    '00000000-0000-4000-8000-000000000541',
    'Order rice',
    'kg',
    '1 kg',
    0.5,
    1000,
    500,
    'gram',
    6500,
    3250
  ),
  (
    '00000000-0000-4000-8000-000000000574',
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000554',
    '00000000-0000-4000-8000-000000000531',
    '00000000-0000-4000-8000-000000000541',
    'Order rice',
    'kg',
    '1 kg',
    0.25,
    1000,
    250,
    'gram',
    6500,
    1625
  ),
  (
    '00000000-0000-4000-8000-000000000575',
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000554',
    '00000000-0000-4000-8000-000000000532',
    '00000000-0000-4000-8000-000000000542',
    'Order lentils',
    'kg',
    '1 kg',
    1,
    1000,
    1000,
    'gram',
    7200,
    7200
  );

select extensions.is(
  (select status::text || ':' || reservation_status::text
   from public.orders where id = '00000000-0000-4000-8000-000000000551'),
  'requested:none',
  'new requests begin without a stock reservation'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000514","role":"authenticated"}',
  true
);
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000514', true);
set local role authenticated;

select extensions.throws_ok(
  $$ select public.transition_shop_order(
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000551',
    'accepted',
    '2025-01-01T00:00:00Z',
    null,
    '00000000-0000-4000-8000-000000000581'
  ) $$,
  '42501',
  null,
  'customers cannot accept shop orders'
);

reset role;
select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000512","role":"authenticated"}',
  true
);
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000512', true);
set local role authenticated;

select extensions.throws_ok(
  $$ select public.transition_shop_order(
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000551',
    'accepted',
    '2025-01-01T00:00:00Z',
    null,
    '00000000-0000-4000-8000-000000000582'
  ) $$,
  '42501',
  null,
  'staff without manage_orders permission cannot transition orders'
);

reset role;
select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000513","role":"authenticated"}',
  true
);
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000513', true);
set local role authenticated;

select extensions.throws_ok(
  $$ select public.transition_shop_order(
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000551',
    'accepted',
    '2025-01-01T00:00:00Z',
    null,
    '00000000-0000-4000-8000-000000000583'
  ) $$,
  '42501',
  null,
  'an owner from another shop cannot transition this shop order'
);

reset role;
select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000511","role":"authenticated"}',
  true
);
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000511', true);
set local role authenticated;

select extensions.is(
  public.transition_shop_order(
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000551',
    'accepted',
    '2025-01-01T00:00:00Z',
    null,
    '00000000-0000-4000-8000-000000000584'
  ) ->> 'status',
  'accepted',
  'authorized staff can accept an order'
);

select extensions.is(
  (select reserved_quantity::numeric
   from public.inventory_balances
   where product_id = '00000000-0000-4000-8000-000000000531'),
  1000::numeric,
  'acceptance reserves the full order quantity atomically'
);

select extensions.is(
  (select count(*) from public.stock_movements
   where source_order_id = '00000000-0000-4000-8000-000000000551'
     and reason = 'order_reservation'),
  1::bigint,
  'acceptance appends a reservation ledger movement'
);

select extensions.is(
  public.transition_shop_order(
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000551',
    'accepted',
    '2025-01-01T00:00:00Z',
    null,
    '00000000-0000-4000-8000-000000000584'
  ) ->> 'idempotent',
  'true',
  'retrying acceptance with the same key returns the original result'
);

select extensions.is(
  (select count(*) from public.stock_movements
   where source_order_id = '00000000-0000-4000-8000-000000000551'
     and reason = 'order_reservation'),
  1::bigint,
  'an idempotent acceptance retry does not reserve stock twice'
);

select extensions.throws_ok(
  $$ select public.transition_shop_order(
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000551',
    'preparing',
    '2025-01-01T00:00:00Z',
    null,
    '00000000-0000-4000-8000-000000000584'
  ) $$,
  '23505',
  null,
  'an idempotency key cannot be reused for a different transition'
);

select extensions.throws_ok(
  $$ select public.transition_shop_order(
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000552',
    'accepted',
    '2025-01-01T00:00:00Z',
    null,
    '00000000-0000-4000-8000-000000000585'
  ) $$,
  '23514',
  null,
  'acceptance fails when available stock is insufficient'
);

select extensions.is(
  (select status::text || ':' || reservation_status::text
   from public.orders where id = '00000000-0000-4000-8000-000000000552'),
  'requested:none',
  'failed acceptance leaves the competing order unchanged'
);

select extensions.is(
  (select reserved_quantity::numeric
   from public.inventory_balances
   where product_id = '00000000-0000-4000-8000-000000000531'),
  1000::numeric,
  'failed acceptance does not create a partial reservation'
);

select extensions.throws_ok(
  $$ select public.transition_shop_order(
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000552',
    'rejected',
    '2025-01-01T00:00:00Z',
    null,
    '00000000-0000-4000-8000-000000000586'
  ) $$,
  '22023',
  null,
  'rejecting an order requires a reason'
);

select extensions.is(
  public.transition_shop_order(
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000552',
    'rejected',
    (select updated_at from public.orders
     where id = '00000000-0000-4000-8000-000000000552'),
    'Stock unavailable',
    '00000000-0000-4000-8000-000000000595'
  ) ->> 'status',
  'rejected',
  'a requested order can be rejected with a reason'
);

select extensions.is(
  (select reason from public.order_events
   where order_id = '00000000-0000-4000-8000-000000000552'
     and to_status = 'rejected'),
  'Stock unavailable',
  'the rejection reason is preserved in immutable transition history'
);

select extensions.throws_ok(
  $$ update public.orders set status = 'cancelled'
     where id = '00000000-0000-4000-8000-000000000552' $$,
  '42501',
  null,
  'clients cannot update order status directly'
);

select extensions.throws_ok(
  $$ select public.transition_shop_order(
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000551',
    'preparing',
    '2025-01-01T00:00:00Z',
    null,
    '00000000-0000-4000-8000-000000000587'
  ) $$,
  '40001',
  null,
  'stale order versions are rejected'
);

select extensions.is(
  public.transition_shop_order(
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000551',
    'preparing',
    (select updated_at from public.orders
     where id = '00000000-0000-4000-8000-000000000551'),
    null,
    '00000000-0000-4000-8000-000000000588'
  ) ->> 'status',
  'preparing',
  'accepted orders can move to preparing'
);

select extensions.is(
  public.transition_shop_order(
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000551',
    'ready',
    (select updated_at from public.orders
     where id = '00000000-0000-4000-8000-000000000551'),
    null,
    '00000000-0000-4000-8000-000000000589'
  ) ->> 'status',
  'ready',
  'preparing orders can move to ready'
);

select extensions.is(
  (select actor_id from public.order_events
   where order_id = '00000000-0000-4000-8000-000000000551'
     and to_status = 'ready'),
  '00000000-0000-4000-8000-000000000511'::uuid,
  'the ready event records the staff actor'
);

select extensions.is(
  (select event.created_at = customer_order.updated_at
   from public.order_events as event
   join public.orders as customer_order on customer_order.id = event.order_id
   where event.order_id = '00000000-0000-4000-8000-000000000551'
     and event.to_status = 'ready'),
  true,
  'the ready event records its timestamp on the order update'
);

select extensions.is(
  public.transition_shop_order(
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000551',
    'ready',
    (select (request_payload ->> 'expectedUpdatedAt')::timestamptz
     from public.order_events
     where idempotency_key = '00000000-0000-4000-8000-000000000589'),
    null,
    '00000000-0000-4000-8000-000000000589'
  ) ->> 'idempotent',
  'true',
  'retrying the ready action returns its original result'
);

select extensions.is(
  (select count(*) from public.order_events
   where order_id = '00000000-0000-4000-8000-000000000551'
     and to_status = 'ready'),
  1::bigint,
  'a repeated ready action does not append another event'
);

reset role;
select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000514","role":"authenticated"}',
  true
);
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000514', true);
set local role authenticated;

select extensions.throws_ok(
  $$ select public.record_order_payment(
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000551',
    3000,
    'cash',
    'completed',
    null,
    null,
    '00000000-0000-4000-8000-000000000601'
  ) $$,
  '42501',
  null,
  'customers cannot record shop payments'
);

select extensions.is(
  (
    select pg_catalog.string_agg(event ->> 'status', ',' order by event_order)
    from pg_catalog.jsonb_array_elements(
      public.get_customer_order_timeline('00000000-0000-4000-8000-000000000551') -> 'events'
    ) with ordinality as timeline(event, event_order)
  ),
  'requested,accepted,preparing,ready',
  'customers can read their own status-only order timeline'
);

select extensions.ok(
  not (
    public.get_customer_order_timeline('00000000-0000-4000-8000-000000000551')
      -> 'events' -> 1
  ) ? 'actorId'
  and not (
    public.get_customer_order_timeline('00000000-0000-4000-8000-000000000551')
      -> 'events' -> 1
  ) ? 'reason',
  'customer timeline omits actor and internal reason data'
);

reset role;
select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000513","role":"authenticated"}',
  true
);
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000513', true);
set local role authenticated;

select extensions.throws_ok(
  $$ select public.get_customer_order_timeline('00000000-0000-4000-8000-000000000551') $$,
  'P0002',
  null,
  'a customer from another shop cannot read this order timeline'
);

reset role;
select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000512","role":"authenticated"}',
  true
);
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000512', true);
set local role authenticated;

select extensions.throws_ok(
  $$ select public.record_order_payment(
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000551',
    3000,
    'cash',
    'completed',
    null,
    null,
    '00000000-0000-4000-8000-000000000602'
  ) $$,
  '42501',
  null,
  'staff without payment permission cannot record payments'
);

reset role;
select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000511","role":"authenticated"}',
  true
);
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000511', true);
set local role authenticated;

select extensions.is(
  public.record_order_payment(
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000551',
    3000,
    'cash',
    'completed',
    null,
    'Counter deposit',
    '00000000-0000-4000-8000-000000000603'
  ) -> 'payment' ->> 'status',
  'completed',
  'authorized staff can record a completed payment'
);

select extensions.is(
  public.record_order_payment(
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000551',
    3000,
    'cash',
    'completed',
    null,
    'Counter deposit',
    '00000000-0000-4000-8000-000000000603'
  ) -> 'payment' ->> 'recordedBy',
  '00000000-0000-4000-8000-000000000511',
  'payment RPC returns its recording actor'
);

select extensions.ok(
  (select paid_at is not null from public.payments
   where idempotency_key = '00000000-0000-4000-8000-000000000603'),
  'completed payments record a paid timestamp'
);

select extensions.is(
  (select recorded_by from public.payments
   where idempotency_key = '00000000-0000-4000-8000-000000000603'),
  '00000000-0000-4000-8000-000000000511'::uuid,
  'payment records retain the staff actor'
);

select extensions.is(
  (select note from public.payments
   where idempotency_key = '00000000-0000-4000-8000-000000000603'),
  'Counter deposit',
  'payment records retain an optional note'
);

select extensions.is(
  public.record_order_payment(
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000551',
    3000,
    'cash',
    'completed',
    null,
    'Counter deposit',
    '00000000-0000-4000-8000-000000000603'
  ) ->> 'idempotent',
  'true',
  'payment retries with the same key return the original payment'
);

select extensions.is(
  (select count(*) from public.payments
   where order_id = '00000000-0000-4000-8000-000000000551'),
  1::bigint,
  'payment retry does not create a duplicate record'
);

select extensions.throws_ok(
  $$ select public.record_order_payment(
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000551',
    3001,
    'cash',
    'completed',
    null,
    'Counter deposit',
    '00000000-0000-4000-8000-000000000603'
  ) $$,
  '23505',
  null,
  'a payment idempotency key cannot be reused with different values'
);

select extensions.throws_ok(
  $$ select public.record_order_payment(
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000551',
    3000,
    'cash',
    'completed',
    null,
    'Different note',
    '00000000-0000-4000-8000-000000000603'
  ) $$,
  '23505',
  null,
  'a payment retry cannot change the original note'
);

select extensions.throws_ok(
  $$ select public.record_order_payment(
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000551',
    3501,
    'upi',
    'completed',
    null,
    null,
    '00000000-0000-4000-8000-000000000604'
  ) $$,
  '23514',
  null,
  'completed payments cannot exceed the order total'
);

select extensions.throws_ok(
  $$ insert into public.payments (
    shop_id, order_id, amount_paise, method, idempotency_key
  ) values (
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000551',
    100,
    'cash',
    '00000000-0000-4000-8000-000000000605'
  ) $$,
  '42501',
  null,
  'clients cannot insert payment rows outside the trusted operation'
);

reset role;
select extensions.is(
  (select count(*) from public.audit_events
   where entity_table = 'payments'
     and entity_id = (select id from public.payments
                      where idempotency_key = '00000000-0000-4000-8000-000000000603')
     and action = 'payment_recorded'),
  1::bigint,
  'payment recording writes one audit event'
);
set local role authenticated;

select extensions.is(
  public.record_order_payment(
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000551',
    1000,
    'upi',
    'pending',
    'UPI pending',
    'Awaiting confirmation',
    '00000000-0000-4000-8000-000000000607'
  ) -> 'payment' ->> 'status',
  'pending',
  'staff can record a pending payment separately from collection'
);

select extensions.ok(
  (select paid_at is null from public.payments
   where idempotency_key = '00000000-0000-4000-8000-000000000607'),
  'pending payments do not receive a paid timestamp'
);

select extensions.throws_ok(
  $$ select public.adjust_order_payment(
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000999',
    'refund',
    'debit',
    1000,
    'cash',
    null,
    'Staff must not refund',
    '00000000-0000-4000-8000-000000000609'
  ) $$,
  '42501',
  null,
  'staff cannot refund or correct a payment'
);

reset role;
select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000516","role":"authenticated"}',
  true
);
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000516', true);
set local role authenticated;

select extensions.is(
  public.adjust_order_payment(
    '00000000-0000-4000-8000-000000000501',
    (select id from public.payments
     where idempotency_key = '00000000-0000-4000-8000-000000000603'),
    'refund',
    'debit',
    1000,
    'cash',
    'cash-return-1',
    'Customer returned part of the order',
    '00000000-0000-4000-8000-000000000609'
  ) -> 'adjustment' ->> 'type',
  'refund',
  'owner can record a refund as a separate payment adjustment'
);

select extensions.is(
  public.adjust_order_payment(
    '00000000-0000-4000-8000-000000000501',
    (select id from public.payments
     where idempotency_key = '00000000-0000-4000-8000-000000000603'),
    'refund',
    'debit',
    1000,
    'cash',
    'cash-return-1',
    'Customer returned part of the order',
    '00000000-0000-4000-8000-000000000609'
  ) ->> 'idempotent',
  'true',
  'refund retries return the original adjustment'
);

select extensions.is(
  public.adjust_order_payment(
    '00000000-0000-4000-8000-000000000501',
    (select id from public.payments
     where idempotency_key = '00000000-0000-4000-8000-000000000603'),
    'refund',
    'debit',
    1000,
    'cash',
    'cash-return-1',
    'Customer returned part of the order',
    '00000000-0000-4000-8000-000000000609'
  ) -> 'adjustment' ->> 'recordedBy',
  '00000000-0000-4000-8000-000000000516',
  'adjustment RPC returns its recording actor'
);

select extensions.throws_ok(
  $$ select public.adjust_order_payment(
    '00000000-0000-4000-8000-000000000501',
    (select id from public.payments
     where idempotency_key = '00000000-0000-4000-8000-000000000603'),
    'refund',
    'debit',
    2001,
    'cash',
    null,
    'Refund exceeds remaining payment',
    '00000000-0000-4000-8000-000000000610'
  ) $$,
  '23514',
  null,
  'refunds cannot exceed the remaining amount of their source payment'
);

select extensions.is(
  public.adjust_order_payment(
    '00000000-0000-4000-8000-000000000501',
    (select id from public.payments
     where idempotency_key = '00000000-0000-4000-8000-000000000603'),
    'correction',
    'credit',
    1000,
    'other',
    null,
    'Owner-approved correction',
    '00000000-0000-4000-8000-000000000611'
  ) -> 'adjustment' ->> 'direction',
  'credit',
  'owner can record an audited positive payment correction'
);

select extensions.is(
  public.adjust_order_payment(
    '00000000-0000-4000-8000-000000000501',
    (select id from public.payments
     where idempotency_key = '00000000-0000-4000-8000-000000000603'),
    'correction',
    'debit',
    100,
    'other',
    null,
    'Owner-approved debit correction',
    '00000000-0000-4000-8000-000000000614'
  ) -> 'adjustment' ->> 'direction',
  'debit',
  'owner corrections can also reduce the recorded balance'
);

select extensions.is(
  (select count(*) from public.payment_adjustments
   where shop_id = '00000000-0000-4000-8000-000000000501'),
  3::bigint,
  'a refund retry does not duplicate its ledger row'
);

reset role;
select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000511","role":"authenticated"}',
  true
);
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000511', true);
set local role authenticated;

select extensions.is(
  public.record_order_payment(
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000551',
    3600,
    'upi',
    'completed',
    'settlement',
    'Final balance',
    '00000000-0000-4000-8000-000000000612'
  ) -> 'payment' ->> 'status',
  'completed',
  'partial payments and adjustments allow a correct final balance payment'
);

reset role;
select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000516","role":"authenticated"}',
  true
);
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000516', true);
set local role authenticated;

select extensions.is(
  public.get_payment_reconciliation(
    '00000000-0000-4000-8000-000000000501',
    100
  ) -> 'totals' ->> 'collectedPaise',
  '6600',
  'reconciliation totals count completed payments and exclude pending records'
);

select extensions.is(
  public.get_payment_reconciliation(
    '00000000-0000-4000-8000-000000000501',
    100
  ) -> 'totals' ->> 'refundedPaise',
  '1000',
  'reconciliation totals use immutable refund records'
);

select extensions.is(
  public.get_payment_reconciliation(
    '00000000-0000-4000-8000-000000000501',
    100
  ) -> 'totals' ->> 'netCollectedPaise',
  '6500',
  'net reconciliation accounts for completed collections, refunds, and corrections'
);

select extensions.throws_ok(
  $$ select public.get_payment_reconciliation(
    '00000000-0000-4000-8000-000000000502',
    100
  ) $$,
  '42501',
  null,
  'an owner cannot read payment reconciliation for another shop'
);

select extensions.is(
  public.get_payment_reconciliation(
    '00000000-0000-4000-8000-000000000501',
    100
  ) -> 'totals' ->> 'correctionDebitsPaise',
  '100',
  'reconciliation separately reports correction debits'
);

select extensions.ok(
  exists (
    select 1
    from pg_catalog.jsonb_array_elements(
      public.get_payment_reconciliation(
        '00000000-0000-4000-8000-000000000501',
        100
      ) -> 'entries'
    ) as entry
    where entry ->> 'entryType' = 'adjustment'
      and entry ?& array[
        'id', 'paymentId', 'orderId', 'orderNumber', 'customerName',
        'type', 'direction', 'amountPaise', 'method', 'note',
        'recordedByName', 'createdAt'
      ]
  ),
  'reconciliation entries include the typed adjustment detail fields'
);

reset role;
select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000513","role":"authenticated"}',
  true
);
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000513', true);
set local role authenticated;

select extensions.throws_ok(
  $$ select public.adjust_order_payment(
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000999',
    'refund',
    'debit',
    100,
    'cash',
    null,
    'Cross-shop attempt',
    '00000000-0000-4000-8000-000000000613'
  ) $$,
  '42501',
  null,
  'an owner cannot adjust payments in another shop'
);

reset role;
select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000514","role":"authenticated"}',
  true
);
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000514', true);
set local role authenticated;

select extensions.is(
  (select count(*) from public.payment_adjustments
   where order_id = '00000000-0000-4000-8000-000000000551'),
  3::bigint,
  'customers can read payment adjustments for their own orders'
);

select extensions.throws_ok(
  $$ insert into public.payment_adjustments (
    shop_id, order_id, payment_id, adjustment_type, direction,
    amount_paise, method, note, idempotency_key
  ) values (
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000551',
    (select id from public.payments
     where idempotency_key = '00000000-0000-4000-8000-000000000603'),
    'refund',
    'debit',
    1,
    'cash',
    'Direct insert attempt',
    '00000000-0000-4000-8000-000000000615'
  ) $$,
  '42501',
  null,
  'customers cannot insert payment adjustment ledger rows directly'
);

reset role;
select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000511","role":"authenticated"}',
  true
);
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000511', true);
set local role authenticated;

select extensions.throws_ok(
  $$ select public.record_order_payment(
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000554',
    100,
    'cash',
    'completed',
    null,
    null,
    '00000000-0000-4000-8000-000000000608'
  ) $$,
  '22023',
  null,
  'payments cannot be recorded for an order that is not ready'
);

select extensions.is(
  public.transition_shop_order(
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000551',
    'collected',
    (select updated_at from public.orders
     where id = '00000000-0000-4000-8000-000000000551'),
    null,
    '00000000-0000-4000-8000-000000000590'
  ) ->> 'status',
  'collected',
  'ready orders can be collected'
);

select extensions.throws_ok(
  $$ select public.get_payment_reconciliation(
    '00000000-0000-4000-8000-000000000501',
    100
  ) $$,
  '42501',
  null,
  'staff payment managers cannot read the owner-only reconciliation report'
);

select extensions.is(
  public.transition_shop_order(
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000551',
    'collected',
    (select (request_payload ->> 'expectedUpdatedAt')::timestamptz
     from public.order_events
     where idempotency_key = '00000000-0000-4000-8000-000000000590'),
    null,
    '00000000-0000-4000-8000-000000000590'
  ) ->> 'idempotent',
  'true',
  'retrying collection does not consume stock a second time'
);

select extensions.is(
  (select on_hand_quantity::numeric || ':' || reserved_quantity::numeric
   from public.inventory_balances
   where product_id = '00000000-0000-4000-8000-000000000531'),
  '500.000000:0.000000',
  'collection consumes physical stock and clears the reservation'
);

select extensions.is(
  (select count(*) from public.stock_movements
   where source_order_id = '00000000-0000-4000-8000-000000000551'
     and reason = 'sale'),
  1::bigint,
  'collection appends a sale ledger movement'
);

select extensions.is(
  (select count(*) from public.order_events
   where order_id = '00000000-0000-4000-8000-000000000551'
     and to_status = 'collected'),
  1::bigint,
  'collection retry does not append another transition event'
);

select extensions.throws_ok(
  $$ select public.transition_shop_order(
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000551',
    'collected',
    (select updated_at from public.orders
     where id = '00000000-0000-4000-8000-000000000551'),
    null,
    '00000000-0000-4000-8000-000000000606'
  ) $$,
  '22023',
  null,
  'collected orders are terminal for a new collection request'
);

select extensions.is(
  public.transition_shop_order(
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000553',
    'accepted',
    (select updated_at from public.orders
     where id = '00000000-0000-4000-8000-000000000553'),
    null,
    '00000000-0000-4000-8000-000000000591'
  ) ->> 'status',
  'accepted',
  'a second request can reserve stock after the first order is collected'
);

select extensions.is(
  public.transition_shop_order(
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000553',
    'preparing',
    (select updated_at from public.orders
     where id = '00000000-0000-4000-8000-000000000553'),
    null,
    '00000000-0000-4000-8000-000000000592'
  ) ->> 'status',
  'preparing',
  'accepted orders can enter preparation before cancellation'
);

select extensions.is(
  public.transition_shop_order(
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000553',
    'cancelled',
    (select updated_at from public.orders
     where id = '00000000-0000-4000-8000-000000000553'),
    'Customer changed plans',
    '00000000-0000-4000-8000-000000000593'
  ) ->> 'status',
  'cancelled',
  'preparing orders can be cancelled with a reason'
);

select extensions.is(
  (select on_hand_quantity::numeric || ':' || reserved_quantity::numeric
   from public.inventory_balances
   where product_id = '00000000-0000-4000-8000-000000000531'),
  '500.000000:0.000000',
  'cancellation releases stock without changing physical on-hand quantity'
);

select extensions.is(
  (select count(*) from public.stock_movements
   where source_order_id = '00000000-0000-4000-8000-000000000553'
     and reason = 'order_release'),
  1::bigint,
  'cancellation records one stock release movement'
);

select extensions.is(
  public.transition_shop_order(
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000553',
    'cancelled',
    (select updated_at from public.orders
     where id = '00000000-0000-4000-8000-000000000553'),
    'Customer changed plans',
    '00000000-0000-4000-8000-000000000593'
  ) ->> 'idempotent',
  'true',
  'retrying cancellation is idempotent'
);

select extensions.is(
  (select count(*) from public.stock_movements
   where source_order_id = '00000000-0000-4000-8000-000000000553'
     and reason = 'order_release'),
  1::bigint,
  'an idempotent cancellation retry does not release stock twice'
);

select extensions.throws_ok(
  $$ select public.transition_shop_order(
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000553',
    'preparing',
    (select updated_at from public.orders
     where id = '00000000-0000-4000-8000-000000000553'),
    null,
    '00000000-0000-4000-8000-000000000596'
  ) $$,
  '22023',
  null,
  'cancelled orders are terminal'
);

select extensions.throws_ok(
  $$ select public.transition_shop_order(
    '00000000-0000-4000-8000-000000000501',
    '00000000-0000-4000-8000-000000000554',
    'accepted',
    (select updated_at from public.orders
     where id = '00000000-0000-4000-8000-000000000554'),
    null,
    '00000000-0000-4000-8000-000000000594'
  ) $$,
  '23514',
  null,
  'an order with one unavailable item cannot be accepted'
);

select extensions.is(
  (select reserved_quantity::numeric
   from public.inventory_balances
   where product_id = '00000000-0000-4000-8000-000000000531'),
  0::numeric,
  'multi-product acceptance failure rolls back earlier product reservations'
);

select extensions.is(
  (select reserved_quantity::numeric
   from public.inventory_balances
   where product_id = '00000000-0000-4000-8000-000000000532'),
  0::numeric,
  'multi-product acceptance failure does not reserve the unavailable item'
);

select extensions.is(
  (select count(*) from public.order_events),
  8::bigint,
  'each successful lifecycle transition appends one order event'
);

reset role;
select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000512","role":"authenticated"}',
  true
);
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000512', true);
set local role authenticated;

select extensions.is(
  (select count(*) from public.order_events),
  0::bigint,
  'staff without order permissions cannot read order transition history'
);

reset role;
select extensions.throws_ok(
  $$ update public.order_events set reason = 'changed'
     where order_id = '00000000-0000-4000-8000-000000000551' $$,
  '55000',
  'Order transition history is immutable.',
  'order transition history cannot be changed or deleted'
);

select extensions.throws_ok(
  $$ update public.payment_adjustments set note = 'Changed'
     where idempotency_key = '00000000-0000-4000-8000-000000000609' $$,
  '55000',
  'Payment adjustment history is immutable.',
  'payment adjustment history cannot be changed or deleted'
);

select extensions.is(
  (select count(*) from public.audit_events
   where entity_table = 'payment_adjustments'
     and action in ('payment_refunded', 'payment_corrected')),
  3::bigint,
  'refunds and both correction directions each produce an audit event'
);

select extensions.is(
  (select count(*) from public.audit_events
   where entity_table = 'orders' and action = 'order_status_changed'),
  8::bigint,
  'each successful status change writes an audit event in the same transaction'
);

select * from extensions.finish();
rollback;
