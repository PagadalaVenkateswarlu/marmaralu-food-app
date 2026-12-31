create type public.language_code as enum ('te', 'en', 'hi', 'ta', 'kn', 'ml');
create type public.user_role as enum ('staff', 'owner');
create type public.product_base_unit as enum ('gram', 'piece');
create type public.order_status as enum (
  'requested',
  'accepted',
  'preparing',
  'ready',
  'collected',
  'rejected',
  'cancelled'
);
create type public.order_reservation_status as enum ('none', 'active', 'released', 'consumed');
create type public.payment_status as enum ('pending', 'completed', 'failed', 'refunded', 'partially_refunded');
create type public.payment_method as enum ('cash', 'upi', 'other');
create type public.stock_movement_direction as enum ('in', 'out');
create type public.stock_movement_reason as enum (
  'purchase',
  'order_reservation',
  'order_release',
  'sale',
  'adjustment',
  'waste',
  'return'
);
create type public.purchase_status as enum ('draft', 'received', 'cancelled');
create type public.expense_category as enum ('rent', 'utilities', 'transport', 'supplies', 'wages', 'other');
create type public.push_platform as enum ('ios', 'android');
create type public.outbox_status as enum ('pending', 'processing', 'sent', 'failed');

create function public.language_array_is_unique(languages public.language_code[])
returns boolean
language sql
immutable
strict
parallel safe
set search_path = ''
as $$
  select pg_catalog.cardinality(languages) = (
    select pg_catalog.count(distinct language_value)::integer
    from pg_catalog.unnest(languages) as language_values(language_value)
  );
$$;

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

create table public.shops (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (length(btrim(full_name)) between 1 and 120),
  phone_number text not null check (phone_number ~ '^\+[1-9][0-9]{7,14}$'),
  email text,
  preferred_language public.language_code not null default 'te',
  fallback_languages public.language_code[] not null default array[]::public.language_code[],
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_profiles_fallback_language_count check (pg_catalog.cardinality(fallback_languages) <= 5),
  constraint user_profiles_fallback_languages_unique check (
    public.language_array_is_unique(fallback_languages)
  ),
  constraint user_profiles_preferred_language_not_fallback check (
    not (preferred_language = any(fallback_languages))
  )
);

create table public.shop_settings (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null unique references public.shops(id) on delete cascade,
  store_name text not null check (length(btrim(store_name)) between 1 and 120),
  default_language public.language_code not null default 'te',
  supported_languages public.language_code[] not null default array['te', 'en', 'hi']::public.language_code[],
  currency text not null default 'INR' check (currency = 'INR'),
  timezone text not null default 'Asia/Kolkata' check (length(btrim(timezone)) > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint shop_settings_supported_language_count check (
    pg_catalog.cardinality(supported_languages) between 1 and 6
  ),
  constraint shop_settings_supported_languages_unique check (
    public.language_array_is_unique(supported_languages)
  ),
  constraint shop_settings_default_language_supported check (
    default_language = any(supported_languages)
  )
);

create table public.shop_memberships (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  user_id uuid not null references public.user_profiles(id) on delete cascade,
  role public.user_role not null,
  membership_status text not null default 'active'
    check (membership_status in ('invited', 'active', 'suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint shop_memberships_shop_user_unique unique (shop_id, user_id),
  constraint shop_memberships_id_shop_unique unique (id, shop_id)
);

create table public.product_categories (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete restrict,
  name text not null check (length(btrim(name)) between 1 and 80),
  description text check (description is null or length(description) <= 500),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint product_categories_id_shop_unique unique (id, shop_id),
  constraint product_categories_shop_name_unique unique (shop_id, name)
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete restrict,
  category_id uuid,
  name text not null check (length(btrim(name)) between 1 and 120),
  description text check (description is null or length(description) <= 2000),
  base_unit public.product_base_unit not null,
  is_available boolean not null default true,
  stock_tracked boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint products_id_shop_unique unique (id, shop_id),
  constraint products_id_shop_unit_unique unique (id, shop_id, base_unit),
  constraint products_category_shop_fk foreign key (category_id, shop_id)
    references public.product_categories(id, shop_id) on delete restrict
);

create table public.product_selling_units (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null,
  product_id uuid not null,
  code text not null check (code ~ '^[a-z][a-z0-9_-]{0,19}$'),
  name text not null check (length(btrim(name)) between 1 and 60),
  base_quantity_per_unit numeric(18, 6) not null check (base_quantity_per_unit > 0),
  price_paise bigint not null check (price_paise between 0 and 9007199254740991),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint product_selling_units_product_fk foreign key (product_id, shop_id)
    references public.products(id, shop_id) on delete restrict,
  constraint product_selling_units_id_product_shop_unique unique (id, product_id, shop_id),
  constraint product_selling_units_product_code_unique unique (shop_id, product_id, code)
);

create table public.inventory_balances (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null,
  product_id uuid not null,
  on_hand_quantity numeric(18, 6) not null default 0 check (on_hand_quantity >= 0),
  reserved_quantity numeric(18, 6) not null default 0 check (reserved_quantity >= 0),
  available_to_sell numeric(18, 6)
    generated always as (on_hand_quantity - reserved_quantity) stored,
  updated_at timestamptz not null default now(),
  constraint inventory_balances_product_unique unique (shop_id, product_id),
  constraint inventory_balances_nonnegative_available check (reserved_quantity <= on_hand_quantity),
  constraint inventory_balances_product_fk foreign key (product_id, shop_id)
    references public.products(id, shop_id) on delete restrict
);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete restrict,
  user_id uuid references public.user_profiles(id) on delete set null,
  full_name text not null check (length(btrim(full_name)) between 1 and 120),
  phone_number text not null check (phone_number ~ '^\+[1-9][0-9]{7,14}$'),
  email text,
  preferred_language public.language_code not null default 'te',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint customers_id_shop_unique unique (id, shop_id),
  constraint customers_shop_user_unique unique (shop_id, user_id)
);

create table public.customer_addresses (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null,
  customer_id uuid not null,
  label text,
  address_line_1 text not null check (length(btrim(address_line_1)) between 1 and 240),
  address_line_2 text check (address_line_2 is null or length(address_line_2) <= 240),
  locality text not null check (length(btrim(locality)) between 1 and 120),
  city text not null check (length(btrim(city)) between 1 and 120),
  state text not null check (length(btrim(state)) between 1 and 120),
  postal_code text check (postal_code is null or postal_code ~ '^[1-9][0-9]{5}$'),
  delivery_notes text check (delivery_notes is null or length(delivery_notes) <= 500),
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint customer_addresses_customer_fk foreign key (customer_id, shop_id)
    references public.customers(id, shop_id) on delete restrict
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete restrict,
  customer_id uuid not null,
  order_number text not null check (length(btrim(order_number)) between 1 and 32),
  status public.order_status not null default 'requested',
  reservation_status public.order_reservation_status not null default 'none',
  pickup_date date not null,
  pickup_start_time time without time zone not null,
  pickup_end_time time without time zone not null,
  pickup_timezone text not null default 'Asia/Kolkata' check (length(btrim(pickup_timezone)) > 0),
  subtotal_paise bigint not null default 0 check (subtotal_paise between 0 and 9007199254740991),
  total_paise bigint not null default 0 check (total_paise between 0 and 9007199254740991),
  customer_note text check (customer_note is null or length(customer_note) <= 1000),
  idempotency_key uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint orders_id_shop_unique unique (id, shop_id),
  constraint orders_shop_number_unique unique (shop_id, order_number),
  constraint orders_shop_idempotency_unique unique (shop_id, idempotency_key),
  constraint orders_customer_shop_fk foreign key (customer_id, shop_id)
    references public.customers(id, shop_id) on delete restrict,
  constraint orders_pickup_window_valid check (pickup_start_time < pickup_end_time),
  constraint orders_pickup_minute_precision check (
    pg_catalog.date_part('second', pickup_start_time) = 0
    and pg_catalog.date_part('second', pickup_end_time) = 0
  ),
  constraint orders_reservation_matches_status check (
    (status = 'requested' and reservation_status = 'none')
    or (status in ('accepted', 'preparing', 'ready') and reservation_status = 'active')
    or (status = 'collected' and reservation_status = 'consumed')
    or (status in ('rejected', 'cancelled') and reservation_status = 'released')
  ),
  constraint orders_total_not_below_subtotal check (total_paise >= subtotal_paise)
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null,
  order_id uuid not null,
  product_id uuid not null,
  selling_unit_id uuid not null,
  product_name_snapshot text not null check (length(btrim(product_name_snapshot)) between 1 and 120),
  selling_unit_code_snapshot text not null check (selling_unit_code_snapshot ~ '^[a-z][a-z0-9_-]{0,19}$'),
  selling_unit_name_snapshot text not null check (length(btrim(selling_unit_name_snapshot)) between 1 and 60),
  selling_unit_quantity numeric(18, 6) not null check (selling_unit_quantity > 0),
  selling_unit_base_quantity numeric(18, 6) not null check (selling_unit_base_quantity > 0),
  quantity_base_units numeric(18, 6) not null check (quantity_base_units > 0),
  base_unit public.product_base_unit not null,
  unit_price_paise bigint not null check (unit_price_paise between 0 and 9007199254740991),
  line_total_paise bigint not null check (line_total_paise between 0 and 9007199254740991),
  created_at timestamptz not null default now(),
  constraint order_items_base_quantity_matches_conversion check (
    quantity_base_units = selling_unit_quantity * selling_unit_base_quantity
  ),
  constraint order_items_line_total_matches_price check (
    line_total_paise = pg_catalog.round(unit_price_paise * selling_unit_quantity)
  ),
  constraint order_items_order_fk foreign key (order_id, shop_id)
    references public.orders(id, shop_id) on delete restrict,
  constraint order_items_product_fk foreign key (product_id, shop_id, base_unit)
    references public.products(id, shop_id, base_unit) on delete restrict,
  constraint order_items_selling_unit_fk foreign key (selling_unit_id, product_id, shop_id)
    references public.product_selling_units(id, product_id, shop_id) on delete restrict
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null,
  order_id uuid not null,
  amount_paise bigint not null check (amount_paise between 1 and 9007199254740991),
  status public.payment_status not null default 'pending',
  method public.payment_method not null,
  reference text check (reference is null or length(reference) <= 120),
  idempotency_key uuid not null,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint payments_order_fk foreign key (order_id, shop_id)
    references public.orders(id, shop_id) on delete restrict,
  constraint payments_shop_idempotency_unique unique (shop_id, idempotency_key),
  constraint payments_paid_at_matches_status check (
    (status in ('completed', 'refunded', 'partially_refunded') and paid_at is not null)
    or (status in ('pending', 'failed') and paid_at is null)
  )
);

create table public.stock_purchases (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete restrict,
  supplier_name text check (supplier_name is null or length(supplier_name) <= 120),
  status public.purchase_status not null default 'draft',
  total_paise bigint not null default 0 check (total_paise between 0 and 9007199254740991),
  purchased_at timestamptz not null,
  created_by uuid references public.user_profiles(id) on delete set null,
  idempotency_key uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint stock_purchases_id_shop_unique unique (id, shop_id),
  constraint stock_purchases_shop_idempotency_unique unique (shop_id, idempotency_key)
);

create table public.stock_purchase_items (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null,
  purchase_id uuid not null,
  product_id uuid not null,
  base_unit public.product_base_unit not null,
  quantity_base_units numeric(18, 6) not null check (quantity_base_units > 0),
  unit_cost_paise bigint not null check (unit_cost_paise between 0 and 9007199254740991),
  line_total_paise bigint not null check (line_total_paise between 0 and 9007199254740991),
  created_at timestamptz not null default now(),
  constraint stock_purchase_items_line_total_matches_cost check (
    line_total_paise = pg_catalog.round(unit_cost_paise * quantity_base_units)
  ),
  constraint stock_purchase_items_purchase_fk foreign key (purchase_id, shop_id)
    references public.stock_purchases(id, shop_id) on delete restrict,
  constraint stock_purchase_items_product_fk foreign key (product_id, shop_id, base_unit)
    references public.products(id, shop_id, base_unit) on delete restrict
);

create table public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null,
  product_id uuid not null,
  base_unit public.product_base_unit not null,
  actor_id uuid references public.user_profiles(id) on delete set null,
  direction public.stock_movement_direction not null,
  reason public.stock_movement_reason not null,
  quantity_base_units numeric(18, 6) not null check (quantity_base_units > 0),
  source_order_id uuid,
  source_purchase_id uuid,
  idempotency_key uuid not null,
  note text check (note is null or length(note) <= 500),
  created_at timestamptz not null default now(),
  constraint stock_movements_product_fk foreign key (product_id, shop_id, base_unit)
    references public.products(id, shop_id, base_unit) on delete restrict,
  constraint stock_movements_order_fk foreign key (source_order_id, shop_id)
    references public.orders(id, shop_id) on delete restrict,
  constraint stock_movements_purchase_fk foreign key (source_purchase_id, shop_id)
    references public.stock_purchases(id, shop_id) on delete restrict,
  constraint stock_movements_single_source check (
    source_order_id is null or source_purchase_id is null
  ),
  constraint stock_movements_purchase_source_required check (
    reason <> 'purchase' or source_purchase_id is not null
  ),
  constraint stock_movements_order_source_required check (
    reason not in ('order_reservation', 'order_release') or source_order_id is not null
  ),
  constraint stock_movements_direction_matches_reason check (
    (reason = 'purchase' and direction = 'in')
    or (reason = 'order_reservation' and direction = 'out')
    or (reason = 'order_release' and direction = 'in')
    or (reason = 'sale' and direction = 'out')
    or (reason = 'waste' and direction = 'out')
    or (reason = 'return' and direction = 'in')
    or reason = 'adjustment'
  ),
  constraint stock_movements_shop_idempotency_unique unique (shop_id, idempotency_key)
);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete restrict,
  title text not null check (length(btrim(title)) between 1 and 120),
  category public.expense_category not null,
  amount_paise bigint not null check (amount_paise between 1 and 9007199254740991),
  incurred_at timestamptz not null,
  note text check (note is null or length(note) <= 500),
  created_by uuid references public.user_profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.notification_outbox (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete restrict,
  recipient_user_id uuid references public.user_profiles(id) on delete cascade,
  recipient_customer_id uuid,
  event_type text not null check (length(btrim(event_type)) between 1 and 100),
  payload jsonb not null check (pg_catalog.jsonb_typeof(payload) = 'object'),
  status public.outbox_status not null default 'pending',
  attempt_count integer not null default 0 check (attempt_count >= 0),
  available_at timestamptz not null default now(),
  processed_at timestamptz,
  idempotency_key uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint notification_outbox_recipient_check check (
    (recipient_user_id is null) <> (recipient_customer_id is null)
  ),
  constraint notification_outbox_customer_fk foreign key (recipient_customer_id, shop_id)
    references public.customers(id, shop_id) on delete cascade,
  constraint notification_outbox_shop_idempotency_unique unique (shop_id, idempotency_key)
);

create table public.device_push_tokens (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete restrict,
  user_id uuid not null references public.user_profiles(id) on delete cascade,
  platform public.push_platform not null,
  token text not null check (length(btrim(token)) between 1 and 4096),
  last_seen_at timestamptz not null default now(),
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint device_push_tokens_shop_token_unique unique (shop_id, token)
);

create table public.audit_events (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete restrict,
  actor_id uuid references public.user_profiles(id) on delete set null,
  action text not null check (length(btrim(action)) between 1 and 100),
  entity_table text not null check (length(btrim(entity_table)) between 1 and 100),
  entity_id uuid not null,
  old_values jsonb,
  new_values jsonb,
  request_id uuid,
  created_at timestamptz not null default now()
);

create index shop_memberships_user_status_idx
  on public.shop_memberships (user_id, membership_status, shop_id);
create index product_categories_shop_active_idx
  on public.product_categories (shop_id, is_active, name);
create index products_shop_available_idx
  on public.products (shop_id, is_available, category_id);
create index product_selling_units_shop_product_active_idx
  on public.product_selling_units (shop_id, product_id, is_active);
create index customers_shop_name_idx
  on public.customers (shop_id, full_name);
create index customers_shop_phone_idx
  on public.customers (shop_id, phone_number);
create index customer_addresses_shop_customer_idx
  on public.customer_addresses (shop_id, customer_id);
create unique index customer_addresses_one_default_idx
  on public.customer_addresses (shop_id, customer_id)
  where is_default;
create index orders_shop_status_created_idx
  on public.orders (shop_id, status, created_at desc);
create index orders_shop_pickup_idx
  on public.orders (shop_id, pickup_date, pickup_start_time, status);
create index orders_shop_customer_created_idx
  on public.orders (shop_id, customer_id, created_at desc);
create index order_items_shop_order_idx
  on public.order_items (shop_id, order_id);
create index order_items_shop_product_idx
  on public.order_items (shop_id, product_id);
create index payments_shop_order_created_idx
  on public.payments (shop_id, order_id, created_at desc);
create index payments_shop_status_created_idx
  on public.payments (shop_id, status, created_at desc);
create index stock_purchases_shop_status_date_idx
  on public.stock_purchases (shop_id, status, purchased_at desc);
create index stock_purchase_items_shop_product_idx
  on public.stock_purchase_items (shop_id, product_id);
create index stock_movements_shop_product_created_idx
  on public.stock_movements (shop_id, product_id, created_at desc);
create index stock_movements_shop_reason_created_idx
  on public.stock_movements (shop_id, reason, created_at desc);
create index expenses_shop_incurred_idx
  on public.expenses (shop_id, incurred_at desc);
create index expenses_shop_category_incurred_idx
  on public.expenses (shop_id, category, incurred_at desc);
create index notification_outbox_pending_idx
  on public.notification_outbox (available_at, created_at)
  where status in ('pending', 'failed');
create index device_push_tokens_shop_user_active_idx
  on public.device_push_tokens (shop_id, user_id, platform)
  where revoked_at is null;
create index audit_events_shop_created_idx
  on public.audit_events (shop_id, created_at desc);
create index audit_events_shop_entity_idx
  on public.audit_events (shop_id, entity_table, entity_id, created_at desc);

create trigger shops_set_updated_at
  before update on public.shops
  for each row execute function public.set_updated_at();
create trigger user_profiles_set_updated_at
  before update on public.user_profiles
  for each row execute function public.set_updated_at();
create trigger shop_settings_set_updated_at
  before update on public.shop_settings
  for each row execute function public.set_updated_at();
create trigger shop_memberships_set_updated_at
  before update on public.shop_memberships
  for each row execute function public.set_updated_at();
create trigger product_categories_set_updated_at
  before update on public.product_categories
  for each row execute function public.set_updated_at();
create trigger products_set_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();
create trigger product_selling_units_set_updated_at
  before update on public.product_selling_units
  for each row execute function public.set_updated_at();
create trigger inventory_balances_set_updated_at
  before update on public.inventory_balances
  for each row execute function public.set_updated_at();
create trigger customers_set_updated_at
  before update on public.customers
  for each row execute function public.set_updated_at();
create trigger customer_addresses_set_updated_at
  before update on public.customer_addresses
  for each row execute function public.set_updated_at();
create trigger orders_set_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();
create trigger payments_set_updated_at
  before update on public.payments
  for each row execute function public.set_updated_at();
create trigger stock_purchases_set_updated_at
  before update on public.stock_purchases
  for each row execute function public.set_updated_at();
create trigger expenses_set_updated_at
  before update on public.expenses
  for each row execute function public.set_updated_at();
create trigger notification_outbox_set_updated_at
  before update on public.notification_outbox
  for each row execute function public.set_updated_at();
create trigger device_push_tokens_set_updated_at
  before update on public.device_push_tokens
  for each row execute function public.set_updated_at();

alter table public.shops enable row level security;
alter table public.user_profiles enable row level security;
alter table public.shop_settings enable row level security;
alter table public.shop_memberships enable row level security;
alter table public.product_categories enable row level security;
alter table public.products enable row level security;
alter table public.product_selling_units enable row level security;
alter table public.inventory_balances enable row level security;
alter table public.customers enable row level security;
alter table public.customer_addresses enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payments enable row level security;
alter table public.stock_purchases enable row level security;
alter table public.stock_purchase_items enable row level security;
alter table public.stock_movements enable row level security;
alter table public.expenses enable row level security;
alter table public.notification_outbox enable row level security;
alter table public.device_push_tokens enable row level security;
alter table public.audit_events enable row level security;
