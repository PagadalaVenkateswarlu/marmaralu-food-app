do $$
begin
  if not exists (
    select 1
    from pg_catalog.pg_constraint
    where conname = 'call_sessions_id_conversation_shop_unique'
      and conrelid = 'public.call_sessions'::regclass
  ) then
    alter table public.call_sessions
      add constraint call_sessions_id_conversation_shop_unique
      unique (id, conversation_id, shop_id);
  end if;
end;
$$;

create type public.translated_audio_mode as enum ('original', 'translated');
create type public.translated_call_status as enum ('disabled', 'starting', 'active', 'delayed', 'unavailable', 'ended');

create table public.translated_call_sessions (
  id uuid primary key default gen_random_uuid(),
  call_id uuid not null,
  conversation_id uuid not null,
  shop_id uuid not null,
  status public.translated_call_status not null default 'disabled',
  provider text,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint translated_call_sessions_call_fk
    foreign key (call_id, conversation_id, shop_id)
    references public.call_sessions(id, conversation_id, shop_id) on delete cascade,
  constraint translated_call_sessions_call_unique unique (call_id)
);

create table public.translated_call_participants (
  id uuid primary key default gen_random_uuid(),
  translated_call_id uuid not null,
  call_id uuid not null,
  user_id uuid not null references public.user_profiles(id) on delete restrict,
  spoken_language text not null
    check (spoken_language in ('te-IN', 'en-US', 'hi-IN')),
  listening_language text not null
    check (listening_language in ('te-IN', 'en-US', 'hi-IN')),
  audio_mode public.translated_audio_mode not null default 'translated',
  captions_enabled boolean not null default true,
  updated_at timestamptz not null default pg_catalog.now(),
  constraint translated_call_participants_call_unique
    unique (call_id, user_id),
  constraint translated_call_participants_session_fk
    foreign key (translated_call_id)
    references public.translated_call_sessions(id) on delete cascade
);

create table public.translated_call_usage (
  id uuid primary key default gen_random_uuid(),
  translated_call_id uuid not null references public.translated_call_sessions(id) on delete cascade,
  call_id uuid not null,
  participant_id uuid references public.user_profiles(id) on delete set null,
  provider text not null,
  duration_seconds integer not null check (duration_seconds >= 0),
  character_count integer not null default 0 check (character_count >= 0),
  status text not null check (status in ('started', 'delayed', 'completed', 'failed', 'ended')),
  error_code text,
  created_at timestamptz not null default pg_catalog.now()
);

alter table public.translated_call_sessions enable row level security;
alter table public.translated_call_participants enable row level security;
alter table public.translated_call_usage enable row level security;

revoke all on public.translated_call_sessions from public, anon, authenticated;
revoke all on public.translated_call_participants from public, anon, authenticated;
revoke all on public.translated_call_usage from public, anon, authenticated;
grant select on public.translated_call_sessions to authenticated;
grant select on public.translated_call_participants to authenticated;
grant select on public.translated_call_usage to authenticated;

create policy translated_call_sessions_participant_select
  on public.translated_call_sessions for select to authenticated
  using (
    exists (
      select 1
      from public.call_sessions as call
      where call.id = translated_call_sessions.call_id
        and (call.caller_id = (select auth.uid()) or call.callee_id = (select auth.uid()))
    )
  );

create policy translated_call_participants_participant_select
  on public.translated_call_participants for select to authenticated
  using (
    exists (
      select 1
      from public.call_sessions as call
      where call.id = translated_call_participants.call_id
        and (call.caller_id = (select auth.uid()) or call.callee_id = (select auth.uid()))
    )
  );

create policy translated_call_usage_participant_select
  on public.translated_call_usage for select to authenticated
  using (
    exists (
      select 1
      from public.call_sessions as call
      where call.id = translated_call_usage.call_id
        and (call.caller_id = (select auth.uid()) or call.callee_id = (select auth.uid()))
    )
  );

create function public.configure_translated_call(
  p_call_id uuid,
  p_spoken_language text,
  p_listening_language text,
  p_audio_mode public.translated_audio_mode,
  p_captions_enabled boolean
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_call public.call_sessions%rowtype;
  v_translated public.translated_call_sessions%rowtype;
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
    raise exception 'Translated-call participant access is required.' using errcode = '42501';
  end if;
  if v_call.status in ('rejected', 'missed', 'ended', 'cancelled') then
    raise exception 'Call is not active.' using errcode = '22023';
  end if;
  if p_spoken_language not in ('te-IN', 'en-US', 'hi-IN')
    or p_listening_language not in ('te-IN', 'en-US', 'hi-IN') then
    raise exception 'Unsupported translated-call locale.' using errcode = '22023';
  end if;

  select * into v_translated
  from public.translated_call_sessions
  where call_id = p_call_id;
  if v_translated.id is null then
    insert into public.translated_call_sessions (
      call_id, conversation_id, shop_id, status, provider
    )
    values (p_call_id, v_call.conversation_id, v_call.shop_id, 'starting', 'azure-speech-poc')
    returning * into v_translated;
  end if;

  insert into public.translated_call_participants (
    translated_call_id, call_id, user_id, spoken_language,
    listening_language, audio_mode, captions_enabled
  )
  values (
    v_translated.id, p_call_id, auth.uid(), p_spoken_language,
    p_listening_language, p_audio_mode, p_captions_enabled
  )
  on conflict (call_id, user_id) do update
  set spoken_language = excluded.spoken_language,
      listening_language = excluded.listening_language,
      audio_mode = excluded.audio_mode,
      captions_enabled = excluded.captions_enabled,
      updated_at = pg_catalog.now();

  return v_translated.id;
end;
$$;

revoke all on function public.configure_translated_call(
  uuid, text, text, public.translated_audio_mode, boolean
) from public, anon, authenticated;
grant execute on function public.configure_translated_call(
  uuid, text, text, public.translated_audio_mode, boolean
) to authenticated;
