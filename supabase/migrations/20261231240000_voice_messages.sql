create type public.voice_message_status as enum (
  'uploading',
  'processing',
  'ready',
  'failed',
  'deleted'
);
create type public.voice_processing_status as enum (
  'pending',
  'processing',
  'ready',
  'failed'
);

create table public.voice_messages (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete restrict,
  conversation_id uuid not null,
  sender_id uuid not null references public.user_profiles(id) on delete restrict,
  message_id uuid,
  original_language public.language_code not null,
  original_audio_path text not null check (length(btrim(original_audio_path)) between 1 and 512),
  mime_type text not null check (length(btrim(mime_type)) between 1 and 255),
  size_bytes bigint not null check (size_bytes between 1 and 10485760),
  duration_ms integer not null check (duration_ms between 1 and 120000),
  status public.voice_message_status not null default 'uploading',
  original_transcript text,
  error_code text,
  error_message text,
  retention_expires_at timestamptz not null default (pg_catalog.now() + interval '30 days'),
  deleted_at timestamptz,
  idempotency_key uuid not null,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint voice_messages_conversation_fk
    foreign key (conversation_id, shop_id)
    references public.conversations(id, shop_id) on delete cascade,
  constraint voice_messages_message_fk
    foreign key (message_id, conversation_id, shop_id)
    references public.chat_messages(id, conversation_id, shop_id) on delete set null,
  constraint voice_messages_shop_idempotency_unique
    unique (shop_id, conversation_id, idempotency_key),
  constraint voice_messages_id_conversation_shop_unique
    unique (id, conversation_id, shop_id)
);

create table public.voice_transcripts (
  id uuid primary key default gen_random_uuid(),
  voice_message_id uuid not null,
  conversation_id uuid not null,
  shop_id uuid not null,
  target_language public.language_code not null,
  status public.voice_processing_status not null default 'pending',
  translated_text text,
  translated_audio_path text,
  provider text,
  model text,
  error_code text,
  error_message text,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint voice_transcripts_voice_fk
    foreign key (voice_message_id, conversation_id, shop_id)
    references public.voice_messages(id, conversation_id, shop_id) on delete cascade,
  constraint voice_transcripts_target_unique
    unique (voice_message_id, target_language)
);

alter table public.voice_messages
  add column next_attempt_at timestamptz not null default pg_catalog.now(),
  add column attempt_count integer not null default 0
    check (attempt_count between 0 and 10);

create index voice_messages_conversation_created_idx
  on public.voice_messages (conversation_id, created_at desc);
create index voice_messages_processing_idx
  on public.voice_messages (status, next_attempt_at)
  where status = 'processing';

alter table public.voice_messages enable row level security;
alter table public.voice_transcripts enable row level security;

revoke all on public.voice_messages from public, anon, authenticated;
revoke all on public.voice_transcripts from public, anon, authenticated;
grant select on public.voice_messages to authenticated;
grant select on public.voice_transcripts to authenticated;

create policy voice_messages_participant_select
  on public.voice_messages for select to authenticated
  using (public.can_access_conversation(conversation_id));

create policy voice_transcripts_participant_select
  on public.voice_transcripts for select to authenticated
  using (public.can_access_conversation(conversation_id));

create function public.create_voice_message_upload(
  p_conversation_id uuid,
  p_original_language public.language_code,
  p_mime_type text,
  p_size_bytes bigint,
  p_duration_ms integer,
  p_idempotency_key uuid
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_conversation public.conversations%rowtype;
  v_voice public.voice_messages%rowtype;
  v_extension text;
  v_path text;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required.' using errcode = '42501';
  end if;
  if not public.can_access_conversation(p_conversation_id) then
    raise exception 'Conversation participant access is required.' using errcode = '42501';
  end if;
  if p_original_language not in ('te', 'en', 'hi') then
    raise exception 'Voice language is not supported.' using errcode = '22023';
  end if;
  if p_size_bytes <= 0 or p_size_bytes > 10485760 then
    raise exception 'Voice message size must be between 1 byte and 10 MB.' using errcode = '22023';
  end if;
  if p_duration_ms <= 0 or p_duration_ms > 120000 then
    raise exception 'Voice message duration must be at most 120 seconds.' using errcode = '22023';
  end if;

  v_extension := case p_mime_type
    when 'audio/webm' then 'webm'
    when 'audio/mpeg' then 'mp3'
    when 'audio/mp4' then 'm4a'
    when 'audio/aac' then 'aac'
    when 'audio/wav' then 'wav'
    when 'audio/ogg' then 'ogg'
    else null
  end;
  if v_extension is null then
    raise exception 'Unsupported voice audio format.' using errcode = '22023';
  end if;

  select * into v_conversation
  from public.conversations
  where id = p_conversation_id;

  select * into v_voice
  from public.voice_messages
  where shop_id = v_conversation.shop_id
    and conversation_id = p_conversation_id
    and idempotency_key = p_idempotency_key;
  if v_voice.id is not null then
    return jsonb_build_object(
      'voiceId', v_voice.id,
      'storagePath', v_voice.original_audio_path
    );
  end if;

  insert into public.voice_messages (
    shop_id, conversation_id, sender_id, original_language,
    original_audio_path, mime_type, size_bytes, duration_ms,
    status, idempotency_key
  )
  values (
    v_conversation.shop_id,
    p_conversation_id,
    auth.uid(),
    p_original_language,
    '',
    p_mime_type,
    p_size_bytes,
    p_duration_ms,
    'uploading',
    p_idempotency_key
  )
  returning * into v_voice;

  v_path := v_conversation.shop_id::text || '/' || p_conversation_id::text
    || '/' || v_voice.id::text || '/original.' || v_extension;
  update public.voice_messages
  set original_audio_path = v_path
  where id = v_voice.id;

  return jsonb_build_object(
    'voiceId', v_voice.id,
    'storagePath', v_path
  );
end;
$$;

revoke all on function public.create_voice_message_upload(
  uuid, public.language_code, text, bigint, integer, uuid
) from public, anon, authenticated;
grant execute on function public.create_voice_message_upload(
  uuid, public.language_code, text, bigint, integer, uuid
) to authenticated;

create function public.complete_voice_message_upload(p_voice_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_voice public.voice_messages%rowtype;
begin
  select * into v_voice
  from public.voice_messages
  where id = p_voice_id
    and sender_id = auth.uid();
  if v_voice.id is null then
    raise exception 'Only the sender may complete this upload.' using errcode = '42501';
  end if;
  update public.voice_messages
  set status = 'processing',
      next_attempt_at = pg_catalog.now(),
      updated_at = pg_catalog.now()
  where id = p_voice_id;

  insert into public.voice_transcripts (
    voice_message_id, conversation_id, shop_id, target_language, status
  )
  select v_voice.id,
         v_voice.conversation_id,
         v_voice.shop_id,
         distinct_language.language,
         'pending'
  from (
    select distinct participant.language
    from public.conversation_participants as participant
    where participant.conversation_id = v_voice.conversation_id
      and participant.left_at is null
      and participant.language <> v_voice.original_language
  ) as distinct_language(language)
  on conflict (voice_message_id, target_language) do nothing;
end;
$$;

revoke all on function public.complete_voice_message_upload(uuid) from public, anon, authenticated;
grant execute on function public.complete_voice_message_upload(uuid) to authenticated;

create function public.delete_voice_message(p_voice_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_voice public.voice_messages%rowtype;
begin
  select * into v_voice
  from public.voice_messages
  where id = p_voice_id;
  if v_voice.id is null
    or not public.can_access_conversation(v_voice.conversation_id) then
    raise exception 'Voice message access is required.' using errcode = '42501';
  end if;
  if v_voice.sender_id <> auth.uid()
    and not public.is_shop_owner(v_voice.shop_id) then
    raise exception 'Only the sender or owner may delete this voice message.' using errcode = '42501';
  end if;

  update public.voice_messages
  set status = 'deleted',
      deleted_at = pg_catalog.now(),
      updated_at = pg_catalog.now()
  where id = p_voice_id;
end;
$$;

revoke all on function public.delete_voice_message(uuid) from public, anon, authenticated;
grant execute on function public.delete_voice_message(uuid) to authenticated;

insert into storage.buckets (
  id, name, public, file_size_limit, allowed_mime_types
)
values (
  'voice-messages',
  'voice-messages',
  false,
  10485760,
  array['audio/webm', 'audio/mpeg', 'audio/mp4', 'audio/aac', 'audio/wav', 'audio/ogg']
)
on conflict (id) do update
set public = false,
    file_size_limit = 10485760,
    allowed_mime_types = array['audio/webm', 'audio/mpeg', 'audio/mp4', 'audio/aac', 'audio/wav', 'audio/ogg'];

create policy voice_messages_storage_select_participant
  on storage.objects for select to authenticated
  using (
    bucket_id = 'voice-messages'
    and public.can_access_conversation(
      ((storage.foldername(name))[2])::uuid
    )
  );

create policy voice_messages_storage_insert_participant
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'voice-messages'
    and public.can_access_conversation(
      ((storage.foldername(name))[2])::uuid
    )
  );

create policy voice_messages_storage_delete_participant
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'voice-messages'
    and public.can_access_conversation(
      ((storage.foldername(name))[2])::uuid
    )
  );

do $$
begin
  if not exists (
    select 1
    from pg_catalog.pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'voice_messages'
  ) then
    alter publication supabase_realtime add table public.voice_messages;
  end if;
  if not exists (
    select 1
    from pg_catalog.pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'voice_transcripts'
  ) then
    alter publication supabase_realtime add table public.voice_transcripts;
  end if;
end;
$$;
