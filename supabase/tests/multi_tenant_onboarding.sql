begin;

create schema if not exists extensions;
create extension if not exists pgtap with schema extensions;

select extensions.plan(9);

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  created_at, updated_at, raw_app_meta_data, raw_user_meta_data
) values
  ('00000000-0000-4000-8000-000000000701', 'authenticated', 'authenticated', 'applicant@example.invalid', '', now(), now(), now(), '{}'::jsonb, '{}'::jsonb),
  ('00000000-0000-4000-8000-000000000702', 'authenticated', 'authenticated', 'outsider@example.invalid', '', now(), now(), now(), '{}'::jsonb, '{}'::jsonb);

insert into public.user_profiles (id, full_name, phone_number, email) values
  ('00000000-0000-4000-8000-000000000701', 'Applicant', '+919876547011', 'applicant@example.invalid'),
  ('00000000-0000-4000-8000-000000000702', 'Outsider', '+919876547012', 'outsider@example.invalid');

reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000701', true);
set local role authenticated;

select extensions.ok(
  public.submit_shop_owner_application(
    'Example Foods',
    'Vijayawada',
    '+919876543211'
  ) is not null,
  'a signed-in customer can submit an owner application'
);

select extensions.is(
  (select status
   from public.shop_owner_applications
   where user_id = '00000000-0000-4000-8000-000000000701'),
  'pending',
  'applications remain pending until trusted approval'
);

select extensions.is(
  (select count(*)
   from public.shop_memberships
   where user_id = '00000000-0000-4000-8000-000000000701'),
  0::bigint,
  'public application submission does not grant owner access'
);

select extensions.throws_ok(
  $$select public.submit_shop_owner_application(
      'Other Foods',
      'Vijayawada',
      '12345'
    )$$,
  '22023',
  null,
  'owner applications reject non-E.164 support phone numbers'
);

select extensions.throws_ok(
  $$select public.approve_shop_owner_application(
      (select id from public.shop_owner_applications
       where user_id = '00000000-0000-4000-8000-000000000701')
    )$$,
  '42501',
  null,
  'authenticated users cannot approve owner applications'
);

reset role;
select extensions.is(
  (select public.approve_shop_owner_application(id) ->> 'status'
   from public.shop_owner_applications
   where user_id = '00000000-0000-4000-8000-000000000701'),
  'approved',
  'trusted approval creates the store'
);

select extensions.is(
  (select membership_status
   from public.shop_memberships
   where user_id = '00000000-0000-4000-8000-000000000701'
     and role = 'owner'),
  'active',
  'approval creates an active owner membership'
);

select extensions.is(
  (select store_city
   from public.shop_settings
   where shop_id = (
     select shop_id
     from public.shop_owner_applications
     where user_id = '00000000-0000-4000-8000-000000000701'
   )),
  'Vijayawada',
  'approved store settings retain the requested city'
);

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000702', true);
set local role authenticated;

select extensions.is(
  (select count(*)
   from public.shop_owner_applications
   where user_id = '00000000-0000-4000-8000-000000000701'),
  0::bigint,
  'other customers cannot read owner applications'
);

select * from extensions.finish();
rollback;
