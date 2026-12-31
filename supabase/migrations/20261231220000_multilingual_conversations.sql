create type public.conversation_status as enum ('open', 'reported', 'closed');
create type public.conversation_participant_role as enum ('customer', 'staff', 'owner');
create type public.message_type as enum ('text');
create type public.translation_status as enum ('pending', 'processing', 'completed', 'failed');

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete restrict,
  customer_id uuid not null,
  order_id uuid,
  assigned_staff_id uuid references public.user_profiles(id) on delete set null,
  status public.conversation_status not null default 'open',
  subject text check (subject is null or length(btrim(subject)) between 1 and 200),
  idempotency_key uuid not null,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint conversations_id_shop_unique unique (id, shop_id),
  constraint conversations_customer_shop_fk foreign key (customer_id, shop_id)
    references public.customers(id, shop_id) on delete restrict,
  constraint conversations_order_shop_fk foreign key (order_id, shop_id)
    references public.orders(id, shop_id) on delete restrict,
  constraint conversations_shop_idempotency_unique unique (shop_id, idempotency_key)
);

create table public.conversation_participants (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null,
  shop_id uuid not null,
  user_id uuid not null references public.user_profiles(id) on delete cascade,
  participant_role public.conversation_participant_role not null,
  language public.language_code not null,
  joined_at timestamptz not null default pg_catalog.now(),
  left_at timestamptz,
  last_read_at timestamptz,
  constraint conversation_participants_conversation_fk
    foreign key (conversation_id, shop_id)
    references public.conversations(id, shop_id) on delete cascade,
  constraint conversation_participants_unique unique (conversation_id, user_id),
  constraint conversation_participants_id_conversation_shop_unique
    unique (id, conversation_id, shop_id)
);

create table public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null,
  shop_id uuid not null,
  sender_id uuid not null references public.user_profiles(id) on delete restrict,
  message_type public.message_type not null default 'text',
  original_language public.language_code not null,
  original_text text not null check (
    length(btrim(original_text)) between 1 and 10000
  ),
  idempotency_key uuid not null,
  created_at timestamptz not null default pg_catalog.now(),
  edited_at timestamptz,
  deleted_at timestamptz,
  constraint chat_messages_conversation_fk
    foreign key (conversation_id, shop_id)
    references public.conversations(id, shop_id) on delete cascade,
  constraint chat_messages_sender_participant_fk
    foreign key (sender_id)
    references public.user_profiles(id) on delete restrict,
  constraint chat_messages_id_conversation_shop_unique
    unique (id, conversation_id, shop_id),
  constraint chat_messages_shop_idempotency_unique
    unique (shop_id, conversation_id, idempotency_key)
);

create table public.message_translations (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null,
  shop_id uuid not null,
  message_id uuid not null,
  source_language public.language_code not null,
  target_language public.language_code not null,
  status public.translation_status not null default 'pending',
  provider text,
  model text,
  translated_text text check (
    translated_text is null
    or length(btrim(translated_text)) between 1 and 10000
  ),
  created_at timestamptz not null default pg_catalog.now(),
  completed_at timestamptz,
  constraint message_translations_message_fk
    foreign key (message_id, conversation_id, shop_id)
    references public.chat_messages(id, conversation_id, shop_id) on delete cascade,
  constraint message_translations_language_pair_unique
    unique (message_id, target_language),
  constraint message_translations_different_languages
    check (source_language <> target_language)
);

create table public.message_attachments (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null,
  shop_id uuid not null,
  message_id uuid not null,
  storage_path text not null check (
    length(btrim(storage_path)) between 1 and 512
  ),
  file_name text not null check (length(btrim(file_name)) between 1 and 255),
  mime_type text not null check (length(btrim(mime_type)) between 1 and 255),
  size_bytes bigint not null check (size_bytes between 1 and 5242880),
  created_at timestamptz not null default pg_catalog.now(),
  constraint message_attachments_message_fk
    foreign key (message_id, conversation_id, shop_id)
    references public.chat_messages(id, conversation_id, shop_id) on delete cascade
);

create table public.conversation_reports (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null,
  shop_id uuid not null,
  reporter_id uuid not null references public.user_profiles(id) on delete restrict,
  reason text not null check (length(btrim(reason)) between 1 and 500),
  status text not null default 'open' check (status in ('open', 'reviewed', 'dismissed')),
  created_at timestamptz not null default pg_catalog.now(),
  constraint conversation_reports_conversation_fk
    foreign key (conversation_id, shop_id)
    references public.conversations(id, shop_id) on delete cascade
);

create index conversations_shop_status_updated_idx
  on public.conversations (shop_id, status, updated_at desc);
create index conversation_participants_user_idx
  on public.conversation_participants (user_id, conversation_id);
create index chat_messages_conversation_created_idx
  on public.chat_messages (conversation_id, created_at asc);
create index message_translations_message_status_idx
  on public.message_translations (message_id, status);
create index conversation_reports_shop_status_idx
  on public.conversation_reports (shop_id, status, created_at desc);

create function public.can_access_conversation(p_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
set row_security = off
as $$
  select auth.uid() is not null
    and exists (
      select 1
      from public.conversation_participants as participant
      where participant.conversation_id = p_conversation_id
        and participant.user_id = auth.uid()
        and participant.left_at is null
    );
$$;

revoke all on function public.can_access_conversation(uuid) from public, anon, authenticated;
grant execute on function public.can_access_conversation(uuid) to authenticated;

alter table public.conversations enable row level security;
alter table public.conversation_participants enable row level security;
alter table public.chat_messages enable row level security;
alter table public.message_translations enable row level security;
alter table public.message_attachments enable row level security;
alter table public.conversation_reports enable row level security;

revoke all on public.conversations from public, anon, authenticated;
revoke all on public.conversation_participants from public, anon, authenticated;
revoke all on public.chat_messages from public, anon, authenticated;
revoke all on public.message_translations from public, anon, authenticated;
revoke all on public.message_attachments from public, anon, authenticated;
revoke all on public.conversation_reports from public, anon, authenticated;
grant select on public.conversations to authenticated;
grant select on public.conversation_participants to authenticated;
grant select on public.chat_messages to authenticated;
grant select on public.message_translations to authenticated;
grant select on public.message_attachments to authenticated;
grant select on public.conversation_reports to authenticated;

create policy conversations_participant_select
  on public.conversations for select to authenticated
  using (public.can_access_conversation(id));

create policy conversation_participants_participant_select
  on public.conversation_participants for select to authenticated
  using (public.can_access_conversation(conversation_id));

create policy chat_messages_participant_select
  on public.chat_messages for select to authenticated
  using (public.can_access_conversation(conversation_id));

create policy message_translations_participant_select
  on public.message_translations for select to authenticated
  using (public.can_access_conversation(conversation_id));

create policy message_attachments_participant_select
  on public.message_attachments for select to authenticated
  using (public.can_access_conversation(conversation_id));

create policy conversation_reports_participant_select
  on public.conversation_reports for select to authenticated
  using (
    public.can_access_conversation(conversation_id)
    and public.is_shop_owner(shop_id)
  );

create function public.open_support_conversation(
  p_shop_id uuid,
  p_order_id uuid,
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
  v_customer public.customers%rowtype;
  v_profile public.user_profiles%rowtype;
  v_conversation public.conversations%rowtype;
  v_message_id uuid;
  v_existing uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required.' using errcode = '42501';
  end if;

  select * into v_profile
  from public.user_profiles
  where id = auth.uid();

  select * into v_customer
  from public.customers
  where shop_id = p_shop_id
    and user_id = auth.uid();
  if v_customer.id is null then
    raise exception 'A customer profile is required.' using errcode = '22023';
  end if;

  if p_order_id is not null and not exists (
    select 1
    from public.orders
    where id = p_order_id
      and shop_id = p_shop_id
      and customer_id = v_customer.id
  ) then
    raise exception 'Order is not owned by this customer.' using errcode = '42501';
  end if;

  select id into v_existing
  from public.conversations
  where shop_id = p_shop_id
    and idempotency_key = p_idempotency_key;
  if v_existing is not null then
    return v_existing;
  end if;

  select * into v_conversation
  from public.conversations
  where shop_id = p_shop_id
    and customer_id = v_customer.id
    and (p_order_id is null or order_id = p_order_id)
    and status = 'open'
  order by updated_at desc
  limit 1;

  if v_conversation.id is null then
    insert into public.conversations (
      shop_id, customer_id, order_id, idempotency_key
    )
    values (p_shop_id, v_customer.id, p_order_id, p_idempotency_key)
    returning * into v_conversation;

    insert into public.conversation_participants (
      conversation_id, shop_id, user_id, participant_role, language
    )
    values (
      v_conversation.id,
      p_shop_id,
      auth.uid(),
      'customer',
      p_original_language
    );
  end if;

  select id into v_existing
  from public.chat_messages
  where conversation_id = v_conversation.id
    and idempotency_key = p_idempotency_key;
  if v_existing is not null then
    return v_conversation.id;
  end if;

  insert into public.chat_messages (
    conversation_id, shop_id, sender_id, message_type,
    original_language, original_text, idempotency_key
  )
  values (
    v_conversation.id,
    p_shop_id,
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
         p_shop_id,
         v_message_id,
         p_original_language,
         distinct_language.language,
         'pending'
  from (
    select distinct participant.language
    from public.conversation_participants as participant
    where participant.conversation_id = v_conversation.id
      and participant.left_at is null
      and participant.language <> p_original_language
  ) as distinct_language(language)
  on conflict (message_id, target_language) do nothing;

  update public.conversations
  set updated_at = pg_catalog.now()
  where id = v_conversation.id;

  return v_conversation.id;
end;
$$;

revoke all on function public.open_support_conversation(
  uuid, uuid, text, public.language_code, uuid
) from public, anon, authenticated;
grant execute on function public.open_support_conversation(
  uuid, uuid, text, public.language_code, uuid
) to authenticated;

create function public.send_conversation_message(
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

  if (
    select count(*)
    from public.chat_messages
    where conversation_id = p_conversation_id
      and sender_id = auth.uid()
      and created_at >= pg_catalog.now() - interval '1 minute'
  ) >= 10 then
    raise exception 'Message rate limit exceeded.' using errcode = '429';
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

revoke all on function public.send_conversation_message(
  uuid, text, public.language_code, uuid
) from public, anon, authenticated;
grant execute on function public.send_conversation_message(
  uuid, text, public.language_code, uuid
) to authenticated;

create function public.mark_conversation_read(p_conversation_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
set row_security = off
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication is required.' using errcode = '42501';
  end if;
  update public.conversation_participants
  set last_read_at = pg_catalog.now()
  where conversation_id = p_conversation_id
    and user_id = auth.uid()
    and left_at is null;
  if not found then
    raise exception 'You are not a participant in this conversation.' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.mark_conversation_read(uuid) from public, anon, authenticated;
grant execute on function public.mark_conversation_read(uuid) to authenticated;

create function public.assign_conversation(
  p_conversation_id uuid,
  p_staff_user_id uuid
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_conversation public.conversations%rowtype;
  v_profile public.user_profiles%rowtype;
begin
  select * into v_conversation
  from public.conversations
  where id = p_conversation_id;
  if v_conversation.id is null then
    raise exception 'Conversation was not found.' using errcode = '22023';
  end if;
  if not public.is_shop_owner(v_conversation.shop_id) then
    raise exception 'Owner permission is required.' using errcode = '42501';
  end if;
  if not exists (
    select 1
    from public.shop_memberships
    where shop_id = v_conversation.shop_id
      and user_id = p_staff_user_id
      and role = 'staff'
      and membership_status = 'active'
  ) then
    raise exception 'Staff membership was not found.' using errcode = '22023';
  end if;

  select * into v_profile
  from public.user_profiles
  where id = p_staff_user_id;

  update public.conversations
  set assigned_staff_id = p_staff_user_id,
      updated_at = pg_catalog.now()
  where id = p_conversation_id;

  insert into public.conversation_participants (
    conversation_id, shop_id, user_id, participant_role, language
  )
  values (
    p_conversation_id,
    v_conversation.shop_id,
    p_staff_user_id,
    'staff',
    coalesce(v_profile.preferred_language, 'en')
  )
  on conflict (conversation_id, user_id) do update
  set left_at = null;
end;
$$;

revoke all on function public.assign_conversation(uuid, uuid) from public, anon, authenticated;
grant execute on function public.assign_conversation(uuid, uuid) to authenticated;

create function public.report_close_conversation(
  p_conversation_id uuid,
  p_action text,
  p_reason text
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_conversation public.conversations%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required.' using errcode = '42501';
  end if;
  select * into v_conversation
  from public.conversations
  where id = p_conversation_id;
  if v_conversation.id is null
    or not public.can_access_conversation(p_conversation_id) then
    raise exception 'Conversation access is required.' using errcode = '42501';
  end if;

  if p_action = 'report' then
    insert into public.conversation_reports (
      conversation_id, shop_id, reporter_id, reason
    )
    values (p_conversation_id, v_conversation.shop_id, auth.uid(), btrim(p_reason));
    update public.conversations
    set status = 'reported', updated_at = pg_catalog.now()
    where id = p_conversation_id;
  elsif p_action = 'close' then
    if not (
      public.is_shop_owner(v_conversation.shop_id)
      or v_conversation.assigned_staff_id = auth.uid()
      or exists (
        select 1
        from public.conversation_participants
        where conversation_id = p_conversation_id
          and user_id = auth.uid()
          and participant_role = 'customer'
      )
    ) then
      raise exception 'Only the customer or assigned staff/owner may close.' using errcode = '42501';
    end if;
    update public.conversations
    set status = 'closed', updated_at = pg_catalog.now()
    where id = p_conversation_id;
  else
    raise exception 'Invalid conversation action.' using errcode = '22023';
  end if;
end;
$$;

revoke all on function public.report_close_conversation(uuid, text, text)
  from public, anon, authenticated;
grant execute on function public.report_close_conversation(uuid, text, text)
  to authenticated;

create function public.add_message_attachment(
  p_message_id uuid,
  p_storage_path text,
  p_file_name text,
  p_mime_type text,
  p_size_bytes bigint
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_message public.chat_messages%rowtype;
  v_attachment_id uuid;
begin
  select * into v_message
  from public.chat_messages
  where id = p_message_id
    and sender_id = auth.uid();
  if v_message.id is null then
    raise exception 'Only the sender may attach a file.' using errcode = '42501';
  end if;
  if p_mime_type not in ('image/jpeg', 'image/png', 'application/pdf') then
    raise exception 'Attachment type is not allowed.' using errcode = '22023';
  end if;
  if p_size_bytes <= 0 or p_size_bytes > 5242880 then
    raise exception 'Attachment size is invalid.' using errcode = '22023';
  end if;

  insert into public.message_attachments (
    conversation_id, shop_id, message_id,
    storage_path, file_name, mime_type, size_bytes
  )
  values (
    v_message.conversation_id, v_message.shop_id, v_message.id,
    btrim(p_storage_path), btrim(p_file_name), p_mime_type, p_size_bytes
  )
  returning id into v_attachment_id;
  return v_attachment_id;
end;
$$;

revoke all on function public.add_message_attachment(
  uuid, text, text, text, bigint
) from public, anon, authenticated;
grant execute on function public.add_message_attachment(
  uuid, text, text, text, bigint
) to authenticated;

create function public.get_conversation_unread_count(p_conversation_id uuid)
returns integer
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_last_read timestamptz;
begin
  select last_read_at into v_last_read
  from public.conversation_participants
  where conversation_id = p_conversation_id
    and user_id = auth.uid()
    and left_at is null;
  if not found then
    raise exception 'You are not a participant in this conversation.' using errcode = '42501';
  end if;

  return (
    select count(*)::integer
    from public.chat_messages
    where conversation_id = p_conversation_id
      and sender_id <> auth.uid()
      and (v_last_read is null or created_at > v_last_read)
  );
end;
$$;

revoke all on function public.get_conversation_unread_count(uuid) from public, anon, authenticated;
grant execute on function public.get_conversation_unread_count(uuid) to authenticated;

create function public.create_chat_message_notifications()
returns trigger
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_participant record;
begin
  for v_participant in
    select participant.user_id
    from public.conversation_participants as participant
    where participant.conversation_id = new.conversation_id
      and participant.user_id <> new.sender_id
      and participant.left_at is null
  loop
    insert into public.in_app_notifications (
      shop_id, recipient_user_id, event_type, entity_table, entity_id,
      payload, idempotency_key
    )
    values (
      new.shop_id,
      v_participant.user_id,
      'chat_message',
      'chat_messages',
      new.id,
      pg_catalog.jsonb_build_object(
        'conversationId', new.conversation_id,
        'messageId', new.id
      ),
      pg_catalog.md5(
        'chat:' || new.shop_id::text || ':' || new.id::text
        || ':' || v_participant.user_id::text
      )::uuid
    )
    on conflict (shop_id, recipient_user_id, idempotency_key) do nothing;
  end loop;
  return new;
end;
$$;

revoke all on function public.create_chat_message_notifications()
  from public, anon, authenticated;

create trigger chat_messages_notifications
  after insert on public.chat_messages
  for each row
  execute function public.create_chat_message_notifications();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'chat-attachments',
  'chat-attachments',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'application/pdf']
)
on conflict (id) do update
set public = false,
    file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png', 'application/pdf'];

create policy chat_attachments_select_participant
  on storage.objects for select to authenticated
  using (
    bucket_id = 'chat-attachments'
    and public.can_access_conversation(
      ((storage.foldername(name))[2])::uuid
    )
  );

create policy chat_attachments_insert_participant
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'chat-attachments'
    and public.can_access_conversation(
      ((storage.foldername(name))[2])::uuid
    )
  );

create policy chat_attachments_delete_participant
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'chat-attachments'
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
      and tablename = 'chat_messages'
  ) then
    alter publication supabase_realtime add table public.chat_messages;
  end if;
  if not exists (
    select 1
    from pg_catalog.pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'conversations'
  ) then
    alter publication supabase_realtime add table public.conversations;
  end if;
end;
$$;
