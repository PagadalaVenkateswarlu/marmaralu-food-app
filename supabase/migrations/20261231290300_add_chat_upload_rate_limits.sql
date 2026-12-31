create or replace function public.send_conversation_message(
  p_conversation_id uuid,
  p_original_text text,
  p_original_language public.language_code,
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
  v_participant public.conversation_participants%rowtype;
  v_conversation public.conversations%rowtype;
  v_message_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required.' using errcode = '42501';
  end if;
  if not public.consume_abuse_limit(
    'chat',
    'user',
    auth.uid()::text,
    60,
    10
  ) then
    raise exception 'Chat message rate limit exceeded.' using errcode = '429';
  end if;

  select * into v_conversation
  from public.conversations
  where id = p_conversation_id;
  if v_conversation.id is null or v_conversation.status <> 'open' then
    raise exception 'Conversation is not open.' using errcode = '22023';
  end if;

  select * into v_participant
  from public.conversation_participants
  where conversation_id = p_conversation_id
    and user_id = auth.uid()
    and left_at is null;
  if v_participant.id is null then
    raise exception 'You are not a participant in this conversation.' using errcode = '42501';
  end if;

  select id into v_message_id
  from public.chat_messages
  where conversation_id = p_conversation_id
    and idempotency_key = p_idempotency_key;
  if v_message_id is not null then
    return v_message_id;
  end if;

  insert into public.chat_messages (
    conversation_id, shop_id, sender_id, message_type,
    original_language, original_text, idempotency_key
  )
  values (
    p_conversation_id,
    v_conversation.shop_id,
    auth.uid(),
    'text',
    p_original_language,
    btrim(p_original_text),
    p_idempotency_key
  )
  returning id into v_message_id;

  insert into public.message_translations (
    conversation_id, shop_id, message_id, source_language, target_language, status
  )
  select v_conversation.id,
         v_conversation.shop_id,
         v_message_id,
         p_original_language,
         distinct_language.language,
         'pending'
  from (
    select distinct participant.language
    from public.conversation_participants as participant
    where participant.conversation_id = p_conversation_id
      and participant.left_at is null
      and participant.language <> p_original_language
  ) as distinct_language(language)
  on conflict (message_id, target_language) do nothing;

  update public.conversations
  set updated_at = pg_catalog.now()
  where id = p_conversation_id;

  return v_message_id;
end;
$$;
