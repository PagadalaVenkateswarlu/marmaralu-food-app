create table public.order_events (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null,
  order_id uuid not null,
  actor_id uuid references public.user_profiles(id) on delete set null,
  from_status public.order_status not null,
  to_status public.order_status not null,
  reason text,
  idempotency_key uuid not null,
  request_payload jsonb not null check (pg_catalog.jsonb_typeof(request_payload) = 'object'),
  result_updated_at timestamptz not null,
  created_at timestamptz not null default now(),
  constraint order_events_status_changed check (from_status <> to_status),
  constraint order_events_reason_length check (reason is null or length(reason) <= 500),
  constraint order_events_terminal_reason_required check (
    to_status not in ('rejected', 'cancelled') or reason is not null
  ),
  constraint order_events_order_fk foreign key (order_id, shop_id)
    references public.orders(id, shop_id) on delete restrict,
  constraint order_events_shop_idempotency_unique unique (shop_id, idempotency_key)
);

create index order_events_shop_order_created_idx
  on public.order_events (shop_id, order_id, created_at desc);

alter table public.order_events enable row level security;
revoke all on public.order_events from anon, authenticated;
grant select on public.order_events to authenticated;

create policy order_events_select_by_order_permission
  on public.order_events for select to authenticated
  using (
    public.is_shop_owner(shop_id)
    or public.has_shop_permission(shop_id, 'view_orders')
    or public.has_shop_permission(shop_id, 'manage_orders')
  );

create function public.reject_order_event_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Order transition history is immutable.'
    using errcode = '55000';
  return null;
end;
$$;

create trigger order_events_immutable
before update or delete on public.order_events
for each row execute function public.reject_order_event_mutation();

create function public.transition_shop_order(
  p_shop_id uuid,
  p_order_id uuid,
  p_next_status public.order_status,
  p_expected_updated_at timestamptz,
  p_reason text,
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
  v_order public.orders%rowtype;
  v_existing_event public.order_events%rowtype;
  v_item record;
  v_product public.products%rowtype;
  v_balance public.inventory_balances%rowtype;
  v_event_id uuid;
  v_reason text := nullif(pg_catalog.btrim(p_reason), '');
  v_request_payload jsonb;
  v_next_reservation_status public.order_reservation_status;
  v_updated_at timestamptz;
  v_new_reserved_quantity numeric(18, 6);
  v_new_on_hand_quantity numeric(18, 6);
begin
  if v_actor_id is null then
    raise exception 'Sign-in is required to change an order.'
      using errcode = '42501';
  end if;
  if p_shop_id is null or p_order_id is null or p_next_status is null
     or p_expected_updated_at is null or p_idempotency_key is null then
    raise exception 'Shop, order, next status, expected version, and idempotency key are required.'
      using errcode = '22023';
  end if;
  if not public.is_shop_owner(p_shop_id)
     and not public.has_shop_permission(p_shop_id, 'manage_orders') then
    raise exception 'Order management permission is required for this shop.'
      using errcode = '42501';
  end if;
  if p_reason is not null and pg_catalog.length(v_reason) > 500 then
    raise exception 'Order transition reason cannot exceed 500 characters.'
      using errcode = '22023';
  end if;
  if p_next_status in ('rejected', 'cancelled') and v_reason is null then
    raise exception 'A reason is required when rejecting or cancelling an order.'
      using errcode = '22023';
  end if;
  if p_next_status not in ('rejected', 'cancelled') and v_reason is not null then
    raise exception 'A reason is only accepted for rejection or cancellation.'
      using errcode = '22023';
  end if;

  v_request_payload := pg_catalog.jsonb_build_object(
    'orderId', p_order_id,
    'nextStatus', p_next_status,
    'expectedUpdatedAt', pg_catalog.to_char(
      p_expected_updated_at at time zone 'UTC',
      'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'
    ),
    'reason', v_reason
  );

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_shop_id::text || ':' || p_idempotency_key::text, 0)
  );

  select * into v_existing_event
  from public.order_events
  where shop_id = p_shop_id
    and idempotency_key = p_idempotency_key;
  if found then
    if v_existing_event.request_payload is distinct from v_request_payload then
      raise exception 'The idempotency key was already used for a different order transition.'
        using errcode = '23505';
    end if;
    return pg_catalog.jsonb_build_object(
      'orderId', v_existing_event.order_id,
      'status', v_existing_event.to_status,
      'updatedAt', pg_catalog.to_char(
        v_existing_event.result_updated_at at time zone 'UTC',
        'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'
      ),
      'idempotent', true
    );
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id and shop_id = p_shop_id
  for update;
  if not found then
    raise exception 'The order was not found in this shop.'
      using errcode = 'P0002';
  end if;
  if v_order.updated_at is distinct from p_expected_updated_at then
    raise exception 'The order changed after it was loaded. Refresh and try again.'
      using errcode = '40001';
  end if;

  if not (
    (v_order.status = 'requested' and p_next_status in ('accepted', 'rejected', 'cancelled'))
    or (v_order.status = 'accepted' and p_next_status in ('preparing', 'cancelled'))
    or (v_order.status = 'preparing' and p_next_status in ('ready', 'cancelled'))
    or (v_order.status = 'ready' and p_next_status in ('collected', 'cancelled'))
  ) then
    raise exception 'The requested order status transition is not allowed.'
      using errcode = '22023';
  end if;

  if p_next_status = 'accepted' then
    for v_item in
      select item.product_id, pg_catalog.sum(item.quantity_base_units)::numeric(18, 6) as required_quantity
      from public.order_items as item
      where item.shop_id = p_shop_id and item.order_id = p_order_id
      group by item.product_id
      order by item.product_id
    loop
      select * into v_product
      from public.products
      where id = v_item.product_id and shop_id = p_shop_id
      for share;
      if not found then
        raise exception 'An order product is unavailable in this shop.'
          using errcode = '23503';
      end if;
      if not v_product.stock_tracked then
        continue;
      end if;

      insert into public.inventory_balances (shop_id, product_id)
      values (p_shop_id, v_product.id)
      on conflict (shop_id, product_id) do nothing;
      select * into v_balance
      from public.inventory_balances
      where shop_id = p_shop_id and product_id = v_product.id
      for update;
      if v_balance.available_to_sell < v_item.required_quantity then
        raise exception 'Insufficient stock for product %: available %, required %.',
          v_product.name, v_balance.available_to_sell, v_item.required_quantity
          using errcode = '23514';
      end if;

      v_new_reserved_quantity := v_balance.reserved_quantity + v_item.required_quantity;
      update public.inventory_balances
      set reserved_quantity = v_new_reserved_quantity,
          updated_at = pg_catalog.now()
      where id = v_balance.id;

      insert into public.stock_movements (
        shop_id, product_id, base_unit, actor_id, direction, reason,
        quantity_base_units, source_order_id, idempotency_key, note
      )
      values (
        p_shop_id, v_product.id, v_product.base_unit, v_actor_id, 'out', 'order_reservation',
        v_item.required_quantity, p_order_id, gen_random_uuid(),
        'Reserved for order ' || v_order.order_number
      );
    end loop;
  elsif p_next_status = 'cancelled'
     and v_order.reservation_status = 'active' then
    for v_item in
      select movement.product_id, movement.base_unit,
             pg_catalog.sum(movement.quantity_base_units)::numeric(18, 6) as reserved_quantity
      from public.stock_movements as movement
      where movement.shop_id = p_shop_id
        and movement.source_order_id = p_order_id
        and movement.reason = 'order_reservation'
      group by movement.product_id, movement.base_unit
      order by movement.product_id
    loop
      select * into v_balance
      from public.inventory_balances
      where shop_id = p_shop_id and product_id = v_item.product_id
      for update;
      if not found or v_balance.reserved_quantity < v_item.reserved_quantity then
        raise exception 'The order reservation is missing or inconsistent.'
          using errcode = '55000';
      end if;

      v_new_reserved_quantity := v_balance.reserved_quantity - v_item.reserved_quantity;
      update public.inventory_balances
      set reserved_quantity = v_new_reserved_quantity,
          updated_at = pg_catalog.now()
      where id = v_balance.id;

      insert into public.stock_movements (
        shop_id, product_id, base_unit, actor_id, direction, reason,
        quantity_base_units, source_order_id, idempotency_key, note
      )
      values (
        p_shop_id, v_item.product_id, v_item.base_unit, v_actor_id, 'in', 'order_release',
        v_item.reserved_quantity, p_order_id, gen_random_uuid(),
        'Released for cancelled order ' || v_order.order_number
      );
    end loop;
  elsif p_next_status = 'collected' then
    for v_item in
      select movement.product_id, movement.base_unit,
             pg_catalog.sum(movement.quantity_base_units)::numeric(18, 6) as reserved_quantity
      from public.stock_movements as movement
      where movement.shop_id = p_shop_id
        and movement.source_order_id = p_order_id
        and movement.reason = 'order_reservation'
      group by movement.product_id, movement.base_unit
      order by movement.product_id
    loop
      select * into v_balance
      from public.inventory_balances
      where shop_id = p_shop_id and product_id = v_item.product_id
      for update;
      if not found
         or v_balance.reserved_quantity < v_item.reserved_quantity
         or v_balance.on_hand_quantity < v_item.reserved_quantity then
        raise exception 'The order reservation is missing or inconsistent.'
          using errcode = '55000';
      end if;

      v_new_reserved_quantity := v_balance.reserved_quantity - v_item.reserved_quantity;
      v_new_on_hand_quantity := v_balance.on_hand_quantity - v_item.reserved_quantity;
      update public.inventory_balances
      set on_hand_quantity = v_new_on_hand_quantity,
          reserved_quantity = v_new_reserved_quantity,
          updated_at = pg_catalog.now()
      where id = v_balance.id;

      insert into public.stock_movements (
        shop_id, product_id, base_unit, actor_id, direction, reason,
        quantity_base_units, source_order_id, idempotency_key, note
      )
      values (
        p_shop_id, v_item.product_id, v_item.base_unit, v_actor_id, 'out', 'sale',
        v_item.reserved_quantity, p_order_id, gen_random_uuid(),
        'Collected order ' || v_order.order_number
      );
    end loop;
  end if;

  v_next_reservation_status := case
    when p_next_status in ('accepted', 'preparing', 'ready') then 'active'::public.order_reservation_status
    when p_next_status = 'collected' then 'consumed'::public.order_reservation_status
    else 'released'::public.order_reservation_status
  end;

  update public.orders
  set status = p_next_status,
      reservation_status = v_next_reservation_status,
      updated_at = pg_catalog.now()
  where id = p_order_id and shop_id = p_shop_id
  returning updated_at into v_updated_at;

  insert into public.order_events (
    shop_id, order_id, actor_id, from_status, to_status, reason,
    idempotency_key, request_payload, result_updated_at
  )
  values (
    p_shop_id, p_order_id, v_actor_id, v_order.status, p_next_status, v_reason,
    p_idempotency_key, v_request_payload, v_updated_at
  )
  returning id into v_event_id;

  insert into public.audit_events (
    shop_id, actor_id, action, entity_table, entity_id, old_values, new_values, request_id
  )
  values (
    p_shop_id, v_actor_id, 'order_status_changed', 'orders', p_order_id,
    pg_catalog.jsonb_build_object(
      'status', v_order.status,
      'reservationStatus', v_order.reservation_status
    ),
    pg_catalog.jsonb_build_object(
      'status', p_next_status,
      'reservationStatus', v_next_reservation_status,
      'reason', v_reason,
      'orderEventId', v_event_id
    ),
    p_idempotency_key
  );

  return pg_catalog.jsonb_build_object(
    'orderId', p_order_id,
    'status', p_next_status,
    'updatedAt', pg_catalog.to_char(
      v_updated_at at time zone 'UTC',
      'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'
    ),
    'idempotent', false
  );
end;
$$;

revoke all on function public.reject_order_event_mutation()
  from public, anon, authenticated;
revoke all on function public.transition_shop_order(
  uuid, uuid, public.order_status, timestamptz, text, uuid
) from public, anon, authenticated;
grant execute on function public.transition_shop_order(
  uuid, uuid, public.order_status, timestamptz, text, uuid
) to authenticated;
