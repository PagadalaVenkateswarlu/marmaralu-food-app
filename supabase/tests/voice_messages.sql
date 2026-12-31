begin;

create schema if not exists extensions;
create extension if not exists pgtap with schema extensions;

select extensions.plan(7);

insert into public.shops (id) values
  ('00000000-0000-4000-8000-000000000d01');

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  created_at, updated_at, raw_app_meta_data, raw_user_meta_data
) values
  ('00000000-0000-4000-8000-000000000d11', 'authenticated', 'authenticated', 'customer22a@example.invalid', '', now(), now(), now(), '{}'::jsonb, '{}'::jsonb),
  ('00000000-0000-4000-8000-000000000d12', 'authenticated', 'authenticated', 'customer22b@example.invalid', '', now(), now(), now(), '{}'::jsonb, '{}'::jsonb);

insert into public.user_profiles (id, full_name, phone_number, email, preferred_language) values
  ('00000000-0000-4000-8000-000000000d11', 'Customer 22 A', '+919876542211', 'customer22a@example.invalid', 'te'),
  ('00000000-0000-4000-8000-000000000d12', 'Customer 22 B', '+919876542212', 'customer22b@example.invalid', 'en');

insert into public.customers (id, shop_id, user_id, full_name, phone_number) values
  ('00000000-0000-4000-8000-000000000d21', '00000000-0000-4000-8000-000000000d01', '00000000-0000-4000-8000-000000000d11', 'Customer 22 A', '+919876542211');

insert into public.conversations (
  id, shop_id, customer_id, idempotency_key
) values (
  '00000000-0000-4000-8000-000000000d31',
  '00000000-0000-4000-8000-000000000d01',
  '00000000-0000-4000-8000-000000000d21',
  '00000000-0000-4000-8000-000000000d41'
);

insert into public.conversation_participants (
  conversation_id, shop_id, user_id, participant_role, language
) values (
  '00000000-0000-4000-8000-000000000d31',
  '00000000-0000-4000-8000-000000000d01',
  '00000000-0000-4000-8000-000000000d11',
  'customer',
  'te'
);

reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000d11', true);
set local role authenticated;

select extensions.throws_ok(
  $$select public.create_voice_message_upload(
      '00000000-0000-4000-8000-000000000d31',
      'te',
      'text/plain',
      100,
      1000,
      '00000000-0000-4000-8000-000000000d51'
    )$$,
  '22023',
  null,
  'unsupported voice format is rejected'
);

select extensions.throws_ok(
  $$select public.create_voice_message_upload(
      '00000000-0000-4000-8000-000000000d31',
      'te',
      'audio/webm',
      10485761,
      1000,
      '00000000-0000-4000-8000-000000000d52'
    )$$,
  '22023',
  null,
  'voice upload above 10 MB is rejected'
);

select extensions.throws_ok(
  $$select public.create_voice_message_upload(
      '00000000-0000-4000-8000-000000000d31',
      'te',
      'audio/webm',
      100,
      120001,
      '00000000-0000-4000-8000-000000000d53'
    )$$,
  '22023',
  null,
  'voice upload above 120 seconds is rejected'
);

select extensions.is(
  (public.create_voice_message_upload(
    '00000000-0000-4000-8000-000000000d31',
    'te',
    'audio/webm',
    100,
    1000,
    '00000000-0000-4000-8000-000000000d54'
  ) ->> 'voiceId'),
  (public.create_voice_message_upload(
    '00000000-0000-4000-8000-000000000d31',
    'te',
    'audio/webm',
    100,
    1000,
    '00000000-0000-4000-8000-000000000d54'
  ) ->> 'voiceId'),
  'duplicate voice upload request is idempotent'
);

select extensions.is(
  (select count(*) from public.voice_messages
   where conversation_id = '00000000-0000-4000-8000-000000000d31'),
  1::bigint,
  'participant can create only one voice row for the idempotency key'
);

reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000d12', true);
set local role authenticated;

select extensions.is(
  (select count(*) from public.voice_messages),
  0::bigint,
  'customer outside the conversation cannot read voice metadata'
);

select extensions.throws_ok(
  $$select public.delete_voice_message(
      (select id from public.voice_messages
       where conversation_id = '00000000-0000-4000-8000-000000000d31')
    )$$,
  '42501',
  null,
  'customer outside the conversation cannot delete voice audio'
);

rollback;
