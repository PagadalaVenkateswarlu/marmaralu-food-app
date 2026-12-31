create table public.worker_health (
  id uuid primary key default gen_random_uuid(),
  worker_name text not null check (length(btrim(worker_name)) between 1 and 100),
  environment text not null check (environment in ('local', 'preview', 'production')),
  status text not null check (status in ('ok', 'degraded', 'failed')),
  correlation_id text,
  processed_count integer not null default 0 check (processed_count >= 0),
  error_code text,
  created_at timestamptz not null default pg_catalog.now()
);

create index worker_health_worker_created_idx
  on public.worker_health (worker_name, created_at desc);

alter table public.worker_health enable row level security;
revoke all on public.worker_health from public, anon, authenticated;

create table public.abuse_rate_limits (
  id uuid primary key default gen_random_uuid(),
  subject_type text not null check (subject_type in ('user', 'ip')),
  subject_key text not null check (length(btrim(subject_key)) between 1 and 512),
  action_type text not null check (action_type in ('otp', 'order', 'chat', 'upload', 'translation', 'call_token')),
  window_started_at timestamptz not null default pg_catalog.now(),
  hit_count integer not null default 1 check (hit_count >= 1),
  constraint abuse_rate_limits_subject_action_unique
    unique (subject_type, subject_key, action_type)
);

alter table public.abuse_rate_limits enable row level security;
revoke all on public.abuse_rate_limits from public, anon, authenticated;

create table public.data_retention_policies (
  id uuid primary key default gen_random_uuid(),
  entity_type text unique not null check (
    entity_type in ('profile', 'conversation', 'voice', 'call_metadata')
  ),
  retention_days integer not null check (retention_days between 1 and 3650),
  delete_method text not null check (delete_method in ('anonymize', 'delete')),
  updated_at timestamptz not null default pg_catalog.now()
);

insert into public.data_retention_policies (entity_type, retention_days, delete_method) values
  ('profile', 3650, 'anonymize'),
  ('conversation', 365, 'delete'),
  ('voice', 30, 'delete'),
  ('call_metadata', 365, 'delete')
on conflict (entity_type) do nothing;

alter table public.data_retention_policies enable row level security;
revoke all on public.data_retention_policies from public, anon, authenticated;

create function public.consume_abuse_limit(
  p_action_type text,
  p_subject_type text,
  p_subject_key text,
  p_window_seconds integer,
  p_max_hits integer
)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_row public.abuse_rate_limits%rowtype;
begin
  if p_action_type not in ('otp', 'order', 'chat', 'upload', 'translation', 'call_token')
    or p_subject_type not in ('user', 'ip') then
    return false;
  end if;
  if p_window_seconds < 1 or p_max_hits < 1 or p_max_hits > 1000 then
    return false;
  end if;

  select * into v_row
  from public.abuse_rate_limits
  where subject_type = p_subject_type
    and subject_key = p_subject_key
    and action_type = p_action_type
  for update;

  if v_row.id is null then
    insert into public.abuse_rate_limits (
      subject_type, subject_key, action_type, window_started_at, hit_count
    )
    values (p_subject_type, p_subject_key, p_action_type, pg_catalog.now(), 1);
    return true;
  end if;

  if v_row.window_started_at + make_interval(secs => p_window_seconds) <= pg_catalog.now() then
    update public.abuse_rate_limits
    set window_started_at = pg_catalog.now(),
        hit_count = 1
    where id = v_row.id;
    return true;
  end if;

  if v_row.hit_count >= p_max_hits then
    return false;
  end if;

  update public.abuse_rate_limits
  set hit_count = hit_count + 1
  where id = v_row.id;
  return true;
end;
$$;

revoke all on function public.consume_abuse_limit(text, text, text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.consume_abuse_limit(text, text, text, integer, integer)
  to service_role;

create function public.record_worker_health(
  p_worker_name text,
  p_environment text,
  p_status text,
  p_correlation_id text,
  p_processed_count integer,
  p_error_code text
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
  insert into public.worker_health (
    worker_name, environment, status, correlation_id,
    processed_count, error_code
  )
  values (
    btrim(p_worker_name), p_environment, p_status, p_correlation_id,
    greatest(p_processed_count, 0), nullif(btrim(p_error_code), '')
  )
  returning id into v_id;
  return v_id;
end;
$$;

revoke all on function public.record_worker_health(text, text, text, text, integer, text)
  from public, anon, authenticated;
grant execute on function public.record_worker_health(text, text, text, text, integer, text)
  to service_role;

create function public.request_profile_deletion(p_reason text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_request_id uuid := gen_random_uuid();
begin
  if auth.uid() is null then
    raise exception 'Authentication is required.' using errcode = '42501';
  end if;
  insert into public.audit_events (
    shop_id, actor_id, action, entity_table, entity_id, new_values
  )
  select shop_membership.shop_id,
         auth.uid(),
         'profile_deletion_requested',
         'user_profiles',
         auth.uid(),
         jsonb_build_object('reason', btrim(p_reason), 'requestId', v_request_id)
  from public.shop_memberships as shop_membership
  where shop_membership.user_id = auth.uid()
    and shop_membership.membership_status = 'active'
  limit 1;
  return v_request_id;
end;
$$;

revoke all on function public.request_profile_deletion(text)
  from public, anon, authenticated;
grant execute on function public.request_profile_deletion(text)
  to authenticated;
