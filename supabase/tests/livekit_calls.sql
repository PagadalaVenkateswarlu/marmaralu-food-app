begin;

create schema if not exists extensions;
create extension if not exists pgtap with schema extensions;

select extensions.plan(7);

insert into public.shops (id) values
  ('00000000-0000-4000-8000-000000000e01');

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  created_at, updated_at, raw_app_meta_data, raw_user_meta_data
) values
  ('00000000-0000-4000-8000-000000000e11', 'authenticated', 'authenticated', 'caller23@example.invalid', '', now(), now(), now(), '{}'::jsonb, '{}'::jsonb),
  ('00000000-0000-4000-8000-000000000e12', 'authenticated', 'authenticated', 'callee23@example.invalid', '', now(), now(), now(), '{}'::jsonb, '{}'::jsonb),
  ('00000000-0000-4000-8000-000000000e13', 'authenticated', 'authenticated', 'other23@example.invalid', '', now(), now(), now(), '{}'::jsonb, '{}'::jsonb);

insert into public.user_profiles (id, full_name, phone_number, preferred_language) values
  ('00000000-0000-4000-8000-000000000e11', 'Caller 23', '+919876542311', 'te'),
  ('00000000-0000-4000-8000-000000000e12', 'Callee 23', '+919876542312', 'en'),
  ('00000000-0000-4000-8000-000000000e13', 'Other 23', '+919876542313', 'hi');

insert into public.customers (id, shop_id, user_id, full_name, phone_number) values
  ('00000000-0000-4000-8000-000000000e21', '00000000-0000-4000-8000-000000000e01', '00000000-0000-4000-8000-000000000e11', 'Caller 23', '+919876542311');

insert into public.conversations (
  id, shop_id, customer_id, idempotency_key
) values (
  '00000000-0000-4000-8000-000000000e31',
  '00000000-0000-4000-8000-000000000e01',
  '00000000-0000-4000-8000-000000000e21',
  '00000000-0000-4000-8000-000000000e41'
);

insert into public.conversation_participants (
  conversation_id, shop_id, user_id, participant_role, language
) values
  ('00000000-0000-4000-8000-000000000e31', '00000000-0000-4000-8000-000000000e01', '00000000-0000-4000-8000-000000000e11', 'customer', 'te'),
  ('00000000-0000-4000-8000-000000000e31', '00000000-0000-4000-8000-000000000e01', '00000000-0000-4000-8000-000000000e12', 'staff', 'en');

reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000e11', true);
set local role authenticated;

select extensions.is(
  pg_catalog.length(
    (select public.create_call_session(
      '00000000-0000-4000-8000-000000000e31',
      'video',
      '00000000-0000-4000-8000-000000000e51'
    )::text)
  ),
  36,
  'authenticated conversation participant can create a call'
);

create temporary table test_call as
select id
from public.call_sessions
where conversation_id = '00000000-0000-4000-8000-000000000e31';

select extensions.is(
  (select status::text
   from public.call_sessions
   where id = (select id from test_call)),
  'ringing',
  'new call starts in ringing state'
);

select extensions.is(
  (select public.create_call_session(
    '00000000-0000-4000-8000-000000000e31',
    'video',
    '00000000-0000-4000-8000-000000000e51'
  )),
  (select id from test_call),
  'duplicate call creation is idempotent'
);

reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000e12', true);
set local role authenticated;

select extensions.is(
  public.update_call_session((select id from test_call), 'accept')::text,
  'accepted',
  'callee can accept the call'
);

select extensions.is(
  public.update_call_session((select id from test_call), 'end')::text,
  'ended',
  'callee can end accepted call'
);

reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000e13', true);
set local role authenticated;

select extensions.is(
  (select count(*) from public.call_sessions),
  0::bigint,
  'non-participant cannot read call metadata'
);

select extensions.throws_ok(
  $$select public.update_call_session(
      (select id from test_call),
      'accept'
    )$$,
  '42501',
  null,
  'non-participant cannot update call state'
);

rollback;
