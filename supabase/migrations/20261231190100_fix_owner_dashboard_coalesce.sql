create or replace function public.get_owner_dashboard(p_shop_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_today date := (pg_catalog.now() at time zone 'Asia/Kolkata')::date;
  v_start timestamptz := pg_catalog.timezone('Asia/Kolkata', ((pg_catalog.now() at time zone 'Asia/Kolkata')::date)::timestamp);
  v_end timestamptz := pg_catalog.timezone('Asia/Kolkata', (((pg_catalog.now() at time zone 'Asia/Kolkata')::date + 1))::timestamp);
  v_is_owner boolean;
  v_view_orders boolean;
  v_view_inventory boolean;
  v_view_payments boolean;
  v_view_finances boolean;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required.' using errcode = '42501';
  end if;

  v_is_owner := public.is_shop_owner(p_shop_id);
  v_view_orders := v_is_owner
    or public.has_shop_permission(p_shop_id, 'view_orders')
    or public.has_shop_permission(p_shop_id, 'manage_orders');
  v_view_inventory := v_is_owner
    or public.has_shop_permission(p_shop_id, 'view_inventory')
    or public.has_shop_permission(p_shop_id, 'manage_inventory');
  v_view_payments := v_is_owner
    or public.has_shop_permission(p_shop_id, 'view_payments')
    or public.has_shop_permission(p_shop_id, 'manage_payments');
  v_view_finances := v_is_owner
    or public.has_shop_permission(p_shop_id, 'view_finances')
    or public.has_shop_permission(p_shop_id, 'manage_finances');

  if not (v_is_owner or v_view_orders or v_view_inventory or v_view_payments) then
    raise exception 'Dashboard permission is required.' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'timezone', 'Asia/Kolkata',
    'businessDate', v_today,
    'generatedAt', pg_catalog.now(),
    'cards', jsonb_build_object(
      'paidSalesTodayPaise',
        case when v_is_owner or v_view_payments or v_view_finances then (
          select coalesce(sum(payment.amount_paise), 0)
          from public.payments as payment
          where payment.shop_id = p_shop_id
            and payment.status = 'completed'
            and payment.paid_at >= v_start
            and payment.paid_at < v_end
        ) else null end,
      'requestedOrders', case when v_view_orders then (
        select count(*) from public.orders
        where shop_id = p_shop_id and status = 'requested'
      ) else null end,
      'activeOrders', case when v_view_orders then (
        select count(*) from public.orders
        where shop_id = p_shop_id and status in ('accepted', 'preparing')
      ) else null end,
      'readyOrders', case when v_view_orders then (
        select count(*) from public.orders
        where shop_id = p_shop_id and status = 'ready'
      ) else null end,
      'lowStockProducts', case when v_view_inventory then (
        select count(*)
        from public.inventory_balances as balance
        join public.products as product
          on product.id = balance.product_id
         and product.shop_id = balance.shop_id
        where balance.shop_id = p_shop_id
          and product.stock_tracked
          and balance.available_to_sell <= product.low_stock_threshold_base
      ) else null end,
      'unpaidOrPartiallyPaidOrders', case when v_view_orders and (v_is_owner or v_view_payments) then (
        select count(*)
        from public.orders as customer_order
        where customer_order.shop_id = p_shop_id
          and customer_order.status not in ('rejected', 'cancelled')
          and coalesce((
            select sum(payment.amount_paise)
            from public.payments as payment
            where payment.order_id = customer_order.id
              and payment.shop_id = p_shop_id
              and payment.status = 'completed'
          ), 0) - coalesce((
            select sum(adjustment.amount_paise)
            from public.payment_adjustments as adjustment
            where adjustment.order_id = customer_order.id
              and adjustment.shop_id = p_shop_id
              and adjustment.direction = 'debit'
          ), 0) < customer_order.total_paise
      ) else null end
    ),
    'recentOrders', case when v_view_orders then (
      select coalesce(jsonb_agg(
        jsonb_build_object(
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
        select * from public.orders
        where shop_id = p_shop_id
        order by created_at desc
        limit 10
      ) as customer_order
    ) else '[]'::jsonb end,
    'todaysPickupSchedule', case when v_view_orders then (
      select coalesce(jsonb_agg(
        jsonb_build_object(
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
    'inventorySummary', case when v_view_inventory then (
      select jsonb_build_object(
        'totalProducts', (select count(*) from public.products where shop_id = p_shop_id),
        'lowStockProducts', (
          select count(*) from public.inventory_balances as balance
          join public.products as product
            on product.id = balance.product_id
           and product.shop_id = balance.shop_id
          where balance.shop_id = p_shop_id
            and product.stock_tracked
            and balance.available_to_sell <= product.low_stock_threshold_base
        ),
        'zeroStockProducts', (
          select count(*) from public.inventory_balances
          where shop_id = p_shop_id and available_to_sell <= 0
        )
      )
    ) else null end
  );
end;
$$;

create or replace function public.list_shop_staff(p_shop_id uuid)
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
    select coalesce(jsonb_agg(
      jsonb_build_object(
        'membershipId', membership.id,
        'userId', membership.user_id,
        'fullName', profile.full_name,
        'email', profile.email,
        'phoneNumber', profile.phone_number,
        'status', membership.membership_status,
        'permissions', (
          select coalesce(
            jsonb_agg(permission.permission order by permission.permission),
            '[]'::jsonb
          )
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

create or replace function public.invite_shop_staff(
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
begin
  if auth.uid() is null then
    raise exception 'Authentication is required.' using errcode = '42501';
  end if;
  if not public.is_shop_owner(p_shop_id) then
    raise exception 'Owner permission is required.' using errcode = '42501';
  end if;

  select * into v_profile
  from public.user_profiles
  where lower(email) = lower(btrim(p_email))
  limit 1;
  if v_profile.id is null then
    raise exception 'No verified user profile exists for this email.' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.shop_memberships
    where shop_id = p_shop_id
      and user_id = v_profile.id
      and role = 'owner'
  ) then
    raise exception 'The user is already an owner of this shop.' using errcode = '22023';
  end if;

  select * into v_membership
  from public.shop_memberships
  where shop_id = p_shop_id and user_id = v_profile.id;

  if v_membership.id is null then
    insert into public.shop_memberships (shop_id, user_id, role, membership_status)
    values (p_shop_id, v_profile.id, 'staff', 'invited')
    returning * into v_membership;
  else
    update public.shop_memberships
    set role = 'staff', membership_status = 'invited', updated_at = pg_catalog.now()
    where id = v_membership.id
    returning * into v_membership;
  end if;

  delete from public.shop_membership_permissions
  where membership_id = v_membership.id and shop_id = p_shop_id;

  foreach v_permission in array p_permissions loop
    insert into public.shop_membership_permissions (shop_id, membership_id, permission)
    values (p_shop_id, v_membership.id, v_permission::public.shop_permission);
  end loop;

  insert into public.audit_events (
    shop_id, actor_id, action, entity_table, entity_id, new_values, request_id
  ) values (
    p_shop_id, auth.uid(), 'staff_invited', 'shop_memberships', v_membership.id,
    jsonb_build_object('status', 'invited', 'permissions', to_jsonb(p_permissions)),
    p_idempotency_key
  );

  return jsonb_build_object(
    'membershipId', v_membership.id,
    'userId', v_profile.id,
    'status', 'invited'
  );
end;
$$;

create or replace function public.update_shop_staff_permissions(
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
    select 1 from public.shop_memberships
    where id = p_membership_id
      and shop_id = p_shop_id
      and role = 'staff'
  ) then
    raise exception 'Staff membership was not found.' using errcode = '22023';
  end if;

  v_old := coalesce((
    select jsonb_agg(permission.permission)
    from public.shop_membership_permissions as permission
    where permission.membership_id = p_membership_id
      and permission.shop_id = p_shop_id
  ), '[]'::jsonb);

  delete from public.shop_membership_permissions
  where membership_id = p_membership_id and shop_id = p_shop_id;

  foreach v_permission in array p_permissions loop
    insert into public.shop_membership_permissions (shop_id, membership_id, permission)
    values (p_shop_id, p_membership_id, v_permission::public.shop_permission);
  end loop;

  v_new := coalesce((
    select jsonb_agg(permission.permission order by permission.permission)
    from public.shop_membership_permissions as permission
    where permission.membership_id = p_membership_id
      and permission.shop_id = p_shop_id
  ), '[]'::jsonb);

  insert into public.audit_events (
    shop_id, actor_id, action, entity_table, entity_id, old_values, new_values
  ) values (
    p_shop_id, auth.uid(), 'staff_permissions_updated',
    'shop_membership_permissions', p_membership_id, v_old, v_new
  );

  return jsonb_build_object('membershipId', p_membership_id, 'permissions', v_new);
end;
$$;
