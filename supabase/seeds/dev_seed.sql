-- Local-development seed only. Do not run this against a production project.

insert into public.shops (id)
values ('11111111-1111-4111-8111-111111111111')
on conflict (id) do nothing;

insert into public.shop_settings (
  shop_id,
  store_name,
  default_language,
  supported_languages,
  currency,
  timezone
)
values (
  '11111111-1111-4111-8111-111111111111',
  'Sri Lakshmi Mudi Mill',
  'te',
  array['te', 'en', 'hi']::public.language_code[],
  'INR',
  'Asia/Kolkata'
)
on conflict (shop_id) do update
set store_name = excluded.store_name,
    default_language = excluded.default_language,
    supported_languages = excluded.supported_languages,
    currency = excluded.currency,
    timezone = excluded.timezone;

insert into public.product_categories (
  id,
  shop_id,
  name,
  localized_content,
  is_active
)
values
  (
    '21111111-1111-4111-8111-111111111111',
    '11111111-1111-4111-8111-111111111111',
    'Mudi',
    '{"te":{"name":"ముది"},"en":{"name":"Puffed Rice"},"hi":{"name":"मुरी"}}',
    true
  ),
  (
    '22111111-1111-4111-8111-111111111111',
    '11111111-1111-4111-8111-111111111111',
    'Mixtures',
    '{"te":{"name":"మిశ్రమాలు"},"en":{"name":"Mixes"},"hi":{"name":"मिक्स"}}',
    true
  )
on conflict (id, shop_id) do update
set name = excluded.name,
    localized_content = excluded.localized_content,
    is_active = excluded.is_active;

insert into public.products (
  id,
  shop_id,
  category_id,
  name,
  description,
  base_unit,
  is_available,
  stock_tracked,
  localized_content,
  image_url,
  min_order_quantity_base
)
values
  (
    '31111111-1111-4111-8111-111111111111',
    '11111111-1111-4111-8111-111111111111',
    '21111111-1111-4111-8111-111111111111',
    'Mudi',
    'Fresh puffed rice',
    'gram',
    true,
    true,
    '{"te":{"name":"ముది","description":"తాజా ముది"},"en":{"name":"Puffed Rice","description":"Fresh puffed rice"},"hi":{"name":"मुरी","description":"ताजा मुरमुरा"}}',
    null,
    500
  ),
  (
    '32111111-1111-4111-8111-111111111111',
    '11111111-1111-4111-8111-111111111111',
    '22111111-1111-4111-8111-111111111111',
    'Masala Mix',
    'Spiced snack mix',
    'gram',
    true,
    true,
    '{"te":{"name":"మసాలా మిక్స్","description":"మసాలా మిశ్రమం"},"en":{"name":"Masala Mix","description":"Spiced snack mix"},"hi":{"name":"मसाला मिक्स","description":"मसालेदार स्नैक मिक्स"}}',
    null,
    500
  )
on conflict (id, shop_id) do update
set category_id = excluded.category_id,
    name = excluded.name,
    description = excluded.description,
    base_unit = excluded.base_unit,
    is_available = excluded.is_available,
    stock_tracked = excluded.stock_tracked,
    localized_content = excluded.localized_content,
    image_url = excluded.image_url,
    min_order_quantity_base = excluded.min_order_quantity_base;

insert into public.product_selling_units (
  id,
  shop_id,
  product_id,
  code,
  name,
  base_quantity_per_unit,
  price_paise,
  is_active,
  localized_names
)
values
  (
    '41111111-1111-4111-8111-111111111111',
    '11111111-1111-4111-8111-111111111111',
    '31111111-1111-4111-8111-111111111111',
    'kg',
    '1 kg',
    1000,
    4000,
    true,
    '{"te":"1 కిలో","en":"1 kg","hi":"1 किलो"}'
  ),
  (
    '42111111-1111-4111-8111-111111111111',
    '11111111-1111-4111-8111-111111111111',
    '32111111-1111-4111-8111-111111111111',
    'kg',
    '1 kg',
    1000,
    7000,
    true,
    '{"te":"1 కిలో","en":"1 kg","hi":"1 किलो"}'
  )
on conflict (shop_id, product_id, code) do update
set name = excluded.name,
    base_quantity_per_unit = excluded.base_quantity_per_unit,
    price_paise = excluded.price_paise,
    is_active = excluded.is_active,
    localized_names = excluded.localized_names;

insert into public.inventory_balances (
  shop_id,
  product_id,
  on_hand_quantity,
  reserved_quantity
)
values
  ('11111111-1111-4111-8111-111111111111', '31111111-1111-4111-8111-111111111111', 45000, 0),
  ('11111111-1111-4111-8111-111111111111', '32111111-1111-4111-8111-111111111111', 20000, 0)
on conflict (shop_id, product_id) do update
set on_hand_quantity = excluded.on_hand_quantity,
    reserved_quantity = excluded.reserved_quantity;
