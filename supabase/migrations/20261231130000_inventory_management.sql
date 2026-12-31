alter table public.products
  add column low_stock_threshold_base numeric(18, 6) not null default 1
    check (low_stock_threshold_base > 0);

update public.products
set low_stock_threshold_base = greatest(coalesce(min_order_quantity_base, 1) * 2, 1);

alter table public.stock_movements
  add column entry_unit_id uuid,
  add column entry_unit_quantity numeric(18, 6),
  add constraint stock_movements_entry_unit_values check (
    (entry_unit_id is null and entry_unit_quantity is null)
    or (entry_unit_id is not null and entry_unit_quantity > 0)
  ),
  add constraint stock_movements_entry_unit_fk
    foreign key (entry_unit_id, product_id, shop_id)
    references public.product_selling_units(id, product_id, shop_id) on delete restrict;

alter table public.stock_purchase_items
  add column entry_unit_id uuid,
  add column entry_unit_quantity numeric(18, 6),
  add constraint stock_purchase_items_entry_unit_values check (
    (entry_unit_id is null and entry_unit_quantity is null)
    or (entry_unit_id is not null and entry_unit_quantity > 0)
  ),
  add constraint stock_purchase_items_entry_unit_fk
    foreign key (entry_unit_id, product_id, shop_id)
    references public.product_selling_units(id, product_id, shop_id) on delete restrict;

alter table public.stock_movements
  drop constraint stock_movements_direction_matches_reason,
  add constraint stock_movements_direction_matches_reason check (
    (reason = 'purchase' and direction = 'in')
    or (reason = 'order_reservation' and direction = 'out')
    or (reason = 'order_release' and direction = 'in')
    or (reason = 'sale' and direction = 'out')
    or (reason = 'waste' and direction = 'out')
    or (reason = 'damage' and direction = 'out')
    or (reason = 'return' and direction = 'in')
    or reason in ('adjustment', 'correction')
  );

drop policy products_manager_insert on public.products;
drop policy products_manager_update on public.products;
drop policy products_manager_delete on public.products;
create policy products_inventory_select
  on public.products for select to authenticated
  using (
    public.is_shop_owner(shop_id)
    or public.has_shop_permission(shop_id, 'view_inventory')
    or public.has_shop_permission(shop_id, 'manage_inventory')
  );
create policy product_categories_inventory_select
  on public.product_categories for select to authenticated
  using (
    public.is_shop_owner(shop_id)
    or public.has_shop_permission(shop_id, 'view_inventory')
    or public.has_shop_permission(shop_id, 'manage_inventory')
  );
create policy products_owner_insert
  on public.products for insert to authenticated
  with check (public.is_shop_owner(shop_id));
create policy products_owner_update
  on public.products for update to authenticated
  using (public.is_shop_owner(shop_id))
  with check (public.is_shop_owner(shop_id));

drop policy product_selling_units_manager_insert on public.product_selling_units;
drop policy product_selling_units_manager_update on public.product_selling_units;
drop policy product_selling_units_manager_delete on public.product_selling_units;
create policy product_selling_units_inventory_select
  on public.product_selling_units for select to authenticated
  using (
    public.is_shop_owner(shop_id)
    or public.has_shop_permission(shop_id, 'view_inventory')
    or public.has_shop_permission(shop_id, 'manage_inventory')
  );
create policy product_selling_units_owner_insert
  on public.product_selling_units for insert to authenticated
  with check (public.is_shop_owner(shop_id));
create policy product_selling_units_owner_update
  on public.product_selling_units for update to authenticated
  using (public.is_shop_owner(shop_id))
  with check (public.is_shop_owner(shop_id));

revoke delete on public.products, public.product_selling_units
  from authenticated;

grant insert (
  shop_id, category_id, name, description, localized_content, image_url, base_unit,
  is_available, stock_tracked, min_order_quantity_base, max_order_quantity_base,
  low_stock_threshold_base
) on public.products to authenticated;
grant update (
  category_id, name, description, localized_content, image_url, is_available,
  stock_tracked, min_order_quantity_base, max_order_quantity_base,
  low_stock_threshold_base
) on public.products to authenticated;

grant insert (
  shop_id, product_id, code, name, localized_names, base_quantity_per_unit,
  price_paise, is_active
) on public.product_selling_units to authenticated;
grant update (
  name, localized_names, base_quantity_per_unit, price_paise, is_active
) on public.product_selling_units to authenticated;

create function public.reject_stock_movement_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Stock movement history is immutable.'
    using errcode = '55000';
  return null;
end;
$$;

create trigger stock_movements_immutable
before update or delete on public.stock_movements
for each row execute function public.reject_stock_movement_mutation();

create function public.record_inventory_movement(
  p_shop_id uuid,
  p_product_id uuid,
  p_selling_unit_id uuid,
  p_quantity numeric,
  p_direction public.stock_movement_direction,
  p_reason public.stock_movement_reason,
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
  v_product public.products%rowtype;
  v_unit public.product_selling_units%rowtype;
  v_balance public.inventory_balances%rowtype;
  v_existing public.stock_movements%rowtype;
  v_base_quantity numeric(18, 6);
  v_new_on_hand numeric(18, 6);
  v_movement_id uuid;
begin
  if v_actor_id is null then
    raise exception 'Sign-in is required to record inventory.'
      using errcode = '42501';
  end if;
  if not public.is_shop_owner(p_shop_id)
     and not public.has_shop_permission(p_shop_id, 'manage_inventory') then
    raise exception 'Inventory management permission is required.'
      using errcode = '42501';
  end if;
  if p_shop_id is null or p_product_id is null or p_selling_unit_id is null
     or p_idempotency_key is null or p_quantity is null or p_quantity <= 0
     or p_quantity > 999999999999.999999
     or p_quantity <> pg_catalog.trunc(p_quantity, 6) then
    raise exception 'A valid positive quantity with at most six decimal places and an idempotency key are required.'
      using errcode = '22023';
  end if;
  if p_reason is null or p_direction is null
     or p_reason not in ('adjustment', 'waste', 'damage', 'correction') then
    raise exception 'This operation requires an adjustment, waste, damage, or correction reason.'
      using errcode = '22023';
  end if;
  if p_reason in ('waste', 'damage') and p_direction <> 'out' then
    raise exception 'Waste and damage movements must reduce on-hand stock.'
      using errcode = '22023';
  end if;
  if p_note is not null and length(p_note) > 500 then
    raise exception 'Inventory notes cannot exceed 500 characters.'
      using errcode = '22023';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_shop_id::text || ':' || p_idempotency_key::text, 0)
  );

  select * into v_product
  from public.products
  where id = p_product_id and shop_id = p_shop_id
  for share;
  if not found or not v_product.stock_tracked then
    raise exception 'The selected product is not tracked in this shop.'
      using errcode = '22023';
  end if;

  select * into v_unit
  from public.product_selling_units
  where id = p_selling_unit_id
    and product_id = p_product_id
    and shop_id = p_shop_id
  for share;
  if not found then
    raise exception 'The selected stock unit does not belong to this product.'
      using errcode = '22023';
  end if;

  v_base_quantity := p_quantity * v_unit.base_quantity_per_unit;
  if v_base_quantity <= 0 or v_base_quantity > 999999999999.999999 then
    raise exception 'Converted stock quantity is outside the supported range.'
      using errcode = '22003';
  end if;

  select * into v_existing
  from public.stock_movements
  where shop_id = p_shop_id and idempotency_key = p_idempotency_key;
  if found then
    if v_existing.product_id is distinct from p_product_id
       or v_existing.entry_unit_id is distinct from p_selling_unit_id
       or v_existing.entry_unit_quantity is distinct from p_quantity
       or v_existing.direction <> p_direction
       or v_existing.reason <> p_reason
       or v_existing.note is distinct from nullif(btrim(p_note), '') then
      raise exception 'The idempotency key was already used for a different stock movement.'
        using errcode = '23505';
    end if;
    select * into v_balance
    from public.inventory_balances
    where shop_id = p_shop_id and product_id = p_product_id;
    if not found then
      raise exception 'The inventory balance for this retry is unavailable.'
        using errcode = '55000';
    end if;
    return pg_catalog.jsonb_build_object(
      'movementId', v_existing.id,
      'onHandQuantity', v_balance.on_hand_quantity,
      'reservedQuantity', v_balance.reserved_quantity,
      'availableToSell', v_balance.available_to_sell,
      'idempotent', true
    );
  end if;

  insert into public.inventory_balances (shop_id, product_id)
  values (p_shop_id, p_product_id)
  on conflict (shop_id, product_id) do nothing;
  select * into v_balance
  from public.inventory_balances
  where shop_id = p_shop_id and product_id = p_product_id
  for update;

  if p_direction = 'in' then
    v_new_on_hand := v_balance.on_hand_quantity + v_base_quantity;
  else
    v_new_on_hand := v_balance.on_hand_quantity - v_base_quantity;
    if v_new_on_hand < v_balance.reserved_quantity then
      raise exception 'The movement would reduce available stock below reserved stock.'
        using errcode = '23514';
    end if;
  end if;
  if v_new_on_hand < 0 or v_new_on_hand > 999999999999.999999 then
    raise exception 'The resulting on-hand quantity is outside the supported range.'
      using errcode = '23514';
  end if;

  update public.inventory_balances
  set on_hand_quantity = v_new_on_hand, updated_at = pg_catalog.now()
  where id = v_balance.id;

  insert into public.stock_movements (
    shop_id, product_id, base_unit, actor_id, direction, reason,
    quantity_base_units, entry_unit_id, entry_unit_quantity,
    idempotency_key, note
  )
  values (
    p_shop_id, p_product_id, v_product.base_unit, v_actor_id, p_direction, p_reason,
    v_base_quantity, p_selling_unit_id, p_quantity,
    p_idempotency_key, nullif(btrim(p_note), '')
  )
  returning id into v_movement_id;

  insert into public.audit_events (
    shop_id, actor_id, action, entity_table, entity_id, old_values, new_values, request_id
  )
  values (
    p_shop_id, v_actor_id, 'inventory_movement_created', 'stock_movements', v_movement_id,
    pg_catalog.jsonb_build_object(
      'onHandQuantity', v_balance.on_hand_quantity,
      'reservedQuantity', v_balance.reserved_quantity
    ),
    pg_catalog.jsonb_build_object(
      'onHandQuantity', v_new_on_hand,
      'reservedQuantity', v_balance.reserved_quantity,
      'direction', p_direction,
      'reason', p_reason,
      'quantityBaseUnits', v_base_quantity
    ),
    p_idempotency_key
  );

  return pg_catalog.jsonb_build_object(
    'movementId', v_movement_id,
    'onHandQuantity', v_new_on_hand,
    'reservedQuantity', v_balance.reserved_quantity,
    'availableToSell', v_new_on_hand - v_balance.reserved_quantity,
    'idempotent', false
  );
end;
$$;

create function public.receive_stock_purchase(
  p_shop_id uuid,
  p_supplier_name text,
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
  v_balance public.inventory_balances%rowtype;
  v_product_id uuid;
  v_unit_id uuid;
  v_quantity numeric(18, 6);
  v_quantity_input numeric;
  v_base_quantity numeric(18, 6);
  v_unit_cost_input numeric;
  v_unit_cost_paise bigint;
  v_line_total_paise bigint;
  v_total_paise bigint := 0;
  v_new_on_hand numeric(18, 6);
  v_purchase_id uuid;
  v_movement_id uuid;
  v_seen_items text[] := array[]::text[];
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
  if p_idempotency_key is null
     or p_items is null
     or pg_catalog.jsonb_typeof(p_items) <> 'array'
     or pg_catalog.jsonb_array_length(p_items) not between 1 and 50
     or (p_supplier_name is not null and length(p_supplier_name) > 120) then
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
    if v_purchase.supplier_name is distinct from nullif(btrim(p_supplier_name), '')
       or (select pg_catalog.count(*) from public.stock_purchase_items
           where purchase_id = v_purchase.id) <> pg_catalog.jsonb_array_length(p_items) then
      raise exception 'The idempotency key was already used for a different purchase.'
        using errcode = '23505';
    end if;
    for v_item in
      select item
      from pg_catalog.jsonb_array_elements(p_items) as purchase_line(item)
      order by item ->> 'product_id', item ->> 'selling_unit_id'
    loop
      if pg_catalog.jsonb_typeof(v_item) <> 'object'
         or (v_item - array['product_id', 'selling_unit_id', 'quantity', 'unit_cost_paise_per_base']) <> '{}'::jsonb
         or pg_catalog.jsonb_typeof(v_item -> 'product_id') is distinct from 'string'
         or pg_catalog.jsonb_typeof(v_item -> 'selling_unit_id') is distinct from 'string'
         or pg_catalog.jsonb_typeof(v_item -> 'quantity') is distinct from 'number'
         or pg_catalog.jsonb_typeof(v_item -> 'unit_cost_paise_per_base') is distinct from 'number' then
        raise exception 'Each purchase line must contain valid product, unit, quantity, and base-unit cost values.'
          using errcode = '22023';
      end if;
      v_product_id := (v_item ->> 'product_id')::uuid;
      v_unit_id := (v_item ->> 'selling_unit_id')::uuid;
      v_quantity_input := (v_item ->> 'quantity')::numeric;
      v_unit_cost_input := (v_item ->> 'unit_cost_paise_per_base')::numeric;
      if v_quantity_input <= 0
         or v_quantity_input > 999999999999.999999
         or v_quantity_input <> pg_catalog.trunc(v_quantity_input, 6)
         or v_unit_cost_input not between 0 and 9007199254740991
         or v_unit_cost_input <> pg_catalog.trunc(v_unit_cost_input) then
        raise exception 'Purchase quantities and costs must use supported precision and non-negative values.'
          using errcode = '22023';
      end if;
      v_quantity := v_quantity_input::numeric(18, 6);
      v_unit_cost_paise := v_unit_cost_input::bigint;
      if (v_product_id::text || ':' || v_unit_id::text) = any(v_seen_items) then
        raise exception 'The idempotency key was already used for a different purchase.'
          using errcode = '23505';
      end if;
      v_seen_items := pg_catalog.array_append(v_seen_items, v_product_id::text || ':' || v_unit_id::text);
      perform 1
      from public.stock_purchase_items
      where purchase_id = v_purchase.id
        and product_id = v_product_id
        and entry_unit_id = v_unit_id
        and entry_unit_quantity = v_quantity
        and unit_cost_paise = v_unit_cost_paise;
      if not found then
        raise exception 'The idempotency key was already used for a different purchase.'
          using errcode = '23505';
      end if;
    end loop;
    return pg_catalog.jsonb_build_object(
      'purchaseId', v_purchase.id,
      'totalPaise', v_purchase.total_paise,
      'idempotent', true
    );
  end if;

  insert into public.stock_purchases (
    shop_id, supplier_name, status, purchased_at, created_by, idempotency_key
  )
  values (
    p_shop_id, nullif(btrim(p_supplier_name), ''), 'received',
    pg_catalog.now(), v_actor_id, p_idempotency_key
  )
  returning id into v_purchase_id;

  for v_item in
    select item
    from pg_catalog.jsonb_array_elements(p_items) as purchase_line(item)
    order by item ->> 'product_id', item ->> 'selling_unit_id'
  loop
    if pg_catalog.jsonb_typeof(v_item) <> 'object'
       or (v_item - array['product_id', 'selling_unit_id', 'quantity', 'unit_cost_paise_per_base']) <> '{}'::jsonb
       or pg_catalog.jsonb_typeof(v_item -> 'product_id') is distinct from 'string'
       or pg_catalog.jsonb_typeof(v_item -> 'selling_unit_id') is distinct from 'string'
       or pg_catalog.jsonb_typeof(v_item -> 'quantity') is distinct from 'number'
       or pg_catalog.jsonb_typeof(v_item -> 'unit_cost_paise_per_base') is distinct from 'number' then
      raise exception 'Each purchase line must contain valid product, unit, quantity, and base-unit cost values.'
        using errcode = '22023';
    end if;
    v_product_id := (v_item ->> 'product_id')::uuid;
    v_unit_id := (v_item ->> 'selling_unit_id')::uuid;
    v_quantity_input := (v_item ->> 'quantity')::numeric;
    v_unit_cost_input := (v_item ->> 'unit_cost_paise_per_base')::numeric;
    if v_quantity_input <= 0
       or v_quantity_input > 999999999999.999999
       or v_quantity_input <> pg_catalog.trunc(v_quantity_input, 6)
       or v_unit_cost_input not between 0 and 9007199254740991
       or v_unit_cost_input <> pg_catalog.trunc(v_unit_cost_input) then
      raise exception 'Purchase quantities and costs must use supported precision and non-negative values.'
        using errcode = '22023';
    end if;
    v_quantity := v_quantity_input::numeric(18, 6);
    v_unit_cost_paise := v_unit_cost_input::bigint;
    if (v_product_id::text || ':' || v_unit_id::text) = any(v_seen_items) then
      raise exception 'A product and unit may appear only once in a purchase.'
        using errcode = '22023';
    end if;
    v_seen_items := pg_catalog.array_append(v_seen_items, v_product_id::text || ':' || v_unit_id::text);

    select * into v_product
    from public.products
    where id = v_product_id and shop_id = p_shop_id
    for share;
    if not found or not v_product.stock_tracked then
      raise exception 'A purchase product is not tracked in this shop.'
        using errcode = '22023';
    end if;
    select * into v_unit
    from public.product_selling_units
    where id = v_unit_id
      and product_id = v_product_id
      and shop_id = p_shop_id
    for share;
    if not found then
      raise exception 'A purchase unit does not belong to its product.'
        using errcode = '22023';
    end if;

    v_base_quantity := v_quantity * v_unit.base_quantity_per_unit;
    if v_base_quantity <= 0 or v_base_quantity > 999999999999.999999 then
      raise exception 'Converted purchase quantity is outside the supported range.'
        using errcode = '22003';
    end if;
    if v_unit_cost_paise > 0
       and v_base_quantity > 9007199254740991::numeric / v_unit_cost_paise then
      raise exception 'Purchase line total is outside the supported money range.'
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

    insert into public.inventory_balances (shop_id, product_id)
    values (p_shop_id, v_product_id)
    on conflict (shop_id, product_id) do nothing;
    select * into v_balance
    from public.inventory_balances
    where shop_id = p_shop_id and product_id = v_product_id
    for update;
    v_new_on_hand := v_balance.on_hand_quantity + v_base_quantity;
    if v_new_on_hand > 999999999999.999999 then
      raise exception 'Purchase would exceed the supported on-hand quantity.'
        using errcode = '23514';
    end if;
    update public.inventory_balances
    set on_hand_quantity = v_new_on_hand, updated_at = pg_catalog.now()
    where id = v_balance.id;

    insert into public.stock_movements (
      shop_id, product_id, base_unit, actor_id, direction, reason,
      quantity_base_units, source_purchase_id, entry_unit_id,
      entry_unit_quantity, idempotency_key
    )
    values (
      p_shop_id, v_product_id, v_product.base_unit, v_actor_id, 'in', 'purchase',
      v_base_quantity, v_purchase_id, v_unit_id,
      v_quantity, gen_random_uuid()
    )
    returning id into v_movement_id;

    insert into public.audit_events (
      shop_id, actor_id, action, entity_table, entity_id, old_values, new_values, request_id
    )
    values (
      p_shop_id, v_actor_id, 'inventory_purchase_received', 'stock_movements', v_movement_id,
      pg_catalog.jsonb_build_object(
        'onHandQuantity', v_balance.on_hand_quantity,
        'reservedQuantity', v_balance.reserved_quantity
      ),
      pg_catalog.jsonb_build_object(
        'onHandQuantity', v_new_on_hand,
        'reservedQuantity', v_balance.reserved_quantity,
        'direction', 'in',
        'reason', 'purchase',
        'quantityBaseUnits', v_base_quantity,
        'purchaseId', v_purchase_id
      ),
      p_idempotency_key
    );
  end loop;

  update public.stock_purchases
  set total_paise = v_total_paise, updated_at = pg_catalog.now()
  where id = v_purchase_id;

  return pg_catalog.jsonb_build_object(
    'purchaseId', v_purchase_id,
    'totalPaise', v_total_paise,
    'idempotent', false
  );
end;
$$;

create function public.get_inventory_movements(
  p_shop_id uuid,
  p_limit integer default 50
)
returns table (
  movement_id uuid,
  shop_id uuid,
  product_id uuid,
  base_unit public.product_base_unit,
  actor_id uuid,
  actor_name text,
  direction public.stock_movement_direction,
  reason public.stock_movement_reason,
  quantity_base_units numeric,
  entry_unit_id uuid,
  entry_unit_quantity numeric,
  source_purchase_id uuid,
  idempotency_key uuid,
  note text,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign-in is required to view inventory history.'
      using errcode = '42501';
  end if;
  if not public.is_shop_owner(p_shop_id)
     and not public.has_shop_permission(p_shop_id, 'view_inventory')
     and not public.has_shop_permission(p_shop_id, 'manage_inventory') then
    raise exception 'Inventory viewing permission is required.'
      using errcode = '42501';
  end if;

  return query
  select
    movement.id,
    movement.shop_id,
    movement.product_id,
    movement.base_unit,
    movement.actor_id,
    profile.full_name,
    movement.direction,
    movement.reason,
    movement.quantity_base_units,
    movement.entry_unit_id,
    movement.entry_unit_quantity,
    movement.source_purchase_id,
    movement.idempotency_key,
    movement.note,
    movement.created_at
  from public.stock_movements as movement
  left join public.user_profiles as profile on profile.id = movement.actor_id
  where movement.shop_id = p_shop_id
  order by movement.created_at desc
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
end;
$$;

revoke all on function public.reject_stock_movement_mutation()
  from public, anon, authenticated;
revoke all on function public.record_inventory_movement(
  uuid, uuid, uuid, numeric, public.stock_movement_direction,
  public.stock_movement_reason, text, uuid
) from public, anon, authenticated;
revoke all on function public.receive_stock_purchase(uuid, text, jsonb, uuid)
  from public, anon, authenticated;
revoke all on function public.get_inventory_movements(uuid, integer)
  from public, anon, authenticated;
grant execute on function public.record_inventory_movement(
  uuid, uuid, uuid, numeric, public.stock_movement_direction,
  public.stock_movement_reason, text, uuid
) to authenticated;
grant execute on function public.receive_stock_purchase(uuid, text, jsonb, uuid)
  to authenticated;
grant execute on function public.get_inventory_movements(uuid, integer)
  to authenticated;
