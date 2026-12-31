# Supabase RLS and permissions

The base policy migration is
[`supabase/migrations/20261231093700_rls_policies.sql`](../supabase/migrations/20261231093700_rls_policies.sql).
The inventory migration
[`supabase/migrations/20261231130000_inventory_management.sql`](../supabase/migrations/20261231130000_inventory_management.sql)
adds inventory authorization, read policies, and transactional functions.
The inventory reason enum values are committed by the immediately preceding
[`supabase/migrations/20261231125000_stock_movement_reasons.sql`](../supabase/migrations/20261231125000_stock_movement_reasons.sql)
before the inventory migration references them.
The order lifecycle migration
[`supabase/migrations/20261231140000_order_state_machine.sql`](../supabase/migrations/20261231140000_order_state_machine.sql)
adds the permission-checked order transition RPC and append-only order events.
The fulfilment migration
[`supabase/migrations/20261231150000_order_fulfilment.sql`](../supabase/migrations/20261231150000_order_fulfilment.sql)
adds a payment-recording RPC and a narrowly scoped customer timeline RPC.
The customer profile/history migration
[`supabase/migrations/20261231160000_customer_profiles_history.sql`](../supabase/migrations/20261231160000_customer_profiles_history.sql)
adds server-derived verified-phone metadata, owner-controlled public support
contact, customer address RPCs, and permission-gated internal notes.
[`supabase/migrations/20261231161000_sync_customer_phone_verification.sql`](../supabase/migrations/20261231161000_sync_customer_phone_verification.sql)
clears or refreshes the verified-phone marker when Auth changes the phone or
its confirmation state.
The payment ledger migration
[`supabase/migrations/20261231170000_payment_ledger_reconciliation.sql`](../supabase/migrations/20261231170000_payment_ledger_reconciliation.sql)
adds payment actor/note metadata, immutable refund/correction entries, owner-only
adjustment and reconciliation RPCs, and the adjustment read policy.
[`supabase/migrations/20261231171000_payment_adjustments_immutable.sql`](../supabase/migrations/20261231171000_payment_adjustments_immutable.sql)
adds a database trigger so payment adjustment history cannot be changed or
deleted even outside the client RLS path.
RLS is enabled on every exposed table. Table privileges are revoked from
`anon` and `authenticated` first, then granted only for intended operations. A
missing policy or table grant is an intentional deny.

## Permission model

`user_profiles` has no global role. An active `shop_memberships` row defines a
shop-scoped owner or staff role. Shop owners can administer staff memberships
and grant staff permissions; authenticated users cannot change or delete their
own membership. Owners can create staff memberships and change another
member's status, but cannot change membership roles directly. Owner membership
provisioning is reserved for a trusted setup flow.

Staff permissions are explicit rows in `shop_membership_permissions`:

| Permission         | Intended operations                                                                              |
| ------------------ | ------------------------------------------------------------------------------------------------ |
| `manage_catalog`   | Manage product categories; product and selling-unit writes are owner-only                        |
| `view_inventory`   | Read inventory balances, purchases, stock movements and inventory catalogue rows                 |
| `manage_inventory` | Call atomic stock movement and purchase receipt RPCs; no direct inventory or ledger table writes |
| `view_orders`      | Read shop orders and order items                                                                 |
| `manage_orders`    | Call the atomic order transition RPC; no direct order-state writes                               |
| `view_customers`   | Read shop customer records and addresses                                                         |
| `manage_customers` | Manage unlinked customer records and shop customer addresses                                     |
| `view_payments`    | Read payment records for the shop's orders                                                       |
| `manage_payments`  | Call the atomic payment-recording RPC; no direct payment writes                                  |
| `view_finances`    | Read purchases, expenses and financial aggregates                                                |
| `manage_finances`  | Record expenses and attach receipts through audited RPCs; no direct table writes                |

Owners bypass these staff permission checks only for their own shop. Permission
helpers require `auth.uid()`, compare membership against the requested shop,
and require an active membership. They are `SECURITY DEFINER` because policy
checks need to inspect membership and permission rows without recursively
invoking their RLS policies. Each helper has an empty fixed `search_path`,
fully qualified object references, `row_security = off`, and EXECUTE revoked
from `PUBLIC` and `anon`; only `authenticated` can execute them.

The storefront catalog and shop settings are public. Anonymous users can read
shop IDs, settings, active categories, available products and active selling
units. Owners can read all product and selling-unit rows. Staff with
`manage_catalog` can read catalogue rows, while staff with inventory read
permission can read product, category and selling-unit rows for inventory
history. Only owners can insert or update products and selling units; product
archive means setting `is_available = false`. Physical deletion is denied.

Order creation and status changes, payment posting, purchase creation/receipt,
expense creation, receipt attachment, stock movement and inventory-balance
changes have no direct client table-write grants.
`record_inventory_movement`, `create_stock_purchase`,
`receive_stock_purchase`, `create_shop_expense`, `attach_expense_receipt` and
`get_financial_report` are `SECURITY DEFINER` functions with a fixed empty
`search_path`, `row_security = off`, authenticated-user and shop-permission
checks, and EXECUTE revoked from `PUBLIC`/`anon`. Purchase creation stores a
draft without changing stock; receiving updates the purchase, inventory
balance, immutable movement ledger and audit row in one transaction. Expense
creation stores the authenticated actor and an audit row. The
`get_inventory_movements` read RPC is also permission-checked and returns only
movement columns and the actor's display name, rather than granting staff
access to other users' profile fields. The notification outbox and audit-event
writes are backend-only; clients cannot insert audit events. Expense receipts
are stored in the private `expense-receipts` Storage bucket with shop-scoped
read/upload policies; only unattached files can be deleted by finance managers.
`get_financial_report` returns aggregates only and interprets date inputs in
`Asia/Kolkata` with an inclusive start and exclusive end.

`transition_shop_order` is a `SECURITY DEFINER` RPC with a fixed empty
`search_path` and `row_security = off`; it independently checks `auth.uid()`
and the active shop owner/`manage_orders` permission. It locks the order and
tracked product balances in deterministic order, validates the requested state
transition and expected `updated_at`, then commits status, reservation state,
stock ledger movements, an immutable `order_events` row, and an audit event
together. `order_events` has SELECT only for owners and staff with
`view_orders`/`manage_orders`; no API role can write it.
`record_order_payment` independently checks the active shop owner or
`manage_payments` permission, only accepts entries for ready orders, and
serializes completed-payment balance checks on the order row. It inserts the
payment with its actor and optional note plus an audit event in one transaction,
returns the original payment for an identical idempotency retry, and has
EXECUTE revoked from `PUBLIC` and `anon`.
`adjust_order_payment` is restricted to the active shop owner even when staff
have `manage_payments`. It appends an immutable refund or correction entry,
enforces per-payment and per-order balance bounds, and writes its audit record
atomically. The shop-scoped idempotency key returns the original adjustment on
retry. `payment_adjustments` allows SELECT only to the linked customer or
authorized shop owners/payment staff; client INSERT/UPDATE/DELETE are denied.
`get_payment_reconciliation` validates the active owner and shop, computes
collected totals only from completed payments with `paid_at`, and returns recent
payment and adjustment activity. Refunds/corrections are accounted for
separately; accepting an order does not create revenue.
`get_customer_order_timeline` verifies `auth.uid()` is linked to the requested
order's customer and exposes only status/timestamp pairs; it does not grant
customers SELECT access to the internal `order_events` table.

## Table and policy inventory

`S` means SELECT, `I` INSERT, `U` UPDATE and `D` DELETE. Public reads are
restricted to storefront data described above. “Denied” means no client grant
and no policy for that operation.

| Table                         | SELECT                                                                            | INSERT                                                  | UPDATE                                          | DELETE                            |
| ----------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------- | ----------------------------------------------- | --------------------------------- |
| `shops`                       | Public shop IDs                                                                   | Denied                                                  | Denied                                          | Denied                            |
| `user_profiles`               | Own profile; shop owners can read profiles of their shop members                  | Own profile only                                        | Own permitted profile fields only               | Denied                            |
| `shop_settings`               | Public storefront settings                                                        | Owner, own shop                                         | Owner, own shop, permitted settings columns     | Denied                            |
| `shop_memberships`            | Own membership; owner sees own shop memberships                                   | Owner creates another staff membership                  | Owner changes another member's status only      | Owner removes another member only |
| `shop_membership_permissions` | Own grants; owner sees own shop grants                                            | Owner grants permissions to staff                       | Denied                                          | Owner revokes own shop grants     |
| `product_categories`          | Active categories publicly; owner/catalog manager/inventory reader sees own shop  | Owner/catalog manager, own shop                         | Owner/catalog manager, own shop                 | Owner/catalog manager, own shop   |
| `products`                    | Available publicly; owner/catalog/inventory reader sees own shop                  | Owner only, own shop                                    | Owner only, own shop                            | Denied; archive instead           |
| `product_selling_units`       | Active publicly; owner/catalog/inventory reader sees own shop                     | Owner only, own shop                                    | Owner only, own shop                            | Denied; mark inactive instead     |
| `inventory_balances`          | Owner or staff with `view_inventory`/`manage_inventory`                           | Denied; transactional RPC only                          | Denied; transactional RPC only                  | Denied                            |
| `customers`                   | Linked customer; owner or staff with customer read/manage permission              | Linked customer self; manager creates unlinked customer | Linked customer permitted fields; owner/manager | Owner/manager                     |
| `customer_addresses`          | Linked customer; owner or staff with customer read/manage permission              | Linked customer self; owner/manager                     | Linked customer; owner/manager                  | Linked customer; owner/manager    |
| `customer_internal_notes`     | Owner or staff with `manage_customers`, own shop                                  | Denied; guarded note RPC only                           | Denied                                          | Denied                            |
| `orders`                      | Own linked orders; owner or staff with order read/manage permission               | Denied; order-creation RPC only                         | Denied; order-state RPC only                    | Denied                            |
| `order_items`                 | Through an order the caller may read                                              | Denied; order-creation RPC only                         | Denied                                          | Denied                            |
| `order_events`                | Owner or staff with `view_orders`/`manage_orders`, own shop                       | Denied; transition RPC only                             | Denied; immutable                               | Denied; immutable                 |
| `payments`                    | Through an own readable order; owner or staff with payment read/manage permission | Denied; payment RPC only                                | Denied; payment RPC only                        | Denied                            |
| `payment_adjustments`         | Through own order; owner or staff with payment read/manage permission             | Denied; owner-only adjustment RPC                       | Denied                                          | Denied                            |
| `stock_purchases`             | Owner or staff with inventory/finance read/manage permission                      | Denied; purchase RPC only                               | Denied; purchase RPC only                       | Denied                            |
| `stock_purchase_items`        | Owner or staff with inventory/finance read/manage permission                      | Denied; purchase RPC only                               | Denied; purchase RPC only                       | Denied                            |
| `stock_movements`             | Owner or staff with inventory read/manage permission                              | Denied; inventory RPC only                              | Denied                                          | Denied                            |
| `expenses`                    | Owner or staff with finance read/manage permission                                | Denied; audited expense RPC only                        | Denied; immutable records                        | Denied                            |
| `storage.objects` (expense receipts) | Owner/finance manager for receipt path in own shop                           | Finance manager, existing own-shop expense only        | Denied; immutable receipt objects                | Finance manager, unattached object only |
| `notification_outbox`         | Denied to API roles; backend only                                                 | Denied to API roles                                     | Denied to API roles                             | Denied to API roles               |
| `device_push_tokens`          | Own tokens                                                                        | Own tokens                                              | Own tokens                                      | Own tokens                        |
| `audit_events`                | Owner, own shop                                                                   | Denied to API roles; backend only                       | Denied                                          | Denied                            |

Policy identifiers by table:

- `shops`: `shops_public_select`
- `user_profiles`: `user_profiles_select_self_or_shop_owner`,
  `user_profiles_insert_self`, `user_profiles_update_self`
- `shop_settings`: `shop_settings_public_select`,
  `shop_settings_owner_insert`, `shop_settings_owner_update`
- `shop_memberships`: `shop_memberships_select_self_or_owner`,
  `shop_memberships_owner_insert`, `shop_memberships_owner_update`,
  `shop_memberships_owner_delete`
- `shop_membership_permissions`:
  `shop_membership_permissions_select_self_or_owner`,
  `shop_membership_permissions_owner_insert_staff`,
  `shop_membership_permissions_owner_delete`
- `product_categories`: `product_categories_public_select`,
  `product_categories_manager_select`, `product_categories_manager_insert`,
  `product_categories_manager_update`, `product_categories_manager_delete`
- `products`: `products_public_select`, `products_manager_select`,
  `products_owner_insert`, `products_owner_update`,
  `products_inventory_select`
- `product_selling_units`: `product_selling_units_public_select`,
  `product_selling_units_manager_select`,
  `product_selling_units_owner_insert`,
  `product_selling_units_owner_update`,
  `product_selling_units_inventory_select`
- `product_categories`: also `product_categories_inventory_select`
- `inventory_balances`: `inventory_balances_owner_or_granted_select`
- `customers`: `customers_select_self_or_granted`, `customers_insert_self`,
  `customers_insert_unlinked_by_manager`,
  `customers_update_self_or_manager`, `customers_manager_delete`
- `customer_addresses`: `customer_addresses_select_self_or_granted`,
  `customer_addresses_insert_self_or_manager`,
  `customer_addresses_update_self_or_manager`,
  `customer_addresses_delete_self_or_manager`
- `customer_internal_notes`: `customer_internal_notes_manager_select`
- `orders`: `orders_select_customer_or_granted`
- `order_items`: `order_items_select_through_order`
- `order_events`: `order_events_select_by_order_permission`,
  `order_events_immutable` trigger
- `payments`: `payments_select_through_order`
- `payment_adjustments`: `payment_adjustments_select_through_order`
- `stock_purchases`: `stock_purchases_owner_or_granted_select`
- `stock_purchase_items`: `stock_purchase_items_owner_or_granted_select`
- `stock_movements`: `stock_movements_owner_or_granted_select`
- `expenses`: `expenses_owner_or_granted_select`
- `storage.objects` (`expense-receipts`): `expense_receipts_select`,
  `expense_receipts_insert`, `expense_receipts_delete_unattached`
- `notification_outbox`: no client policies or grants; backend-only by design
- `device_push_tokens`: `device_push_tokens_select_self`,
  `device_push_tokens_insert_self`, `device_push_tokens_update_self`,
  `device_push_tokens_delete_self`
- `audit_events`: `audit_events_owner_select`

### Prompt 17 dashboard and staff administration

- `get_owner_dashboard(shop_id)` is a security-definer read aggregate with a fixed
  `Asia/Kolkata` business date. It denies staff and owners outside the shop and
  omits cards for modules whose permission is not granted. Revenue is only present
  for owners or staff with `view_finances`/`manage_finances`.
- `list_shop_staff`, `invite_shop_staff`, `update_shop_staff_permissions`, and
  `suspend_shop_staff` are owner-only trusted operations. Membership and permission
  DML is revoked from the `authenticated` role; direct API changes are denied.
- Invitation is implemented for an existing verified Auth profile found by email.
  Production provisioning should continue to use Supabase Auth invitations or a
  trusted administrator before the profile is invited to the shop.
- Staff privilege changes create `shop_memberships` or
  `shop_membership_permissions` audit events with old and new values.

### Prompt 18 realtime and in-app notifications

- `in_app_notifications` is per-recipient and private. RLS permits a user to
  SELECT and mark only their own notification rows as read; direct INSERT/DELETE
  is revoked from API roles.
- Database triggers create deterministic, idempotent notifications for order
  creation and status changes. Customer, owner, and explicitly permitted staff
  recipients are selected separately; unrelated users receive no row.
- Realtime exposes only RLS-allowed order/event/notification changes. Clients
  treat events as invalidation signals and refetch authoritative data. Reconnect,
  foreground, focus, and online callbacks resync; payload replay is deduplicated
  by stable notification or order/commit keys.

### Prompt 19 push notification delivery

- `notification_outbox`, device push delivery rows and provider processing are
  backend-only. API roles cannot read or mutate the outbox directly.
- `device_push_tokens` and `notification_preferences` are scoped to the
  authenticated user. Push registration/removal and preference updates use
  validated RPC operations.
- Order, payment and low-stock triggers insert idempotent outbox intents in the
  same database transaction as the business event. The Edge worker performs
  retries and backoff; it is the only component with provider credentials.

### Prompt 20 multilingual conversations

- `conversations`, participants, messages, translations and attachments are
  RLS-protected. The sender and participant identity are validated inside
  security-definer RPCs; clients cannot supply a trusted sender ID directly.
- Direct chat/message/translation writes are revoked from API roles. Opening,
  sending, reading, assigning, reporting and closing use owner/participant
  validated operations.
- `chat-attachments` is private. Storage object access requires the participant
  to be authorized for the conversation ID encoded in the object path.

### Prompt 22 voice messages

- `voice_messages` and `voice_transcripts` are readable only by conversation
  participants. Direct writes are revoked; upload metadata, upload completion
  and deletion use participant/sender validated RPC operations.
- `voice-messages` is a private 10 MB bucket limited to supported audio MIME
  types. Storage object access requires the authenticated participant to own
  the conversation ID encoded in the object path.
- The server worker owns Azure Speech/Translator credentials and records
  transcripts, translations, processing errors and 30-day retention metadata.

### Prompt 23 LiveKit calls

- `call_sessions` is readable only by the caller/callee and authorized
  conversation participant. Direct writes are revoked; create/accept/reject/
  miss/cancel/end operations use the trusted call-state RPC.
- `issue-livekit-token` verifies the Supabase JWT, conversation participant,
  call participant and terminal state before minting a short-lived room token.
  LiveKit API secret values never enter client code or database rows.
- Call metadata is retained without media recording. Recording remains disabled.

### Prompt 24 translated-call POC

- `translated_call_sessions`, participant settings and usage are readable only
  by the two call participants. Direct writes are revoked; settings use a
  participant-validated RPC.
- Raw call audio and transcript content are not stored. Usage rows contain only
  provider, duration, character count, status and error code.
- The POC is feature-gated and remains separate from the stable call path.

## Required negative authorization tests

Run these cases with JWTs for ordinary `authenticated` users (not `service_role`
or a database owner, which bypass RLS). For denied row reads, assert zero rows;
for denied writes, assert a privilege/policy error or zero affected rows. A
successful request with an empty result is not evidence that a write path is
authorized.

1. **Customer A vs customer B:** create two customers and orders in the same
   shop linked to different user IDs. As customer A, confirm A can read only
   A's customer row, addresses, orders, order items and payments. Confirm B's
   rows are invisible and A cannot update order status, insert a payment, or
   read inventory.
2. **Customer cross-shop isolation:** link a customer to shop A and create
   separate private rows in shop B. As that customer, confirm shop B's
   customers, addresses, orders, payments, inventory and expenses are
   invisible and cannot be changed.
3. **Staff without grants:** confirm a staff member with no permission rows
   cannot read private customers, orders, payments, inventory or expenses and
   cannot write catalog, expenses, memberships or permissions.
4. **Staff with scoped grants:** grant staff A `manage_catalog`,
   `view_inventory`, and `manage_finances`. Confirm category and expense
   operations succeed in shop A only. Confirm product/selling-unit edits remain
   denied to staff, while inventory movement and purchase receipt RPCs succeed
   only with `manage_inventory`. Confirm staff cannot access the same rows in
   shop B, alter their own membership/permissions, or directly mutate orders,
   payments, inventory, purchases or stock movements.
5. **Owner vs staff:** confirm owner A can administer staff and permissions,
   and read/manage permitted data in shop A. Confirm owner A cannot read or
   write private rows or memberships in shop B, and cannot directly mutate
   order status, payments, inventory or stock purchases.
6. **Payment adjustment boundaries:** confirm staff with `manage_payments`
   can record partial payments but cannot refund or correct them. Confirm only
   the owning shop can append refunds/corrections, retries do not duplicate
   ledger entries, refunds cannot exceed their source payment, and customers
   can read adjustments only for their own orders.
7. **Self-escalation:** as staff, attempt to insert/update/delete a
   `shop_memberships` row, promote self, change `user_id`/`shop_id`, and add or
   remove own permission rows. Every attempt must fail.
8. **Anonymous access:** confirm anonymous users can read only the public shop
   catalog/settings and cannot select profiles, memberships, customers,
   addresses, orders, order items, payments, inventory, expenses, tokens,
   audit events or the notification outbox.

`supabase/tests/inventory_management.sql` covers movement conversion,
idempotency, reserved-stock protection, purchase drafts that do not alter
stock, atomic/idempotent receipt, staff/owner access, cross-shop denial, audit
writes and ledger immutability. `supabase/tests/financial_reporting.sql`
checks Asia/Kolkata date boundaries, report totals against known fixtures,
weighted-average cost estimates and unavailable profit when purchase costs are
missing, expense idempotency, finance permission denial and direct-write
rejection. The optional
`packages/supabase/src/inventory-concurrency.test.ts` exercises two concurrent
RPC calls against a dedicated local test product when its `INVENTORY_TEST_*`
environment variables are configured. The inventory pgTAP test and the
concurrency integration test passed against the local Supabase stack. The full
database suite still encounters a pre-existing error in
`create_customer_order`; the local schema lint also reports a pre-existing
missing pg_net grant helper.

`supabase/tests/order_state_machine.sql` verifies role and cross-shop denial,
stale versions, idempotent acceptance/cancellation, insufficient-stock rollback,
the preparing/ready/collection lifecycle, stock consumption/release,
multi-item rollback, immutable events, payment recording/idempotency,
owner-only refund/correction operations, payment reconciliation, and audit
writes (assertion count is maintained in the pgTAP plan).
The optional
`packages/supabase/src/order-concurrency.test.ts` exercises two simultaneous
acceptances competing for the final available stock when its `ORDER_TEST_*`
fixture variables are configured.
`supabase/tests/customer_profiles_history.sql` verifies customer A/B address,
order, item, and payment isolation; verified-phone derivation; staff customer
permission boundaries; cross-shop denial; and audited internal-note access.
