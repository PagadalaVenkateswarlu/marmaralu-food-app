# Supabase client integration

The shared `@maramaralu/supabase` package validates public configuration with
Zod and exports native Auth options. Platform clients live in the app packages:

- Web browser: `apps/web/src/lib/supabase/client.ts` uses
  `createBrowserClient` from `@supabase/ssr`.
- Web server: `apps/web/src/lib/supabase/server.ts` creates a request-scoped
  client that reads and writes Supabase session cookies.
- Web Proxy: `apps/web/src/proxy.ts` calls `auth.getClaims()` before continuing
  on `/account`, `/auth/callback`, `/auth/update-password`, `/dashboard`,
  `/orders`, `/owner`, `/staff` and `/onboarding` routes. This
  refreshes expired sessions and forwards refreshed cookies/cache headers.
  Add authenticated route prefixes to its matcher when new routes are added.
- Expo: `apps/mobile/src/lib/supabase/client.ts` uses the public
  `createClient`, AsyncStorage-backed session persistence and app-state-aware
  token refresh. Refresh pauses in the background and starts again when the
  app becomes active.

Next.js Server Components cannot write cookies. Use the server helper on
routes covered by the Proxy so session refresh happens there before rendering;
Route Handlers and Server Actions may persist cookie changes directly.

Client creation validates the relevant variables and throws a descriptive
error for missing or invalid values. The starter UI does not create a client
until a feature uses Supabase, so it remains usable before project credentials
are configured.

## Environment variables

Copy the app-specific `.env.example` file to `.env.local` in that app and
replace its placeholders using the Supabase project's **Connect** dialog.

| Variable                               | Used by                                      | Bundle exposure                                                                    |
| -------------------------------------- | -------------------------------------------- | ---------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | Web browser, server client and Next.js Proxy | Public/client-safe project URL                                                     |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Web browser, server client and Next.js Proxy | Public/client-safe publishable key; validator rejects non-publishable key prefixes |
| `EXPO_PUBLIC_SUPABASE_URL`             | Expo native client                           | Public/client-safe project URL                                                     |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Expo native client                           | Public/client-safe publishable key; validator rejects non-publishable key prefixes |
| `NEXT_PUBLIC_DEFAULT_SHOP_ID`          | Web store selection and onboarding           | Optional public first-pilot fallback shop UUID                                     |
| `EXPO_PUBLIC_DEFAULT_SHOP_ID`          | Expo store selection and onboarding          | Optional public first-pilot fallback shop UUID                                     |

No service-role key,
secret API key, Azure credential or payment secret is read by these clients.
Never put privileged credentials in a `NEXT_PUBLIC_` or `EXPO_PUBLIC_` variable.
If a server-side integration later needs a service-role key, define it in a
server-only environment module and never import that module from a client
component or native app.

The publishable key does not grant authorization. Keep RLS enabled and enforce
all access through the policies in
[`rls-permissions.md`](./rls-permissions.md).

## Customer catalogue

The customer selects a store from the public store directory on the web or
mobile app. The selection is saved on that device; the optional default shop
UUID is only an initial fallback for a first pilot and is not required to load
the directory. The directory uses `shop_settings`, so apply the
multi-tenant-onboarding migration before enabling customer selection. The
customer catalogue reads active categories, products, and selling units for
the selected shop through the public Supabase client under their existing RLS
policies. Product and
category translations are stored in the `localized_content` JSONB fields,
selling-unit translations in `localized_names`, and optional product images as
HTTPS URLs in `image_url`. Staff should supply reviewed Telugu, English,
Hindi, Odia or Bengali labels; missing locale values fall back to the
product's base name.

Customers never query `inventory_balances`. The
`get_public_product_availability` RPC returns only `available`, `low_stock`,
`out_of_stock`, `untracked`, or `unknown`, and only for active products in the
requested shop. `out_of_stock` also covers sellable stock below the product's
minimum order quantity. These coarse labels are estimates, not reservations;
the shop must recheck stock when accepting an order. Product detail pages
calculate estimates from integer-paise selling-unit prices and explicitly note
that final availability is confirmed by the shop. No catalogue prices, stock,
products, or sample photos are hardcoded in the apps.

For general shop-owned catalogue testing, run the usual local test command:

```sh
corepack pnpm dlx supabase@latest test db
```

`supabase/tests/catalogue_rls.sql` checks anonymous catalogue reads, direct
inventory denial, and the coarse availability buckets. Like the auth RLS
tests, it requires the local Supabase database and has not run while Docker's
daemon is unavailable.

## Customer order requests and pickup scheduling

Pickup scheduling is stored in `shop_settings`. Configure all of these fields
for the shop before customers can request orders:

- `pickup_open_time` and `pickup_close_time` are shop-local `time` values.
- `pickup_days` uses PostgreSQL weekday numbers: Sunday `0` through Saturday `6`.
- `pickup_window_minutes` is the fixed length and cadence of pickup slots.
- `minimum_advance_notice_minutes` is checked against the shop's configured timezone.

The migration intentionally leaves these columns null for existing shops. An
unconfigured or partially configured schedule rejects requests; the apps do not
assume opening hours. Configure pickup hours in a trusted shop setup process
before accepting customer requests.

Both apps persist a validated local order draft, fetch current product/unit
data, and show a price estimate from integer-paise selling-unit prices. At
submission, they call `create_customer_order` through
`packages/supabase/src/order-repository.ts`. The database derives customer
identity from the authenticated user and verified Auth phone, rechecks the
shop schedule, product/unit availability and quantity limits, computes totals
from current database prices, and creates the order as `requested`. Requested
orders do not reserve or deduct stock. The RPC uses the draft's stable
idempotency key and returns the original order for an identical retry; a key
cannot silently create a second order if request data changes.

The order result and subsequent tracking read are protected by RLS. Customers
cannot directly insert orders or items or update order status. The customer
order integration tests cover the requested initial status, duplicate retries,
past dates, invalid quantities, products made unavailable after browsing, no
stock reservation, and cross-customer order/item isolation. Run them with:

```sh
corepack pnpm dlx supabase@latest start
corepack pnpm dlx supabase@latest test db
```

Database tests require Docker and a local Supabase database. They do not use
the hosted shop or production credentials.

## Order approval and stock reservations

The owner review workspace is available at `/owner/orders` and uses the
shop-scoped default ID already configured for the web app. It lists real
requests with customer contact details, item snapshots, pickup date/window,
integer-paise totals, and current stock availability. Filters are applied by
pickup date and status. Stock shown in the queue is informational only; the
database transition operation is authoritative.

The app calls `transition_shop_order` through
[`packages/supabase/src/order-repository.ts`](../packages/supabase/src/order-repository.ts).
Requested orders do not reserve stock. Acceptance checks every tracked item
and reserves all quantities atomically; any shortage leaves the whole order
unchanged. Allowed progress is `requested → accepted → preparing → ready →
collected`, with rejection from `requested` and cancellation allowed before
collection. Rejection/cancellation require a reason. Cancellation releases an
active reservation once; collection consumes it and reduces physical on-hand
stock in the same transaction. Staff require the shop's `manage_orders`
permission inside the RPC. Direct order-state writes remain denied by RLS and
table grants.

The RPC uses a shop-scoped idempotency key and compares the order's expected
`updated_at` to prevent duplicate reservations and stale updates. Each successful
transition adds an immutable `order_events` row and an audit event alongside
the status and any stock-ledger changes. SQL authorization, retry, rollback,
collection, cancellation, and ledger tests are in
`supabase/tests/order_state_machine.sql` (61 pgTAP assertions):

```sh
corepack pnpm dlx supabase@latest test db supabase/tests/order_state_machine.sql
```

`packages/supabase/src/order-concurrency.test.ts` is an opt-in local integration
test for two simultaneous orders competing for the final stock. Configure
`ORDER_TEST_SUPABASE_URL`, `ORDER_TEST_PUBLISHABLE_KEY`,
`ORDER_TEST_STAFF_ACCESS_TOKEN`, `ORDER_TEST_SHOP_ID`,
`ORDER_TEST_FIRST_ORDER_ID`, and `ORDER_TEST_SECOND_ORDER_ID` with a dedicated
local fixture: both orders must be requested, each must contain one stock-tracked
product with the same required quantity, and that quantity must equal the
product's current `available_to_sell`. The staff user needs `manage_orders`,
`view_orders`, `view_inventory`, and `view_customers` for the queue query.
The test skips when this dedicated fixture is not configured.

## Staff fulfilment, payments, and customer tracking

The staff fulfilment workspace is available at `/staff/orders` and is linked
from the staff dashboard. It filters the accepted, preparing, and ready queues
by pickup date/status and searches the loaded queue by order number or customer
phone. Reading requires `view_orders` (or `manage_orders`) and `view_customers`
(or `manage_customers`); status actions call the same `transition_shop_order`
RPC and require `manage_orders` inside PostgreSQL.

Ready orders show every item and quantity. Staff must confirm the complete
order before collection; partial collection is not modeled or permitted.
`ready → collected` consumes the reservation, decrements on-hand stock, writes
sale movements and an audit/event row in the same transaction. The exact retry
is idempotent. Ready actor and timestamp are available from the immutable
`order_events` entry.

Payment entry is separate from collection. Owners or staff with
`manage_payments` may call `record_order_payment`, which accepts pending,
completed, or failed records for ready orders. It locks the order while
preventing completed payments from exceeding the order total, writes an audit
event, and returns the original payment for an identical idempotency retry.
Payment status does not block collection. Payment records remain read-protected
by `view_payments`/`manage_payments`, and direct table writes remain denied.
The receipt shows item snapshots, pickup information, total, completed
payments, and balance; it can be printed or shared from the browser.

Customer tracking obtains the status history from
`get_customer_order_timeline`. The definer function verifies order ownership
and exposes only status/timestamp pairs; it does not make the internal event
table readable to customers. Both the Next.js tracking page and Expo order
screen use the shared typed repository and format event times in
`Asia/Kolkata`.

## Owner/staff inventory

The responsive web inventory workspace is available at `/owner/inventory` and
`/staff/inventory`. It uses the selected shop from the authenticated user's
authorized memberships, not a global default shop ID. It uses
[`packages/supabase/src/inventory-repository.ts`](../packages/supabase/src/inventory-repository.ts)
for typed reads and validated writes. `NEXT_PUBLIC_DEFAULT_SHOP_ID` remains an
optional initial fallback only; it does not grant access or define a user's
authorized shops.

The workspace checks `is_shop_owner` and the scoped `view_inventory` /
`manage_inventory` permissions before showing inventory data or write controls.
RLS and the database functions repeat these checks; hiding a button is not the
authorization boundary. Owners can create/update products and selling units.
Products are archived by setting `is_available` false, and selling units by
setting `is_active` false. Physical catalogue/ledger deletion is not offered.
The canonical product base unit is immutable after creation.

Purchases are first saved as draft records through `create_stock_purchase`.
Creating the draft does not change inventory. The explicit `receive_stock_purchase`
operation applies every line using its stored selling-unit conversion, locks
balances, appends immutable stock movements, and updates the purchase status in
one transaction. Receipt retries are idempotent. Adjustments, wastage, damage
and corrections call `record_inventory_movement`.

Amounts are displayed and entered as rupees, parsed to integer paise at the
boundary, and stored as integer paise. Purchase unit cost is the rupee value
per canonical base unit (for example, ₹0.06 per gram for ₹60 per kilogram);
the database derives the purchase total from canonical quantity. Product stock
thresholds and low-stock alerts use `available_to_sell` in the canonical
`gram` or `piece` unit. A missing balance is shown as unrecorded rather than as
a confirmed zero. Movement history comes from a permission-checked RPC that
returns only the actor's display name, not other profile fields.

The owner finance workspace at `/owner/finances` records purchase drafts and
receipts, expenses, optional private receipt attachments, and aggregated
financial reports. `get_financial_report` performs totals in PostgreSQL over
inclusive-start/exclusive-end business dates in `Asia/Kolkata`; the client does
not download transaction histories to calculate reports. Profit uses an
explicit weighted-average estimate from received purchase costs and is
unavailable when any sold product has no recorded cost. Opening inventory may
have incomplete cost history, so reported profit remains an estimate.

`supabase/tests/inventory_management.sql` exercises conversion, idempotency,
reserved-stock and insufficient-stock failure, draft versus received stock,
owner-only catalog writes, staff permissions, cross-shop isolation, audit
writes and ledger immutability. `supabase/tests/financial_reporting.sql`
checks report totals, date boundaries, expense posting and authorization. Run
the SQL suite with:

```sh
corepack pnpm dlx supabase@latest start
corepack pnpm dlx supabase@latest test db
```

The inventory test can be run on its own with
`corepack pnpm dlx supabase@latest test db supabase/tests/inventory_management.sql`.
The inventory and finance tests and the opt-in concurrency integration test
passed locally. The full SQL suite currently remains blocked by the earlier order migration's
`pg_catalog.greatest(...)` call in `create_customer_order`. `supabase db lint`
also reports the existing `extensions.apply_pg_net_grants` dependency on the
missing `extensions.grant_pg_net_api_access` function. These unrelated
pre-existing errors are outside the inventory migration.

The concurrent write integration test is
[`packages/supabase/src/inventory-concurrency.test.ts`](../packages/supabase/src/inventory-concurrency.test.ts).
It is skipped by default. To run it against a local Supabase test project,
provision a dedicated product with a selling unit and a staff user with
`manage_inventory`, then set `INVENTORY_TEST_SUPABASE_URL`,
`INVENTORY_TEST_PUBLISHABLE_KEY`, `INVENTORY_TEST_STAFF_ACCESS_TOKEN`,
`INVENTORY_TEST_SHOP_ID`, `INVENTORY_TEST_PRODUCT_ID`, and
`INVENTORY_TEST_SELLING_UNIT_ID` before running
`corepack pnpm --filter @maramaralu/supabase test`. This test adds two small,
uniquely keyed correction movements to that test product; use a local test
database, never a production shop.

## Session, errors and data access

- The web Proxy refreshes cookies with `getClaims()` before authenticated
  routes render. Its Supabase client is per request; the browser client uses
  the SSR package's browser singleton.
- The native client persists Auth sessions in AsyncStorage, disables URL-based
  session detection, and starts/stops refresh with React Native `AppState`.
- AsyncStorage is persistent but not encrypted at rest. Do not store additional
  secrets there; if device-level encryption is required, use a reviewed
  SecureStore-backed adapter that handles Supabase session size limits.
- Supabase Auth and PostgREST errors are not converted into successful empty
  results. Repository/service functions must return or throw the SDK error so
  screens can show a retryable network state, an offline state, or an
  authentication-required state explicitly.
- Put database queries in typed repository/service modules, not UI components.
  Auth profile and membership reads/writes are in
  `packages/supabase/src/auth-repository.ts`. Do not cache a failed request as
  an empty successful result.
- Never use the service-role key in the browser or native client. Client-side
  access is constrained by RLS; sensitive state transitions use transactional
  database functions.

## Generated database types

The CLI configuration is `supabase/config.jsonc`. Start Docker Desktop, then
from the repository root apply the checked-in migrations and generate types
from the resulting local database:

```sh
corepack pnpm dlx supabase@latest start
corepack pnpm dlx supabase@latest db reset
corepack pnpm dlx supabase@latest gen types typescript --schema public > packages/supabase/src/database.types.ts
```

`database.types.ts` currently contains a manually maintained schema contract
based on checked-in migrations; it is not CLI-generated. Generate and commit
the canonical CLI output after the local database is available, together with
the schema migration that caused each type change. Do not hand-edit CLI
generated output.
Remote type generation requires a CLI login and a project ref.
The current CLI syntax is
`corepack pnpm dlx supabase@latest gen types typescript --schema public --remote=YOUR_PROJECT_REF`.
Do not run schema-changing commands against a remote project as part of type
generation. Do not hand-edit generated output.

The CLI can generate from either the local database (after `start` and
`db reset`) or an existing remote project. Local generation is currently
blocked because Docker is installed but its daemon is not running. Remote
generation is deferred until the project is ready and its ref is provided;
no credentials or project identifiers are stored in this repository.

## Authentication and onboarding

- Customer sign-in uses Supabase phone OTP. The checked-in local Auth config
  leaves SMS disabled; a real SMS provider must be configured in Supabase Auth
  before OTP delivery works. The client surfaces provider/network errors and
  does not bypass verification.
- Email/password and configured Google, Facebook, and X (Twitter) OAuth are
  available from the web auth page. Configure each provider in Supabase Auth;
  provider secrets belong in Supabase, never in browser environment variables.
  OAuth signup creates an ordinary account and does not grant staff or owner
  access. Owners apply through `/business/apply`; a trusted operator reviews
  and approves each application. Owners manage staff invitations at
  `/owner/staff`, and staff accept from `/account`. A profile never grants
  staff/owner access by itself.
- Customers created through email or social signup must verify a phone number
  during onboarding. The `save_my_profile` operation accepts a customer phone
  only when it matches the verified Auth phone claim.
- Role navigation resolves active `shop_memberships` rows through the
  authenticated Supabase client. Next.js protected layouts and the Expo route
  gate are convenience boundaries; RLS remains authoritative.
- `save_my_profile` is a `SECURITY INVOKER` Postgres function. It uses the
  caller's `auth.uid()`, is executable only by `authenticated`, and saves the
  user profile, optional shop customer record and optional default address in
  one transaction without bypassing RLS.
- `NEXT_PUBLIC_DEFAULT_SHOP_ID` and `EXPO_PUBLIC_DEFAULT_SHOP_ID` are optional
  public fallback identifiers for the first pilot, not tenant configuration
  or authorization. Store selection and authorized memberships determine the
  active shop.
- Add the deployed web callback URL and mobile deep-link scheme to Supabase
  Auth's redirect allowlist. The local `supabase/config.jsonc` includes the
  local web callback on ports 3000 and 3002 and the
  `maramaralu-business-suite://` scheme. For OAuth, register the Supabase project's
  `/auth/v1/callback` URL with each identity provider, and allow the app's
  `/auth/callback` URL in Supabase Auth redirect settings.
- Configure email SMTP and phone/SMS provider settings in Supabase Auth.
  Keep provider credentials in Supabase's secret configuration, never in app
  environment variables or bundles.
- Odia (`or`) and Bengali (`bn`) are valid profile/catalogue language codes.
  Apply the `20270101120000_add_odia_bengali_languages.sql` migration before
  saving either preference to a remote database.
- The full web and Vercel setup checklist, including environment-variable
  names, OAuth callback URLs, OTP/SMTP setup and preview/prod isolation, is in
  [`deployment.md`](./deployment.md). Multi-business migration, owner
  approval, staff invitation and shared app release steps are in
  [`multi-tenant-onboarding.md`](./multi-tenant-onboarding.md).

Run the checked-in database RLS integration tests after Docker is running:

```sh
corepack pnpm dlx supabase@latest start
corepack pnpm dlx supabase@latest test db
```

`supabase/tests/auth_rls.sql` checks customer isolation, customer denial of
inventory and role changes, staff permission scoping, and owner membership
visibility. These tests have not run in this environment because the local
Supabase database requires Docker.

Official references: [Supabase SSR clients](https://supabase.com/docs/guides/auth/server-side/nextjs),
[Expo React Native Auth](https://supabase.com/docs/guides/getting-started/tutorials/with-expo-react-native),
and [TypeScript type generation](https://supabase.com/docs/guides/api/rest/generating-types).
