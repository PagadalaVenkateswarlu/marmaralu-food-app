create sequence public.order_reference_sequence as bigint minvalue 1;
revoke all on sequence public.order_reference_sequence from public, anon, authenticated;

create function public.smallint_array_is_unique(values_to_check smallint[])
returns boolean
language sql
immutable
strict
set search_path = ''
as $$
  select pg_catalog.cardinality(values_to_check) = pg_catalog.count(distinct day)
  from pg_catalog.unnest(values_to_check) as pickup_day(day);
$$;

revoke all on function public.smallint_array_is_unique(smallint[])
  from public, anon, authenticated;
grant execute on function public.smallint_array_is_unique(smallint[])
  to authenticated;

alter table public.shop_settings
  add column pickup_open_time time without time zone,
  add column pickup_close_time time without time zone,
  add column pickup_days smallint[],
  add column pickup_window_minutes smallint,
  add column minimum_advance_notice_minutes integer,
  add constraint shop_settings_pickup_configuration_check check (
    (
      pickup_open_time is null
      and pickup_close_time is null
      and pickup_days is null
      and pickup_window_minutes is null
      and minimum_advance_notice_minutes is null
    )
    or (
      pickup_open_time is not null
      and pickup_close_time is not null
      and pickup_close_time > pickup_open_time
      and pg_catalog.date_part('second', pickup_open_time) = 0
      and pg_catalog.date_part('second', pickup_close_time) = 0
      and pickup_days is not null
      and pg_catalog.cardinality(pickup_days) between 1 and 7
      and pickup_days <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]
      and public.smallint_array_is_unique(pickup_days)
      and pickup_window_minutes between 1 and 360
      and minimum_advance_notice_minutes >= 0
    )
  );

grant update (
  pickup_open_time,
  pickup_close_time,
  pickup_days,
  pickup_window_minutes,
  minimum_advance_notice_minutes
) on public.shop_settings to authenticated;

drop policy order_items_select_through_order on public.order_items;
create policy order_items_select_through_order
  on public.order_items for select to authenticated
  using (
    exists (
      select 1
      from public.orders as customer_order
      where customer_order.id = order_items.order_id
        and customer_order.shop_id = order_items.shop_id
        and (
          exists (
            select 1
            from public.customers as customer
            where customer.id = customer_order.customer_id
              and customer.shop_id = customer_order.shop_id
              and customer.user_id = (select auth.uid())
          )
          or public.is_shop_owner(customer_order.shop_id)
          or public.has_shop_permission(customer_order.shop_id, 'view_orders')
          or public.has_shop_permission(customer_order.shop_id, 'manage_orders')
        )
    )
  );

create function public._customer_order_request_result(p_order_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
set row_security = off
as $$
  select jsonb_build_object(
    'order',
    jsonb_build_object(
      'id', customer_order.id,
      'orderNumber', customer_order.order_number,
      'customerId', customer_order.customer_id,
      'status', customer_order.status,
      'items', coalesce(
        (
          select jsonb_agg(
            jsonb_build_object(
              'id', order_item.id,
              'productId', order_item.product_id,
              'productNameSnapshot', order_item.product_name_snapshot,
              'quantityBaseUnits', order_item.quantity_base_units,
              'baseUnit', order_item.base_unit,
              'sellingUnitId', order_item.selling_unit_id,
              'sellingUnitCode', order_item.selling_unit_code_snapshot,
              'sellingUnitNameSnapshot', order_item.selling_unit_name_snapshot,
              'sellingUnitQuantity', order_item.selling_unit_quantity,
              'sellingUnitBaseQuantity', order_item.selling_unit_base_quantity,
              'unitPricePaise', order_item.unit_price_paise,
              'lineTotalPaise', order_item.line_total_paise
            )
            order by order_item.created_at, order_item.id
          )
          from public.order_items as order_item
          where order_item.order_id = customer_order.id
            and order_item.shop_id = customer_order.shop_id
        ),
        '[]'::jsonb
      ),
      'pickupWindow', jsonb_build_object(
        'pickupDate', customer_order.pickup_date,
        'startTime', pg_catalog.to_char(customer_order.pickup_start_time, 'HH24:MI'),
        'endTime', pg_catalog.to_char(customer_order.pickup_end_time, 'HH24:MI')
      ),
      'subtotalPaise', customer_order.subtotal_paise,
      'totalPaise', customer_order.total_paise,
      'createdAt', pg_catalog.to_char(
        customer_order.created_at at time zone 'UTC',
        'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'
      ),
      'updatedAt', pg_catalog.to_char(
        customer_order.updated_at at time zone 'UTC',
        'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'
      )
    )
    || case
      when customer_order.customer_note is null then '{}'::jsonb
      else jsonb_build_object('customerNote', customer_order.customer_note)
    end
  )
  from public.orders as customer_order
  where customer_order.id = p_order_id;
$$;

revoke all on function public._customer_order_request_result(uuid)
  from public, anon, authenticated;

create function public.create_customer_order(
  p_shop_id uuid,
  p_items jsonb,
  p_pickup_date date,
  p_pickup_start_time time without time zone,
  p_pickup_end_time time without time zone,
  p_customer_note text,
  p_idempotency_key uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  current_user_id uuid := auth.uid();
  profile_row public.user_profiles%rowtype;
  settings_row public.shop_settings%rowtype;
  customer_row public.customers%rowtype;
  existing_order public.orders%rowtype;
  order_row public.orders%rowtype;
  product_row public.products%rowtype;
  selling_unit_row public.product_selling_units%rowtype;
  request_item jsonb;
  item_record record;
  request_payload jsonb;
  existing_payload jsonb;
  request_quantity numeric;
  base_quantity numeric;
  line_total numeric;
  subtotal numeric := 0;
  order_reference_number bigint;
  pickup_weekday integer;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.'
      using errcode = '28000';
  end if;

  if p_shop_id is null or p_idempotency_key is null
    or p_pickup_date is null
    or p_pickup_start_time is null
    or p_pickup_end_time is null then
    raise exception 'Shop, pickup window, and idempotency key are required.'
      using errcode = '22023';
  end if;
  if p_pickup_start_time >= p_pickup_end_time
    or pg_catalog.date_part('second', p_pickup_start_time) <> 0
    or pg_catalog.date_part('second', p_pickup_end_time) <> 0 then
    raise exception 'Pickup window is invalid.'
      using errcode = '22023';
  end if;
  if p_customer_note is not null and pg_catalog.length(pg_catalog.btrim(p_customer_note)) > 1000 then
    raise exception 'Customer note must contain at most 1000 characters.'
      using errcode = '22023';
  end if;

  if p_items is null
    or pg_catalog.jsonb_typeof(p_items) <> 'array'
    or pg_catalog.jsonb_array_length(p_items) not between 1 and 50 then
    raise exception 'An order must contain between 1 and 50 items.'
      using errcode = '22023';
  end if;
  if exists (
    select 1
    from pg_catalog.jsonb_array_elements(p_items) as input_items(item)
    where pg_catalog.jsonb_typeof(input_items.item) <> 'object'
      or not (
        input_items.item ?& array['productId', 'sellingUnitId', 'sellingUnitQuantity']
      )
      or input_items.item - array['productId', 'sellingUnitId', 'sellingUnitQuantity'] <> '{}'::jsonb
      or coalesce(input_items.item ->> 'productId', '') !~*
        '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      or coalesce(input_items.item ->> 'sellingUnitId', '') !~*
        '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      or pg_catalog.jsonb_typeof(input_items.item -> 'sellingUnitQuantity') <> 'number'
      or coalesce(input_items.item ->> 'sellingUnitQuantity', '') !~ '^[1-9][0-9]{0,11}$'
  ) then
    raise exception 'Order items must contain valid product, selling unit, and positive whole-unit quantities.'
      using errcode = '22023';
  end if;
  if exists (
    select 1
    from pg_catalog.jsonb_array_elements(p_items) as input_items(item)
    group by input_items.item ->> 'productId', input_items.item ->> 'sellingUnitId'
    having pg_catalog.count(*) > 1
  ) then
    raise exception 'Each product and selling unit may appear only once.'
      using errcode = '22023';
  end if;

  select *
    into profile_row
    from public.user_profiles as profile
   where profile.id = current_user_id;
  if not found then
    raise exception 'Complete your customer profile before requesting an order.'
      using errcode = '22023';
  end if;
  if coalesce(auth.jwt() ->> 'phone', '') <> profile_row.phone_number then
    raise exception 'Customer phone must match the verified Auth phone number.'
      using errcode = '22023';
  end if;
  if exists (
    select 1
    from public.shop_memberships as membership
    where membership.user_id = current_user_id
      and membership.membership_status = 'active'
  ) then
    raise exception 'Shop staff accounts cannot submit customer orders.'
      using errcode = '42501';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_shop_id::text || ':' || profile_row.phone_number, 0)
  );

  select *
    into customer_row
    from public.customers as customer
   where customer.shop_id = p_shop_id
     and customer.phone_number = profile_row.phone_number
   order by customer.created_at, customer.id
   limit 1
   for update;

  if found then
    if customer_row.user_id is not null and customer_row.user_id <> current_user_id then
      raise exception 'This verified phone number is already linked to another customer account.'
        using errcode = '23505';
    end if;
    if exists (
      select 1
      from public.customers as another_customer
      where another_customer.shop_id = p_shop_id
        and another_customer.user_id = current_user_id
        and another_customer.id <> customer_row.id
    ) then
      raise exception 'Customer records need shop review before an order can be requested.'
        using errcode = '23505';
    end if;
    update public.customers
       set user_id = current_user_id,
           full_name = profile_row.full_name,
           email = profile_row.email,
           preferred_language = profile_row.preferred_language
     where id = customer_row.id
     returning * into customer_row;
  else
    select *
      into customer_row
      from public.customers as customer
     where customer.shop_id = p_shop_id
       and customer.user_id = current_user_id
     for update;

    if found then
      update public.customers
         set full_name = profile_row.full_name,
             phone_number = profile_row.phone_number,
             email = profile_row.email,
             preferred_language = profile_row.preferred_language
       where id = customer_row.id
       returning * into customer_row;
    else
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
        profile_row.full_name,
        profile_row.phone_number,
        profile_row.email,
        profile_row.preferred_language
      )
      returning * into customer_row;
    end if;
  end if;

  request_payload := jsonb_build_object(
    'items',
    (
      select jsonb_agg(
        jsonb_build_object(
          'productId', (input_items.item ->> 'productId')::uuid,
          'sellingUnitId', (input_items.item ->> 'sellingUnitId')::uuid,
          'sellingUnitQuantity', (input_items.item ->> 'sellingUnitQuantity')::numeric
        )
        order by
          input_items.item ->> 'productId',
          input_items.item ->> 'sellingUnitId'
      )
      from pg_catalog.jsonb_array_elements(p_items) as input_items(item)
    ),
    'pickupDate', p_pickup_date,
    'pickupStartTime', pg_catalog.to_char(p_pickup_start_time, 'HH24:MI'),
    'pickupEndTime', pg_catalog.to_char(p_pickup_end_time, 'HH24:MI'),
    'customerNote', nullif(pg_catalog.btrim(p_customer_note), '')
  );

  select *
    into existing_order
    from public.orders as customer_order
   where customer_order.shop_id = p_shop_id
     and customer_order.idempotency_key = p_idempotency_key
   for update;

  if found then
    if existing_order.customer_id <> customer_row.id then
      raise exception 'This idempotency key belongs to another customer.'
        using errcode = '42501';
    end if;
    select jsonb_build_object(
      'items',
      (
        select jsonb_agg(
          jsonb_build_object(
            'productId', order_item.product_id,
            'sellingUnitId', order_item.selling_unit_id,
            'sellingUnitQuantity', order_item.selling_unit_quantity
          )
          order by order_item.product_id, order_item.selling_unit_id
        )
        from public.order_items as order_item
        where order_item.order_id = existing_order.id
          and order_item.shop_id = existing_order.shop_id
      ),
      'pickupDate', existing_order.pickup_date,
      'pickupStartTime', pg_catalog.to_char(existing_order.pickup_start_time, 'HH24:MI'),
      'pickupEndTime', pg_catalog.to_char(existing_order.pickup_end_time, 'HH24:MI'),
      'customerNote', existing_order.customer_note
    )
    into existing_payload;
    if existing_payload is distinct from request_payload then
      raise exception 'This idempotency key has already been used for a different order request.'
        using errcode = '22023';
    end if;
    return public._customer_order_request_result(existing_order.id);
  end if;

  select *
    into settings_row
    from public.shop_settings as settings
   where settings.shop_id = p_shop_id
   for share;
  if not found
    or settings_row.pickup_open_time is null
    or settings_row.pickup_close_time is null
    or settings_row.pickup_days is null
    or settings_row.pickup_window_minutes is null
    or settings_row.minimum_advance_notice_minutes is null then
    raise exception 'Pickup scheduling is not configured for this shop.'
      using errcode = '22023';
  end if;

  pickup_weekday := pg_catalog.date_part('dow', p_pickup_date)::integer;
  if p_pickup_date < (statement_timestamp() at time zone settings_row.timezone)::date
    or not (pickup_weekday = any(settings_row.pickup_days))
    or p_pickup_start_time < settings_row.pickup_open_time
    or p_pickup_end_time > settings_row.pickup_close_time
    or p_pickup_end_time - p_pickup_start_time
      <> pg_catalog.make_interval(mins => settings_row.pickup_window_minutes)
    or mod(
      pg_catalog.date_part(
        'epoch',
        p_pickup_start_time - settings_row.pickup_open_time
      )::integer / 60,
      settings_row.pickup_window_minutes
    ) <> 0
    or (p_pickup_date + p_pickup_start_time) at time zone settings_row.timezone
      < statement_timestamp()
        + pg_catalog.make_interval(mins => settings_row.minimum_advance_notice_minutes) then
    raise exception 'Pickup date or time is outside the shop schedule or minimum advance notice.'
      using errcode = '22023';
  end if;

  for item_record in
    select
      (input_items.item ->> 'productId')::uuid as product_id,
      (input_items.item ->> 'sellingUnitId')::uuid as selling_unit_id,
      (input_items.item ->> 'sellingUnitQuantity')::numeric as selling_unit_quantity
    from pg_catalog.jsonb_array_elements(p_items) as input_items(item)
    order by input_items.item ->> 'productId', input_items.item ->> 'sellingUnitId'
  loop
    request_quantity := item_record.selling_unit_quantity;
    select *
      into product_row
      from public.products as product
     where product.id = item_record.product_id
       and product.shop_id = p_shop_id
       and product.is_available
     for share;
    if not found then
      raise exception 'A requested product is unavailable.'
        using errcode = '22023';
    end if;

    select *
      into selling_unit_row
      from public.product_selling_units as selling_unit
     where selling_unit.id = item_record.selling_unit_id
       and selling_unit.product_id = product_row.id
       and selling_unit.shop_id = p_shop_id
       and selling_unit.is_active
     for share;
    if not found then
      raise exception 'A requested selling unit is unavailable.'
        using errcode = '22023';
    end if;

    base_quantity := request_quantity * selling_unit_row.base_quantity_per_unit;
    if base_quantity < product_row.min_order_quantity_base
      or (
        product_row.max_order_quantity_base is not null
        and base_quantity > product_row.max_order_quantity_base
      ) then
      raise exception 'A requested quantity is outside the product order limits.'
        using errcode = '22023';
    end if;

    line_total := pg_catalog.round(selling_unit_row.price_paise * request_quantity);
    if line_total > 9007199254740991
      or subtotal + line_total > 9007199254740991 then
      raise exception 'Order total exceeds the supported paise range.'
        using errcode = '22003';
    end if;
    subtotal := subtotal + line_total;
  end loop;

  order_reference_number := nextval('public.order_reference_sequence'::regclass);
  insert into public.orders (
    shop_id,
    customer_id,
    order_number,
    status,
    pickup_date,
    pickup_start_time,
    pickup_end_time,
    pickup_timezone,
    subtotal_paise,
    total_paise,
    customer_note,
    idempotency_key
  )
  values (
    p_shop_id,
    customer_row.id,
    'ORD-'
      || pg_catalog.to_char(
        (statement_timestamp() at time zone settings_row.timezone)::date,
        'YYMMDD'
      )
      || '-'
      || pg_catalog.lpad(
        order_reference_number::text,
        pg_catalog.greatest(6, pg_catalog.length(order_reference_number::text)),
        '0'
      ),
    'requested',
    p_pickup_date,
    p_pickup_start_time,
    p_pickup_end_time,
    settings_row.timezone,
    subtotal::bigint,
    subtotal::bigint,
    nullif(pg_catalog.btrim(p_customer_note), ''),
    p_idempotency_key
  )
  returning * into order_row;

  for item_record in
    select
      (input_items.item ->> 'productId')::uuid as product_id,
      (input_items.item ->> 'sellingUnitId')::uuid as selling_unit_id,
      (input_items.item ->> 'sellingUnitQuantity')::numeric as selling_unit_quantity
    from pg_catalog.jsonb_array_elements(p_items) as input_items(item)
    order by input_items.item ->> 'productId', input_items.item ->> 'sellingUnitId'
  loop
    select *
      into product_row
      from public.products as product
     where product.id = item_record.product_id
       and product.shop_id = p_shop_id
       and product.is_available
     for share;
    select *
      into selling_unit_row
      from public.product_selling_units as selling_unit
     where selling_unit.id = item_record.selling_unit_id
       and selling_unit.product_id = product_row.id
       and selling_unit.shop_id = p_shop_id
       and selling_unit.is_active
     for share;
    request_quantity := item_record.selling_unit_quantity;
    base_quantity := request_quantity * selling_unit_row.base_quantity_per_unit;
    line_total := pg_catalog.round(selling_unit_row.price_paise * request_quantity);

    insert into public.order_items (
      shop_id,
      order_id,
      product_id,
      selling_unit_id,
      product_name_snapshot,
      selling_unit_code_snapshot,
      selling_unit_name_snapshot,
      selling_unit_quantity,
      selling_unit_base_quantity,
      quantity_base_units,
      base_unit,
      unit_price_paise,
      line_total_paise
    )
    values (
      p_shop_id,
      order_row.id,
      product_row.id,
      selling_unit_row.id,
      coalesce(
        product_row.localized_content -> profile_row.preferred_language::text ->> 'name',
        product_row.localized_content -> 'en' ->> 'name',
        product_row.localized_content -> 'te' ->> 'name',
        product_row.name
      ),
      selling_unit_row.code,
      coalesce(
        selling_unit_row.localized_names ->> profile_row.preferred_language::text,
        selling_unit_row.localized_names ->> 'en',
        selling_unit_row.localized_names ->> 'te',
        selling_unit_row.name
      ),
      request_quantity,
      selling_unit_row.base_quantity_per_unit,
      base_quantity,
      product_row.base_unit,
      selling_unit_row.price_paise,
      line_total::bigint
    );
  end loop;

  return public._customer_order_request_result(order_row.id);
end;
$$;

revoke all on function public.create_customer_order(
  uuid,
  jsonb,
  date,
  time without time zone,
  time without time zone,
  text,
  uuid
) from public, anon, authenticated;
grant execute on function public.create_customer_order(
  uuid,
  jsonb,
  date,
  time without time zone,
  time without time zone,
  text,
  uuid
) to authenticated;
