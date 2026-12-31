alter table public.stock_purchases
  add column invoice_reference text
    check (invoice_reference is null or length(invoice_reference) <= 120),
  add column note text
    check (note is null or length(note) <= 500),
  add column received_at timestamptz,
  add column receive_idempotency_key uuid;

update public.stock_purchases
set received_at = updated_at,
    receive_idempotency_key = idempotency_key
where status = 'received';

alter table public.stock_purchases
  add constraint stock_purchases_receive_idempotency_unique
    unique (shop_id, receive_idempotency_key),
  add constraint stock_purchases_received_metadata check (
    (status = 'received' and received_at is not null and receive_idempotency_key is not null)
    or (status <> 'received' and received_at is null and receive_idempotency_key is null)
  );

alter table public.expenses
  add column payment_method public.payment_method not null default 'other',
  add column receipt_path text,
  add column idempotency_key uuid,
  add constraint expenses_receipt_path_length
    check (receipt_path is null or length(receipt_path) <= 512),
  add constraint expenses_shop_idempotency_unique unique (shop_id, idempotency_key);

create index stock_purchases_shop_received_at_idx
  on public.stock_purchases (shop_id, received_at desc)
  where status = 'received';
create index stock_purchase_items_shop_product_cost_idx
  on public.stock_purchase_items (shop_id, product_id, purchase_id);
create index order_events_shop_collected_at_idx
  on public.order_events (shop_id, created_at)
  where to_status = 'collected';
create index payments_shop_paid_at_idx
  on public.payments (shop_id, paid_at)
  where status = 'completed';
create index expenses_shop_method_incurred_idx
  on public.expenses (shop_id, payment_method, incurred_at desc);

revoke insert, update, delete on public.expenses from authenticated;
revoke insert (shop_id, title, category, amount_paise, incurred_at, note),
  update (title, category, amount_paise, incurred_at, note),
  delete on public.expenses from authenticated;
drop policy expenses_manager_insert on public.expenses;
drop policy expenses_manager_update on public.expenses;
drop policy expenses_manager_delete on public.expenses;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'expense-receipts',
  'expense-receipts',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'application/pdf']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy expense_receipts_select
  on storage.objects for select to authenticated
  using (
    bucket_id = 'expense-receipts'
    and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|pdf)$'
    and exists (
      select 1
      from public.expenses as expense
      where expense.shop_id::text = pg_catalog.split_part(name, '/', 1)
        and expense.id::text = pg_catalog.split_part(name, '/', 2)
        and expense.receipt_path = name
        and (
          public.is_shop_owner(expense.shop_id)
          or public.has_shop_permission(expense.shop_id, 'view_finances')
          or public.has_shop_permission(expense.shop_id, 'manage_finances')
        )
    )
  );

create policy expense_receipts_insert
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'expense-receipts'
    and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|pdf)$'
    and exists (
      select 1
      from public.expenses as expense
      where expense.shop_id::text = pg_catalog.split_part(name, '/', 1)
        and expense.id::text = pg_catalog.split_part(name, '/', 2)
        and expense.receipt_path is null
        and (
          public.is_shop_owner(expense.shop_id)
          or public.has_shop_permission(expense.shop_id, 'manage_finances')
        )
    )
  );

create policy expense_receipts_delete_unattached
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'expense-receipts'
    and exists (
      select 1
      from public.shops as shop
      where shop.id::text = pg_catalog.split_part(name, '/', 1)
        and (
          public.is_shop_owner(shop.id)
          or public.has_shop_permission(shop.id, 'manage_finances')
        )
        and not exists (
          select 1 from public.expenses as expense
          where expense.shop_id = shop.id and expense.receipt_path = name
        )
    )
  );

create function public.create_stock_purchase(
  p_shop_id uuid,
  p_supplier_name text,
  p_purchased_on date,
  p_invoice_reference text,
  p_note text,
  p_items jsonb,
  p_idempotency_key uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_actor_id uuid := auth.uid();
  v_purchase public.stock_purchases%rowtype;
  v_item jsonb;
  v_product public.products%rowtype;
  v_unit public.product_selling_units%rowtype;
  v_product_id uuid;
  v_unit_id uuid;
  v_quantity_input numeric;
  v_quantity numeric(18, 6);
  v_unit_cost_input numeric;
  v_unit_cost_paise bigint;
  v_base_quantity numeric(18, 6);
  v_line_total_paise bigint;
  v_total_paise bigint := 0;
  v_purchase_id uuid;
  v_seen_items text[] := array[]::text[];
begin
  if v_actor_id is null then
    raise exception 'Sign-in is required to create a stock purchase.'
      using errcode = '42501';
  end if;
  if not public.is_shop_owner(p_shop_id)
     and not public.has_shop_permission(p_shop_id, 'manage_inventory') then
    raise exception 'Inventory management permission is required.'
      using errcode = '42501';
  end if;
  if p_shop_id is null or p_purchased_on is null or p_idempotency_key is null
     or p_items is null or pg_catalog.jsonb_typeof(p_items) <> 'array'
     or pg_catalog.jsonb_array_length(p_items) not between 1 and 50
     or (p_supplier_name is not null and length(p_supplier_name) > 120)
     or (p_invoice_reference is not null and length(p_invoice_reference) > 120)
     or (p_note is not null and length(p_note) > 500) then
    raise exception 'Purchase details are invalid.'
      using errcode = '22023';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_shop_id::text || ':' || p_idempotency_key::text, 0)
  );
  select * into v_purchase
  from public.stock_purchases
  where shop_id = p_shop_id and idempotency_key = p_idempotency_key;
  if found then
    if v_purchase.supplier_name is distinct from nullif(pg_catalog.btrim(p_supplier_name), '')
       or v_purchase.invoice_reference is distinct from nullif(pg_catalog.btrim(p_invoice_reference), '')
       or v_purchase.note is distinct from nullif(pg_catalog.btrim(p_note), '')
       or (v_purchase.purchased_at at time zone 'Asia/Kolkata')::date <> p_purchased_on
       or (select pg_catalog.count(*) from public.stock_purchase_items
           where purchase_id = v_purchase.id) <> pg_catalog.jsonb_array_length(p_items) then
      raise exception 'The idempotency key was already used for a different purchase.'
        using errcode = '23505';
    end if;
    for v_item in select item from pg_catalog.jsonb_array_elements(p_items) as lines(item) loop
      v_product_id := (v_item ->> 'product_id')::uuid;
      v_unit_id := (v_item ->> 'selling_unit_id')::uuid;
      v_quantity_input := (v_item ->> 'quantity')::numeric;
      v_unit_cost_input := (v_item ->> 'unit_cost_paise_per_base')::numeric;
      select * into v_unit
      from public.product_selling_units
      where id = v_unit_id and product_id = v_product_id and shop_id = p_shop_id;
      if not found then
        raise exception 'Purchase unit does not belong to its product.'
          using errcode = '22023';
      end if;
      v_quantity := v_quantity_input::numeric(18, 6);
      v_base_quantity := v_quantity * v_unit.base_quantity_per_unit;
      v_unit_cost_paise := v_unit_cost_input::bigint;
      perform 1
      from public.stock_purchase_items
      where purchase_id = v_purchase.id
        and product_id = v_product_id
        and entry_unit_id = v_unit_id
        and entry_unit_quantity = v_quantity
        and unit_cost_paise = v_unit_cost_paise
        and quantity_base_units = v_base_quantity;
      if not found or (v_product_id::text || ':' || v_unit_id::text) = any(v_seen_items) then
        raise exception 'The idempotency key was already used for a different purchase.'
          using errcode = '23505';
      end if;
      v_seen_items := pg_catalog.array_append(v_seen_items, v_product_id::text || ':' || v_unit_id::text);
    end loop;
    return pg_catalog.jsonb_build_object(
      'purchaseId', v_purchase.id,
      'totalPaise', v_purchase.total_paise,
      'status', v_purchase.status,
      'idempotent', true
    );
  end if;

  insert into public.stock_purchases (
    shop_id, supplier_name, invoice_reference, note, status, purchased_at,
    created_by, idempotency_key
  )
  values (
    p_shop_id, nullif(pg_catalog.btrim(p_supplier_name), ''),
    nullif(pg_catalog.btrim(p_invoice_reference), ''),
    nullif(pg_catalog.btrim(p_note), ''), 'draft',
    p_purchased_on::timestamp at time zone 'Asia/Kolkata',
    v_actor_id, p_idempotency_key
  )
  returning id into v_purchase_id;

  for v_item in
    select item from pg_catalog.jsonb_array_elements(p_items) as lines(item)
    order by item ->> 'product_id', item ->> 'selling_unit_id'
  loop
    if pg_catalog.jsonb_typeof(v_item) <> 'object'
       or (v_item - array['product_id', 'selling_unit_id', 'quantity', 'unit_cost_paise_per_base']) <> '{}'::jsonb
       or pg_catalog.jsonb_typeof(v_item -> 'product_id') is distinct from 'string'
       or pg_catalog.jsonb_typeof(v_item -> 'selling_unit_id') is distinct from 'string'
       or pg_catalog.jsonb_typeof(v_item -> 'quantity') is distinct from 'number'
       or pg_catalog.jsonb_typeof(v_item -> 'unit_cost_paise_per_base') is distinct from 'number' then
      raise exception 'Each purchase line must contain product, unit, quantity, and base-unit cost.'
        using errcode = '22023';
    end if;
    v_product_id := (v_item ->> 'product_id')::uuid;
    v_unit_id := (v_item ->> 'selling_unit_id')::uuid;
    v_quantity_input := (v_item ->> 'quantity')::numeric;
    v_unit_cost_input := (v_item ->> 'unit_cost_paise_per_base')::numeric;
    if v_quantity_input <= 0 or v_quantity_input > 999999999999.999999
       or v_quantity_input <> pg_catalog.trunc(v_quantity_input, 6)
       or v_unit_cost_input not between 0 and 9007199254740991
       or v_unit_cost_input <> pg_catalog.trunc(v_unit_cost_input)
       or (v_product_id::text || ':' || v_unit_id::text) = any(v_seen_items) then
      raise exception 'Purchase quantities, costs, or product units are invalid.'
        using errcode = '22023';
    end if;
    v_seen_items := pg_catalog.array_append(v_seen_items, v_product_id::text || ':' || v_unit_id::text);
    v_quantity := v_quantity_input::numeric(18, 6);
    v_unit_cost_paise := v_unit_cost_input::bigint;

    select * into v_product
    from public.products
    where id = v_product_id and shop_id = p_shop_id and stock_tracked
    for share;
    if not found then
      raise exception 'A purchase product is not tracked in this shop.'
        using errcode = '22023';
    end if;
    select * into v_unit
    from public.product_selling_units
    where id = v_unit_id and product_id = v_product_id and shop_id = p_shop_id
    for share;
    if not found then
      raise exception 'A purchase unit does not belong to its product.'
        using errcode = '22023';
    end if;
    v_base_quantity := v_quantity * v_unit.base_quantity_per_unit;
    if v_base_quantity <= 0 or v_base_quantity > 999999999999.999999
       or (v_unit_cost_paise > 0
           and v_base_quantity > 9007199254740991::numeric / v_unit_cost_paise) then
      raise exception 'Converted purchase quantity or line total is outside the supported range.'
        using errcode = '22003';
    end if;
    v_line_total_paise := pg_catalog.round(v_unit_cost_paise * v_base_quantity)::bigint;
    if v_total_paise > 9007199254740991 - v_line_total_paise then
      raise exception 'Purchase total is outside the supported money range.'
        using errcode = '22003';
    end if;
    v_total_paise := v_total_paise + v_line_total_paise;
    insert into public.stock_purchase_items (
      shop_id, purchase_id, product_id, base_unit, quantity_base_units,
      entry_unit_id, entry_unit_quantity, unit_cost_paise, line_total_paise
    )
    values (
      p_shop_id, v_purchase_id, v_product_id, v_product.base_unit, v_base_quantity,
      v_unit_id, v_quantity, v_unit_cost_paise, v_line_total_paise
    );
  end loop;

  update public.stock_purchases
  set total_paise = v_total_paise
  where id = v_purchase_id;
  insert into public.audit_events (
    shop_id, actor_id, action, entity_table, entity_id, new_values, request_id
  )
  values (
    p_shop_id, v_actor_id, 'stock_purchase_created', 'stock_purchases', v_purchase_id,
    pg_catalog.jsonb_build_object(
      'status', 'draft', 'totalPaise', v_total_paise,
      'purchasedOn', p_purchased_on, 'itemCount', pg_catalog.jsonb_array_length(p_items)
    ),
    p_idempotency_key
  );
  return pg_catalog.jsonb_build_object(
    'purchaseId', v_purchase_id, 'totalPaise', v_total_paise,
    'status', 'draft', 'idempotent', false
  );
end;
$$;

drop function public.receive_stock_purchase(uuid, text, jsonb, uuid);

create function public.receive_stock_purchase(
  p_shop_id uuid,
  p_purchase_id uuid,
  p_idempotency_key uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_actor_id uuid := auth.uid();
  v_purchase public.stock_purchases%rowtype;
  v_product_id uuid;
  v_item_id uuid;
  v_product public.products%rowtype;
  v_balance public.inventory_balances%rowtype;
  v_quantity numeric(18, 6);
  v_new_on_hand numeric(18, 6);
  v_movement_id uuid;
begin
  if v_actor_id is null then
    raise exception 'Sign-in is required to receive stock.'
      using errcode = '42501';
  end if;
  if not public.is_shop_owner(p_shop_id)
     and not public.has_shop_permission(p_shop_id, 'manage_inventory') then
    raise exception 'Inventory management permission is required.'
      using errcode = '42501';
  end if;
  if p_shop_id is null or p_purchase_id is null or p_idempotency_key is null then
    raise exception 'Shop, purchase, and idempotency key are required.'
      using errcode = '22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_shop_id::text || ':' || p_idempotency_key::text, 0)
  );
  select * into v_purchase
  from public.stock_purchases
  where id = p_purchase_id and shop_id = p_shop_id
  for update;
  if not found then
    raise exception 'Purchase was not found in this shop.'
      using errcode = 'P0002';
  end if;
  if v_purchase.status = 'received' then
    if v_purchase.receive_idempotency_key is distinct from p_idempotency_key then
      raise exception 'This purchase has already been received.'
        using errcode = '23505';
    end if;
    return pg_catalog.jsonb_build_object(
      'purchaseId', v_purchase.id, 'totalPaise', v_purchase.total_paise,
      'status', 'received', 'idempotent', true
    );
  end if;
  if v_purchase.status <> 'draft' then
    raise exception 'Only a draft purchase can be received.'
      using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.stock_purchase_items where purchase_id = p_purchase_id
  ) then
    raise exception 'Purchase has no items to receive.'
      using errcode = '22023';
  end if;

  for v_product_id in
    select distinct product_id
    from public.stock_purchase_items
    where purchase_id = p_purchase_id
    order by product_id
  loop
    select * into v_product
    from public.products
    where id = v_product_id and shop_id = p_shop_id and stock_tracked
    for share;
    if not found then
      raise exception 'A purchase product is no longer tracked in this shop.'
        using errcode = '22023';
    end if;
    insert into public.inventory_balances (shop_id, product_id)
    values (p_shop_id, v_product_id)
    on conflict (shop_id, product_id) do nothing;
    select * into v_balance
    from public.inventory_balances
    where shop_id = p_shop_id and product_id = v_product_id
    for update;
    select pg_catalog.sum(quantity_base_units) into v_quantity
    from public.stock_purchase_items
    where purchase_id = p_purchase_id and product_id = v_product_id;
    v_new_on_hand := v_balance.on_hand_quantity + v_quantity;
    if v_new_on_hand > 999999999999.999999 then
      raise exception 'Purchase would exceed the supported on-hand quantity.'
        using errcode = '23514';
    end if;
    update public.inventory_balances
    set on_hand_quantity = v_new_on_hand, updated_at = pg_catalog.now()
    where id = v_balance.id;
  end loop;

  for v_item_id in
    select id from public.stock_purchase_items
    where purchase_id = p_purchase_id
    order by product_id, id
  loop
    insert into public.stock_movements (
      shop_id, product_id, base_unit, actor_id, direction, reason,
      quantity_base_units, source_purchase_id, entry_unit_id,
      entry_unit_quantity, idempotency_key
    )
    select
      item.shop_id, item.product_id, item.base_unit, v_actor_id, 'in', 'purchase',
      item.quantity_base_units, p_purchase_id, item.entry_unit_id,
      item.entry_unit_quantity, gen_random_uuid()
    from public.stock_purchase_items as item
    where item.id = v_item_id
    returning id into v_movement_id;
  end loop;

  update public.stock_purchases
  set status = 'received',
      received_at = pg_catalog.now(),
      receive_idempotency_key = p_idempotency_key
  where id = p_purchase_id;
  insert into public.audit_events (
    shop_id, actor_id, action, entity_table, entity_id, new_values, request_id
  )
  values (
    p_shop_id, v_actor_id, 'stock_purchase_received', 'stock_purchases', p_purchase_id,
    pg_catalog.jsonb_build_object(
      'status', 'received', 'totalPaise', v_purchase.total_paise,
      'itemCount', (select pg_catalog.count(*) from public.stock_purchase_items
                    where purchase_id = p_purchase_id)
    ),
    p_idempotency_key
  );
  return pg_catalog.jsonb_build_object(
    'purchaseId', p_purchase_id, 'totalPaise', v_purchase.total_paise,
    'status', 'received', 'idempotent', false
  );
end;
$$;

create function public.cancel_stock_purchase(
  p_shop_id uuid,
  p_purchase_id uuid,
  p_idempotency_key uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_actor_id uuid := auth.uid();
  v_purchase public.stock_purchases%rowtype;
begin
  if v_actor_id is null or (
    not public.is_shop_owner(p_shop_id)
    and not public.has_shop_permission(p_shop_id, 'manage_inventory')
  ) then
    raise exception 'Inventory management permission is required.'
      using errcode = '42501';
  end if;
  select * into v_purchase
  from public.stock_purchases
  where id = p_purchase_id and shop_id = p_shop_id
  for update;
  if not found then
    raise exception 'Purchase was not found in this shop.'
      using errcode = 'P0002';
  end if;
  if v_purchase.status = 'cancelled' then
    return pg_catalog.jsonb_build_object(
      'purchaseId', v_purchase.id, 'status', 'cancelled', 'idempotent', true
    );
  end if;
  if v_purchase.status <> 'draft' or p_idempotency_key is null then
    raise exception 'Only a draft purchase can be cancelled.'
      using errcode = '22023';
  end if;
  update public.stock_purchases set status = 'cancelled'
  where id = p_purchase_id;
  insert into public.audit_events (
    shop_id, actor_id, action, entity_table, entity_id, new_values, request_id
  )
  values (
    p_shop_id, v_actor_id, 'stock_purchase_cancelled', 'stock_purchases', p_purchase_id,
    pg_catalog.jsonb_build_object('status', 'cancelled'), p_idempotency_key
  );
  return pg_catalog.jsonb_build_object(
    'purchaseId', p_purchase_id, 'status', 'cancelled', 'idempotent', false
  );
end;
$$;

create function public.create_shop_expense(
  p_shop_id uuid,
  p_title text,
  p_category public.expense_category,
  p_amount_paise bigint,
  p_incurred_on date,
  p_payment_method public.payment_method,
  p_note text,
  p_idempotency_key uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_actor_id uuid := auth.uid();
  v_expense public.expenses%rowtype;
begin
  if v_actor_id is null then
    raise exception 'Sign-in is required to record an expense.'
      using errcode = '42501';
  end if;
  if not public.is_shop_owner(p_shop_id)
     and not public.has_shop_permission(p_shop_id, 'manage_finances') then
    raise exception 'Financial management permission is required.'
      using errcode = '42501';
  end if;
  if p_title is null or length(pg_catalog.btrim(p_title)) not between 1 and 120
     or p_category is null or p_amount_paise not between 1 and 9007199254740991
     or p_incurred_on is null or p_payment_method is null
     or p_idempotency_key is null
     or (p_note is not null and length(p_note) > 500) then
    raise exception 'Expense details are invalid.'
      using errcode = '22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_shop_id::text || ':' || p_idempotency_key::text, 0)
  );
  select * into v_expense
  from public.expenses
  where shop_id = p_shop_id and idempotency_key = p_idempotency_key;
  if found then
    if v_expense.title is distinct from pg_catalog.btrim(p_title)
       or v_expense.category is distinct from p_category
       or v_expense.amount_paise is distinct from p_amount_paise
       or (v_expense.incurred_at at time zone 'Asia/Kolkata')::date <> p_incurred_on
       or v_expense.payment_method is distinct from p_payment_method
       or v_expense.note is distinct from nullif(pg_catalog.btrim(p_note), '') then
      raise exception 'The idempotency key was already used for a different expense.'
        using errcode = '23505';
    end if;
    return pg_catalog.jsonb_build_object(
      'expenseId', v_expense.id, 'incurredAt', v_expense.incurred_at,
      'idempotent', true
    );
  end if;
  insert into public.expenses (
    shop_id, title, category, amount_paise, incurred_at, payment_method,
    note, created_by, idempotency_key
  )
  values (
    p_shop_id, pg_catalog.btrim(p_title), p_category, p_amount_paise,
    p_incurred_on::timestamp at time zone 'Asia/Kolkata', p_payment_method,
    nullif(pg_catalog.btrim(p_note), ''), v_actor_id, p_idempotency_key
  )
  returning * into v_expense;
  insert into public.audit_events (
    shop_id, actor_id, action, entity_table, entity_id, new_values, request_id
  )
  values (
    p_shop_id, v_actor_id, 'expense_recorded', 'expenses', v_expense.id,
    pg_catalog.jsonb_build_object(
      'category', p_category, 'amountPaise', p_amount_paise,
      'incurredOn', p_incurred_on, 'paymentMethod', p_payment_method
    ),
    p_idempotency_key
  );
  return pg_catalog.jsonb_build_object(
    'expenseId', v_expense.id, 'incurredAt', v_expense.incurred_at,
    'idempotent', false
  );
end;
$$;

create function public.attach_expense_receipt(
  p_shop_id uuid,
  p_expense_id uuid,
  p_receipt_path text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_actor_id uuid := auth.uid();
  v_expense public.expenses%rowtype;
begin
  if v_actor_id is null or (
    not public.is_shop_owner(p_shop_id)
    and not public.has_shop_permission(p_shop_id, 'manage_finances')
  ) then
    raise exception 'Financial management permission is required.'
      using errcode = '42501';
  end if;
  if p_receipt_path is null
     or p_receipt_path !~ ('^' || p_shop_id::text || '/' || p_expense_id::text
       || '/[0-9a-f-]{36}\.(jpg|png|pdf)$') then
    raise exception 'Receipt path is invalid for this expense.'
      using errcode = '22023';
  end if;
  select * into v_expense
  from public.expenses
  where id = p_expense_id and shop_id = p_shop_id
  for update;
  if not found then
    raise exception 'Expense was not found in this shop.'
      using errcode = 'P0002';
  end if;
  if v_expense.receipt_path = p_receipt_path then
    return pg_catalog.jsonb_build_object('expenseId', p_expense_id, 'idempotent', true);
  end if;
  if v_expense.receipt_path is not null or not exists (
    select 1 from storage.objects
    where bucket_id = 'expense-receipts' and name = p_receipt_path
  ) then
    raise exception 'Receipt is already attached or the uploaded file was not found.'
      using errcode = '22023';
  end if;
  update public.expenses set receipt_path = p_receipt_path
  where id = p_expense_id and shop_id = p_shop_id;
  insert into public.audit_events (
    shop_id, actor_id, action, entity_table, entity_id, new_values
  )
  values (
    p_shop_id, v_actor_id, 'expense_receipt_attached', 'expenses', p_expense_id,
    pg_catalog.jsonb_build_object('receiptPath', p_receipt_path)
  );
  return pg_catalog.jsonb_build_object('expenseId', p_expense_id, 'idempotent', false);
end;
$$;

create function public.get_financial_report(
  p_shop_id uuid,
  p_start_date date,
  p_end_date_exclusive date
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_start_at timestamptz;
  v_end_at timestamptz;
  v_result jsonb;
begin
  if auth.uid() is null then
    raise exception 'Sign-in is required to view financial reports.'
      using errcode = '42501';
  end if;
  if not public.is_shop_owner(p_shop_id)
     and not public.has_shop_permission(p_shop_id, 'view_finances')
     and not public.has_shop_permission(p_shop_id, 'manage_finances') then
    raise exception 'Financial report permission is required.'
      using errcode = '42501';
  end if;
  if p_shop_id is null or p_start_date is null or p_end_date_exclusive is null
     or p_start_date >= p_end_date_exclusive
     or p_end_date_exclusive - p_start_date > 367 then
    raise exception 'Report range must be a positive interval of at most 367 days.'
      using errcode = '22023';
  end if;
  v_start_at := p_start_date::timestamp at time zone 'Asia/Kolkata';
  v_end_at := p_end_date_exclusive::timestamp at time zone 'Asia/Kolkata';

  with collected_orders as (
    select distinct on (event.order_id)
      event.order_id, event.created_at as collected_at, order_row.total_paise
    from public.order_events as event
    join public.orders as order_row
      on order_row.id = event.order_id and order_row.shop_id = event.shop_id
    where event.shop_id = p_shop_id
      and event.to_status = 'collected'
      and event.created_at >= v_start_at and event.created_at < v_end_at
    order by event.order_id, event.created_at
  ),
  collected_items as (
    select
      collected.order_id,
      collected.collected_at,
      item.product_id,
      item.product_name_snapshot as product_name,
      item.base_unit,
      sum(item.quantity_base_units) as quantity_base_units,
      sum(item.line_total_paise)::numeric as sales_paise,
      cost.weighted_cost_paise
    from collected_orders as collected
    join public.order_items as item
      on item.order_id = collected.order_id and item.shop_id = p_shop_id
    left join lateral (
      select
        sum(purchase_item.line_total_paise)::numeric
          / nullif(sum(purchase_item.quantity_base_units), 0) as weighted_cost_paise
      from public.stock_purchase_items as purchase_item
      join public.stock_purchases as purchase
        on purchase.id = purchase_item.purchase_id
       and purchase.shop_id = purchase_item.shop_id
      where purchase_item.shop_id = p_shop_id
        and purchase_item.product_id = item.product_id
        and purchase.status = 'received'
        and purchase.received_at <= collected.collected_at
    ) as cost on true
    group by
      collected.order_id, collected.collected_at, item.product_id,
      item.product_name_snapshot, item.base_unit, cost.weighted_cost_paise
  ),
  product_totals as (
    select
      product_id, product_name, base_unit,
      sum(quantity_base_units)::numeric as quantity_base_units,
      sum(sales_paise)::numeric as sales_paise,
      case when bool_and(weighted_cost_paise is not null)
        then sum(pg_catalog.round(weighted_cost_paise * quantity_base_units))
        else null end as estimated_cogs_paise
    from collected_items
    group by product_id, product_name, base_unit
  ),
  outstanding as (
    select coalesce(sum(greatest(
      order_row.total_paise::numeric
      - coalesce((
        select sum(payment.amount_paise)::numeric
        from public.payments as payment
        where payment.shop_id = p_shop_id
          and payment.order_id = order_row.id
          and payment.status = 'completed'
          and payment.paid_at < v_end_at
      ), 0)
      - coalesce((
        select sum(case adjustment.direction
            when 'credit' then adjustment.amount_paise
            else -adjustment.amount_paise end)::numeric
        from public.payment_adjustments as adjustment
        where adjustment.shop_id = p_shop_id
          and adjustment.order_id = order_row.id
          and adjustment.created_at < v_end_at
      ), 0),
      0
    )), 0)::numeric as amount_paise
    from public.orders as order_row
    where order_row.shop_id = p_shop_id
      and order_row.created_at < v_end_at
      and order_row.status not in ('cancelled', 'rejected')
  ),
  totals as (
    select
      (select count(*) from public.orders as order_row
       where order_row.shop_id = p_shop_id
         and order_row.created_at >= v_start_at and order_row.created_at < v_end_at) as order_count,
      coalesce((select sum(total_paise)::numeric from collected_orders), 0) as sales_revenue_paise,
      coalesce((select sum(payment.amount_paise)::numeric
        from public.payments as payment
        where payment.shop_id = p_shop_id and payment.status = 'completed'
          and payment.paid_at >= v_start_at and payment.paid_at < v_end_at), 0) as cash_collected_paise,
      coalesce((select sum(payment.amount_paise)::numeric from public.payments as payment
        where payment.shop_id = p_shop_id and payment.status = 'completed'
          and payment.method = 'cash' and payment.paid_at >= v_start_at and payment.paid_at < v_end_at), 0) as cash_paise,
      coalesce((select sum(payment.amount_paise)::numeric from public.payments as payment
        where payment.shop_id = p_shop_id and payment.status = 'completed'
          and payment.method = 'upi' and payment.paid_at >= v_start_at and payment.paid_at < v_end_at), 0) as upi_paise,
      coalesce((select sum(payment.amount_paise)::numeric from public.payments as payment
        where payment.shop_id = p_shop_id and payment.status = 'completed'
          and payment.method = 'other' and payment.paid_at >= v_start_at and payment.paid_at < v_end_at), 0) as other_paise,
      coalesce((select sum(adjustment.amount_paise)::numeric
        from public.payment_adjustments as adjustment
        where adjustment.shop_id = p_shop_id and adjustment.adjustment_type = 'refund'
          and adjustment.direction = 'debit'
          and adjustment.created_at >= v_start_at and adjustment.created_at < v_end_at), 0) as refunded_paise,
      coalesce((select sum(purchase.total_paise)::numeric
        from public.stock_purchases as purchase
        where purchase.shop_id = p_shop_id and purchase.status = 'received'
          and purchase.purchased_at >= v_start_at and purchase.purchased_at < v_end_at), 0) as purchases_paise,
      coalesce((select sum(expense.amount_paise)::numeric
        from public.expenses as expense
        where expense.shop_id = p_shop_id
          and expense.incurred_at >= v_start_at and expense.incurred_at < v_end_at), 0) as expenses_paise,
      (select amount_paise from outstanding) as outstanding_paise
  ),
  totals_checked as (
    select *,
      (select count(*) from product_totals where estimated_cogs_paise is null) as missing_cost_count,
      (select count(*) from product_totals) as sold_product_count,
      (select coalesce(sum(estimated_cogs_paise), 0) from product_totals) as cogs_paise
    from totals
  )
  select pg_catalog.jsonb_build_object(
    'filters', pg_catalog.jsonb_build_object(
      'startDate', p_start_date,
      'endDateExclusive', p_end_date_exclusive
    ),
    'generatedAt', pg_catalog.now(),
    'timezone', 'Asia/Kolkata',
    'totals', pg_catalog.jsonb_build_object(
      'orderCount', order_count,
      'salesRevenuePaise', sales_revenue_paise,
      'cashCollectedPaise', cash_collected_paise,
      'cashPaise', cash_paise,
      'upiPaise', upi_paise,
      'otherPaise', other_paise,
      'refundedPaise', refunded_paise,
      'netSalesPaise', sales_revenue_paise - refunded_paise,
      'outstandingPaise', outstanding_paise,
      'stockPurchasesPaise', purchases_paise,
      'operatingExpensesPaise', expenses_paise,
      'estimatedCogsPaise', case when missing_cost_count = 0 then cogs_paise else null end,
      'estimatedGrossProfitPaise', case when missing_cost_count = 0
        then sales_revenue_paise - refunded_paise - cogs_paise else null end,
      'estimatedNetProfitPaise', case when missing_cost_count = 0
        then sales_revenue_paise - refunded_paise - cogs_paise - expenses_paise else null end,
      'costCoverage', case when missing_cost_count = 0 then 'recorded' else 'incomplete' end,
      'profitMethod', 'weighted_average_received_purchase_cost_estimate'
    ),
    'products', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'productId', product_id,
        'productName', product_name,
        'baseUnit', base_unit,
        'quantityBaseUnits', quantity_base_units,
        'salesPaise', sales_paise,
        'estimatedCogsPaise', estimated_cogs_paise
      ) order by sales_paise desc, product_name)
      from product_totals
    ), '[]'::jsonb)
  )
  into v_result
  from totals_checked;

  if exists (
    select 1
    from pg_catalog.jsonb_each_text(v_result -> 'totals') as entry(key, value)
    where entry.key not in ('costCoverage', 'profitMethod')
      and case
        when entry.value ~ '^-?[0-9]+$'
          then pg_catalog.abs(entry.value::numeric) > 9007199254740991
        else false
      end
  ) then
    raise exception 'Report total exceeds the supported integer-paise range.'
      using errcode = '22003';
  end if;
  return v_result;
end;
$$;

revoke all on function public.create_stock_purchase(uuid, text, date, text, text, jsonb, uuid)
  from public, anon, authenticated;
revoke all on function public.receive_stock_purchase(uuid, uuid, uuid)
  from public, anon, authenticated;
revoke all on function public.cancel_stock_purchase(uuid, uuid, uuid)
  from public, anon, authenticated;
revoke all on function public.create_shop_expense(
  uuid, text, public.expense_category, bigint, date, public.payment_method, text, uuid
) from public, anon, authenticated;
revoke all on function public.attach_expense_receipt(uuid, uuid, text)
  from public, anon, authenticated;
revoke all on function public.get_financial_report(uuid, date, date)
  from public, anon, authenticated;
grant execute on function public.create_stock_purchase(uuid, text, date, text, text, jsonb, uuid)
  to authenticated;
grant execute on function public.receive_stock_purchase(uuid, uuid, uuid)
  to authenticated;
grant execute on function public.cancel_stock_purchase(uuid, uuid, uuid)
  to authenticated;
grant execute on function public.create_shop_expense(
  uuid, text, public.expense_category, bigint, date, public.payment_method, text, uuid
) to authenticated;
grant execute on function public.attach_expense_receipt(uuid, uuid, text)
  to authenticated;
grant execute on function public.get_financial_report(uuid, date, date)
  to authenticated;
