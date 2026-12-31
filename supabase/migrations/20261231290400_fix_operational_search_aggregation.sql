create or replace function public.search_operational_orders(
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
  v_customer_access boolean;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required.' using errcode = '42501';
  end if;
  if not public.is_shop_owner(p_shop_id)
    and not public.has_shop_permission(p_shop_id, 'view_orders')
    and not public.has_shop_permission(p_shop_id, 'manage_orders') then
    raise exception 'Order search permission is required.' using errcode = '42501';
  end if;
  v_customer_access := public.is_shop_owner(p_shop_id)
    or public.has_shop_permission(p_shop_id, 'view_customers')
    or public.has_shop_permission(p_shop_id, 'manage_customers');

  select count(*) into v_total
  from public.orders as customer_order
  join public.customers as customer
    on customer.id = customer_order.customer_id
   and customer.shop_id = customer_order.shop_id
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
      or (v_customer_access and customer.full_name ilike '%' || v_search || '%')
      or (v_customer_access and customer.phone_number ilike '%' || v_search || '%')
    );

  return jsonb_build_object(
    'total', v_total,
    'offset', v_offset,
    'limit', v_limit,
    'rows', (
      select coalesce(jsonb_agg(
        jsonb_build_object(
          'id', customer_order.id,
          'orderNumber', customer_order.order_number,
          'status', customer_order.status,
          'pickupDate', customer_order.pickup_date,
          'pickupStartTime', customer_order.pickup_start_time,
          'pickupEndTime', customer_order.pickup_end_time,
          'totalPaise', customer_order.total_paise,
          'customerName', case when v_customer_access then customer.full_name else null end,
          'customerPhone', case when v_customer_access then customer.phone_number else null end,
          'paidPaise', coalesce((
            select sum(payment.amount_paise)
            from public.payments as payment
            where payment.order_id = customer_order.id
              and payment.shop_id = customer_order.shop_id
              and payment.status = 'completed'
          ), 0)
        ) order by customer_order.created_at desc
      ), '[]'::jsonb)
      from (
        select customer_order.*
        from public.orders as customer_order
        join public.customers as customer
          on customer.id = customer_order.customer_id
         and customer.shop_id = customer_order.shop_id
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
            or (v_customer_access and customer.full_name ilike '%' || v_search || '%')
            or (v_customer_access and customer.phone_number ilike '%' || v_search || '%')
          )
        order by customer_order.created_at desc
        offset v_offset
        limit v_limit
      ) as customer_order
      join public.customers as customer
        on customer.id = customer_order.customer_id
       and customer.shop_id = customer_order.shop_id
    )
  );
end;
$$;
