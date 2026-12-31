create function public.save_my_profile(
  p_full_name text,
  p_phone_number text,
  p_email text,
  p_preferred_language public.language_code,
  p_fallback_languages public.language_code[],
  p_shop_id uuid default null,
  p_address jsonb default null
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  current_customer_id uuid;
  default_address_id uuid;
  fallback_languages public.language_code[] := coalesce(
    p_fallback_languages,
    array[]::public.language_code[]
  );
begin
  if current_user_id is null then
    raise exception 'Authentication is required.'
      using errcode = '28000';
  end if;

  if p_full_name is null or pg_catalog.length(pg_catalog.btrim(p_full_name)) not between 1 and 120 then
    raise exception 'Full name must contain 1 to 120 characters.'
      using errcode = '22023';
  end if;

  if p_phone_number is null or p_phone_number !~ '^\+[1-9][0-9]{7,14}$' then
    raise exception 'Phone number must use E.164 format.'
      using errcode = '22023';
  end if;

  if not exists (
    select 1
      from public.shop_memberships as membership
     where membership.user_id = current_user_id
       and membership.membership_status = 'active'
       and membership.role in ('staff', 'owner')
  ) and coalesce(auth.jwt() ->> 'phone', '') <> p_phone_number then
    raise exception 'Customer phone must match the verified Auth phone number.'
      using errcode = '22023';
  end if;

  if p_email is not null
    and p_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'Email address is invalid.'
      using errcode = '22023';
  end if;

  if pg_catalog.cardinality(fallback_languages) > 5
    or p_preferred_language = any(fallback_languages)
    or not public.language_array_is_unique(fallback_languages) then
    raise exception 'Language preferences must be unique and contain at most five fallbacks.'
      using errcode = '22023';
  end if;

  if p_address is not null and p_shop_id is null then
    raise exception 'A shop is required when saving an address.'
      using errcode = '22023';
  end if;

  insert into public.user_profiles (
    id,
    full_name,
    phone_number,
    email,
    preferred_language,
    fallback_languages
  )
  values (
    current_user_id,
    pg_catalog.btrim(p_full_name),
    p_phone_number,
    p_email,
    p_preferred_language,
    fallback_languages
  )
  on conflict (id) do update
  set full_name = excluded.full_name,
      phone_number = excluded.phone_number,
      email = excluded.email,
      preferred_language = excluded.preferred_language,
      fallback_languages = excluded.fallback_languages;

  if p_shop_id is null then
    return;
  end if;

  insert into public.customers (
    shop_id,
    user_id,
    full_name,
    phone_number,
    email,
    preferred_language
  )
  values (
    p_shop_id,
    current_user_id,
    pg_catalog.btrim(p_full_name),
    p_phone_number,
    p_email,
    p_preferred_language
  )
  on conflict (shop_id, user_id) do update
  set full_name = excluded.full_name,
      phone_number = excluded.phone_number,
      email = excluded.email,
      preferred_language = excluded.preferred_language
  returning id into current_customer_id;

  if p_address is null then
    return;
  end if;

  if pg_catalog.jsonb_typeof(p_address) <> 'object'
    or exists (
      select 1
        from pg_catalog.jsonb_object_keys(p_address) as address_keys(key)
       where key not in (
         'label',
         'addressLine1',
         'addressLine2',
         'locality',
         'city',
         'state',
         'postalCode',
         'deliveryNotes'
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

  select id
    into default_address_id
    from public.customer_addresses
   where shop_id = p_shop_id
     and customer_id = current_customer_id
     and is_default
   limit 1
   for update;

  if default_address_id is null then
    insert into public.customer_addresses (
      shop_id,
      customer_id,
      label,
      address_line_1,
      address_line_2,
      locality,
      city,
      state,
      postal_code,
      delivery_notes,
      is_default
    )
    values (
      p_shop_id,
      current_customer_id,
      nullif(pg_catalog.btrim(p_address ->> 'label'), ''),
      pg_catalog.btrim(p_address ->> 'addressLine1'),
      nullif(pg_catalog.btrim(p_address ->> 'addressLine2'), ''),
      pg_catalog.btrim(p_address ->> 'locality'),
      pg_catalog.btrim(p_address ->> 'city'),
      pg_catalog.btrim(p_address ->> 'state'),
      nullif(p_address ->> 'postalCode', ''),
      nullif(pg_catalog.btrim(p_address ->> 'deliveryNotes'), ''),
      true
    );
  else
    update public.customer_addresses
       set label = nullif(pg_catalog.btrim(p_address ->> 'label'), ''),
           address_line_1 = pg_catalog.btrim(p_address ->> 'addressLine1'),
           address_line_2 = nullif(pg_catalog.btrim(p_address ->> 'addressLine2'), ''),
           locality = pg_catalog.btrim(p_address ->> 'locality'),
           city = pg_catalog.btrim(p_address ->> 'city'),
           state = pg_catalog.btrim(p_address ->> 'state'),
           postal_code = nullif(p_address ->> 'postalCode', ''),
           delivery_notes = nullif(pg_catalog.btrim(p_address ->> 'deliveryNotes'), '')
     where id = default_address_id;
  end if;
end;
$$;

revoke all on function public.save_my_profile(
  text,
  text,
  text,
  public.language_code,
  public.language_code[],
  uuid,
  jsonb
) from public, anon, authenticated;
grant execute on function public.save_my_profile(
  text,
  text,
  text,
  public.language_code,
  public.language_code[],
  uuid,
  jsonb
) to authenticated;
