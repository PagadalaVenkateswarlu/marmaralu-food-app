begin;

create schema if not exists extensions;
create extension if not exists pgtap with schema extensions;

select extensions.plan(13);

insert into public.shops (id) values
  ('00000000-0000-4000-8000-000000000601'),
  ('00000000-0000-4000-8000-000000000602');

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  created_at, updated_at, raw_app_meta_data, raw_user_meta_data
) values
  ('00000000-0000-4000-8000-000000000611', 'authenticated', 'authenticated', 'owner17@example.invalid', '', now(), now(), now(), '{}'::jsonb, '{}'::jsonb),
  ('00000000-0000-4000-8000-000000000612', 'authenticated', 'authenticated', 'staff17@example.invalid', '', now(), now(), now(), '{}'::jsonb, '{}'::jsonb),
  ('00000000-0000-4000-8000-000000000613', 'authenticated', 'authenticated', 'staff17b@example.invalid', '', now(), now(), now(), '{}'::jsonb, '{}'::jsonb);

insert into public.user_profiles (id, full_name, phone_number, email) values
  ('00000000-0000-4000-8000-000000000611', 'Owner 17', '+919876541701', 'owner17@example.invalid'),
  ('00000000-0000-4000-8000-000000000612', 'Staff 17', '+919876541702', 'staff17@example.invalid'),
  ('00000000-0000-4000-8000-000000000613', 'Staff 17 B', '+919876541703', 'staff17b@example.invalid');

insert into public.shop_memberships (id, shop_id, user_id, role, membership_status) values
  ('00000000-0000-4000-8000-000000000621', '00000000-0000-4000-8000-000000000601', '00000000-0000-4000-8000-000000000611', 'owner', 'active'),
  ('00000000-0000-4000-8000-000000000622', '00000000-0000-4000-8000-000000000601', '00000000-0000-4000-8000-000000000612', 'staff', 'active');

insert into public.shop_membership_permissions (shop_id, membership_id, permission) values
  ('00000000-0000-4000-8000-000000000601', '00000000-0000-4000-8000-000000000622', 'view_orders');

reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000611', true);
set local role authenticated;

select extensions.is(
  jsonb_array_length(public.list_shop_staff('00000000-0000-4000-8000-000000000601')),
  1,
  'owner can list staff in the owned shop'
);

select extensions.is(
  (public.invite_shop_staff(
    '00000000-0000-4000-8000-000000000601',
    'staff17b@example.invalid',
    array['view_inventory', 'manage_inventory']::text[],
    '00000000-0000-4000-8000-000000000631'
  ) ->> 'status'),
  'invited',
  'owner can invite an existing verified profile as staff'
);

select extensions.is(
  (select count(*)
   from public.shop_memberships
   where shop_id = '00000000-0000-4000-8000-000000000601'
     and user_id = '00000000-0000-4000-8000-000000000613'
     and membership_status = 'invited'),
  1::bigint,
  'staff invitation creates an invited membership'
);

reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000613', true);
set local role authenticated;

select extensions.is(
  public.accept_shop_staff_invitation('00000000-0000-4000-8000-000000000601') ->> 'status',
  'active',
  'invited staff can accept their own shop invitation'
);

select extensions.is(
  (select membership_status
   from public.shop_memberships
   where shop_id = '00000000-0000-4000-8000-000000000601'
     and user_id = '00000000-0000-4000-8000-000000000613'),
  'active',
  'accepting an invitation activates only that shop membership'
);

select extensions.throws_ok(
  $$select public.accept_shop_staff_invitation(
      '00000000-0000-4000-8000-000000000602'
    )$$,
  '22023',
  null,
  'staff cannot accept an invitation for another shop'
);

reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000611', true);
set local role authenticated;

select extensions.is(
  jsonb_array_length(
    public.update_shop_staff_permissions(
    '00000000-0000-4000-8000-000000000601',
    (select id from public.shop_memberships
     where shop_id = '00000000-0000-4000-8000-000000000601'
       and user_id = '00000000-0000-4000-8000-000000000613'),
    array['view_orders', 'manage_orders']::text[]
    ) -> 'permissions'
  ),
  2,
  'owner can replace explicit staff permissions'
);

select extensions.is(
  (public.get_owner_dashboard('00000000-0000-4000-8000-000000000601') -> 'cards' -> 'requestedOrders')::int,
  0,
  'owner dashboard returns live requested-order data'
);

select extensions.throws_ok(
  $$select public.update_shop_staff_permissions(
      '00000000-0000-4000-8000-000000000602',
      '00000000-0000-4000-8000-000000000622',
      array['manage_orders']::text[]
    )$$,
  '42501',
  null,
  'owner cannot administer a staff membership in another shop'
);

reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000612', true);
set local role authenticated;

select extensions.throws_ok(
  $$select public.invite_shop_staff(
      '00000000-0000-4000-8000-000000000601',
      'staff17b@example.invalid',
      array['manage_orders']::text[],
      '00000000-0000-4000-8000-000000000632'
    )$$,
  '42501',
  null,
  'staff cannot invite another staff member'
);

select extensions.is(
  public.get_owner_dashboard('00000000-0000-4000-8000-000000000601')
    -> 'cards' ->> 'paidSalesTodayPaise',
  null,
  'staff without finance permission cannot receive dashboard revenue'
);

select extensions.throws_ok(
  $$insert into public.shop_membership_permissions (
      shop_id, membership_id, permission
    ) values (
      '00000000-0000-4000-8000-000000000601',
      '00000000-0000-4000-8000-000000000622',
      'manage_orders'
    )$$,
  '42501',
  null,
  'staff cannot directly grant themselves permissions'
);

select extensions.throws_ok(
  $$select public.get_owner_dashboard(
      '00000000-0000-4000-8000-000000000602'
    )$$,
  '42501',
  null,
  'cross-shop dashboard access is denied'
);

rollback;
