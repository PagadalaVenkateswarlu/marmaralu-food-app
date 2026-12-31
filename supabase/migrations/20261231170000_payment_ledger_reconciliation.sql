alter table public.payments
  add column recorded_by uuid references public.user_profiles(id) on delete set null,
  add column note text,
  add constraint payments_note_length check (note is null or length(note) <= 500),
  add constraint payments_id_order_shop_unique unique (id, order_id, shop_id);

update public.payments as payment
set recorded_by = audit.actor_id
from public.audit_events as audit
where audit.entity_table = 'payments'
  and audit.entity_id = payment.id
  and audit.action = 'payment_recorded'
  and audit.actor_id is not null;

create type public.payment_adjustment_type as enum ('refund', 'correction');
create type public.payment_adjustment_direction as enum ('debit', 'credit');

create table public.payment_adjustments (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null,
  order_id uuid not null,
  payment_id uuid not null,
  adjustment_type public.payment_adjustment_type not null,
  direction public.payment_adjustment_direction not null,
  amount_paise bigint not null check (amount_paise between 1 and 9007199254740991),
  method public.payment_method not null,
  reference text check (reference is null or length(reference) <= 120),
  note text not null check (length(btrim(note)) between 1 and 500),
  recorded_by uuid references public.user_profiles(id) on delete set null,
  idempotency_key uuid not null,
  created_at timestamptz not null default now(),
  constraint payment_adjustments_refund_direction check (
    adjustment_type <> 'refund' or direction = 'debit'
  ),
  constraint payment_adjustments_order_fk foreign key (order_id, shop_id)
    references public.orders(id, shop_id) on delete restrict,
  constraint payment_adjustments_payment_fk foreign key (payment_id, order_id, shop_id)
    references public.payments(id, order_id, shop_id) on delete restrict,
  constraint payment_adjustments_shop_idempotency_unique unique (shop_id, idempotency_key)
);

create index payment_adjustments_shop_created_idx
  on public.payment_adjustments (shop_id, created_at desc);
create index payment_adjustments_order_created_idx
  on public.payment_adjustments (order_id, created_at);
create index payment_adjustments_payment_created_idx
  on public.payment_adjustments (payment_id, created_at);

alter table public.payment_adjustments enable row level security;

grant select on public.payment_adjustments to authenticated;
revoke insert, update, delete on public.payments, public.payment_adjustments
  from anon, authenticated;

create policy payment_adjustments_select_through_order
  on public.payment_adjustments for select to authenticated
  using (
    public.is_shop_owner(shop_id)
    or public.has_shop_permission(shop_id, 'view_payments')
    or public.has_shop_permission(shop_id, 'manage_payments')
    or exists (
      select 1
      from public.orders as customer_order
      join public.customers as customer
        on customer.id = customer_order.customer_id
       and customer.shop_id = customer_order.shop_id
      where customer_order.id = payment_adjustments.order_id
        and customer_order.shop_id = payment_adjustments.shop_id
        and customer.user_id = (select auth.uid())
    )
  );

drop function public.record_order_payment(
  uuid, uuid, bigint, public.payment_method, public.payment_status, text, uuid
);

create function public.record_order_payment(
  p_shop_id uuid,
  p_order_id uuid,
  p_amount_paise bigint,
  p_method public.payment_method,
  p_status public.payment_status,
  p_reference text,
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
  v_order public.orders%rowtype;
  v_payment public.payments%rowtype;
  v_existing_payment public.payments%rowtype;
  v_net_paid numeric;
  v_reference text := nullif(pg_catalog.btrim(p_reference), '');
  v_note text := nullif(pg_catalog.btrim(p_note), '');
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
  if v_reference is not null and pg_catalog.length(v_reference) > 120 then
    raise exception 'Payment reference cannot exceed 120 characters.'
      using errcode = '22023';
  end if;
  if v_note is not null and pg_catalog.length(v_note) > 500 then
    raise exception 'Payment note cannot exceed 500 characters.'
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
       or v_existing_payment.reference is distinct from v_reference
       or v_existing_payment.note is distinct from v_note then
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
      'recordedBy', v_payment.recorded_by,
      'paidAt', case when v_payment.paid_at is null then null else
        pg_catalog.to_char(v_payment.paid_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
      end,
      'createdAt', pg_catalog.to_char(v_payment.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
    ) || case when v_payment.reference is null then '{}'::jsonb else
      pg_catalog.jsonb_build_object('reference', v_payment.reference)
    end || case when v_payment.note is null then '{}'::jsonb else
      pg_catalog.jsonb_build_object('note', v_payment.note)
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
    select
      coalesce((
        select pg_catalog.sum(payment.amount_paise)
        from public.payments as payment
        where payment.shop_id = p_shop_id
          and payment.order_id = p_order_id
          and payment.status = 'completed'
      ), 0)
      + coalesce((
        select pg_catalog.sum(
          case adjustment.direction when 'credit' then adjustment.amount_paise
            else -adjustment.amount_paise end
        )
        from public.payment_adjustments as adjustment
        where adjustment.shop_id = p_shop_id
          and adjustment.order_id = p_order_id
      ), 0)
      into v_net_paid;
    if v_net_paid > v_order.total_paise - p_amount_paise then
      raise exception 'Completed payments cannot exceed the order balance.'
        using errcode = '23514';
    end if;
  end if;

  insert into public.payments (
    shop_id, order_id, amount_paise, status, method, reference, note,
    recorded_by, idempotency_key, paid_at
  )
  values (
    p_shop_id, p_order_id, p_amount_paise, p_status, p_method, v_reference, v_note,
    v_actor_id, p_idempotency_key,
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
      'method', p_method,
      'note', v_note
    ),
    p_idempotency_key
  );

  v_payment_json := pg_catalog.jsonb_build_object(
    'id', v_payment.id,
    'orderId', v_payment.order_id,
    'amountPaise', v_payment.amount_paise,
    'status', v_payment.status,
    'method', v_payment.method,
    'recordedBy', v_payment.recorded_by,
    'paidAt', case when v_payment.paid_at is null then null else
      pg_catalog.to_char(v_payment.paid_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
    end,
    'createdAt', pg_catalog.to_char(v_payment.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
  ) || case when v_payment.reference is null then '{}'::jsonb else
    pg_catalog.jsonb_build_object('reference', v_payment.reference)
  end || case when v_payment.note is null then '{}'::jsonb else
    pg_catalog.jsonb_build_object('note', v_payment.note)
  end;
  return pg_catalog.jsonb_build_object('payment', v_payment_json, 'idempotent', false);
end;
$$;

create function public.adjust_order_payment(
  p_shop_id uuid,
  p_payment_id uuid,
  p_adjustment_type public.payment_adjustment_type,
  p_direction public.payment_adjustment_direction,
  p_amount_paise bigint,
  p_method public.payment_method,
  p_reference text,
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
  v_payment public.payments%rowtype;
  v_order public.orders%rowtype;
  v_existing public.payment_adjustments%rowtype;
  v_payment_net numeric;
  v_order_net numeric;
  v_reference text := nullif(pg_catalog.btrim(p_reference), '');
  v_note text := nullif(pg_catalog.btrim(p_note), '');
  v_adjustment public.payment_adjustments%rowtype;
  v_adjustment_json jsonb;
begin
  if v_actor_id is null then
    raise exception 'Sign-in is required to adjust a payment.'
      using errcode = '42501';
  end if;
  if p_shop_id is null or p_payment_id is null or p_adjustment_type is null
     or p_direction is null or p_amount_paise is null or p_method is null
     or p_idempotency_key is null or v_note is null then
    raise exception 'Shop, payment, adjustment, amount, method, note, and idempotency key are required.'
      using errcode = '22023';
  end if;
  if not public.is_shop_owner(p_shop_id) then
    raise exception 'Only the shop owner can refund or correct a payment.'
      using errcode = '42501';
  end if;
  if p_adjustment_type not in ('refund', 'correction')
     or p_direction not in ('debit', 'credit')
     or (p_adjustment_type = 'refund' and p_direction <> 'debit') then
    raise exception 'The payment adjustment type and direction are invalid.'
      using errcode = '22023';
  end if;
  if p_amount_paise < 1 or p_amount_paise > 9007199254740991 then
    raise exception 'Adjustment amount must be positive integer paise within the safe range.'
      using errcode = '22023';
  end if;
  if pg_catalog.length(v_note) > 500
     or (v_reference is not null and pg_catalog.length(v_reference) > 120) then
    raise exception 'Adjustment note or reference exceeds its length limit.'
      using errcode = '22023';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_shop_id::text || ':' || p_idempotency_key::text, 0)
  );
  select * into v_existing
  from public.payment_adjustments
  where shop_id = p_shop_id and idempotency_key = p_idempotency_key;
  if found then
    if v_existing.payment_id is distinct from p_payment_id
       or v_existing.adjustment_type is distinct from p_adjustment_type
       or v_existing.direction is distinct from p_direction
       or v_existing.amount_paise is distinct from p_amount_paise
       or v_existing.method is distinct from p_method
       or v_existing.reference is distinct from v_reference
       or v_existing.note is distinct from v_note then
      raise exception 'The idempotency key was already used for a different payment adjustment.'
        using errcode = '23505';
    end if;
    v_adjustment := v_existing;
    v_adjustment_json := pg_catalog.jsonb_build_object(
      'id', v_adjustment.id,
      'paymentId', v_adjustment.payment_id,
      'orderId', v_adjustment.order_id,
      'type', v_adjustment.adjustment_type,
      'direction', v_adjustment.direction,
      'amountPaise', v_adjustment.amount_paise,
      'method', v_adjustment.method,
      'note', v_adjustment.note,
      'recordedBy', v_adjustment.recorded_by,
      'createdAt', pg_catalog.to_char(v_adjustment.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
    ) || case when v_adjustment.reference is null then '{}'::jsonb else
      pg_catalog.jsonb_build_object('reference', v_adjustment.reference)
    end;
    return pg_catalog.jsonb_build_object('adjustment', v_adjustment_json, 'idempotent', true);
  end if;

  select customer_order.* into v_order
  from public.orders as customer_order
  join public.payments as payment
    on payment.order_id = customer_order.id and payment.shop_id = customer_order.shop_id
  where payment.id = p_payment_id and payment.shop_id = p_shop_id
  for update of customer_order;
  if not found then
    raise exception 'The payment was not found in this shop.'
      using errcode = 'P0002';
  end if;
  select * into v_payment
  from public.payments
  where id = p_payment_id and shop_id = p_shop_id
  for update;
  if v_payment.status <> 'completed' or v_payment.paid_at is null then
    raise exception 'Only completed payments can be refunded or corrected.'
      using errcode = '22023';
  end if;

  select
    v_payment.amount_paise
    + coalesce(pg_catalog.sum(
        case adjustment.direction when 'credit' then adjustment.amount_paise
          else -adjustment.amount_paise end
      ), 0)
    into v_payment_net
  from public.payment_adjustments as adjustment
  where adjustment.payment_id = p_payment_id;
  select
    coalesce((
      select pg_catalog.sum(payment.amount_paise)
      from public.payments as payment
      where payment.order_id = v_payment.order_id
        and payment.shop_id = p_shop_id
        and payment.status = 'completed'
    ), 0)
    + coalesce((
      select pg_catalog.sum(
        case adjustment.direction when 'credit' then adjustment.amount_paise
          else -adjustment.amount_paise end
      )
      from public.payment_adjustments as adjustment
      where adjustment.order_id = v_payment.order_id
        and adjustment.shop_id = p_shop_id
    ), 0)
    into v_order_net;

  if p_direction = 'debit' and p_amount_paise > v_payment_net then
    raise exception 'The adjustment cannot exceed the remaining amount on this payment.'
      using errcode = '23514';
  end if;
  if p_direction = 'credit' and p_amount_paise > v_order.total_paise - v_order_net then
    raise exception 'The correction cannot exceed the order balance.'
      using errcode = '23514';
  end if;

  insert into public.payment_adjustments (
    shop_id, order_id, payment_id, adjustment_type, direction, amount_paise,
    method, reference, note, recorded_by, idempotency_key
  )
  values (
    p_shop_id, v_payment.order_id, v_payment.id, p_adjustment_type, p_direction,
    p_amount_paise, p_method, v_reference, v_note, v_actor_id, p_idempotency_key
  )
  returning * into v_adjustment;

  insert into public.audit_events (
    shop_id, actor_id, action, entity_table, entity_id, old_values, new_values, request_id
  )
  values (
    p_shop_id, v_actor_id,
    case when p_adjustment_type = 'refund' then 'payment_refunded' else 'payment_corrected' end,
    'payment_adjustments', v_adjustment.id, null,
    pg_catalog.jsonb_build_object(
      'paymentId', v_payment.id,
      'orderId', v_payment.order_id,
      'type', p_adjustment_type,
      'direction', p_direction,
      'amountPaise', p_amount_paise,
      'method', p_method,
      'reference', v_reference,
      'note', v_note
    ),
    p_idempotency_key
  );

  v_adjustment_json := pg_catalog.jsonb_build_object(
    'id', v_adjustment.id,
    'paymentId', v_adjustment.payment_id,
    'orderId', v_adjustment.order_id,
    'type', v_adjustment.adjustment_type,
    'direction', v_adjustment.direction,
    'amountPaise', v_adjustment.amount_paise,
    'method', v_adjustment.method,
    'note', v_adjustment.note,
    'recordedBy', v_adjustment.recorded_by,
    'createdAt', pg_catalog.to_char(v_adjustment.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
  ) || case when v_adjustment.reference is null then '{}'::jsonb else
    pg_catalog.jsonb_build_object('reference', v_adjustment.reference)
  end;
  return pg_catalog.jsonb_build_object('adjustment', v_adjustment_json, 'idempotent', false);
end;
$$;

create function public.get_payment_reconciliation(p_shop_id uuid, p_limit integer default 100)
returns jsonb
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_totals jsonb;
  v_entries jsonb;
  v_collected numeric;
  v_cash numeric;
  v_upi numeric;
  v_other numeric;
  v_refunded numeric;
  v_correction_credits numeric;
  v_correction_debits numeric;
begin
  if auth.uid() is null or p_shop_id is null then
    raise exception 'Sign-in and a shop are required to view payment reconciliation.'
      using errcode = '42501';
  end if;
  if not public.is_shop_owner(p_shop_id) then
    raise exception 'Only the shop owner can view payment reconciliation.'
      using errcode = '42501';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 200 then
    raise exception 'Reconciliation limit must be between 1 and 200.'
      using errcode = '22023';
  end if;

  select
    coalesce(pg_catalog.sum(payment.amount_paise), 0),
    coalesce(pg_catalog.sum(payment.amount_paise) filter (where payment.method = 'cash'), 0),
    coalesce(pg_catalog.sum(payment.amount_paise) filter (where payment.method = 'upi'), 0),
    coalesce(pg_catalog.sum(payment.amount_paise) filter (where payment.method = 'other'), 0)
  into v_collected, v_cash, v_upi, v_other
  from public.payments as payment
  where payment.shop_id = p_shop_id
    and payment.status = 'completed'
    and payment.paid_at is not null;

  select
    coalesce(pg_catalog.sum(adjustment.amount_paise) filter (
      where adjustment.adjustment_type = 'refund' and adjustment.direction = 'debit'
    ), 0),
    coalesce(pg_catalog.sum(adjustment.amount_paise) filter (
      where adjustment.adjustment_type = 'correction' and adjustment.direction = 'credit'
    ), 0),
    coalesce(pg_catalog.sum(adjustment.amount_paise) filter (
      where adjustment.adjustment_type = 'correction' and adjustment.direction = 'debit'
    ), 0)
  into v_refunded, v_correction_credits, v_correction_debits
  from public.payment_adjustments as adjustment
  where adjustment.shop_id = p_shop_id;

  if greatest(v_collected, v_cash, v_upi, v_other, v_refunded,
      v_correction_credits, v_correction_debits,
      v_collected - v_refunded + v_correction_credits - v_correction_debits) > 9007199254740991 then
    raise exception 'Reconciliation total exceeds the supported integer-paise range.'
      using errcode = '22003';
  end if;

  select coalesce(pg_catalog.jsonb_agg(entry order by occurred_at desc, entry_id), '[]'::jsonb)
  into v_entries
  from (
    select activity.entry, activity.occurred_at, activity.entry_id
    from (
      select
        pg_catalog.jsonb_build_object(
          'entryType', 'payment',
          'id', payment.id,
          'orderId', payment.order_id,
          'orderNumber', customer_order.order_number,
          'customerName', customer.full_name,
          'amountPaise', payment.amount_paise,
          'status', payment.status,
          'method', payment.method,
          'reference', payment.reference,
          'note', payment.note,
          'recordedByName', actor.full_name,
          'paidAt', case when payment.paid_at is null then null else
            pg_catalog.to_char(payment.paid_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
          end,
          'recordedAt', pg_catalog.to_char(payment.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
        ) as entry,
        coalesce(payment.paid_at, payment.created_at) as occurred_at,
        payment.id as entry_id
      from public.payments as payment
      join public.orders as customer_order
        on customer_order.id = payment.order_id and customer_order.shop_id = payment.shop_id
      join public.customers as customer
        on customer.id = customer_order.customer_id and customer.shop_id = customer_order.shop_id
      left join public.user_profiles as actor on actor.id = payment.recorded_by
      where payment.shop_id = p_shop_id
      union all
      select
        pg_catalog.jsonb_build_object(
          'entryType', 'adjustment',
          'id', adjustment.id,
          'paymentId', adjustment.payment_id,
          'orderId', adjustment.order_id,
          'orderNumber', customer_order.order_number,
          'customerName', customer.full_name,
          'type', adjustment.adjustment_type,
          'direction', adjustment.direction,
          'amountPaise', adjustment.amount_paise,
          'method', adjustment.method,
          'reference', adjustment.reference,
          'note', adjustment.note,
          'recordedByName', actor.full_name,
          'createdAt', pg_catalog.to_char(adjustment.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
        ) as entry,
        adjustment.created_at as occurred_at,
        adjustment.id as entry_id
      from public.payment_adjustments as adjustment
      join public.orders as customer_order
        on customer_order.id = adjustment.order_id and customer_order.shop_id = adjustment.shop_id
      join public.customers as customer
        on customer.id = customer_order.customer_id and customer.shop_id = customer_order.shop_id
      left join public.user_profiles as actor on actor.id = adjustment.recorded_by
      where adjustment.shop_id = p_shop_id
    ) as activity
    order by activity.occurred_at desc, activity.entry_id
    limit p_limit
  ) as activity;

  v_totals := pg_catalog.jsonb_build_object(
    'collectedPaise', v_collected,
    'cashCollectedPaise', v_cash,
    'upiCollectedPaise', v_upi,
    'otherCollectedPaise', v_other,
    'refundedPaise', v_refunded,
    'correctionCreditsPaise', v_correction_credits,
    'correctionDebitsPaise', v_correction_debits,
    'netCollectedPaise', v_collected - v_refunded + v_correction_credits - v_correction_debits,
    'completedPaymentCount', (
      select count(*) from public.payments as payment
      where payment.shop_id = p_shop_id
        and payment.status = 'completed'
        and payment.paid_at is not null
    )
  );
  return pg_catalog.jsonb_build_object('entries', v_entries, 'totals', v_totals);
end;
$$;

revoke all on function public.record_order_payment(
  uuid, uuid, bigint, public.payment_method, public.payment_status, text, text, uuid
) from public, anon, authenticated;
grant execute on function public.record_order_payment(
  uuid, uuid, bigint, public.payment_method, public.payment_status, text, text, uuid
) to authenticated;

revoke all on function public.adjust_order_payment(
  uuid, uuid, public.payment_adjustment_type, public.payment_adjustment_direction,
  bigint, public.payment_method, text, text, uuid
) from public, anon, authenticated;
grant execute on function public.adjust_order_payment(
  uuid, uuid, public.payment_adjustment_type, public.payment_adjustment_direction,
  bigint, public.payment_method, text, text, uuid
) to authenticated;

revoke all on function public.get_payment_reconciliation(uuid, integer)
  from public, anon, authenticated;
grant execute on function public.get_payment_reconciliation(uuid, integer)
  to authenticated;
