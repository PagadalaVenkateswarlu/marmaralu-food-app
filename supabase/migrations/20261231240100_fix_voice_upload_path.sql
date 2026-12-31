create or replace function public.create_voice_message_upload(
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
    'pending/upload.' || v_extension,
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
