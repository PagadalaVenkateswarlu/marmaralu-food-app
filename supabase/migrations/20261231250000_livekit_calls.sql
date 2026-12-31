create type public.call_status as enum (
  'created',
  'ringing',
  'accepted',
  'rejected',
  'missed',
  'ended',
  'cancelled'
);
create type public.call_kind as enum ('audio', 'video');

create table public.call_sessions (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete restrict,
  conversation_id uuid not null,
  caller_id uuid not null references public.user_profiles(id) on delete restrict,
  callee_id uuid not null references public.user_profiles(id) on delete restrict,
  kind public.call_kind not null,
  status public.call_status not null default 'created',
  outcome text check (
    outcome is null
    or outcome in ('accepted', 'rejected', 'missed', 'ended', 'cancelled')
  ),
  started_at timestamptz,
  ended_at timestamptz,
  duration_seconds integer check (duration_seconds is null or duration_seconds >= 0),
  recording_enabled boolean not null default false,
  idempotency_key uuid not null,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint call_sessions_conversation_fk
    foreign key (conversation_id, shop_id)
    references public.conversations(id, shop_id) on delete cascade,
  constraint call_sessions_participants_distinct
    check (caller_id <> callee_id),
  constraint call_sessions_shop_idempotency_unique
    unique (shop_id, conversation_id, idempotency_key)
);

create index call_sessions_conversation_created_idx
  on public.call_sessions (conversation_id, created_at desc);
create index call_sessions_participant_created_idx
  on public.call_sessions (caller_id, callee_id, created_at desc);

alter table public.call_sessions enable row level security;
revoke all on public.call_sessions from public, anon, authenticated;
grant select on public.call_sessions to authenticated;

create policy call_sessions_participant_select
  on public.call_sessions for select to authenticated
  using (
    public.can_access_conversation(conversation_id)
    and (caller_id = (select auth.uid()) or callee_id = (select auth.uid()))
  );

create function public.create_call_session(
  p_conversation_id uuid,
  p_kind public.call_kind,
  p_idempotency_key uuid
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_conversation public.conversations%rowtype;
  v_callee uuid;
  v_existing uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required.' using errcode = '42501';
  end if;
  if not public.can_access_conversation(p_conversation_id) then
    raise exception 'Conversation participant access is required.' using errcode = '42501';
  end if;

  select * into v_conversation
  from public.conversations
  where id = p_conversation_id;
  if v_conversation.status <> 'open' then
    raise exception 'Conversation is not open.' using errcode = '22023';
  end if;

  select id into v_existing
  from public.call_sessions
  where conversation_id = p_conversation_id
    and idempotency_key = p_idempotency_key;
  if v_existing is not null then
    return v_existing;
  end if;

  select participant.user_id into v_callee
  from public.conversation_participants as participant
  where participant.conversation_id = p_conversation_id
    and participant.left_at is null
    and participant.user_id <> auth.uid()
  order by joined_at
  limit 1;
  if v_callee is null then
    raise exception 'No other conversation participant is available.' using errcode = '22023';
  end if;

  insert into public.call_sessions (
    shop_id, conversation_id, caller_id, callee_id, kind,
    status, idempotency_key
  )
  values (
    v_conversation.shop_id,
    p_conversation_id,
    auth.uid(),
    v_callee,
    p_kind,
    'ringing',
    p_idempotency_key
  )
  returning id into v_existing;

  insert into public.in_app_notifications (
    shop_id, recipient_user_id, event_type, entity_table, entity_id,
    payload, idempotency_key
  )
  values (
    v_conversation.shop_id,
    v_callee,
    'incoming_call',
    'call_sessions',
    v_existing,
    pg_catalog.jsonb_build_object(
      'callId', v_existing,
      'conversationId', p_conversation_id,
      'kind', p_kind
    ),
    pg_catalog.md5(
      'call:' || v_conversation.shop_id::text || ':' || v_existing::text
      || ':' || v_callee::text
    )::uuid
  )
  on conflict (shop_id, recipient_user_id, idempotency_key) do nothing;

  return v_existing;
end;
$$;

revoke all on function public.create_call_session(uuid, public.call_kind, uuid)
  from public, anon, authenticated;
grant execute on function public.create_call_session(uuid, public.call_kind, uuid)
  to authenticated;

create function public.update_call_session(
  p_call_id uuid,
  p_action text
)
returns public.call_status
language plpgsql
volatile
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_call public.call_sessions%rowtype;
  v_next public.call_status;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required.' using errcode = '42501';
  end if;
  select * into v_call
  from public.call_sessions
  where id = p_call_id;
  if v_call.id is null
    or (auth.uid() <> v_call.caller_id and auth.uid() <> v_call.callee_id)
    or not public.can_access_conversation(v_call.conversation_id) then
    raise exception 'Call participant access is required.' using errcode = '42501';
  end if;

  v_next := case p_action
    when 'accept' then 'accepted'
    when 'reject' then 'rejected'
    when 'miss' then 'missed'
    when 'cancel' then 'cancelled'
    when 'end' then 'ended'
    else null
  end;
  if v_next is null then
    raise exception 'Invalid call action.' using errcode = '22023';
  end if;

  if p_action = 'accept' and auth.uid() <> v_call.callee_id then
    raise exception 'Only the callee may accept.' using errcode = '42501';
  end if;
  if p_action in ('reject', 'miss') and auth.uid() <> v_call.callee_id then
    raise exception 'Only the callee may reject or mark missed.' using errcode = '42501';
  end if;

  if v_call.status in ('accepted', 'rejected', 'missed', 'ended', 'cancelled') then
    return v_call.status;
  end if;

  update public.call_sessions
  set status = v_next,
      outcome = case
        when p_action in ('accept', 'reject', 'miss', 'cancel', 'end')
        then v_next::text
        else outcome
      end,
      started_at = case
        when p_action = 'accept' and started_at is null then pg_catalog.now()
        else started_at
      end,
      ended_at = case
        when p_action in ('reject', 'miss', 'cancel', 'end') then pg_catalog.now()
        else ended_at
      end,
      duration_seconds = case
        when p_action = 'end' and started_at is not null
        then greatest(
          0,
          floor(
            extract(epoch from (pg_catalog.now() - started_at))
          )::integer
        )
        else duration_seconds
      end,
      updated_at = pg_catalog.now()
  where id = p_call_id
  returning status into v_next;

  return v_next;
end;
$$;

revoke all on function public.update_call_session(uuid, text) from public, anon, authenticated;
grant execute on function public.update_call_session(uuid, text) to authenticated;
