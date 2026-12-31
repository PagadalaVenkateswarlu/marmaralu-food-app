create function public.get_customer_order_timeline(p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_actor_id uuid := auth.uid();
  v_shop_id uuid;
  v_events jsonb;
begin
  if v_actor_id is null or p_order_id is null then
    raise exception 'Sign-in and an order ID are required.'
      using errcode = '42501';
  end if;

  select customer_order.shop_id into v_shop_id
  from public.orders as customer_order
  join public.customers as customer
    on customer.id = customer_order.customer_id
   and customer.shop_id = customer_order.shop_id
  where customer_order.id = p_order_id
    and customer.user_id = v_actor_id;
  if not found then
    raise exception 'The order was not found for this customer.'
      using errcode = 'P0002';
  end if;

  select coalesce(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'status', timeline.status,
        'occurredAt', pg_catalog.to_char(
          timeline.occurred_at at time zone 'UTC',
          'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'
        )
      )
      order by timeline.occurred_at, timeline.sequence_number,
        case timeline.status
          when 'requested' then 0
          when 'accepted' then 1
          when 'preparing' then 2
          when 'ready' then 3
          else 4
        end
    ),
    '[]'::jsonb
  )
  into v_events
  from (
    select 'requested'::public.order_status as status,
           customer_order.created_at as occurred_at,
           0 as sequence_number
    from public.orders as customer_order
    where customer_order.id = p_order_id
      and customer_order.shop_id = v_shop_id
    union all
    select event.to_status, event.created_at, 1
    from public.order_events as event
    where event.order_id = p_order_id
      and event.shop_id = v_shop_id
  ) as timeline;

  return pg_catalog.jsonb_build_object('events', v_events);
end;
$$;

create function public.record_order_payment(
  p_shop_id uuid,
  p_order_id uuid,
  p_amount_paise bigint,
  p_method public.payment_method,
  p_status public.payment_status,
  p_reference text,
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
  v_payment public.payments%rowtype;
  v_existing_payment public.payments%rowtype;
  v_paid_total bigint;
  v_reference text := nullif(pg_catalog.btrim(p_reference), '');
  v_payment_json jsonb;
begin
  if v_actor_id is null then
    raise exception 'Sign-in is required to record a payment.'
      using errcode = '42501';
  end if;
  if p_shop_id is null or p_order_id is null or p_amount_paise is null
     or p_method is null or p_status is null or p_idempotency_key is null then
    raise exception 'Shop, order, amount, method, status, and idempotency key are required.'
      using errcode = '22023';
  end if;
  if not public.is_shop_owner(p_shop_id)
     and not public.has_shop_permission(p_shop_id, 'manage_payments') then
    raise exception 'Payment management permission is required for this shop.'
      using errcode = '42501';
  end if;
  if p_amount_paise < 1 or p_amount_paise > 9007199254740991 then
    raise exception 'Payment amount must be positive integer paise within the safe range.'
      using errcode = '22023';
  end if;
  if p_status not in ('pending', 'completed', 'failed') then
    raise exception 'New payment records must be pending, completed, or failed.'
      using errcode = '22023';
  end if;
  if p_reference is not null and pg_catalog.length(v_reference) > 120 then
    raise exception 'Payment reference cannot exceed 120 characters.'
      using errcode = '22023';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_shop_id::text || ':' || p_idempotency_key::text, 0)
  );

  select * into v_existing_payment
  from public.payments
  where shop_id = p_shop_id and idempotency_key = p_idempotency_key;
  if found then
    if v_existing_payment.order_id is distinct from p_order_id
       or v_existing_payment.amount_paise is distinct from p_amount_paise
       or v_existing_payment.method is distinct from p_method
       or v_existing_payment.status is distinct from p_status
       or v_existing_payment.reference is distinct from v_reference then
      raise exception 'The idempotency key was already used for a different payment.'
        using errcode = '23505';
    end if;
    v_payment := v_existing_payment;
    v_payment_json := pg_catalog.jsonb_build_object(
      'id', v_payment.id,
      'orderId', v_payment.order_id,
      'amountPaise', v_payment.amount_paise,
      'status', v_payment.status,
      'method', v_payment.method,
      'paidAt', case when v_payment.paid_at is null then null else
        pg_catalog.to_char(v_payment.paid_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
      end,
      'createdAt', pg_catalog.to_char(v_payment.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
    ) || case when v_payment.reference is null then '{}'::jsonb else
      pg_catalog.jsonb_build_object('reference', v_payment.reference)
    end;
    return pg_catalog.jsonb_build_object('payment', v_payment_json, 'idempotent', true);
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id and shop_id = p_shop_id
  for update;
  if not found then
    raise exception 'The order was not found in this shop.'
      using errcode = 'P0002';
  end if;
  if v_order.status <> 'ready' then
    raise exception 'Payment entries can be recorded only for ready orders.'
      using errcode = '22023';
  end if;
  if p_amount_paise > v_order.total_paise then
    raise exception 'Payment amount cannot exceed the order total.'
      using errcode = '23514';
  end if;

  if p_status = 'completed' then
    select coalesce(pg_catalog.sum(payment.amount_paise), 0)::bigint
      into v_paid_total
    from public.payments as payment
    where payment.shop_id = p_shop_id
      and payment.order_id = p_order_id
      and payment.status = 'completed';
    if v_paid_total > v_order.total_paise - p_amount_paise then
      raise exception 'Completed payments cannot exceed the order total.'
        using errcode = '23514';
    end if;
  end if;

  insert into public.payments (
    shop_id, order_id, amount_paise, status, method, reference,
    idempotency_key, paid_at
  )
  values (
    p_shop_id, p_order_id, p_amount_paise, p_status, p_method, v_reference,
    p_idempotency_key,
    case when p_status = 'completed' then pg_catalog.now() else null end
  )
  returning * into v_payment;

  insert into public.audit_events (
    shop_id, actor_id, action, entity_table, entity_id, old_values, new_values, request_id
  )
  values (
    p_shop_id, v_actor_id, 'payment_recorded', 'payments', v_payment.id, null,
    pg_catalog.jsonb_build_object(
      'orderId', p_order_id,
      'amountPaise', p_amount_paise,
      'status', p_status,
      'method', p_method
    ),
    p_idempotency_key
  );

  v_payment_json := pg_catalog.jsonb_build_object(
    'id', v_payment.id,
    'orderId', v_payment.order_id,
    'amountPaise', v_payment.amount_paise,
    'status', v_payment.status,
    'method', v_payment.method,
    'paidAt', case when v_payment.paid_at is null then null else
      pg_catalog.to_char(v_payment.paid_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
    end,
    'createdAt', pg_catalog.to_char(v_payment.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
  ) || case when v_payment.reference is null then '{}'::jsonb else
    pg_catalog.jsonb_build_object('reference', v_payment.reference)
  end;
  return pg_catalog.jsonb_build_object('payment', v_payment_json, 'idempotent', false);
end;
$$;

revoke all on function public.get_customer_order_timeline(uuid)
  from public, anon, authenticated;
grant execute on function public.get_customer_order_timeline(uuid) to authenticated;

revoke all on function public.record_order_payment(
  uuid, uuid, bigint, public.payment_method, public.payment_status, text, uuid
) from public, anon, authenticated;
grant execute on function public.record_order_payment(
  uuid, uuid, bigint, public.payment_method, public.payment_status, text, uuid
) to authenticated;
