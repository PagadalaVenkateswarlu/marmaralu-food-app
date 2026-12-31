alter table public.notification_outbox
  add column if not exists channel text not null default 'push'
    check (channel in ('push', 'sms', 'whatsapp')),
  add column if not exists max_attempts integer not null default 5
    check (max_attempts between 1 and 20),
  add column if not exists next_attempt_at timestamptz not null default pg_catalog.now(),
  add column if not exists last_error text,
  add column if not exists delivered_at timestamptz;

create table public.notification_preferences (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  user_id uuid not null references public.user_profiles(id) on delete cascade,
  push_enabled boolean not null default true,
  sms_enabled boolean not null default false,
  whatsapp_enabled boolean not null default false,
  order_updates boolean not null default true,
  payment_updates boolean not null default true,
  low_stock_alerts boolean not null default true,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint notification_preferences_shop_user_unique unique (shop_id, user_id)
);

alter table public.notification_preferences enable row level security;
revoke all on public.notification_preferences from public, anon, authenticated;
grant select, insert, update on public.notification_preferences to authenticated;

create policy notification_preferences_select_self
  on public.notification_preferences for select to authenticated
  using (user_id = (select auth.uid()));
create policy notification_preferences_insert_self
  on public.notification_preferences for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy notification_preferences_update_self
  on public.notification_preferences for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create function public.register_device_push_token(
  p_shop_id uuid,
  p_platform public.push_platform,
  p_token text
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required.' using errcode = '42501';
  end if;
  if length(btrim(p_token)) < 8 or length(p_token) > 4096 then
    raise exception 'A valid push token is required.' using errcode = '22023';
  end if;

  insert into public.device_push_tokens (
    shop_id, user_id, platform, token, last_seen_at
  )
  values (p_shop_id, auth.uid(), p_platform, btrim(p_token), pg_catalog.now())
  on conflict (shop_id, token) do update
  set user_id = excluded.user_id,
      platform = excluded.platform,
      last_seen_at = pg_catalog.now(),
      revoked_at = null,
      updated_at = pg_catalog.now()
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.register_device_push_token(uuid, public.push_platform, text)
  from public, anon, authenticated;
grant execute on function public.register_device_push_token(uuid, public.push_platform, text)
  to authenticated;

create function public.remove_device_push_token(
  p_shop_id uuid,
  p_token text
)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_removed boolean;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required.' using errcode = '42501';
  end if;

  update public.device_push_tokens
  set revoked_at = pg_catalog.now(),
      updated_at = pg_catalog.now()
  where shop_id = p_shop_id
    and user_id = auth.uid()
    and token = btrim(p_token)
    and revoked_at is null;

  v_removed := found;
  return v_removed;
end;
$$;

revoke all on function public.remove_device_push_token(uuid, text) from public, anon, authenticated;
grant execute on function public.remove_device_push_token(uuid, text) to authenticated;

create function public.save_notification_preferences(
  p_shop_id uuid,
  p_push_enabled boolean,
  p_sms_enabled boolean,
  p_whatsapp_enabled boolean,
  p_order_updates boolean,
  p_payment_updates boolean,
  p_low_stock_alerts boolean
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required.' using errcode = '42501';
  end if;

  insert into public.notification_preferences (
    shop_id, user_id, push_enabled, sms_enabled, whatsapp_enabled,
    order_updates, payment_updates, low_stock_alerts
  )
  values (
    p_shop_id, auth.uid(), p_push_enabled, p_sms_enabled, p_whatsapp_enabled,
    p_order_updates, p_payment_updates, p_low_stock_alerts
  )
  on conflict (shop_id, user_id) do update
  set push_enabled = excluded.push_enabled,
      sms_enabled = excluded.sms_enabled,
      whatsapp_enabled = excluded.whatsapp_enabled,
      order_updates = excluded.order_updates,
      payment_updates = excluded.payment_updates,
      low_stock_alerts = excluded.low_stock_alerts,
      updated_at = pg_catalog.now()
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.save_notification_preferences(
  uuid, boolean, boolean, boolean, boolean, boolean, boolean
) from public, anon, authenticated;
grant execute on function public.save_notification_preferences(
  uuid, boolean, boolean, boolean, boolean, boolean, boolean
) to authenticated;

create function public.complete_notification_attempt(
  p_outbox_id uuid,
  p_success boolean,
  p_error text
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_attempt_count integer;
  v_max_attempts integer;
begin
  select attempt_count + 1, max_attempts
    into v_attempt_count, v_max_attempts
    from public.notification_outbox
   where id = p_outbox_id
   for update;

  if not found then
    return;
  end if;

  if p_success then
    update public.notification_outbox
    set status = 'sent',
        attempt_count = v_attempt_count,
        delivered_at = pg_catalog.now(),
        processed_at = pg_catalog.now(),
        last_error = null,
        updated_at = pg_catalog.now()
    where id = p_outbox_id;
  elsif v_attempt_count >= v_max_attempts then
    update public.notification_outbox
    set status = 'failed',
        attempt_count = v_attempt_count,
        processed_at = pg_catalog.now(),
        last_error = pg_catalog.left(nullif(p_error, ''), 2000),
        updated_at = pg_catalog.now()
    where id = p_outbox_id;
  else
    update public.notification_outbox
    set status = 'pending',
        attempt_count = v_attempt_count,
        next_attempt_at = pg_catalog.now()
          + (pg_catalog.power(2::numeric, v_attempt_count) * interval '1 minute'),
        last_error = pg_catalog.left(nullif(p_error, ''), 2000),
        updated_at = pg_catalog.now()
    where id = p_outbox_id;
  end if;
end;
$$;

revoke all on function public.complete_notification_attempt(uuid, boolean, text)
  from public, anon, authenticated;
grant execute on function public.complete_notification_attempt(uuid, boolean, text)
  to service_role;

create function public.enqueue_order_push_notifications()
returns trigger
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_event_type text;
  v_customer_user_id uuid;
  v_membership record;
  v_preferences public.notification_preferences%rowtype;
begin
  v_event_type := case
    when tg_op = 'INSERT' then 'order_requested'
    else 'order_status_' || new.status::text
  end;

  select customer.user_id
    into v_customer_user_id
    from public.customers as customer
   where customer.id = new.customer_id
     and customer.shop_id = new.shop_id;

  if v_customer_user_id is not null then
    select * into v_preferences
    from public.notification_preferences
    where shop_id = new.shop_id
      and user_id = v_customer_user_id;

    if tg_op = 'UPDATE' and coalesce(v_preferences.push_enabled, true)
      and coalesce(v_preferences.order_updates, true) then
      insert into public.notification_outbox (
        shop_id, recipient_user_id, event_type, channel, payload, idempotency_key
      )
      values (
        new.shop_id,
        v_customer_user_id,
        v_event_type,
        'push',
        pg_catalog.jsonb_build_object(
          'orderId', new.id,
          'orderNumber', new.order_number,
          'status', new.status
        ),
        pg_catalog.md5(
          'push:order:' || new.shop_id::text || ':' || new.id::text || ':'
          || v_event_type || ':' || v_customer_user_id::text
        )::uuid
      )
      on conflict (shop_id, idempotency_key) do nothing;
    end if;
  end if;

  for v_membership in
    select membership.user_id
    from public.shop_memberships as membership
    where membership.shop_id = new.shop_id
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
    select * into v_preferences
    from public.notification_preferences
    where shop_id = new.shop_id
      and user_id = v_membership.user_id;

    if coalesce(v_preferences.push_enabled, true)
      and coalesce(v_preferences.order_updates, true) then
      insert into public.notification_outbox (
        shop_id, recipient_user_id, event_type, channel, payload, idempotency_key
      )
      values (
        new.shop_id,
        v_membership.user_id,
        v_event_type,
        'push',
        pg_catalog.jsonb_build_object(
          'orderId', new.id,
          'orderNumber', new.order_number,
          'status', new.status
        ),
        pg_catalog.md5(
          'push:order:' || new.shop_id::text || ':' || new.id::text || ':'
          || v_event_type || ':' || v_membership.user_id::text
        )::uuid
      )
      on conflict (shop_id, idempotency_key) do nothing;
    end if;
  end loop;

  return new;
end;
$$;

revoke all on function public.enqueue_order_push_notifications() from public, anon, authenticated;

create trigger orders_push_notification_outbox
  after insert or update of status on public.orders
  for each row
  execute function public.enqueue_order_push_notifications();

create function public.enqueue_payment_push_notifications()
returns trigger
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_order public.orders%rowtype;
  v_customer_user_id uuid;
  v_membership record;
  v_preferences public.notification_preferences%rowtype;
begin
  if tg_op <> 'INSERT' or new.status <> 'completed' then
    return new;
  end if;

  select * into v_order
  from public.orders
  where id = new.order_id and shop_id = new.shop_id;

  select customer.user_id into v_customer_user_id
  from public.customers as customer
  where customer.id = v_order.customer_id
    and customer.shop_id = v_order.shop_id;

  if v_customer_user_id is not null then
    select * into v_preferences
    from public.notification_preferences
    where shop_id = new.shop_id and user_id = v_customer_user_id;
    if coalesce(v_preferences.push_enabled, true)
      and coalesce(v_preferences.payment_updates, true) then
      insert into public.notification_outbox (
        shop_id, recipient_user_id, event_type, channel, payload, idempotency_key
      )
      values (
        new.shop_id,
        v_customer_user_id,
        'payment_received',
        'push',
        pg_catalog.jsonb_build_object(
          'orderId', v_order.id,
          'orderNumber', v_order.order_number
        ),
        pg_catalog.md5(
          'push:payment:' || new.shop_id::text || ':' || new.id::text
          || ':' || v_customer_user_id::text
        )::uuid
      )
      on conflict (shop_id, idempotency_key) do nothing;
    end if;
  end if;

  for v_membership in
    select membership.user_id
    from public.shop_memberships as membership
    where membership.shop_id = new.shop_id
      and membership.membership_status = 'active'
      and (
        membership.role = 'owner'
        or exists (
          select 1
          from public.shop_membership_permissions as permission
          where permission.membership_id = membership.id
            and permission.shop_id = membership.shop_id
            and permission.permission in ('view_payments', 'manage_payments')
        )
      )
  loop
    select * into v_preferences
    from public.notification_preferences
    where shop_id = new.shop_id and user_id = v_membership.user_id;
    if coalesce(v_preferences.push_enabled, true)
      and coalesce(v_preferences.payment_updates, true) then
      insert into public.notification_outbox (
        shop_id, recipient_user_id, event_type, channel, payload, idempotency_key
      )
      values (
        new.shop_id,
        v_membership.user_id,
        'payment_received',
        'push',
        pg_catalog.jsonb_build_object(
          'orderId', v_order.id,
          'orderNumber', v_order.order_number
        ),
        pg_catalog.md5(
          'push:payment:' || new.shop_id::text || ':' || new.id::text
          || ':' || v_membership.user_id::text
        )::uuid
      )
      on conflict (shop_id, idempotency_key) do nothing;
    end if;
  end loop;

  return new;
end;
$$;

revoke all on function public.enqueue_payment_push_notifications() from public, anon, authenticated;

create trigger payments_push_notification_outbox
  after insert on public.payments
  for each row
  execute function public.enqueue_payment_push_notifications();

create function public.enqueue_low_stock_push_notifications()
returns trigger
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_product public.products%rowtype;
  v_membership record;
  v_preferences public.notification_preferences%rowtype;
begin
  if new.available_to_sell > coalesce(
    (select low_stock_threshold_base
     from public.products
     where id = new.product_id and shop_id = new.shop_id),
    0
  ) then
    return new;
  end if;
  if tg_op = 'UPDATE'
    and old.available_to_sell <= coalesce(
      (select low_stock_threshold_base
       from public.products
       where id = new.product_id and shop_id = new.shop_id),
      0
    ) then
    return new;
  end if;

  select * into v_product
  from public.products
  where id = new.product_id and shop_id = new.shop_id;

  for v_membership in
    select membership.user_id
    from public.shop_memberships as membership
    where membership.shop_id = new.shop_id
      and membership.membership_status = 'active'
      and (
        membership.role = 'owner'
        or exists (
          select 1
          from public.shop_membership_permissions as permission
          where permission.membership_id = membership.id
            and permission.shop_id = membership.shop_id
            and permission.permission in ('view_inventory', 'manage_inventory')
        )
      )
  loop
    select * into v_preferences
    from public.notification_preferences
    where shop_id = new.shop_id and user_id = v_membership.user_id;
    if coalesce(v_preferences.push_enabled, true)
      and coalesce(v_preferences.low_stock_alerts, true) then
      insert into public.notification_outbox (
        shop_id, recipient_user_id, event_type, channel, payload, idempotency_key
      )
      values (
        new.shop_id,
        v_membership.user_id,
        'low_stock',
        'push',
        pg_catalog.jsonb_build_object(
          'productId', v_product.id,
          'productName', v_product.name
        ),
        pg_catalog.md5(
          'push:low-stock:' || new.shop_id::text || ':' || new.product_id::text
          || ':' || v_membership.user_id::text
        )::uuid
      )
      on conflict (shop_id, idempotency_key) do nothing;
    end if;
  end loop;

  return new;
end;
$$;

revoke all on function public.enqueue_low_stock_push_notifications()
  from public, anon, authenticated;

create trigger inventory_low_stock_push_notification_outbox
  after insert or update
  on public.inventory_balances
  for each row
  execute function public.enqueue_low_stock_push_notifications();
