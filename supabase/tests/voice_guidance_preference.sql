begin;

create schema if not exists extensions;
create extension if not exists pgtap with schema extensions;

select extensions.plan(4);

insert into public.shops (id) values
  ('00000000-0000-4000-8000-000000000b01');

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  created_at, updated_at, raw_app_meta_data, raw_user_meta_data
) values
  ('00000000-0000-4000-8000-000000000b11', 'authenticated', 'authenticated', 'voice25@example.invalid', '', now(), now(), now(), '{}'::jsonb, '{}'::jsonb),
  ('00000000-0000-4000-8000-000000000b12', 'authenticated', 'authenticated', 'other25@example.invalid', '', now(), now(), now(), '{}'::jsonb, '{}'::jsonb);

insert into public.user_profiles (id, full_name, phone_number, email, preferred_language) values
  ('00000000-0000-4000-8000-000000000b11', 'Voice User', '+919876542511', 'voice25@example.invalid', 'te'),
  ('00000000-0000-4000-8000-000000000b12', 'Other User', '+919876542512', 'other25@example.invalid', 'en');

reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000b11', true);
set local role authenticated;

select extensions.is(
  (select voice_guidance_enabled
   from public.user_profiles
   where id = auth.uid()),
  true,
  'voice guidance defaults on for the profile'
);

select extensions.lives_ok(
  $$select public.save_voice_guidance_preference(false)$$,
  'profile owner can disable voice guidance'
);

select extensions.is(
  (select voice_guidance_enabled
   from public.user_profiles
   where id = auth.uid()),
  false,
  'voice guidance preference is persisted'
);

reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000b12', true);
set local role authenticated;

select extensions.is(
  (select count(*) from public.user_profiles
   where id = '00000000-0000-4000-8000-000000000b11'),
  0::bigint,
  'one user cannot read another profile voice preference'
);

rollback;
