alter table public.shop_settings
  add column support_phone text
    check (support_phone is null or support_phone ~ '^\+[1-9][0-9]{7,14}$');

grant update (support_phone) on public.shop_settings to authenticated;

alter table public.customers
  add column phone_verified_at timestamptz;

update public.customers as customer
   set phone_verified_at = auth_user.phone_confirmed_at
  from auth.users as auth_user
 where auth_user.id = customer.user_id
   and auth_user.phone_confirmed_at is not null
   and auth_user.phone = customer.phone_number;

create index customers_shop_verified_phone_idx
  on public.customers (shop_id, phone_number)
  where phone_verified_at is not null;

create function public.set_customer_phone_verification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.phone_verified_at := null;

  if new.user_id is not null then
    select auth_user.phone_confirmed_at
      into new.phone_verified_at
      from auth.users as auth_user
     where auth_user.id = new.user_id
       and auth_user.phone = new.phone_number
       and auth_user.phone_confirmed_at is not null;
  end if;

  return new;
end;
$$;

revoke all on function public.set_customer_phone_verification()
  from public, anon, authenticated;

create trigger customers_set_phone_verification
  before insert or update of user_id, phone_number
  on public.customers
  for each row execute function public.set_customer_phone_verification();

create table public.customer_internal_notes (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete restrict,
  customer_id uuid not null,
  author_id uuid not null references public.user_profiles(id) on delete restrict,
  author_name text not null check (length(btrim(author_name)) between 1 and 120),
  note text not null check (length(btrim(note)) between 1 and 2000),
  created_at timestamptz not null default now(),
  constraint customer_internal_notes_customer_fk
    foreign key (customer_id, shop_id)
    references public.customers(id, shop_id) on delete restrict
);

create index customer_internal_notes_customer_created_idx
  on public.customer_internal_notes (shop_id, customer_id, created_at desc);

alter table public.customer_internal_notes enable row level security;

revoke all on public.customer_internal_notes from anon, authenticated;
grant select on public.customer_internal_notes to authenticated;

create policy customer_internal_notes_manager_select
  on public.customer_internal_notes for select to authenticated
  using (
    public.is_shop_owner(shop_id)
    or public.has_shop_permission(shop_id, 'manage_customers')
  );

create function public.save_my_customer_address(
  p_shop_id uuid,
  p_address_id uuid,
  p_address jsonb,
  p_is_default boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  current_user_id uuid := auth.uid();
  current_customer_id uuid;
  saved_address_id uuid;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.'
      using errcode = '28000';
  end if;

  if p_shop_id is null
    or p_is_default is null
    or p_address is null
    or pg_catalog.jsonb_typeof(p_address) <> 'object'
    or exists (
      select 1
        from pg_catalog.jsonb_object_keys(p_address) as address_keys(key)
       where key not in (
         'label', 'addressLine1', 'addressLine2', 'locality',
         'city', 'state', 'postalCode', 'deliveryNotes'
       )
    )
    or pg_catalog.length(coalesce(p_address ->> 'label', '')) > 80
    or pg_catalog.length(pg_catalog.btrim(coalesce(p_address ->> 'addressLine1', ''))) not between 1 and 240
    or pg_catalog.length(pg_catalog.btrim(coalesce(p_address ->> 'locality', ''))) not between 1 and 120
    or pg_catalog.length(pg_catalog.btrim(coalesce(p_address ->> 'city', ''))) not between 1 and 120
    or pg_catalog.length(pg_catalog.btrim(coalesce(p_address ->> 'state', ''))) not between 1 and 120
    or pg_catalog.length(coalesce(p_address ->> 'addressLine2', '')) > 240
    or pg_catalog.length(coalesce(p_address ->> 'deliveryNotes', '')) > 500
    or (
      nullif(p_address ->> 'postalCode', '') is not null
      and (p_address ->> 'postalCode') !~ '^[1-9][0-9]{5}$'
    ) then
    raise exception 'Customer address is invalid.'
      using errcode = '22023';
  end if;

  select customer.id
    into current_customer_id
    from public.customers as customer
   where customer.shop_id = p_shop_id
     and customer.user_id = current_user_id
   for update;

  if current_customer_id is null then
    raise exception 'Customer profile was not found for this shop.'
      using errcode = '42501';
  end if;

  if p_address_id is not null and not exists (
    select 1
      from public.customer_addresses as customer_address
     where customer_address.id = p_address_id
       and customer_address.shop_id = p_shop_id
       and customer_address.customer_id = current_customer_id
     for update
  ) then
    raise exception 'Customer address was not found.'
      using errcode = '42501';
  end if;

  if p_is_default then
    update public.customer_addresses
       set is_default = false
     where shop_id = p_shop_id
       and customer_id = current_customer_id
       and is_default;
  end if;

  if p_address_id is null then
    insert into public.customer_addresses (
      shop_id, customer_id, label, address_line_1, address_line_2,
      locality, city, state, postal_code, delivery_notes, is_default
    )
    values (
      p_shop_id, current_customer_id,
      nullif(pg_catalog.btrim(p_address ->> 'label'), ''),
      pg_catalog.btrim(p_address ->> 'addressLine1'),
      nullif(pg_catalog.btrim(p_address ->> 'addressLine2'), ''),
      pg_catalog.btrim(p_address ->> 'locality'),
      pg_catalog.btrim(p_address ->> 'city'),
      pg_catalog.btrim(p_address ->> 'state'),
      nullif(p_address ->> 'postalCode', ''),
      nullif(pg_catalog.btrim(p_address ->> 'deliveryNotes'), ''),
      p_is_default
    )
    returning id into saved_address_id;
  else
    update public.customer_addresses
       set label = nullif(pg_catalog.btrim(p_address ->> 'label'), ''),
           address_line_1 = pg_catalog.btrim(p_address ->> 'addressLine1'),
           address_line_2 = nullif(pg_catalog.btrim(p_address ->> 'addressLine2'), ''),
           locality = pg_catalog.btrim(p_address ->> 'locality'),
           city = pg_catalog.btrim(p_address ->> 'city'),
           state = pg_catalog.btrim(p_address ->> 'state'),
           postal_code = nullif(p_address ->> 'postalCode', ''),
           delivery_notes = nullif(pg_catalog.btrim(p_address ->> 'deliveryNotes'), ''),
           is_default = p_is_default
     where id = p_address_id
     returning id into saved_address_id;
  end if;

  return saved_address_id;
end;
$$;

revoke all on function public.save_my_customer_address(uuid, uuid, jsonb, boolean)
  from public, anon, authenticated;
grant execute on function public.save_my_customer_address(uuid, uuid, jsonb, boolean)
  to authenticated;

create function public.delete_my_customer_address(p_shop_id uuid, p_address_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  current_user_id uuid := auth.uid();
  current_customer_id uuid;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.'
      using errcode = '28000';
  end if;
  if p_shop_id is null or p_address_id is null then
    raise exception 'Shop and address are required.'
      using errcode = '22023';
  end if;

  select customer.id
    into current_customer_id
    from public.customers as customer
   where customer.shop_id = p_shop_id
     and customer.user_id = current_user_id;

  if current_customer_id is null then
    raise exception 'Customer profile was not found for this shop.'
      using errcode = '42501';
  end if;

  delete from public.customer_addresses
   where id = p_address_id
     and shop_id = p_shop_id
     and customer_id = current_customer_id;

  if not found then
    raise exception 'Customer address was not found.'
      using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.delete_my_customer_address(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.delete_my_customer_address(uuid, uuid)
  to authenticated;

create function public.add_customer_internal_note(
  p_shop_id uuid,
  p_customer_id uuid,
  p_note text
)
returns uuid
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  current_user_id uuid := auth.uid();
  new_note_id uuid;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.'
      using errcode = '28000';
  end if;
  if p_shop_id is null or p_customer_id is null
    or p_note is null
    or pg_catalog.length(pg_catalog.btrim(p_note)) not between 1 and 2000 then
    raise exception 'A customer and a note of 1 to 2000 characters are required.'
      using errcode = '22023';
  end if;
  if not (
    public.is_shop_owner(p_shop_id)
    or public.has_shop_permission(p_shop_id, 'manage_customers')
  ) then
    raise exception 'Customer management permission is required.'
      using errcode = '42501';
  end if;
  if not exists (
    select 1
      from public.customers as customer
     where customer.id = p_customer_id
       and customer.shop_id = p_shop_id
  ) then
    raise exception 'Customer was not found in this shop.'
      using errcode = '42501';
  end if;

  insert into public.customer_internal_notes (
    shop_id, customer_id, author_id, author_name, note
  )
  select
    p_shop_id,
    p_customer_id,
    current_user_id,
    profile.full_name,
    pg_catalog.btrim(p_note)
  from public.user_profiles as profile
  where profile.id = current_user_id
  returning id into new_note_id;

  if new_note_id is null then
    raise exception 'Staff profile was not found.'
      using errcode = '42501';
  end if;

  insert into public.audit_events (
    shop_id, actor_id, action, entity_table, entity_id, new_values
  )
  values (
    p_shop_id,
    current_user_id,
    'customer_internal_note_created',
    'customer_internal_notes',
    new_note_id,
    pg_catalog.jsonb_build_object('customer_id', p_customer_id, 'note_id', new_note_id)
  );

  return new_note_id;
end;
$$;

revoke all on function public.add_customer_internal_note(uuid, uuid, text)
  from public, anon, authenticated;
grant execute on function public.add_customer_internal_note(uuid, uuid, text)
  to authenticated;
