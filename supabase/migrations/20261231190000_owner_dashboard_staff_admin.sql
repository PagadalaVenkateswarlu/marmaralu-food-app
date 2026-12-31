create function public.get_owner_dashboard(p_shop_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_today date;
  v_start timestamptz;
  v_end timestamptz;
  v_is_owner boolean;
  v_can_view_orders boolean;
  v_can_view_inventory boolean;
  v_can_view_payments boolean;
  v_can_view_finances boolean;
  v_paid_sales bigint := 0;
  v_requested bigint := 0;
  v_in_progress bigint := 0;
  v_ready bigint := 0;
  v_low_stock bigint := 0;
  v_unpaid bigint := 0;
  v_total_products bigint := 0;
  v_zero_stock bigint := 0;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required.' using errcode = '42501';
  end if;

  v_is_owner := public.is_shop_owner(p_shop_id);
  v_can_view_orders := v_is_owner
    or public.has_shop_permission(p_shop_id, 'view_orders')
    or public.has_shop_permission(p_shop_id, 'manage_orders');
  v_can_view_inventory := v_is_owner
    or public.has_shop_permission(p_shop_id, 'view_inventory')
    or public.has_shop_permission(p_shop_id, 'manage_inventory');
  v_can_view_payments := v_is_owner
    or public.has_shop_permission(p_shop_id, 'view_payments')
    or public.has_shop_permission(p_shop_id, 'manage_payments');
  v_can_view_finances := v_is_owner
    or public.has_shop_permission(p_shop_id, 'view_finances')
    or public.has_shop_permission(p_shop_id, 'manage_finances');

  if not (
    v_is_owner
    or v_can_view_orders
    or v_can_view_inventory
    or v_can_view_payments
  ) then
    raise exception 'Dashboard permission is required.' using errcode = '42501';
  end if;

  v_today := (pg_catalog.now() at time zone 'Asia/Kolkata')::date;
  v_start := pg_catalog.timezone('Asia/Kolkata', v_today::timestamp);
  v_end := pg_catalog.timezone('Asia/Kolkata', (v_today + 1)::timestamp);

  if v_can_view_payments or v_can_view_finances then
    select coalesce(pg_catalog.sum(payment.amount_paise), 0)
      into v_paid_sales
      from public.payments as payment
     where payment.shop_id = p_shop_id
       and payment.status = 'completed'
       and payment.paid_at >= v_start
       and payment.paid_at < v_end;
  end if;

  if v_can_view_orders then
    select pg_catalog.count(*)
      into v_requested
      from public.orders as customer_order
     where customer_order.shop_id = p_shop_id
       and customer_order.status = 'requested';

    select pg_catalog.count(*)
      into v_in_progress
      from public.orders as customer_order
     where customer_order.shop_id = p_shop_id
       and customer_order.status in ('accepted', 'preparing');

    select pg_catalog.count(*)
      into v_ready
      from public.orders as customer_order
     where customer_order.shop_id = p_shop_id
       and customer_order.status = 'ready';

    select pg_catalog.count(*)
      into v_unpaid
      from public.orders as customer_order
     where customer_order.shop_id = p_shop_id
       and customer_order.status not in ('rejected', 'cancelled')
       and coalesce((
         select pg_catalog.sum(payment.amount_paise)
           from public.payments as payment
          where payment.order_id = customer_order.id
            and payment.shop_id = p_shop_id
            and payment.status = 'completed'
       ), 0)
       - coalesce((
         select pg_catalog.sum(adjustment.amount_paise)
           from public.payment_adjustments as adjustment
          where adjustment.order_id = customer_order.id
            and adjustment.shop_id = p_shop_id
            and adjustment.direction = 'debit'
       ), 0)
       < customer_order.total_paise;
  end if;

  if v_can_view_inventory then
    select pg_catalog.count(*)
      into v_total_products
      from public.products
     where shop_id = p_shop_id;

    select pg_catalog.count(*)
      into v_zero_stock
      from public.inventory_balances as balance
      join public.products as product
        on product.id = balance.product_id
       and product.shop_id = balance.shop_id
     where balance.shop_id = p_shop_id
       and balance.available_to_sell <= 0;

    select pg_catalog.count(*)
      into v_low_stock
      from public.inventory_balances as balance
      join public.products as product
        on product.id = balance.product_id
       and product.shop_id = balance.shop_id
     where balance.shop_id = p_shop_id
       and product.stock_tracked
       and balance.available_to_sell <= product.low_stock_threshold_base;
  end if;

  return pg_catalog.jsonb_build_object(
    'timezone', 'Asia/Kolkata',
    'businessDate', v_today,
    'generatedAt', pg_catalog.now(),
    'cards', pg_catalog.jsonb_build_object(
      'paidSalesTodayPaise',
        case when v_can_view_finances or v_is_owner or v_can_view_payments then v_paid_sales else null end,
      'requestedOrders', case when v_can_view_orders then v_requested else null end,
      'activeOrders', case when v_can_view_orders then v_in_progress else null end,
      'readyOrders', case when v_can_view_orders then v_ready else null end,
      'lowStockProducts', case when v_can_view_inventory then v_low_stock else null end,
      'unpaidOrPartiallyPaidOrders',
        case when v_can_view_orders and v_can_view_payments then v_unpaid else null end
    ),
    'recentOrders',
      case when v_can_view_orders then (
        select coalesce(pg_catalog.jsonb_agg(
          pg_catalog.jsonb_build_object(
            'id', customer_order.id,
            'orderNumber', customer_order.order_number,
            'status', customer_order.status,
            'totalPaise', customer_order.total_paise,
            'pickupDate', customer_order.pickup_date,
            'pickupStartTime', customer_order.pickup_start_time,
            'pickupEndTime', customer_order.pickup_end_time,
            'createdAt', customer_order.created_at
          ) order by customer_order.created_at desc
        ), '[]'::jsonb)
        from (
          select *
          from public.orders
          where shop_id = p_shop_id
          order by created_at desc
          limit 10
        ) as customer_order
      ) else '[]'::jsonb end,
    'todaysPickupSchedule',
      case when v_can_view_orders then (
        select coalesce(pg_catalog.jsonb_agg(
          pg_catalog.jsonb_build_object(
            'id', customer_order.id,
            'orderNumber', customer_order.order_number,
            'status', customer_order.status,
            'pickupStartTime', customer_order.pickup_start_time,
            'pickupEndTime', customer_order.pickup_end_time
          ) order by customer_order.pickup_start_time, customer_order.order_number
        ), '[]'::jsonb)
        from public.orders as customer_order
        where customer_order.shop_id = p_shop_id
          and customer_order.pickup_date = v_today
          and customer_order.status not in ('rejected', 'cancelled')
      ) else '[]'::jsonb end,
    'inventorySummary',
      case when v_can_view_inventory then pg_catalog.jsonb_build_object(
        'totalProducts', v_total_products,
        'lowStockProducts', v_low_stock,
        'zeroStockProducts', v_zero_stock
      ) else null end
  );
end;
$$;

revoke all on function public.get_owner_dashboard(uuid) from public, anon, authenticated;
grant execute on function public.get_owner_dashboard(uuid) to authenticated;

create function public.list_shop_staff(p_shop_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication is required.' using errcode = '42501';
  end if;
  if not public.is_shop_owner(p_shop_id) then
    raise exception 'Owner permission is required.' using errcode = '42501';
  end if;

  return (
    select coalesce(pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'membershipId', membership.id,
        'userId', membership.user_id,
        'fullName', profile.full_name,
        'email', profile.email,
        'phoneNumber', profile.phone_number,
        'status', membership.membership_status,
        'permissions', (
          select coalesce(pg_catalog.jsonb_agg(permission.permission order by permission.permission), '[]'::jsonb)
          from public.shop_membership_permissions as permission
          where permission.membership_id = membership.id
            and permission.shop_id = p_shop_id
        )
      ) order by profile.full_name
    ), '[]'::jsonb)
    from public.shop_memberships as membership
    join public.user_profiles as profile on profile.id = membership.user_id
    where membership.shop_id = p_shop_id
      and membership.role = 'staff'
  );
end;
$$;

revoke all on function public.list_shop_staff(uuid) from public, anon, authenticated;
grant execute on function public.list_shop_staff(uuid) to authenticated;

create function public.invite_shop_staff(
  p_shop_id uuid,
  p_email text,
  p_permissions text[],
  p_idempotency_key uuid
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_profile public.user_profiles%rowtype;
  v_membership public.shop_memberships%rowtype;
  v_permission text;
  v_old jsonb;
  v_new jsonb;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required.' using errcode = '42501';
  end if;
  if not public.is_shop_owner(p_shop_id) then
    raise exception 'Owner permission is required.' using errcode = '42501';
  end if;

  select *
    into v_profile
    from public.user_profiles
   where lower(email) = lower(pg_catalog.btrim(p_email))
   limit 1;
  if v_profile.id is null then
    raise exception 'No verified user profile exists for this email.' using errcode = '22023';
  end if;

  if exists (
    select 1
    from public.shop_memberships as membership
    where membership.shop_id = p_shop_id
      and membership.user_id = v_profile.id
      and membership.role = 'owner'
  ) then
    raise exception 'The user is already an owner of this shop.' using errcode = '22023';
  end if;

  select *
    into v_membership
    from public.shop_memberships
   where shop_id = p_shop_id
     and user_id = v_profile.id;

  if v_membership.id is null then
    insert into public.shop_memberships (
      shop_id, user_id, role, membership_status
    ) values (
      p_shop_id, v_profile.id, 'staff', 'invited'
    )
    returning * into v_membership;
  else
    update public.shop_memberships
       set role = 'staff',
           membership_status = 'invited',
           updated_at = pg_catalog.now()
     where id = v_membership.id
    returning * into v_membership;
  end if;

  v_old := coalesce((
    select pg_catalog.jsonb_agg(permission.permission)
    from public.shop_membership_permissions as permission
    where permission.membership_id = v_membership.id
      and permission.shop_id = p_shop_id
  ), '[]'::jsonb);

  delete from public.shop_membership_permissions
   where membership_id = v_membership.id
     and shop_id = p_shop_id;

  foreach v_permission in array p_permissions loop
    insert into public.shop_membership_permissions (
      shop_id, membership_id, permission
    ) values (
      p_shop_id, v_membership.id, v_permission::public.shop_permission
    );
  end loop;

  v_new := coalesce((
    select pg_catalog.jsonb_agg(permission.permission order by permission.permission)
    from public.shop_membership_permissions as permission
    where permission.membership_id = v_membership.id
      and permission.shop_id = p_shop_id
  ), '[]'::jsonb);

  insert into public.audit_events (
    shop_id, actor_id, action, entity_table, entity_id, old_values, new_values, request_id
  ) values (
    p_shop_id,
    auth.uid(),
    'staff_invited',
    'shop_memberships',
    v_membership.id,
    v_old,
    v_new,
    p_idempotency_key
  );

  return pg_catalog.jsonb_build_object(
    'membershipId', v_membership.id,
    'userId', v_profile.id,
    'status', 'invited'
  );
end;
$$;

revoke all on function public.invite_shop_staff(uuid, text, text[], uuid)
  from public, anon, authenticated;
grant execute on function public.invite_shop_staff(uuid, text, text[], uuid) to authenticated;

create function public.update_shop_staff_permissions(
  p_shop_id uuid,
  p_membership_id uuid,
  p_permissions text[]
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_permission text;
  v_old jsonb;
  v_new jsonb;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required.' using errcode = '42501';
  end if;
  if not public.is_shop_owner(p_shop_id) then
    raise exception 'Owner permission is required.' using errcode = '42501';
  end if;
  if not exists (
    select 1
    from public.shop_memberships
    where id = p_membership_id
      and shop_id = p_shop_id
      and role = 'staff'
  ) then
    raise exception 'Staff membership was not found.' using errcode = '22023';
  end if;

  v_old := coalesce((
    select pg_catalog.jsonb_agg(permission.permission)
    from public.shop_membership_permissions as permission
    where permission.membership_id = p_membership_id
      and permission.shop_id = p_shop_id
  ), '[]'::jsonb);

  delete from public.shop_membership_permissions
   where membership_id = p_membership_id
     and shop_id = p_shop_id;

  foreach v_permission in array p_permissions loop
    insert into public.shop_membership_permissions (
      shop_id, membership_id, permission
    ) values (
      p_shop_id, p_membership_id, v_permission::public.shop_permission
    );
  end loop;

  v_new := coalesce((
    select pg_catalog.jsonb_agg(permission.permission order by permission.permission)
    from public.shop_membership_permissions as permission
    where permission.membership_id = p_membership_id
      and permission.shop_id = p_shop_id
  ), '[]'::jsonb);

  insert into public.audit_events (
    shop_id, actor_id, action, entity_table, entity_id, old_values, new_values
  ) values (
    p_shop_id,
    auth.uid(),
    'staff_permissions_updated',
    'shop_membership_permissions',
    p_membership_id,
    v_old,
    v_new
  );

  return pg_catalog.jsonb_build_object(
    'membershipId', p_membership_id,
    'permissions', v_new
  );
end;
$$;

revoke all on function public.update_shop_staff_permissions(uuid, uuid, text[])
  from public, anon, authenticated;
grant execute on function public.update_shop_staff_permissions(uuid, uuid, text[])
  to authenticated;

create function public.suspend_shop_staff(
  p_shop_id uuid,
  p_membership_id uuid
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_membership public.shop_memberships%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required.' using errcode = '42501';
  end if;
  if not public.is_shop_owner(p_shop_id) then
    raise exception 'Owner permission is required.' using errcode = '42501';
  end if;

  select *
    into v_membership
    from public.shop_memberships
   where id = p_membership_id
     and shop_id = p_shop_id
     and role = 'staff';
  if v_membership.id is null then
    raise exception 'Staff membership was not found.' using errcode = '22023';
  end if;

  update public.shop_memberships
     set membership_status = 'suspended',
         updated_at = pg_catalog.now()
   where id = p_membership_id;

  delete from public.shop_membership_permissions
   where membership_id = p_membership_id
     and shop_id = p_shop_id;

  insert into public.audit_events (
    shop_id, actor_id, action, entity_table, entity_id,
    old_values, new_values
  ) values (
    p_shop_id,
    auth.uid(),
    'staff_suspended',
    'shop_memberships',
    p_membership_id,
    pg_catalog.jsonb_build_object('status', v_membership.membership_status),
    pg_catalog.jsonb_build_object('status', 'suspended')
  );

  return pg_catalog.jsonb_build_object(
    'membershipId', p_membership_id,
    'status', 'suspended'
  );
end;
$$;

revoke all on function public.suspend_shop_staff(uuid, uuid) from public, anon, authenticated;
grant execute on function public.suspend_shop_staff(uuid, uuid) to authenticated;

revoke insert, update, delete on public.shop_memberships from authenticated;
revoke insert, update, delete on public.shop_membership_permissions from authenticated;
