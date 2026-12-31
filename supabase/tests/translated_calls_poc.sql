begin;

create schema if not exists extensions;
create extension if not exists pgtap with schema extensions;

select extensions.plan(6);

insert into public.shops (id) values
  ('00000000-0000-4000-8000-000000000f01');

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  created_at, updated_at, raw_app_meta_data, raw_user_meta_data
) values
  ('00000000-0000-4000-8000-000000000f11', 'authenticated', 'authenticated', 'caller24@example.invalid', '', now(), now(), now(), '{}'::jsonb, '{}'::jsonb),
  ('00000000-0000-4000-8000-000000000f12', 'authenticated', 'authenticated', 'callee24@example.invalid', '', now(), now(), now(), '{}'::jsonb, '{}'::jsonb),
  ('00000000-0000-4000-8000-000000000f13', 'authenticated', 'authenticated', 'other24@example.invalid', '', now(), now(), now(), '{}'::jsonb, '{}'::jsonb);

insert into public.user_profiles (id, full_name, phone_number, preferred_language) values
  ('00000000-0000-4000-8000-000000000f11', 'Caller 24', '+919876542411', 'te'),
  ('00000000-0000-4000-8000-000000000f12', 'Callee 24', '+919876542412', 'en'),
  ('00000000-0000-4000-8000-000000000f13', 'Other 24', '+919876542413', 'hi');

insert into public.customers (id, shop_id, user_id, full_name, phone_number) values
  ('00000000-0000-4000-8000-000000000f21', '00000000-0000-4000-8000-000000000f01', '00000000-0000-4000-8000-000000000f11', 'Caller 24', '+919876542411');

insert into public.conversations (id, shop_id, customer_id, idempotency_key) values
  ('00000000-0000-4000-8000-000000000f31', '00000000-0000-4000-8000-000000000f01', '00000000-0000-4000-8000-000000000f21', '00000000-0000-4000-8000-000000000f41');

insert into public.conversation_participants (
  conversation_id, shop_id, user_id, participant_role, language
) values
  ('00000000-0000-4000-8000-000000000f31', '00000000-0000-4000-8000-000000000f01', '00000000-0000-4000-8000-000000000f11', 'customer', 'te'),
  ('00000000-0000-4000-8000-000000000f31', '00000000-0000-4000-8000-000000000f01', '00000000-0000-4000-8000-000000000f12', 'staff', 'en');

reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000f11', true);
set local role authenticated;

select pg_catalog.length(
  (select public.create_call_session(
    '00000000-0000-4000-8000-000000000f31',
    'video',
    '00000000-0000-4000-8000-000000000f51'
  )::text)
)::text;

create temporary table test_translated_call as
select id
from public.call_sessions
where conversation_id = '00000000-0000-4000-8000-000000000f31';

select extensions.is(
  pg_catalog.length(
    (select public.configure_translated_call(
      (select id from test_translated_call),
      'te-IN',
      'en-US',
      'translated',
      true
    )::text)
  ),
  36,
  'participant can configure translated-call POC'
);

select extensions.is(
  (select spoken_language
   from public.translated_call_participants
   where call_id = (select id from test_translated_call)
     and user_id = auth.uid()),
  'te-IN',
  'spoken language preference is saved per participant'
);

reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000f12', true);
set local role authenticated;

select extensions.is(
  pg_catalog.length(
    (select public.configure_translated_call(
      (select id from test_translated_call),
      'en-US',
      'te-IN',
      'translated',
      true
    )::text)
  ),
  36,
  'callee can configure the opposite listening/spoken direction'
);

select extensions.is(
  (select count(*) from public.translated_call_participants
   where call_id = (select id from test_translated_call)),
  2::bigint,
  'both call participants have private POC settings'
);

reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000f13', true);
set local role authenticated;

select extensions.is(
  (select count(*) from public.translated_call_participants),
  0::bigint,
  'non-participant cannot read translated-call settings'
);

select extensions.throws_ok(
  $$select public.configure_translated_call(
      '00000000-0000-4000-8000-000000000f51',
      'hi-IN',
      'en-US',
      'original',
      false
    )$$,
  '42501',
  null,
  'non-participant cannot configure a translated call'
);

rollback;
