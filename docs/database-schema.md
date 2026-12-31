# Supabase database schema

The initial schema lives in
[`supabase/migrations/20261231090000_initial_schema.sql`](../supabase/migrations/20261231090000_initial_schema.sql).
Inventory changes and their RLS changes are in
[`supabase/migrations/20261231130000_inventory_management.sql`](../supabase/migrations/20261231130000_inventory_management.sql).
Order transitions, stock reservation/release/consumption, and immutable order
events are in
[`supabase/migrations/20261231140000_order_state_machine.sql`](../supabase/migrations/20261231140000_order_state_machine.sql).
Staff fulfilment adds permission-checked payment recording and a customer-safe
status timeline in
[`supabase/migrations/20261231150000_order_fulfilment.sql`](../supabase/migrations/20261231150000_order_fulfilment.sql).
Customer profiles, verified-phone search, shop contact details, address
operations, and audited internal notes are added in
[`supabase/migrations/20261231160000_customer_profiles_history.sql`](../supabase/migrations/20261231160000_customer_profiles_history.sql).
[`supabase/migrations/20261231161000_sync_customer_phone_verification.sql`](../supabase/migrations/20261231161000_sync_customer_phone_verification.sql)
keeps that phone-search marker current when Supabase Auth verification changes.
The payment ledger and owner reconciliation operations are added by
[`supabase/migrations/20261231170000_payment_ledger_reconciliation.sql`](../supabase/migrations/20261231170000_payment_ledger_reconciliation.sql).
[`supabase/migrations/20261231171000_payment_adjustments_immutable.sql`](../supabase/migrations/20261231171000_payment_adjustments_immutable.sql)
protects the adjustment ledger from updates and deletes.
Purchases, expenses, private receipt storage, and financial report aggregates
are added in
[`supabase/migrations/20261231180000_purchases_expenses_reports.sql`](../supabase/migrations/20261231180000_purchases_expenses_reports.sql).
The `damage` and `correction` stock-movement enum values are added separately
in [`supabase/migrations/20261231125000_stock_movement_reasons.sql`](../supabase/migrations/20261231125000_stock_movement_reasons.sql),
so PostgreSQL commits them before later constraints and functions use them.
There are no seed records. `user_profiles.id` references `auth.users.id`; create
shop settings and other business data only through an authorized setup flow.

## Entity relationships

```mermaid
erDiagram
  AUTH_USERS ||--|| USER_PROFILES : "id"
  SHOPS ||--|| SHOP_SETTINGS : configures
  SHOPS ||--o{ SHOP_MEMBERSHIPS : has
  USER_PROFILES ||--o{ SHOP_MEMBERSHIPS : joins
  SHOPS ||--o{ PRODUCT_CATEGORIES : groups
  PRODUCT_CATEGORIES ||--o{ PRODUCTS : categorizes
  SHOPS ||--o{ PRODUCTS : owns
  PRODUCTS ||--o{ PRODUCT_SELLING_UNITS : offers
  PRODUCTS ||--|| INVENTORY_BALANCES : tracks
  SHOPS ||--o{ CUSTOMERS : serves
  USER_PROFILES o|--o{ CUSTOMERS : links
  CUSTOMERS ||--o{ CUSTOMER_ADDRESSES : has
  CUSTOMERS ||--o{ CUSTOMER_INTERNAL_NOTES : contains
  USER_PROFILES ||--o{ CUSTOMER_INTERNAL_NOTES : authors
  CUSTOMERS ||--o{ ORDERS : places
  SHOPS ||--o{ ORDERS : receives
  ORDERS ||--o{ ORDER_ITEMS : contains
  ORDERS ||--o{ ORDER_EVENTS : records
  PRODUCTS ||--o{ ORDER_ITEMS : snapshots
  PRODUCT_SELLING_UNITS ||--o{ ORDER_ITEMS : selected_as
  ORDERS ||--o{ PAYMENTS : paid_by
  PAYMENTS ||--o{ PAYMENT_ADJUSTMENTS : adjusted_by
  USER_PROFILES o|--o{ PAYMENTS : records
  USER_PROFILES o|--o{ PAYMENT_ADJUSTMENTS : records
  SHOPS ||--o{ STOCK_PURCHASES : records
  STOCK_PURCHASES ||--|{ STOCK_PURCHASE_ITEMS : contains
  PRODUCTS ||--o{ STOCK_PURCHASE_ITEMS : replenishes
  PRODUCTS ||--o{ STOCK_MOVEMENTS : records
  SHOPS ||--o{ EXPENSES : incurs
  SHOPS ||--o{ NOTIFICATION_OUTBOX : queues
  SHOPS ||--o{ DEVICE_PUSH_TOKENS : registers
  USER_PROFILES ||--o{ DEVICE_PUSH_TOKENS : owns
  SHOPS ||--o{ AUDIT_EVENTS : audits
```

`user_profiles` intentionally has no global staff/owner role. A user's
shop-scoped staff or owner role comes from `shop_memberships`; a user with no
such membership is a customer for that shop. This avoids treating a role in
one shop as authority over another.

## Data and integrity rules

- Every business table has a UUID primary key and a `shop_id` where its data is
  shop-scoped. Composite foreign keys keep related rows within the same shop.
- `shop_settings` stores INR, supported/default languages, and a timezone
  defaulting to `Asia/Kolkata`. Pickup date and local start/end times are stored
  separately; each order snapshots its pickup timezone. Order creation must
  copy the shop's configured timezone rather than trusting a client value.
- Money columns are integer `bigint` paise, bounded to JavaScript's safe
  integer range to match the shared domain schema. Quantities use `numeric(18,6)` in
  the product's canonical `gram` or `piece` unit. Selling units store an
  explicit positive base-unit conversion factor. Order rows snapshot the
  product and selling-unit names, codes and conversion factor.
- Inventory has distinct on-hand and reserved quantities. A check prevents
  reserved quantity from exceeding on-hand quantity, and the generated
  `available_to_sell` column is their difference.
- `products.low_stock_threshold_base` is configured in the product's canonical
  unit. Inventory pages flag a product only when its recorded available stock
  is below that threshold; a missing balance is shown as unrecorded, not as a
  confirmed zero.
- Inventory adjustments call `record_inventory_movement`. A purchase is first
  created as a draft with its supplier, invoice/reference, date, items and
  integer-paise unit costs. Draft creation never changes stock. The explicit
  `receive_stock_purchase` RPC locks the purchase and all related inventory
  balances, updates stock, appends immutable movements and audits receipt in
  one transaction; its shop-scoped idempotency key prevents duplicate receipt.
- Purchase item costs are integer paise per canonical base unit. Purchase
  quantities use configured selling-unit conversion factors, while PostgreSQL
  derives base quantities and line totals.
- `expenses` records the category, integer-paise amount, local business date,
  payment method, note, authenticated actor and optional private receipt path.
  `create_shop_expense` is idempotent and audited; API clients cannot directly
  insert, update or delete expense rows. Receipt objects use the private
  `expense-receipts` Storage bucket and are attached through a checked RPC.
- `get_financial_report` aggregates in PostgreSQL over an inclusive
  `Asia/Kolkata` start date and exclusive end date. It reports orders created,
  collected-order revenue, completed payment collections by method, refunds,
  outstanding balances at the range end, received purchases, operating
  expenses and product-level sales. The browser receives aggregate results,
  not downloaded transaction histories.
- Estimated COGS uses a weighted-average cost per canonical base unit from
  received purchase records available by each order's collection time.
  Estimated gross profit is collected-order sales minus period refunds and
  estimated COGS; estimated net profit also subtracts operating expenses.
  These are explicitly estimates because opening inventory may have no
  recorded acquisition cost. If any sold product has no recorded cost, COGS
  and profit are returned as unavailable rather than fabricated.
- Owners alone can insert/update products and selling units through RLS.
  Archiving is a soft change (`is_available = false` for products and
  `is_active = false` for selling units); physical deletion is denied so that
  order and stock history remains referentially sound. Staff with inventory
  read permission can view inactive products/units for stock history.
- `stock_movements` is append-only. Clients cannot insert, update, or delete
  rows directly, and a database trigger rejects later updates/deletes. The
  movement's actor, timestamp, canonical quantity, entry unit and optional
  purchase reference preserve the audit trail.
- `orders.reservation_status` is constrained against order status: requested
  orders have `none`; accepted/preparing/ready orders have `active`; collected
  orders have `consumed`; rejected/cancelled orders have `released`. Reservation
  and stock-balance changes must be performed together by the order status RPC.
  Cross-row inventory totals are not enforced by a simple table constraint.
- `transition_shop_order` validates shop membership/permission, locks the order,
  checks the expected version and applies only allowed transitions. Acceptance
  locks tracked product balances in product-ID order and reserves every line in
  one transaction; insufficient stock rolls back all item reservations.
  Cancellation is allowed before collection and releases each active reservation
  once. Collection consumes the reservation, reduces on-hand stock, and appends
  a sale movement atomically. Rejection and cancellation require a reason.
- `order_events` records every successful transition and its idempotency payload.
  It is readable only by owners and staff with order-view/manage permission;
  clients cannot insert, update, or delete events. The RPC and the immutable
  event row share a transaction with the audit record and any stock movements.
- Preparation and ready timestamps/actors are derived from immutable
  `order_events`; no duplicate mutable ready fields are stored on `orders`.
  Collection is full-order only: the transition RPC atomically consumes every
  active reservation and reduces on-hand stock, and an idempotent retry cannot
  consume it again.
- `record_order_payment` accepts only `pending`, `completed`, and `failed`
  entries for ready orders. It checks `manage_payments`, locks the order while
  preventing net completed payments from exceeding its balance, and inserts
  the payment, actor/note metadata, and audit row atomically. Partial payments
  are supported; collection is independent of payment status. Direct payment
  writes remain denied.
- `payment_adjustments` is an immutable ledger linked to its original payment.
  `adjust_order_payment` is owner-only and idempotent; refunds and corrections
  are serialized on the order/payment, checked against the remaining payment
  and order balances, and audited in the same transaction. Refunds are debit
  entries; owner corrections may be debit or credit entries. Payment rows are
  never overwritten to represent a refund.
- `get_payment_reconciliation` is owner-only. It reports completed collections
  from payment `paid_at` timestamps, separately totals refunds and corrections,
  and returns recent payment and adjustment activity with actor names where
  available. Accepted orders do not count as revenue.
- `get_customer_order_timeline` verifies the authenticated customer owns the
  order and returns only status plus occurrence time, not event reasons,
  internal idempotency payloads, or staff actor IDs.
- Idempotency keys are unique within a shop for orders, payments, purchases,
  stock movements and queued notifications. Stock movements also constrain
  their direction and source type.
- `created_at` and `updated_at` are `timestamptz`; update triggers maintain
  `updated_at`. Currency, status, role, language, payment and unit values use
  PostgreSQL enum/check constraints aligned with the shared domain package.
- `customers.phone_verified_at` is set only from the linked Supabase Auth
  user's confirmed phone when it matches the customer phone. Staff phone search
  uses this server-derived marker; unverified numbers are not phone-searchable.
- `shop_settings.support_phone` is an optional, public E.164 contact number.
  Only an owner can update it. Leave it null until the shop's approved contact
  channel is configured; customer screens then show an unavailable state
  instead of inventing or reusing a personal number.
- `customer_internal_notes` is readable only by owners and staff with
  `manage_customers`. Clients cannot write, edit, or delete notes directly.
  `add_customer_internal_note` checks the shop permission, inserts the note,
  and records an audit event atomically.
- Customer address changes use ownership-checked transactional RPCs so default
  address switching cannot conflict with the one-default-address index.

## Access control and next steps

RLS is enabled on every table in the `public` schema created by the initial
migration. Shop-scoped policies, explicit API grants and staff permission
records are in
[`supabase/migrations/20261231093700_rls_policies.sql`](../supabase/migrations/20261231093700_rls_policies.sql).
The complete table/action matrix and required negative authorization cases are
in [`rls-permissions.md`](./rls-permissions.md). Service-role access bypasses
RLS and must remain server-side.

Order creation, inventory movement and purchase receipt, order lifecycle
transitions, expense posting, and payment recording have checked-in
transactions and SQL tests. Notification outbox processing still requires a
backend operation before enabling its UI. Direct client writes for these
state changes are not granted.

The checked-in migrations applied successfully to the local Supabase stack.
The inventory/purchase pgTAP suite, the financial reporting pgTAP suite, and
the order state-machine/fulfilment pgTAP suite pass.
The full database suite and schema lint still report pre-existing customer-order
and pg_net grant errors; details are recorded in
[`supabase-integration.md`](./supabase-integration.md). Exact local validation commands are in
[`supabase/migrations/README.md`](../supabase/migrations/README.md).
