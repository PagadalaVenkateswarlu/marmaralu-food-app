create table public.in_app_notifications (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  recipient_user_id uuid not null references public.user_profiles(id) on delete cascade,
  event_type text not null check (length(btrim(event_type)) between 1 and 100),
  entity_table text not null check (length(btrim(entity_table)) between 1 and 100),
  entity_id uuid not null,
  payload jsonb not null check (pg_catalog.jsonb_typeof(payload) = 'object'),
  read_at timestamptz,
  idempotency_key uuid not null,
  created_at timestamptz not null default pg_catalog.now(),
  constraint in_app_notifications_recipient_shop_key_unique
    unique (shop_id, recipient_user_id, idempotency_key)
);

create index in_app_notifications_recipient_unread_created_idx
  on public.in_app_notifications (recipient_user_id, created_at desc)
  where read_at is null;
create index in_app_notifications_recipient_created_idx
  on public.in_app_notifications (recipient_user_id, created_at desc);

alter table public.in_app_notifications enable row level security;
revoke all on public.in_app_notifications from public, anon, authenticated;
grant select, update (read_at) on public.in_app_notifications to authenticated;

create policy in_app_notifications_select_self
  on public.in_app_notifications for select to authenticated
  using (recipient_user_id = (select auth.uid()));

create policy in_app_notifications_update_self
  on public.in_app_notifications for update to authenticated
  using (recipient_user_id = (select auth.uid()))
  with check (
    recipient_user_id = (select auth.uid())
    and read_at is not null
  );

create function public.list_my_notifications(p_limit integer default 50)
returns jsonb
language sql
stable
security definer
set search_path = ''
set row_security = off
as $$
  select coalesce(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'id', notification.id,
        'shopId', notification.shop_id,
        'eventType', notification.event_type,
        'entityTable', notification.entity_table,
        'entityId', notification.entity_id,
        'payload', notification.payload,
        'readAt', notification.read_at,
        'createdAt', notification.created_at
      ) order by notification.created_at desc
    ),
    '[]'::jsonb
  )
  from (
    select *
    from public.in_app_notifications
    where recipient_user_id = auth.uid()
    order by created_at desc
    limit greatest(1, least(p_limit, 100))
  ) as notification;
$$;

revoke all on function public.list_my_notifications(integer) from public, anon, authenticated;
grant execute on function public.list_my_notifications(integer) to authenticated;

create function public.mark_notification_read(p_notification_id uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_updated boolean;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required.' using errcode = '42501';
  end if;

  update public.in_app_notifications
  set read_at = coalesce(read_at, pg_catalog.now())
  where id = p_notification_id
    and recipient_user_id = auth.uid();

  v_updated := found;
  return v_updated;
end;
$$;

revoke all on function public.mark_notification_read(uuid) from public, anon, authenticated;
grant execute on function public.mark_notification_read(uuid) to authenticated;

create function public.mark_all_notifications_read()
returns integer
language plpgsql
volatile
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_count integer;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required.' using errcode = '42501';
  end if;

  update public.in_app_notifications
  set read_at = pg_catalog.now()
  where recipient_user_id = auth.uid()
    and read_at is null;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.mark_all_notifications_read() from public, anon, authenticated;
grant execute on function public.mark_all_notifications_read() to authenticated;

create function public.create_order_realtime_notifications()
returns trigger
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_customer_user_id uuid;
  v_membership record;
  v_event_type text;
  v_idempotency_key uuid;
begin
  v_event_type := case
    when tg_op = 'INSERT' then 'order_requested'
    else 'order_status_' || new.status::text
  end;

  v_idempotency_key := pg_catalog.md5(
    'order:' || new.shop_id::text || ':' || new.id::text || ':' || v_event_type || ':customer'
  )::uuid;
  select customer.user_id
    into v_customer_user_id
    from public.customers as customer
   where customer.id = new.customer_id
     and customer.shop_id = new.shop_id;

  if v_customer_user_id is not null then
    insert into public.in_app_notifications (
      shop_id, recipient_user_id, event_type, entity_table, entity_id, payload, idempotency_key
    )
    values (
      new.shop_id,
      v_customer_user_id,
      v_event_type,
      'orders',
      new.id,
      pg_catalog.jsonb_build_object(
        'orderId', new.id,
        'orderNumber', new.order_number,
        'status', new.status
      ),
      v_idempotency_key
    )
    on conflict (shop_id, recipient_user_id, idempotency_key) do nothing;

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
    insert into public.in_app_notifications (
      shop_id, recipient_user_id, event_type, entity_table, entity_id, payload, idempotency_key
    )
    values (
      new.shop_id,
      v_membership.user_id,
      v_event_type,
      'orders',
      new.id,
      pg_catalog.jsonb_build_object(
        'orderId', new.id,
        'orderNumber', new.order_number,
        'status', new.status
      ),
      pg_catalog.md5(
        'order:' || new.shop_id::text || ':' || new.id::text || ':'
        || v_event_type || ':staff:' || v_membership.user_id::text
      )::uuid
    )
    on conflict (shop_id, recipient_user_id, idempotency_key) do nothing;
  end loop;

  return new;
end;
$$;

revoke all on function public.create_order_realtime_notifications() from public, anon, authenticated;

create trigger orders_realtime_notifications
  after insert or update of status on public.orders
  for each row
  execute function public.create_order_realtime_notifications();

do $$
begin
  if not exists (
    select 1
    from pg_catalog.pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'orders'
  ) then
    alter publication supabase_realtime add table public.orders;
  end if;
  if not exists (
    select 1
    from pg_catalog.pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'order_events'
  ) then
    alter publication supabase_realtime add table public.order_events;
  end if;
  if not exists (
    select 1
    from pg_catalog.pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'in_app_notifications'
  ) then
    alter publication supabase_realtime add table public.in_app_notifications;
  end if;
end;
$$;
