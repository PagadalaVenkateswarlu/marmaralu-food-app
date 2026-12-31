begin;

create schema if not exists extensions;
create extension if not exists pgtap with schema extensions;

select extensions.plan(20);

insert into public.shops (id)
values ('00000000-0000-4000-8000-000000009001');

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  created_at, updated_at, raw_app_meta_data, raw_user_meta_data
)
values
  (
    '00000000-0000-4000-8000-000000009011',
    'authenticated', 'authenticated', 'finance-owner@example.invalid', '',
    now(), now(), now(), '{}'::jsonb, '{}'::jsonb
  ),
  (
    '00000000-0000-4000-8000-000000009012',
    'authenticated', 'authenticated', 'finance-unauthorized@example.invalid', '',
    now(), now(), now(), '{}'::jsonb, '{}'::jsonb
  );

insert into public.user_profiles (id, full_name, phone_number, email)
values
  (
    '00000000-0000-4000-8000-000000009011',
    'Finance Owner', '+919876540011', 'finance-owner@example.invalid'
  ),
  (
    '00000000-0000-4000-8000-000000009012',
    'No Finance Access', '+919876540012', 'finance-unauthorized@example.invalid'
  );

insert into public.shop_memberships (id, shop_id, user_id, role, membership_status)
values
  (
    '00000000-0000-4000-8000-000000009021',
    '00000000-0000-4000-8000-000000009001',
    '00000000-0000-4000-8000-000000009011',
    'owner', 'active'
  ),
  (
    '00000000-0000-4000-8000-000000009022',
    '00000000-0000-4000-8000-000000009001',
    '00000000-0000-4000-8000-000000009012',
    'staff', 'active'
  );

insert into public.customers (
  id, shop_id, full_name, phone_number, preferred_language
)
values (
  '00000000-0000-4000-8000-000000009031',
  '00000000-0000-4000-8000-000000009001',
  'Test customer', '+919876540031', 'te'
);

insert into public.products (
  id, shop_id, name, base_unit, min_order_quantity_base,
  low_stock_threshold_base, is_available, stock_tracked
)
values (
  '00000000-0000-4000-8000-000000009041',
  '00000000-0000-4000-8000-000000009001',
  'Report rice', 'gram', 1, 100, true, true
);

insert into public.product_selling_units (
  id, shop_id, product_id, code, name, base_quantity_per_unit, price_paise
)
values (
  '00000000-0000-4000-8000-000000009051',
  '00000000-0000-4000-8000-000000009001',
  '00000000-0000-4000-8000-000000009041',
  'kg', 'Kilogram', 1000, 20000
);

insert into public.orders (
  id, shop_id, customer_id, order_number, status, reservation_status,
  pickup_date, pickup_start_time, pickup_end_time, total_paise, subtotal_paise,
  idempotency_key, created_at, updated_at
)
values
  (
    '00000000-0000-4000-8000-000000009061',
    '00000000-0000-4000-8000-000000009001',
    '00000000-0000-4000-8000-000000009031',
    'FR-1', 'collected', 'consumed', '2026-02-01', '10:00', '11:00',
    2000, 2000, '00000000-0000-4000-8000-000000009071',
    '2026-01-31 18:31:00+00', '2026-01-31 18:31:00+00'
  ),
  (
    '00000000-0000-4000-8000-000000009062',
    '00000000-0000-4000-8000-000000009001',
    '00000000-0000-4000-8000-000000009031',
    'FR-2', 'collected', 'consumed', '2026-02-02', '10:00', '11:00',
    700, 700, '00000000-0000-4000-8000-000000009072',
    '2026-01-31 19:00:00+00', '2026-01-31 19:00:00+00'
  ),
  (
    '00000000-0000-4000-8000-000000009063',
    '00000000-0000-4000-8000-000000009001',
    '00000000-0000-4000-8000-000000009031',
    'FR-3', 'requested', 'none', '2026-02-02', '10:00', '11:00',
    500, 500, '00000000-0000-4000-8000-000000009073',
    '2026-01-31 19:01:00+00', '2026-01-31 19:01:00+00'
  );

insert into public.order_items (
  shop_id, order_id, product_id, selling_unit_id,
  product_name_snapshot, selling_unit_code_snapshot, selling_unit_name_snapshot,
  selling_unit_quantity, selling_unit_base_quantity, quantity_base_units, base_unit,
  unit_price_paise, line_total_paise
)
values
  (
    '00000000-0000-4000-8000-000000009001',
    '00000000-0000-4000-8000-000000009061',
    '00000000-0000-4000-8000-000000009041',
    '00000000-0000-4000-8000-000000009051',
    'Report rice', 'kg', 'Kilogram', 0.1, 1000, 100, 'gram', 20000, 2000
  ),
  (
    '00000000-0000-4000-8000-000000009001',
    '00000000-0000-4000-8000-000000009062',
    '00000000-0000-4000-8000-000000009041',
    '00000000-0000-4000-8000-000000009051',
    'Report rice', 'kg', 'Kilogram', 0.1, 1000, 100, 'gram', 7000, 700
  );

insert into public.order_events (
  shop_id, order_id, from_status, to_status, idempotency_key,
  request_payload, result_updated_at, created_at
)
values
  (
    '00000000-0000-4000-8000-000000009001',
    '00000000-0000-4000-8000-000000009061',
    'ready', 'collected', '00000000-0000-4000-8000-000000009081',
    '{}'::jsonb, '2026-01-31 18:30:00+00', '2026-01-31 18:30:00+00'
  ),
  (
    '00000000-0000-4000-8000-000000009001',
    '00000000-0000-4000-8000-000000009062',
    'ready', 'collected', '00000000-0000-4000-8000-000000009082',
    '{}'::jsonb, '2026-02-01 18:30:00+00', '2026-02-01 18:30:00+00'
  );

insert into public.payments (
  id, shop_id, order_id, amount_paise, status, method, recorded_by,
  idempotency_key, paid_at, created_at, updated_at
)
values
  (
    '00000000-0000-4000-8000-000000009091',
    '00000000-0000-4000-8000-000000009001',
    '00000000-0000-4000-8000-000000009061',
    2000, 'completed', 'cash', '00000000-0000-4000-8000-000000009011',
    '00000000-0000-4000-8000-000000009101',
    '2026-01-31 18:30:00+00', '2026-01-31 18:30:00+00',
    '2026-01-31 18:30:00+00'
  ),
  (
    '00000000-0000-4000-8000-000000009092',
    '00000000-0000-4000-8000-000000009001',
    '00000000-0000-4000-8000-000000009062',
    700, 'completed', 'upi', '00000000-0000-4000-8000-000000009011',
    '00000000-0000-4000-8000-000000009102',
    '2026-02-01 18:30:00+00', '2026-02-01 18:30:00+00',
    '2026-02-01 18:30:00+00'
  );

insert into public.payment_adjustments (
  shop_id, order_id, payment_id, adjustment_type, direction,
  amount_paise, method, note, recorded_by, idempotency_key, created_at
)
values (
  '00000000-0000-4000-8000-000000009001',
  '00000000-0000-4000-8000-000000009061',
  '00000000-0000-4000-8000-000000009091',
  'refund', 'debit', 100, 'cash', 'Test refund',
  '00000000-0000-4000-8000-000000009011',
  '00000000-0000-4000-8000-000000009103',
  '2026-01-31 18:30:00+00'
);

insert into public.stock_purchases (
  id, shop_id, supplier_name, status, total_paise, purchased_at,
  received_at, receive_idempotency_key, created_by, idempotency_key
)
values
  (
    '00000000-0000-4000-8000-000000009111',
    '00000000-0000-4000-8000-000000009001',
    'Test supplier', 'received', 5000,
    '2026-01-31 18:30:00+00', '2026-01-31 18:30:00+00',
    '00000000-0000-4000-8000-000000009121',
    '00000000-0000-4000-8000-000000009011',
    '00000000-0000-4000-8000-000000009122'
  ),
  (
    '00000000-0000-4000-8000-000000009112',
    '00000000-0000-4000-8000-000000009001',
    'Test supplier', 'received', 7000,
    '2026-02-01 18:30:00+00', '2026-02-01 18:30:00+00',
    '00000000-0000-4000-8000-000000009123',
    '00000000-0000-4000-8000-000000009011',
    '00000000-0000-4000-8000-000000009124'
  );

insert into public.stock_purchase_items (
  shop_id, purchase_id, product_id, base_unit, quantity_base_units,
  entry_unit_id, entry_unit_quantity, unit_cost_paise, line_total_paise
)
values
  (
    '00000000-0000-4000-8000-000000009001',
    '00000000-0000-4000-8000-000000009111',
    '00000000-0000-4000-8000-000000009041',
    'gram', 1000, '00000000-0000-4000-8000-000000009051',
    1, 5, 5000
  ),
  (
    '00000000-0000-4000-8000-000000009001',
    '00000000-0000-4000-8000-000000009112',
    '00000000-0000-4000-8000-000000009041',
    'gram', 1000, '00000000-0000-4000-8000-000000009051',
    1, 7, 7000
  );

select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000009011","role":"authenticated"}',
  true
);
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000009011', true);
set local role authenticated;

select extensions.is(
  public.create_shop_expense(
    '00000000-0000-4000-8000-000000009001',
    'Electricity bill',
    'utilities',
    300,
    '2026-02-01',
    'upi',
    'Monthly bill',
    '00000000-0000-4000-8000-000000009131'
  ) ->> 'idempotent',
  'false',
  'expense creation records the authenticated actor and succeeds'
);

select extensions.is(
  public.create_shop_expense(
    '00000000-0000-4000-8000-000000009001',
    'Electricity bill',
    'utilities',
    300,
    '2026-02-01',
    'upi',
    'Monthly bill',
    '00000000-0000-4000-8000-000000009131'
  ) ->> 'idempotent',
  'true',
  'expense retry does not duplicate the entry'
);

select public.create_shop_expense(
  '00000000-0000-4000-8000-000000009001',
  'Next day expense',
  'transport',
  900,
  '2026-02-02',
  'cash',
  null,
  '00000000-0000-4000-8000-000000009132'
);

select extensions.is(
  public.get_financial_report(
    '00000000-0000-4000-8000-000000009001', '2026-02-01', '2026-02-02'
  ) -> 'totals' ->> 'orderCount',
  '3',
  'order count includes start and excludes end boundary timestamps'
);

select extensions.is(
  public.get_financial_report(
    '00000000-0000-4000-8000-000000009001', '2026-02-01', '2026-02-02'
  ) -> 'totals' ->> 'salesRevenuePaise',
  '2000',
  'sales revenue counts orders collected inside the shop-local date range'
);

select extensions.is(
  public.get_financial_report(
    '00000000-0000-4000-8000-000000009001', '2026-02-01', '2026-02-02'
  ) -> 'totals' ->> 'cashCollectedPaise',
  '2000',
  'payments at the inclusive start are counted but exclusive-end payments are not'
);

select extensions.is(
  public.get_financial_report(
    '00000000-0000-4000-8000-000000009001', '2026-02-01', '2026-02-02'
  ) -> 'totals' ->> 'refundedPaise',
  '100',
  'refunds are reported by adjustment timestamp'
);

select extensions.is(
  public.get_financial_report(
    '00000000-0000-4000-8000-000000009001', '2026-02-01', '2026-02-02'
  ) -> 'totals' ->> 'stockPurchasesPaise',
  '5000',
  'only received stock purchases inside the shop-local date range are included'
);

select extensions.is(
  public.get_financial_report(
    '00000000-0000-4000-8000-000000009001', '2026-02-01', '2026-02-02'
  ) -> 'totals' ->> 'operatingExpensesPaise',
  '300',
  'expenses use inclusive-start and exclusive-end business dates'
);

select extensions.is(
  public.get_financial_report(
    '00000000-0000-4000-8000-000000009001', '2026-02-01', '2026-02-02'
  ) -> 'totals' ->> 'estimatedCogsPaise',
  '500',
  'estimated cost of goods sold uses only recorded received purchase costs before collection'
);

select extensions.is(
  public.get_financial_report(
    '00000000-0000-4000-8000-000000009001', '2026-02-01', '2026-02-02'
  ) -> 'totals' ->> 'estimatedGrossProfitPaise',
  '1400',
  'estimated gross profit subtracts refunds and estimated cost of goods sold'
);

select extensions.is(
  public.get_financial_report(
    '00000000-0000-4000-8000-000000009001', '2026-02-01', '2026-02-02'
  ) -> 'totals' ->> 'estimatedNetProfitPaise',
  '1100',
  'estimated net profit subtracts operating expenses from estimated gross profit'
);

select extensions.is(
  public.get_financial_report(
    '00000000-0000-4000-8000-000000009001', '2026-02-01', '2026-02-02'
  ) -> 'totals' ->> 'outstandingPaise',
  '1300',
  'outstanding balance is calculated as of the exclusive report end'
);

select extensions.is(
  public.get_financial_report(
    '00000000-0000-4000-8000-000000009001', '2026-02-01', '2026-02-02'
  ) -> 'totals' ->> 'costCoverage',
  'recorded',
  'report identifies recorded weighted-average cost coverage'
);

reset role;

insert into public.products (
  id, shop_id, name, base_unit, min_order_quantity_base,
  low_stock_threshold_base, is_available, stock_tracked
)
values (
  '00000000-0000-4000-8000-000000009042',
  '00000000-0000-4000-8000-000000009001',
  'Product without recorded cost', 'gram', 1, 100, true, true
);

insert into public.product_selling_units (
  id, shop_id, product_id, code, name, base_quantity_per_unit, price_paise
)
values (
  '00000000-0000-4000-8000-000000009052',
  '00000000-0000-4000-8000-000000009001',
  '00000000-0000-4000-8000-000000009042',
  'kg', 'Kilogram', 1000, 9000
);

insert into public.orders (
  id, shop_id, customer_id, order_number, status, reservation_status,
  pickup_date, pickup_start_time, pickup_end_time, total_paise, subtotal_paise,
  idempotency_key, created_at, updated_at
)
values (
  '00000000-0000-4000-8000-000000009064',
  '00000000-0000-4000-8000-000000009001',
  '00000000-0000-4000-8000-000000009031',
  'FR-4', 'collected', 'consumed', '2026-02-01', '10:00', '11:00',
  900, 900, '00000000-0000-4000-8000-000000009074',
  '2026-01-31 20:00:00+00', '2026-01-31 20:00:00+00'
);

insert into public.order_items (
  shop_id, order_id, product_id, selling_unit_id,
  product_name_snapshot, selling_unit_code_snapshot, selling_unit_name_snapshot,
  selling_unit_quantity, selling_unit_base_quantity, quantity_base_units, base_unit,
  unit_price_paise, line_total_paise
)
values (
  '00000000-0000-4000-8000-000000009001',
  '00000000-0000-4000-8000-000000009064',
  '00000000-0000-4000-8000-000000009042',
  '00000000-0000-4000-8000-000000009052',
  'Product without recorded cost', 'kg', 'Kilogram', 0.1, 1000, 100,
  'gram', 9000, 900
);

insert into public.order_events (
  shop_id, order_id, from_status, to_status, idempotency_key,
  request_payload, result_updated_at, created_at
)
values (
  '00000000-0000-4000-8000-000000009001',
  '00000000-0000-4000-8000-000000009064',
  'ready', 'collected', '00000000-0000-4000-8000-000000009083',
  '{}'::jsonb, '2026-01-31 20:00:00+00', '2026-01-31 20:00:00+00'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000009011","role":"authenticated"}',
  true
);
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000009011', true);
set local role authenticated;

select extensions.is(
  public.get_financial_report(
    '00000000-0000-4000-8000-000000009001', '2026-02-01', '2026-02-02'
  ) -> 'totals' ->> 'costCoverage',
  'incomplete',
  'missing purchase cost history is explicitly identified'
);

select extensions.ok(
  (public.get_financial_report(
    '00000000-0000-4000-8000-000000009001', '2026-02-01', '2026-02-02'
  ) -> 'totals' ->> 'estimatedCogsPaise') is null,
  'COGS is unavailable when any sold product lacks recorded purchase costs'
);

select extensions.ok(
  (public.get_financial_report(
    '00000000-0000-4000-8000-000000009001', '2026-02-01', '2026-02-02'
  ) -> 'totals' ->> 'estimatedGrossProfitPaise') is null,
  'profit is unavailable rather than fabricated when cost coverage is incomplete'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000009012","role":"authenticated"}',
  true
);
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000009012', true);

select extensions.throws_ok(
  $$
    select public.get_financial_report(
      '00000000-0000-4000-8000-000000009001', '2026-02-01', '2026-02-02'
    )
  $$,
  '42501',
  null,
  'users without shop finance permission cannot read reports'
);

select extensions.throws_ok(
  $$
    select public.create_shop_expense(
      '00000000-0000-4000-8000-000000009001',
      'Unauthorized expense',
      'utilities',
      100,
      '2026-02-01',
      'cash',
      null,
      '00000000-0000-4000-8000-000000009141'
    )
  $$,
  '42501',
  null,
  'users without shop finance permission cannot record expenses'
);

select extensions.throws_ok(
  $$
    insert into public.expenses (
      shop_id, title, category, amount_paise, incurred_at
    )
    values (
      '00000000-0000-4000-8000-000000009001',
      'Direct client write', 'other', 100, now()
    )
  $$,
  '42501',
  null,
  'expense rows cannot be inserted directly by an API client'
);

select extensions.throws_ok(
  $$
    select public.get_financial_report(
      '00000000-0000-4000-8000-000000009999', '2026-02-01', '2026-02-02'
    )
  $$,
  '42501',
  null,
  'a shop owner cannot read another shop report'
);

select * from extensions.finish();
rollback;
