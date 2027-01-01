alter table public.shop_settings
  add column store_city text not null default ''
    check (length(btrim(store_city)) <= 100);

grant update (
  store_name,
  store_city,
  default_language,
  supported_languages,
  currency,
  timezone,
  pickup_open_time,
  pickup_close_time,
  pickup_days,
  pickup_window_minutes,
  minimum_advance_notice_minutes,
  support_phone
) on public.shop_settings to authenticated;

create table public.shop_owner_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.user_profiles(id) on delete cascade,
  store_name text not null check (length(btrim(store_name)) between 1 and 120),
  store_city text not null check (length(btrim(store_city)) between 1 and 100),
  support_phone text check (
    support_phone is null or support_phone ~ '^\+[1-9][0-9]{7,14}$'
  ),
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  shop_id uuid references public.shops(id) on delete set null,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint shop_owner_applications_approval_fields check (
    (status = 'pending' and shop_id is null and reviewed_at is null)
    or (status = 'approved' and shop_id is not null and reviewed_at is not null)
    or (status = 'rejected' and shop_id is null and reviewed_at is not null)
  )
);

create unique index shop_owner_applications_one_pending_per_user
  on public.shop_owner_applications(user_id)
  where status = 'pending';
create index shop_owner_applications_status_created_idx
  on public.shop_owner_applications(status, created_at);

create trigger shop_owner_applications_set_updated_at
  before update on public.shop_owner_applications
  for each row execute function public.set_updated_at();

alter table public.shop_owner_applications enable row level security;
revoke all on public.shop_owner_applications from public, anon, authenticated;
grant select on public.shop_owner_applications to authenticated;

create policy shop_owner_applications_select_self
  on public.shop_owner_applications for select to authenticated
  using (user_id = (select auth.uid()));

create function public.submit_shop_owner_application(
  p_store_name text,
  p_store_city text,
  p_support_phone text default null
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_user_id uuid := auth.uid();
  v_application_id uuid;
  v_store_name text := pg_catalog.btrim(p_store_name);
  v_store_city text := pg_catalog.btrim(p_store_city);
  v_support_phone text := nullif(pg_catalog.btrim(p_support_phone), '');
begin
  if v_user_id is null then
    raise exception 'Authentication is required.' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.user_profiles where id = v_user_id
  ) then
    raise exception 'Complete customer profile setup before applying.' using errcode = '22023';
  end if;
  if pg_catalog.length(v_store_name) not between 1 and 120 then
    raise exception 'Store name must be between 1 and 120 characters.' using errcode = '22023';
  end if;
  if pg_catalog.length(v_store_city) not between 1 and 100 then
    raise exception 'City must be between 1 and 100 characters.' using errcode = '22023';
  end if;
  if v_support_phone is not null
    and v_support_phone !~ '^\+[1-9][0-9]{7,14}$' then
    raise exception 'Support phone must be in E.164 format.' using errcode = '22023';
  end if;

  insert into public.shop_owner_applications (
    user_id, store_name, store_city, support_phone
  ) values (
    v_user_id, v_store_name, v_store_city, v_support_phone
  )
  on conflict (user_id) where status = 'pending' do nothing
  returning id into v_application_id;

  if v_application_id is null then
    select id into v_application_id
      from public.shop_owner_applications
     where user_id = v_user_id
       and status = 'pending';
  end if;

  return v_application_id;
end;
$$;

revoke all on function public.submit_shop_owner_application(text, text, text)
  from public, anon, authenticated;
grant execute on function public.submit_shop_owner_application(text, text, text)
  to authenticated;

create function public.approve_shop_owner_application(p_application_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_application public.shop_owner_applications%rowtype;
  v_shop_id uuid;
begin
  select * into v_application
    from public.shop_owner_applications
   where id = p_application_id
   for update;

  if v_application.id is null then
    raise exception 'Owner application was not found.' using errcode = '22023';
  end if;
  if v_application.status = 'approved' and v_application.shop_id is not null then
    return pg_catalog.jsonb_build_object(
      'applicationId', v_application.id,
      'shopId', v_application.shop_id,
      'status', 'approved'
    );
  end if;
  if v_application.status <> 'pending' then
    raise exception 'Only pending applications can be approved.' using errcode = '22023';
  end if;

  insert into public.shops default values returning id into v_shop_id;
  insert into public.shop_settings (
    shop_id, store_name, store_city, support_phone
  ) values (
    v_shop_id,
    v_application.store_name,
    v_application.store_city,
    v_application.support_phone
  );
  insert into public.shop_memberships (
    shop_id, user_id, role, membership_status
  ) values (
    v_shop_id, v_application.user_id, 'owner', 'active'
  );
  update public.shop_owner_applications
     set status = 'approved',
         shop_id = v_shop_id,
         reviewed_by = auth.uid(),
         reviewed_at = pg_catalog.now()
   where id = v_application.id;

  return pg_catalog.jsonb_build_object(
    'applicationId', v_application.id,
    'shopId', v_shop_id,
    'status', 'approved'
  );
end;
$$;

revoke all on function public.approve_shop_owner_application(uuid)
  from public, anon, authenticated;
grant execute on function public.approve_shop_owner_application(uuid) to service_role;

create function public.reject_shop_owner_application(p_application_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_application public.shop_owner_applications%rowtype;
begin
  select * into v_application
    from public.shop_owner_applications
   where id = p_application_id
   for update;

  if v_application.id is null then
    raise exception 'Owner application was not found.' using errcode = '22023';
  end if;
  if v_application.status <> 'pending' then
    raise exception 'Only pending applications can be rejected.' using errcode = '22023';
  end if;

  update public.shop_owner_applications
     set status = 'rejected',
         reviewed_by = auth.uid(),
         reviewed_at = pg_catalog.now()
   where id = v_application.id;

  return pg_catalog.jsonb_build_object(
    'applicationId', v_application.id,
    'status', 'rejected'
  );
end;
$$;

revoke all on function public.reject_shop_owner_application(uuid)
  from public, anon, authenticated;
grant execute on function public.reject_shop_owner_application(uuid) to service_role;

create function public.accept_shop_staff_invitation(p_shop_id uuid)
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

  select * into v_membership
    from public.shop_memberships
   where shop_id = p_shop_id
     and user_id = auth.uid()
     and role = 'staff'
   for update;

  if v_membership.id is null then
    raise exception 'No staff invitation exists for this store.' using errcode = '22023';
  end if;
  if v_membership.membership_status = 'suspended' then
    raise exception 'Suspended staff access cannot be accepted.' using errcode = '42501';
  end if;

  if v_membership.membership_status = 'invited' then
    update public.shop_memberships
       set membership_status = 'active',
           updated_at = pg_catalog.now()
     where id = v_membership.id
    returning * into v_membership;
  end if;

  return pg_catalog.jsonb_build_object(
    'membershipId', v_membership.id,
    'shopId', v_membership.shop_id,
    'status', v_membership.membership_status
  );
end;
$$;

revoke all on function public.accept_shop_staff_invitation(uuid)
  from public, anon, authenticated;
grant execute on function public.accept_shop_staff_invitation(uuid) to authenticated;
