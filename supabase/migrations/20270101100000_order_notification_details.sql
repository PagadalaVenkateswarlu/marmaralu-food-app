create or replace function public.create_order_realtime_notifications()
returns trigger
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_order public.orders%rowtype;
  v_customer public.customers%rowtype;
  v_membership record;
  v_event_type text;
  v_base_payload jsonb;
  v_staff_details jsonb;
begin
  if tg_op = 'INSERT' then
    select *
      into v_order
      from public.orders as customer_order
     where customer_order.id = new.id
       and customer_order.shop_id = new.shop_id;
    if not found then
      return new;
    end if;
    v_event_type := 'order_requested';
  else
    v_order := new;
    v_event_type := 'order_status_' || v_order.status::text;
  end if;

  v_base_payload := pg_catalog.jsonb_build_object(
    'orderId', v_order.id,
    'orderNumber', v_order.order_number,
    'status', v_order.status
  );

  select *
    into v_customer
    from public.customers as customer
   where customer.id = v_order.customer_id
     and customer.shop_id = v_order.shop_id;

  if v_customer.user_id is not null then
    insert into public.in_app_notifications (
      shop_id, recipient_user_id, event_type, entity_table, entity_id, payload, idempotency_key
    )
    values (
      v_order.shop_id,
      v_customer.user_id,
      v_event_type,
      'orders',
      v_order.id,
      v_base_payload,
      pg_catalog.md5(
        'order:' || v_order.shop_id::text || ':' || v_order.id::text || ':' || v_event_type || ':customer'
      )::uuid
    )
    on conflict (shop_id, recipient_user_id, idempotency_key) do nothing;
  end if;

  if tg_op = 'INSERT' then
    select pg_catalog.jsonb_build_object(
      'customerName', v_customer.full_name,
      'customerPhone', v_customer.phone_number,
      'customerEmail', v_customer.email,
      'customerNote', v_order.customer_note,
      'pickupDate', v_order.pickup_date,
      'pickupStartTime', pg_catalog.to_char(v_order.pickup_start_time, 'HH24:MI'),
      'pickupEndTime', pg_catalog.to_char(v_order.pickup_end_time, 'HH24:MI'),
      'pickupTimezone', v_order.pickup_timezone,
      'totalPaise', v_order.total_paise,
      'items', coalesce(
        (
          select pg_catalog.jsonb_agg(
            pg_catalog.jsonb_build_object(
              'productName', order_item.product_name_snapshot,
              'quantity', order_item.selling_unit_quantity,
              'unitName', order_item.selling_unit_name_snapshot,
              'lineTotalPaise', order_item.line_total_paise
            )
            order by order_item.created_at, order_item.id
          )
          from public.order_items as order_item
          where order_item.order_id = v_order.id
            and order_item.shop_id = v_order.shop_id
        ),
        '[]'::jsonb
      )
    )
    into v_staff_details;
  end if;

  for v_membership in
    select membership.user_id
    from public.shop_memberships as membership
    where membership.shop_id = v_order.shop_id
      and membership.membership_status = 'active'
      and (
        membership.role = 'owner'
        or exists (
          select 1
          from public.shop_membership_permissions as permission
          where permission.membership_id = membership.id
            and permission.shop_id = membership.shop_id
            and permission.permission in ('view_orders', 'manage_orders')
        )
      )
  loop
    insert into public.in_app_notifications (
      shop_id, recipient_user_id, event_type, entity_table, entity_id, payload, idempotency_key
    )
    values (
      v_order.shop_id,
      v_membership.user_id,
      v_event_type,
      'orders',
      v_order.id,
      case
        when tg_op = 'INSERT' then
          v_base_payload || pg_catalog.jsonb_build_object('orderDetails', v_staff_details)
        else v_base_payload
      end,
      pg_catalog.md5(
        'order:' || v_order.shop_id::text || ':' || v_order.id::text || ':'
        || v_event_type || ':staff:' || v_membership.user_id::text
      )::uuid
    )
    on conflict (shop_id, recipient_user_id, idempotency_key) do nothing;
  end loop;

  return new;
end;
$$;

revoke all on function public.create_order_realtime_notifications() from public, anon, authenticated;

drop trigger if exists orders_realtime_notifications on public.orders;

create trigger orders_realtime_status_notifications
  after update of status on public.orders
  for each row
  execute function public.create_order_realtime_notifications();

create constraint trigger orders_realtime_requested_notification
  after insert on public.orders
  deferrable initially deferred
  for each row
  execute function public.create_order_realtime_notifications();
