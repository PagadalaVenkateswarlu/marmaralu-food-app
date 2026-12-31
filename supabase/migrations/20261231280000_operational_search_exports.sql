create function public.search_operational_orders(
  p_shop_id uuid,
  p_search text,
  p_status text,
  p_pickup_date date,
  p_product_id uuid,
  p_payment_state text,
  p_offset integer,
  p_limit integer
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_search text := pg_catalog.btrim(coalesce(p_search, ''));
  v_offset integer := greatest(0, least(coalesce(p_offset, 0), 100000));
  v_limit integer := greatest(1, least(coalesce(p_limit, 50), 100));
  v_total bigint;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required.' using errcode = '42501';
  end if;
  if not public.is_shop_owner(p_shop_id)
    and not public.has_shop_permission(p_shop_id, 'view_orders')
    and not public.has_shop_permission(p_shop_id, 'manage_orders') then
    raise exception 'Order search permission is required.' using errcode = '42501';
  end if;

  with filtered as (
    select
      customer_order.id,
      customer_order.order_number,
      customer_order.status,
      customer_order.pickup_date,
      customer_order.pickup_start_time,
      customer_order.pickup_end_time,
      customer_order.total_paise,
      customer.full_name,
      customer.phone_number,
      coalesce(payment_totals.paid_paise, 0) as paid_paise
    from public.orders as customer_order
    join public.customers as customer
      on customer.id = customer_order.customer_id
     and customer.shop_id = customer_order.shop_id
    left join lateral (
      select coalesce(sum(payment.amount_paise), 0)::bigint as paid_paise
      from public.payments as payment
      where payment.order_id = customer_order.id
        and payment.shop_id = customer_order.shop_id
        and payment.status = 'completed'
    ) as payment_totals on true
    where customer_order.shop_id = p_shop_id
      and (p_status is null or customer_order.status::text = p_status)
      and (p_pickup_date is null or customer_order.pickup_date = p_pickup_date)
      and (
        p_product_id is null
        or exists (
          select 1
          from public.order_items as item
          where item.order_id = customer_order.id
            and item.shop_id = customer_order.shop_id
            and item.product_id = p_product_id
        )
      )
      and (
        v_search = ''
        or customer_order.order_number ilike '%' || v_search || '%'
        or customer.full_name ilike '%' || v_search || '%'
        or customer.phone_number ilike '%' || v_search || '%'
      )
      and (
        p_payment_state is null
        or (
          p_payment_state = 'unpaid'
          and coalesce(payment_totals.paid_paise, 0) = 0
        )
        or (
          p_payment_state = 'partial'
          and coalesce(payment_totals.paid_paise, 0) > 0
          and coalesce(payment_totals.paid_paise, 0) < customer_order.total_paise
        )
        or (
          p_payment_state = 'paid'
          and coalesce(payment_totals.paid_paise, 0) >= customer_order.total_paise
        )
      )
  )
  select count(*) into v_total from filtered;

  return jsonb_build_object(
    'total', v_total,
    'offset', v_offset,
    'limit', v_limit,
    'rows', (
      with filtered as (
        select
          customer_order.id,
          customer_order.order_number,
          customer_order.status,
          customer_order.pickup_date,
          customer_order.pickup_start_time,
          customer_order.pickup_end_time,
          customer_order.total_paise,
          customer.full_name,
          customer.phone_number,
          coalesce(payment_totals.paid_paise, 0) as paid_paise
        from public.orders as customer_order
        join public.customers as customer
          on customer.id = customer_order.customer_id
         and customer.shop_id = customer_order.shop_id
        left join lateral (
          select coalesce(sum(payment.amount_paise), 0)::bigint as paid_paise
          from public.payments as payment
          where payment.order_id = customer_order.id
            and payment.shop_id = customer_order.shop_id
            and payment.status = 'completed'
        ) as payment_totals on true
        where customer_order.shop_id = p_shop_id
          and (p_status is null or customer_order.status::text = p_status)
          and (p_pickup_date is null or customer_order.pickup_date = p_pickup_date)
          and (
            p_product_id is null
            or exists (
              select 1
              from public.order_items as item
              where item.order_id = customer_order.id
                and item.shop_id = customer_order.shop_id
                and item.product_id = p_product_id
            )
          )
          and (
            v_search = ''
            or customer_order.order_number ilike '%' || v_search || '%'
            or customer.full_name ilike '%' || v_search || '%'
            or customer.phone_number ilike '%' || v_search || '%'
          )
          and (
            p_payment_state is null
            or (
              p_payment_state = 'unpaid'
              and coalesce(payment_totals.paid_paise, 0) = 0
            )
            or (
              p_payment_state = 'partial'
              and coalesce(payment_totals.paid_paise, 0) > 0
              and coalesce(payment_totals.paid_paise, 0) < customer_order.total_paise
            )
            or (
              p_payment_state = 'paid'
              and coalesce(payment_totals.paid_paise, 0) >= customer_order.total_paise
            )
          )
        order by customer_order.created_at desc
        offset v_offset
        limit v_limit
      )
      select coalesce(jsonb_agg(
        jsonb_build_object(
          'id', filtered.id,
          'orderNumber', filtered.order_number,
          'status', filtered.status,
          'pickupDate', filtered.pickup_date,
          'pickupStartTime', filtered.pickup_start_time,
          'pickupEndTime', filtered.pickup_end_time,
          'totalPaise', filtered.total_paise,
          'customerName', filtered.full_name,
          'customerPhone', filtered.phone_number,
          'paidPaise', filtered.paid_paise
        )
        order by filtered.pickup_date
      ), '[]'::jsonb)
      from filtered
    )
  );
end;
$$;

revoke all on function public.search_operational_orders(
  uuid, text, text, date, uuid, text, integer, integer
) from public, anon, authenticated;
grant execute on function public.search_operational_orders(
  uuid, text, text, date, uuid, text, integer, integer
) to authenticated;

create function public.search_operational_products(
  p_shop_id uuid,
  p_search text,
  p_category_id uuid,
  p_low_stock_only boolean,
  p_offset integer,
  p_limit integer
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_search text := pg_catalog.btrim(coalesce(p_search, ''));
  v_offset integer := greatest(0, least(coalesce(p_offset, 0), 100000));
  v_limit integer := greatest(1, least(coalesce(p_limit, 50), 100));
  v_total bigint;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required.' using errcode = '42501';
  end if;
  if not public.is_shop_owner(p_shop_id)
    and not public.has_shop_permission(p_shop_id, 'view_inventory')
    and not public.has_shop_permission(p_shop_id, 'manage_inventory') then
    raise exception 'Product search permission is required.' using errcode = '42501';
  end if;

  select count(*)
    into v_total
    from public.products as product
    left join public.inventory_balances as balance
      on balance.product_id = product.id
     and balance.shop_id = product.shop_id
   where product.shop_id = p_shop_id
     and (p_category_id is null or product.category_id = p_category_id)
     and (v_search = '' or product.name ilike '%' || v_search || '%')
     and (
       not coalesce(p_low_stock_only, false)
       or coalesce(balance.available_to_sell, 0) <= product.low_stock_threshold_base
     );

  return jsonb_build_object(
    'total', v_total,
    'offset', v_offset,
    'limit', v_limit,
    'rows', (
      select coalesce(jsonb_agg(
        jsonb_build_object(
          'id', product.id,
          'name', product.name,
          'isAvailable', product.is_available,
          'baseUnit', product.base_unit,
          'onHand', coalesce(product.on_hand_quantity, 0),
          'reserved', coalesce(product.reserved_quantity, 0),
          'available', coalesce(product.available_to_sell, 0),
          'lowStockThreshold', product.low_stock_threshold_base
        )
        order by product.name
      ), '[]'::jsonb)
      from (
        select product.*, balance.on_hand_quantity, balance.reserved_quantity,
               balance.available_to_sell
        from public.products as product
        left join public.inventory_balances as balance
          on balance.product_id = product.id
         and balance.shop_id = product.shop_id
        where product.shop_id = p_shop_id
          and (p_category_id is null or product.category_id = p_category_id)
          and (v_search = '' or product.name ilike '%' || v_search || '%')
          and (
            not coalesce(p_low_stock_only, false)
            or coalesce(balance.available_to_sell, 0) <= product.low_stock_threshold_base
          )
        order by product.name
        offset v_offset
        limit v_limit
      ) as product
    )
  );
end;
$$;

revoke all on function public.search_operational_products(
  uuid, text, uuid, boolean, integer, integer
) from public, anon, authenticated;
grant execute on function public.search_operational_products(
  uuid, text, uuid, boolean, integer, integer
) to authenticated;

create function public.search_operational_customers(
  p_shop_id uuid,
  p_search text,
  p_offset integer,
  p_limit integer
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_search text := pg_catalog.btrim(coalesce(p_search, ''));
  v_offset integer := greatest(0, least(coalesce(p_offset, 0), 100000));
  v_limit integer := greatest(1, least(coalesce(p_limit, 50), 100));
  v_total bigint;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required.' using errcode = '42501';
  end if;
  if not public.is_shop_owner(p_shop_id)
    and not public.has_shop_permission(p_shop_id, 'view_customers')
    and not public.has_shop_permission(p_shop_id, 'manage_customers') then
    raise exception 'Customer search permission is required.' using errcode = '42501';
  end if;

  select count(*) into v_total
  from public.customers
  where shop_id = p_shop_id
    and (
      v_search = ''
      or full_name ilike '%' || v_search || '%'
      or phone_number ilike '%' || v_search || '%'
    );

  return jsonb_build_object(
    'total', v_total,
    'offset', v_offset,
    'limit', v_limit,
    'rows', (
      select coalesce(jsonb_agg(
        jsonb_build_object(
          'id', customer.id,
          'fullName', customer.full_name,
          'phoneNumber', customer.phone_number,
          'preferredLanguage', customer.preferred_language
        )
        order by customer.full_name
      ), '[]'::jsonb)
      from (
        select *
        from public.customers
        where shop_id = p_shop_id
          and (
            v_search = ''
            or full_name ilike '%' || v_search || '%'
            or phone_number ilike '%' || v_search || '%'
          )
        order by full_name
        offset v_offset
        limit v_limit
      ) as customer
    )
  );
end;
$$;

revoke all on function public.search_operational_customers(
  uuid, text, integer, integer
) from public, anon, authenticated;
grant execute on function public.search_operational_customers(
  uuid, text, integer, integer
) to authenticated;

create function public.export_operational_data(
  p_shop_id uuid,
  p_export_type text,
  p_filters jsonb,
  p_limit integer
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_limit integer := greatest(1, least(coalesce(p_limit, 1000), 5000));
  v_rows jsonb;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required.' using errcode = '42501';
  end if;

  if p_export_type = 'orders' then
    if not public.is_shop_owner(p_shop_id)
      and not public.has_shop_permission(p_shop_id, 'view_orders')
      and not public.has_shop_permission(p_shop_id, 'manage_orders') then
      raise exception 'Order export permission is required.' using errcode = '42501';
    end if;
    select coalesce(jsonb_agg(
      jsonb_build_object(
        'orderNumber', customer_order.order_number,
        'status', customer_order.status,
        'customerName', customer.full_name,
        'customerPhone', customer.phone_number,
        'pickupDate', customer_order.pickup_date,
        'totalPaise', customer_order.total_paise,
        'createdAt', customer_order.created_at
      )
    ), '[]'::jsonb)
    into v_rows
    from (
      select *
      from public.orders
      where shop_id = p_shop_id
      order by created_at desc
      limit v_limit
    ) as customer_order
    join public.customers as customer
      on customer.id = customer_order.customer_id
     and customer.shop_id = customer_order.shop_id;
  elsif p_export_type = 'inventory' then
    if not public.is_shop_owner(p_shop_id)
      and not public.has_shop_permission(p_shop_id, 'view_inventory')
      and not public.has_shop_permission(p_shop_id, 'manage_inventory') then
      raise exception 'Inventory export permission is required.' using errcode = '42501';
    end if;
    select coalesce(jsonb_agg(
      jsonb_build_object(
        'productName', product.name,
        'baseUnit', product.base_unit,
        'onHand', balance.on_hand_quantity,
        'reserved', balance.reserved_quantity,
        'available', balance.available_to_sell
      )
    ), '[]'::jsonb)
    into v_rows
    from public.products as product
    left join public.inventory_balances as balance
      on balance.product_id = product.id
     and balance.shop_id = product.shop_id
    where product.shop_id = p_shop_id
    order by product.name
    limit v_limit;
  elsif p_export_type = 'customers' then
    if not public.is_shop_owner(p_shop_id)
      and not public.has_shop_permission(p_shop_id, 'view_customers')
      and not public.has_shop_permission(p_shop_id, 'manage_customers') then
      raise exception 'Customer export permission is required.' using errcode = '42501';
    end if;
    select coalesce(jsonb_agg(
      jsonb_build_object(
        'fullName', customer.full_name,
        'phoneNumber', customer.phone_number,
        'preferredLanguage', customer.preferred_language
      )
    ), '[]'::jsonb)
    into v_rows
    from (
      select *
      from public.customers
      where shop_id = p_shop_id
      order by full_name
      limit v_limit
    ) as customer;
  else
    raise exception 'Unsupported export type.' using errcode = '22023';
  end if;

  insert into public.audit_events (
    shop_id, actor_id, action, entity_table, entity_id, new_values
  )
  values (
    p_shop_id,
    auth.uid(),
    'operational_data_export',
    'operational_exports',
    gen_random_uuid(),
    jsonb_build_object(
      'exportType', p_export_type,
      'filters', coalesce(p_filters, '{}'::jsonb),
      'rowLimit', v_limit
    )
  );

  return v_rows;
end;
$$;

revoke all on function public.export_operational_data(
  uuid, text, jsonb, integer
) from public, anon, authenticated;
grant execute on function public.export_operational_data(
  uuid, text, jsonb, integer
) to authenticated;
