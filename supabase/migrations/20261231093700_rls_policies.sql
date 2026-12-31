create type public.shop_permission as enum (
  'manage_catalog',
  'view_inventory',
  'manage_inventory',
  'view_orders',
  'manage_orders',
  'view_customers',
  'manage_customers',
  'view_payments',
  'manage_payments',
  'view_finances',
  'manage_finances'
);

create table public.shop_membership_permissions (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null,
  membership_id uuid not null,
  permission public.shop_permission not null,
  created_at timestamptz not null default now(),
  constraint shop_membership_permissions_membership_fk
    foreign key (membership_id, shop_id)
    references public.shop_memberships(id, shop_id) on delete cascade,
  constraint shop_membership_permissions_unique
    unique (membership_id, permission)
);

create function public.is_shop_owner(target_shop_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
set row_security = off
as $$
  select auth.uid() is not null and exists (
    select 1
    from public.shop_memberships as membership
    where membership.shop_id = target_shop_id
      and membership.user_id = auth.uid()
      and membership.role = 'owner'
      and membership.membership_status = 'active'
  );
$$;

create function public.has_shop_permission(
  target_shop_id uuid,
  requested_permission public.shop_permission
)
returns boolean
language sql
stable
security definer
set search_path = ''
set row_security = off
as $$
  select auth.uid() is not null and exists (
    select 1
    from public.shop_memberships as membership
    join public.shop_membership_permissions as permission_grant
      on permission_grant.membership_id = membership.id
      and permission_grant.shop_id = membership.shop_id
    where membership.shop_id = target_shop_id
      and membership.user_id = auth.uid()
      and membership.role = 'staff'
      and membership.membership_status = 'active'
      and permission_grant.permission = requested_permission
  );
$$;

revoke all on function public.is_shop_owner(uuid) from public, anon, authenticated;
revoke all on function public.has_shop_permission(uuid, public.shop_permission)
  from public, anon, authenticated;
grant execute on function public.is_shop_owner(uuid) to authenticated;
grant execute on function public.has_shop_permission(uuid, public.shop_permission)
  to authenticated;
revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.language_array_is_unique(public.language_code[])
  from public, anon, authenticated;
grant execute on function public.set_updated_at() to authenticated;
grant execute on function public.language_array_is_unique(public.language_code[])
  to authenticated;

alter table public.shop_membership_permissions enable row level security;

alter default privileges in schema public
  revoke all on tables from anon, authenticated;
revoke all on all tables in schema public from anon, authenticated;
grant usage on schema public to anon, authenticated;

grant select on public.shops to anon, authenticated;
grant select on public.shop_settings to anon, authenticated;
grant select on public.product_categories to anon, authenticated;
grant select on public.products to anon, authenticated;
grant select on public.product_selling_units to anon, authenticated;

grant select on public.user_profiles to authenticated;
grant insert (id, full_name, phone_number, email, preferred_language, fallback_languages)
  on public.user_profiles to authenticated;
grant update (full_name, phone_number, email, preferred_language, fallback_languages)
  on public.user_profiles to authenticated;

grant insert (shop_id, store_name, default_language, supported_languages, currency, timezone)
  on public.shop_settings to authenticated;
grant update (store_name, default_language, supported_languages, currency, timezone)
  on public.shop_settings to authenticated;

grant select on public.shop_memberships to authenticated;
grant insert (shop_id, user_id, role, membership_status)
  on public.shop_memberships to authenticated;
grant update (membership_status) on public.shop_memberships to authenticated;
grant delete on public.shop_memberships to authenticated;

grant select, delete on public.shop_membership_permissions to authenticated;
grant insert (shop_id, membership_id, permission)
  on public.shop_membership_permissions to authenticated;

grant insert (shop_id, name, description, is_active)
  on public.product_categories to authenticated;
grant update (name, description, is_active) on public.product_categories to authenticated;
grant delete on public.product_categories to authenticated;

grant insert (shop_id, category_id, name, description, base_unit, is_available, stock_tracked)
  on public.products to authenticated;
grant update (category_id, name, description, is_available, stock_tracked)
  on public.products to authenticated;
grant delete on public.products to authenticated;

grant insert (
  shop_id, product_id, code, name, base_quantity_per_unit, price_paise, is_active
) on public.product_selling_units to authenticated;
grant update (name, base_quantity_per_unit, price_paise, is_active)
  on public.product_selling_units to authenticated;
grant delete on public.product_selling_units to authenticated;

grant select on public.inventory_balances to authenticated;
grant select on public.customers to authenticated;
grant insert (shop_id, user_id, full_name, phone_number, email, preferred_language)
  on public.customers to authenticated;
grant update (full_name, phone_number, email, preferred_language)
  on public.customers to authenticated;
grant delete on public.customers to authenticated;

grant select on public.customer_addresses to authenticated;
grant insert (
  shop_id, customer_id, label, address_line_1, address_line_2, locality,
  city, state, postal_code, delivery_notes, is_default
) on public.customer_addresses to authenticated;
grant update (
  label, address_line_1, address_line_2, locality, city, state,
  postal_code, delivery_notes, is_default
) on public.customer_addresses to authenticated;
grant delete on public.customer_addresses to authenticated;

grant select on public.orders, public.order_items, public.payments to authenticated;
grant select on public.stock_purchases, public.stock_purchase_items,
  public.stock_movements to authenticated;

grant select on public.expenses to authenticated;
grant insert (shop_id, title, category, amount_paise, incurred_at, note)
  on public.expenses to authenticated;
grant update (title, category, amount_paise, incurred_at, note)
  on public.expenses to authenticated;
grant delete on public.expenses to authenticated;

grant select on public.device_push_tokens to authenticated;
grant insert (shop_id, user_id, platform, token, last_seen_at)
  on public.device_push_tokens to authenticated;
grant update (platform, token, last_seen_at, revoked_at)
  on public.device_push_tokens to authenticated;
grant delete on public.device_push_tokens to authenticated;

grant select on public.audit_events to authenticated;

create policy shops_public_select
  on public.shops for select to anon, authenticated
  using (id is not null);

create policy user_profiles_select_self_or_shop_owner
  on public.user_profiles for select to authenticated
  using (
    id = (select auth.uid())
    or exists (
      select 1
      from public.shop_memberships as membership
      where membership.user_id = user_profiles.id
        and public.is_shop_owner(membership.shop_id)
    )
  );
create policy user_profiles_insert_self
  on public.user_profiles for insert to authenticated
  with check (id = (select auth.uid()));
create policy user_profiles_update_self
  on public.user_profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy shop_settings_public_select
  on public.shop_settings for select to anon, authenticated
  using (shop_id is not null);
create policy shop_settings_owner_insert
  on public.shop_settings for insert to authenticated
  with check (public.is_shop_owner(shop_id));
create policy shop_settings_owner_update
  on public.shop_settings for update to authenticated
  using (public.is_shop_owner(shop_id))
  with check (public.is_shop_owner(shop_id));

create policy shop_memberships_select_self_or_owner
  on public.shop_memberships for select to authenticated
  using (user_id = (select auth.uid()) or public.is_shop_owner(shop_id));
create policy shop_memberships_owner_insert
  on public.shop_memberships for insert to authenticated
  with check (
    public.is_shop_owner(shop_id)
    and user_id <> (select auth.uid())
    and role = 'staff'
  );
create policy shop_memberships_owner_update
  on public.shop_memberships for update to authenticated
  using (public.is_shop_owner(shop_id) and user_id <> (select auth.uid()))
  with check (public.is_shop_owner(shop_id) and user_id <> (select auth.uid()));
create policy shop_memberships_owner_delete
  on public.shop_memberships for delete to authenticated
  using (public.is_shop_owner(shop_id) and user_id <> (select auth.uid()));

create policy shop_membership_permissions_select_self_or_owner
  on public.shop_membership_permissions for select to authenticated
  using (
    public.is_shop_owner(shop_id)
    or exists (
      select 1
      from public.shop_memberships as membership
      where membership.id = shop_membership_permissions.membership_id
        and membership.shop_id = shop_membership_permissions.shop_id
        and membership.user_id = (select auth.uid())
    )
  );
create policy shop_membership_permissions_owner_insert_staff
  on public.shop_membership_permissions for insert to authenticated
  with check (
    public.is_shop_owner(shop_id)
    and exists (
      select 1
      from public.shop_memberships as membership
      where membership.id = shop_membership_permissions.membership_id
        and membership.shop_id = shop_membership_permissions.shop_id
        and membership.role = 'staff'
    )
  );
create policy shop_membership_permissions_owner_delete
  on public.shop_membership_permissions for delete to authenticated
  using (public.is_shop_owner(shop_id));

create policy product_categories_public_select
  on public.product_categories for select to anon, authenticated
  using (is_active);
create policy product_categories_manager_select
  on public.product_categories for select to authenticated
  using (
    public.is_shop_owner(shop_id)
    or public.has_shop_permission(shop_id, 'manage_catalog')
  );
create policy product_categories_manager_insert
  on public.product_categories for insert to authenticated
  with check (
    public.is_shop_owner(shop_id)
    or public.has_shop_permission(shop_id, 'manage_catalog')
  );
create policy product_categories_manager_update
  on public.product_categories for update to authenticated
  using (
    public.is_shop_owner(shop_id)
    or public.has_shop_permission(shop_id, 'manage_catalog')
  )
  with check (
    public.is_shop_owner(shop_id)
    or public.has_shop_permission(shop_id, 'manage_catalog')
  );
create policy product_categories_manager_delete
  on public.product_categories for delete to authenticated
  using (
    public.is_shop_owner(shop_id)
    or public.has_shop_permission(shop_id, 'manage_catalog')
  );

create policy products_public_select
  on public.products for select to anon, authenticated
  using (is_available);
create policy products_manager_select
  on public.products for select to authenticated
  using (
    public.is_shop_owner(shop_id)
    or public.has_shop_permission(shop_id, 'manage_catalog')
  );
create policy products_manager_insert
  on public.products for insert to authenticated
  with check (
    public.is_shop_owner(shop_id)
    or public.has_shop_permission(shop_id, 'manage_catalog')
  );
create policy products_manager_update
  on public.products for update to authenticated
  using (
    public.is_shop_owner(shop_id)
    or public.has_shop_permission(shop_id, 'manage_catalog')
  )
  with check (
    public.is_shop_owner(shop_id)
    or public.has_shop_permission(shop_id, 'manage_catalog')
  );
create policy products_manager_delete
  on public.products for delete to authenticated
  using (
    public.is_shop_owner(shop_id)
    or public.has_shop_permission(shop_id, 'manage_catalog')
  );

create policy product_selling_units_public_select
  on public.product_selling_units for select to anon, authenticated
  using (is_active);
create policy product_selling_units_manager_select
  on public.product_selling_units for select to authenticated
  using (
    public.is_shop_owner(shop_id)
    or public.has_shop_permission(shop_id, 'manage_catalog')
  );
create policy product_selling_units_manager_insert
  on public.product_selling_units for insert to authenticated
  with check (
    public.is_shop_owner(shop_id)
    or public.has_shop_permission(shop_id, 'manage_catalog')
  );
create policy product_selling_units_manager_update
  on public.product_selling_units for update to authenticated
  using (
    public.is_shop_owner(shop_id)
    or public.has_shop_permission(shop_id, 'manage_catalog')
  )
  with check (
    public.is_shop_owner(shop_id)
    or public.has_shop_permission(shop_id, 'manage_catalog')
  );
create policy product_selling_units_manager_delete
  on public.product_selling_units for delete to authenticated
  using (
    public.is_shop_owner(shop_id)
    or public.has_shop_permission(shop_id, 'manage_catalog')
  );

create policy inventory_balances_owner_or_granted_select
  on public.inventory_balances for select to authenticated
  using (
    public.is_shop_owner(shop_id)
    or public.has_shop_permission(shop_id, 'view_inventory')
    or public.has_shop_permission(shop_id, 'manage_inventory')
  );

create policy customers_select_self_or_granted
  on public.customers for select to authenticated
  using (
    user_id = (select auth.uid())
    or public.is_shop_owner(shop_id)
    or public.has_shop_permission(shop_id, 'view_customers')
    or public.has_shop_permission(shop_id, 'manage_customers')
  );
create policy customers_insert_self
  on public.customers for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy customers_insert_unlinked_by_manager
  on public.customers for insert to authenticated
  with check (
    user_id is null
    and (
      public.is_shop_owner(shop_id)
      or public.has_shop_permission(shop_id, 'manage_customers')
    )
  );
create policy customers_update_self_or_manager
  on public.customers for update to authenticated
  using (
    user_id = (select auth.uid())
    or public.is_shop_owner(shop_id)
    or public.has_shop_permission(shop_id, 'manage_customers')
  )
  with check (
    user_id = (select auth.uid())
    or public.is_shop_owner(shop_id)
    or public.has_shop_permission(shop_id, 'manage_customers')
  );
create policy customers_manager_delete
  on public.customers for delete to authenticated
  using (
    public.is_shop_owner(shop_id)
    or public.has_shop_permission(shop_id, 'manage_customers')
  );

create policy customer_addresses_select_self_or_granted
  on public.customer_addresses for select to authenticated
  using (
    exists (
      select 1
      from public.customers as customer
      where customer.id = customer_addresses.customer_id
        and customer.shop_id = customer_addresses.shop_id
        and (
          customer.user_id = (select auth.uid())
          or public.is_shop_owner(customer.shop_id)
          or public.has_shop_permission(customer.shop_id, 'view_customers')
          or public.has_shop_permission(customer.shop_id, 'manage_customers')
        )
    )
  );
create policy customer_addresses_insert_self_or_manager
  on public.customer_addresses for insert to authenticated
  with check (
    exists (
      select 1
      from public.customers as customer
      where customer.id = customer_addresses.customer_id
        and customer.shop_id = customer_addresses.shop_id
        and (
          customer.user_id = (select auth.uid())
          or public.is_shop_owner(customer.shop_id)
          or public.has_shop_permission(customer.shop_id, 'manage_customers')
        )
    )
  );
create policy customer_addresses_update_self_or_manager
  on public.customer_addresses for update to authenticated
  using (
    exists (
      select 1
      from public.customers as customer
      where customer.id = customer_addresses.customer_id
        and customer.shop_id = customer_addresses.shop_id
        and (
          customer.user_id = (select auth.uid())
          or public.is_shop_owner(customer.shop_id)
          or public.has_shop_permission(customer.shop_id, 'manage_customers')
        )
    )
  )
  with check (
    exists (
      select 1
      from public.customers as customer
      where customer.id = customer_addresses.customer_id
        and customer.shop_id = customer_addresses.shop_id
        and (
          customer.user_id = (select auth.uid())
          or public.is_shop_owner(customer.shop_id)
          or public.has_shop_permission(customer.shop_id, 'manage_customers')
        )
    )
  );
create policy customer_addresses_delete_self_or_manager
  on public.customer_addresses for delete to authenticated
  using (
    exists (
      select 1
      from public.customers as customer
      where customer.id = customer_addresses.customer_id
        and customer.shop_id = customer_addresses.shop_id
        and (
          customer.user_id = (select auth.uid())
          or public.is_shop_owner(customer.shop_id)
          or public.has_shop_permission(customer.shop_id, 'manage_customers')
        )
    )
  );

create policy orders_select_customer_or_granted
  on public.orders for select to authenticated
  using (
    exists (
      select 1
      from public.customers as customer
      where customer.id = orders.customer_id
        and customer.shop_id = orders.shop_id
        and customer.user_id = (select auth.uid())
    )
    or public.is_shop_owner(shop_id)
    or public.has_shop_permission(shop_id, 'view_orders')
    or public.has_shop_permission(shop_id, 'manage_orders')
  );

create policy order_items_select_through_order
  on public.order_items for select to authenticated
  using (
    exists (
      select 1
      from public.orders as customer_order
      where customer_order.id = order_items.order_id
        and customer_order.shop_id = order_items.shop_id
    )
  );

create policy payments_select_through_order
  on public.payments for select to authenticated
  using (
    exists (
      select 1
      from public.orders as customer_order
      where customer_order.id = payments.order_id
        and customer_order.shop_id = payments.shop_id
    )
    or public.is_shop_owner(shop_id)
    or public.has_shop_permission(shop_id, 'view_payments')
    or public.has_shop_permission(shop_id, 'manage_payments')
  );

create policy stock_purchases_owner_or_granted_select
  on public.stock_purchases for select to authenticated
  using (
    public.is_shop_owner(shop_id)
    or public.has_shop_permission(shop_id, 'view_inventory')
    or public.has_shop_permission(shop_id, 'manage_inventory')
    or public.has_shop_permission(shop_id, 'view_finances')
    or public.has_shop_permission(shop_id, 'manage_finances')
  );

create policy stock_purchase_items_owner_or_granted_select
  on public.stock_purchase_items for select to authenticated
  using (
    public.is_shop_owner(shop_id)
    or public.has_shop_permission(shop_id, 'view_inventory')
    or public.has_shop_permission(shop_id, 'manage_inventory')
    or public.has_shop_permission(shop_id, 'view_finances')
    or public.has_shop_permission(shop_id, 'manage_finances')
  );

create policy stock_movements_owner_or_granted_select
  on public.stock_movements for select to authenticated
  using (
    public.is_shop_owner(shop_id)
    or public.has_shop_permission(shop_id, 'view_inventory')
    or public.has_shop_permission(shop_id, 'manage_inventory')
  );

create policy expenses_owner_or_granted_select
  on public.expenses for select to authenticated
  using (
    public.is_shop_owner(shop_id)
    or public.has_shop_permission(shop_id, 'view_finances')
    or public.has_shop_permission(shop_id, 'manage_finances')
  );
create policy expenses_manager_insert
  on public.expenses for insert to authenticated
  with check (
    public.is_shop_owner(shop_id)
    or public.has_shop_permission(shop_id, 'manage_finances')
  );
create policy expenses_manager_update
  on public.expenses for update to authenticated
  using (
    public.is_shop_owner(shop_id)
    or public.has_shop_permission(shop_id, 'manage_finances')
  )
  with check (
    public.is_shop_owner(shop_id)
    or public.has_shop_permission(shop_id, 'manage_finances')
  );
create policy expenses_manager_delete
  on public.expenses for delete to authenticated
  using (
    public.is_shop_owner(shop_id)
    or public.has_shop_permission(shop_id, 'manage_finances')
  );

create policy device_push_tokens_select_self
  on public.device_push_tokens for select to authenticated
  using (user_id = (select auth.uid()));
create policy device_push_tokens_insert_self
  on public.device_push_tokens for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy device_push_tokens_update_self
  on public.device_push_tokens for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy device_push_tokens_delete_self
  on public.device_push_tokens for delete to authenticated
  using (user_id = (select auth.uid()));

create policy audit_events_owner_select
  on public.audit_events for select to authenticated
  using (public.is_shop_owner(shop_id));
