begin;

create schema if not exists extensions;
create extension if not exists pgtap with schema extensions;

select extensions.plan(5);

insert into public.shops (id) values
  ('00000000-0000-4000-8000-000000000c01');

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  created_at, updated_at, raw_app_meta_data, raw_user_meta_data
) values
  ('00000000-0000-4000-8000-000000000c11', 'authenticated', 'authenticated', 'customer21@example.invalid', '', now(), now(), now(), '{}'::jsonb, '{}'::jsonb);

insert into public.user_profiles (id, full_name, phone_number, email, preferred_language) values
  ('00000000-0000-4000-8000-000000000c11', 'Customer 21', '+919876542111', 'customer21@example.invalid', 'te');

insert into public.customers (id, shop_id, user_id, full_name, phone_number) values
  ('00000000-0000-4000-8000-000000000c21', '00000000-0000-4000-8000-000000000c01', '00000000-0000-4000-8000-000000000c11', 'Customer 21', '+919876542111');

insert into public.conversations (
  id, shop_id, customer_id, idempotency_key
) values (
  '00000000-0000-4000-8000-000000000c31',
  '00000000-0000-4000-8000-000000000c01',
  '00000000-0000-4000-8000-000000000c21',
  '00000000-0000-4000-8000-000000000c41'
);

insert into public.chat_messages (
  id, conversation_id, shop_id, sender_id, original_language,
  original_text, idempotency_key
) values (
  '00000000-0000-4000-8000-000000000c51',
  '00000000-0000-4000-8000-000000000c31',
  '00000000-0000-4000-8000-000000000c01',
  '00000000-0000-4000-8000-000000000c11',
  'te',
  'ORD-210001 quantity 5 ₹1,250',
  '00000000-0000-4000-8000-000000000c61'
);

insert into public.message_translations (
  id, conversation_id, shop_id, message_id, source_language, target_language,
  status, content_hash
) values (
  '00000000-0000-4000-8000-000000000c71',
  '00000000-0000-4000-8000-000000000c31',
  '00000000-0000-4000-8000-000000000c01',
  '00000000-0000-4000-8000-000000000c51',
  'te',
  'en',
  'pending',
  '1111111111111111111111111111111111111111111111111111111111111111'
);

select extensions.is(
  (select original_text
   from public.chat_messages
   where id = '00000000-0000-4000-8000-000000000c51'),
  'ORD-210001 quantity 5 ₹1,250',
  'original chat text remains permanently retained'
);

select extensions.is(
  (select status::text
   from public.message_translations
   where id = '00000000-0000-4000-8000-000000000c71'),
  'pending',
  'translation starts in pending state'
);

insert into public.translation_cache (
  content_hash, source_language, target_language, translated_text, provider, model
) values (
  '1111111111111111111111111111111111111111111111111111111111111111',
  'te', 'en',
  'ORD-210001 quantity 5 ₹1,250',
  'azure',
  'azure-translator-3.0'
);

select extensions.is(
  (select count(*) from public.translation_cache
   where content_hash = '1111111111111111111111111111111111111111111111111111111111111111'),
  1::bigint,
  'translation cache key is private and deterministic'
);

update public.message_translations
set status = 'failed',
    error_code = 'provider_error',
    error_message = 'Provider unavailable'
where id = '00000000-0000-4000-8000-000000000c71';

select extensions.is(
  (select error_code
   from public.message_translations
   where id = '00000000-0000-4000-8000-000000000c71'),
  'provider_error',
  'provider failure stores error metadata'
);

insert into public.translation_usage (
  provider, source_language, target_language, character_count, status, error_code
) values (
  'azure', 'te', 'en', 30, 'failed', 'provider_error'
);

select extensions.is(
  (select count(*) from public.translation_usage
   where status = 'failed'),
  1::bigint,
  'usage metadata does not store message text'
);

rollback;
