begin;

create schema if not exists extensions;
create extension if not exists pgtap with schema extensions;

select extensions.plan(9);

insert into public.shops (id) values
  ('00000000-0000-4000-8000-000000000a01');

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  created_at, updated_at, raw_app_meta_data, raw_user_meta_data
) values
  ('00000000-0000-4000-8000-000000000a11', 'authenticated', 'authenticated', 'customer20a@example.invalid', '', now(), now(), now(), '{}'::jsonb, '{}'::jsonb),
  ('00000000-0000-4000-8000-000000000a12', 'authenticated', 'authenticated', 'customer20b@example.invalid', '', now(), now(), now(), '{}'::jsonb, '{}'::jsonb),
  ('00000000-0000-4000-8000-000000000a13', 'authenticated', 'authenticated', 'staff20@example.invalid', '', now(), now(), now(), '{}'::jsonb, '{}'::jsonb),
  ('00000000-0000-4000-8000-000000000a14', 'authenticated', 'authenticated', 'owner20@example.invalid', '', now(), now(), now(), '{}'::jsonb, '{}'::jsonb);

insert into public.user_profiles (id, full_name, phone_number, email, preferred_language) values
  ('00000000-0000-4000-8000-000000000a11', 'Customer A', '+919876542011', 'customer20a@example.invalid', 'te'),
  ('00000000-0000-4000-8000-000000000a12', 'Customer B', '+919876542012', 'customer20b@example.invalid', 'en'),
  ('00000000-0000-4000-8000-000000000a13', 'Staff 20', '+919876542013', 'staff20@example.invalid', 'en'),
  ('00000000-0000-4000-8000-000000000a14', 'Owner 20', '+919876542014', 'owner20@example.invalid', 'hi');

insert into public.customers (id, shop_id, user_id, full_name, phone_number) values
  ('00000000-0000-4000-8000-000000000a21', '00000000-0000-4000-8000-000000000a01', '00000000-0000-4000-8000-000000000a11', 'Customer A', '+919876542011'),
  ('00000000-0000-4000-8000-000000000a22', '00000000-0000-4000-8000-000000000a01', '00000000-0000-4000-8000-000000000a12', 'Customer B', '+919876542012');

insert into public.shop_memberships (id, shop_id, user_id, role, membership_status) values
  ('00000000-0000-4000-8000-000000000a23', '00000000-0000-4000-8000-000000000a01', '00000000-0000-4000-8000-000000000a13', 'staff', 'active'),
  ('00000000-0000-4000-8000-000000000a24', '00000000-0000-4000-8000-000000000a01', '00000000-0000-4000-8000-000000000a14', 'owner', 'active');

reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000a11', true);
set local role authenticated;

select extensions.is(
  pg_catalog.length(
    (select public.open_support_conversation(
      '00000000-0000-4000-8000-000000000a01',
      null,
      'నాకు సహాయం కావాలి',
      'te',
      '00000000-0000-4000-8000-000000000a31'
    )::text)
  ),
  36,
  'customer can open a private support conversation'
);

create temporary table test_conversation as
select id
from public.conversations
where shop_id = '00000000-0000-4000-8000-000000000a01';

select extensions.is(
  (select count(*) from public.conversation_participants
   where conversation_id = (select id from test_conversation)
     and user_id = auth.uid()),
  1::bigint,
  'opening a conversation adds authenticated customer as participant'
);

select extensions.is(
  (select count(*) from public.chat_messages
   where conversation_id = (select id from test_conversation)),
  1::bigint,
  'opening a conversation stores the initial message once'
);

select extensions.is(
  (select public.send_conversation_message(
    (select id from test_conversation),
    'దయచేసి మళ్లీ చెప్పండి',
    'te',
    '00000000-0000-4000-8000-000000000a32'
  )::text),
  (select public.send_conversation_message(
    (select id from test_conversation),
    'దయచేసి మళ్లీ చెప్పండి',
    'te',
    '00000000-0000-4000-8000-000000000a32'
  ))::text,
  'sender identity is server-authenticated and message send is idempotent'
);

reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000a12', true);
set local role authenticated;

select extensions.throws_ok(
  $$select public.send_conversation_message(
      (select id from test_conversation),
      'I should not send',
      'en',
      '00000000-0000-4000-8000-000000000a33'
    )$$,
  '42501',
  null,
  'customer B cannot write to customer A conversation'
);

select extensions.is(
  (select count(*) from public.conversations),
  0::bigint,
  'customer B cannot read customer A conversation'
);

reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000a14', true);
set local role authenticated;

select extensions.lives_ok(
  $$select public.assign_conversation(
      (select id from test_conversation),
      '00000000-0000-4000-8000-000000000a13'
    )$$,
  'owner can assign an active staff participant'
);

reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000a13', true);
set local role authenticated;

select extensions.is(
  (select count(*) from public.conversations),
  1::bigint,
  'assigned staff can read the assigned conversation'
);

select extensions.is(
  (select count(*) from public.chat_messages),
  2::bigint,
  'conversation messages are returned in stable sender-message history'
);

rollback;
