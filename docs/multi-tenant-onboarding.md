# Multi-business onboarding and release checklist

Maramaralu Business Suite is one shared customer app. Customers choose a store
in the app; each store's owner and staff manage only their authorized shop
workspaces on the web. The database is authoritative for memberships,
permissions and data access. A saved/default store is a convenience, never an
authorization boundary.

## What is already implemented

- Store directory and customer store selection on web and mobile, with the
  selection saved on that device.
- Authenticated owner applications at `/business/apply`. A submitted
  application stays pending and creates no shop access by itself.
- Trusted operator approval/rejection functions. Approval creates the shop,
  settings and active owner membership atomically.
- Owner shop configuration at `/owner/settings`.
- Owner staff invitations at `/owner/staff`; invited staff accept from their
  signed-in account at `/account`.
- Shop-scoped owner/staff dashboard, catalogue, inventory, orders and related
  operations, enforced by database permissions and RLS.
- Shared mobile app identity in `apps/mobile/app.json` and the matching
  deep-link allowlist in `supabase/config.jsonc`.

## 1. Apply and test migrations in staging first

1. Create a separate Supabase staging project. Do not use production for this
   first validation.
2. From the repository root, start local Supabase and run the database tests
   (Docker Desktop must be running):

   ```sh
   corepack pnpm test:database:local
   ```

3. Apply the checked-in migration set to staging. Use the staging project ref
   and database password only; do not paste secrets into source files:

   ```sh
   corepack pnpm dlx supabase@latest migration list --remote=STAGING_PROJECT_REF
   corepack pnpm dlx supabase@latest db push --remote=STAGING_PROJECT_REF --password 'STAGING_DB_PASSWORD' --dry-run
   corepack pnpm dlx supabase@latest db push --remote=STAGING_PROJECT_REF --password 'STAGING_DB_PASSWORD' --yes
   corepack pnpm dlx supabase@latest test db --remote=STAGING_PROJECT_REF supabase/tests
   ```

   The migration set includes
   `supabase/migrations/20270102100000_multi_tenant_onboarding.sql`.
   Review the dry-run before applying. Keep the SQL tests and seed/test data
   separate from real customer data.

4. In staging, verify the store directory, customer selection, owner
   application/approval, shop settings, staff invitation/acceptance and
   cross-shop access denial before using production.
5. Only after staging verification and explicit production approval, repeat
   the remote migration workflow against the production project. Never use
   `db reset` on a remote project.

## 2. Configure web and mobile environments

### Web/Vercel

For local development, copy
[`apps/web/.env.example`](../apps/web/.env.example) to
`apps/web/.env.local`. For deployment, add the values in **Vercel → Project
Settings → Environment Variables**:

| Variable                               | Value                                             |
| -------------------------------------- | ------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | Supabase Project URL for the selected environment |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | That project's publishable key                    |
| `NEXT_PUBLIC_DEFAULT_SHOP_ID`          | Optional first-pilot fallback shop UUID           |

Use the staging project for Preview deployments and production only for
Production deployments. The default shop ID is optional after store selection
is available; it only chooses an initial fallback. Never add a service-role
key, database password, SMS/email provider secret or other privileged secret
to a `NEXT_PUBLIC_*` variable. Redeploy after changing environment variables.

### Mobile/EAS

For local development, copy
[`apps/mobile/.env.example`](../apps/mobile/.env.example) to
`apps/mobile/.env.local`. In the Expo dashboard, open the project and add
environment variables for its development, preview and production
environments:

| Variable                               | Value                                         |
| -------------------------------------- | --------------------------------------------- |
| `EXPO_PUBLIC_SUPABASE_URL`             | Supabase Project URL for that EAS environment |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | That project's publishable key                |
| `EXPO_PUBLIC_DEFAULT_SHOP_ID`          | Optional first-pilot fallback shop UUID       |

Use staging credentials for internal builds. Expo public variables are bundled
into the app and must contain only the Supabase URL, publishable key and
optional public UUID—not service-role credentials.

The app display name, slug and deep-link scheme are shared platform values in
`apps/mobile/app.json`. Before store submission, replace the placeholder iOS
`bundleIdentifier` and Android `package` there with identifiers owned by the
platform publisher. Also replace the placeholder App Store Connect ID in
`apps/mobile/eas.json`; register the final app identifiers with Apple and
Google. These are one-time shared-app identifiers, not a separate release per
store.

## 3. Configure Supabase Auth

In **Supabase → Authentication → URL Configuration**, set the staging Site URL
and allow the exact staging web callback URL ending in `/auth/callback`.
Configure production separately after the production domain is ready. Enable
the sign-in providers the business will actually support; configure SMTP for
email/password and an approved SMS provider for customer phone OTP. Set
provider credentials in Supabase Auth, not in the client app or repository.

For mobile OAuth/deep links, the shared scheme is
`maramaralu-business-suite://`. The local allowlist is in
`supabase/config.jsonc`; add the final deployed web callback URLs to the
Supabase redirect allowlist. Test OTP delivery, email verification, password
recovery and OAuth callbacks in staging before launch.

## 4. Approve an owner application

1. The applicant creates an account, verifies their required contact details
   and completes profile setup.
2. They sign in to the web app and submit at
   `https://YOUR_DOMAIN/business/apply`. The form records the store name, city
   and optional support phone. Submission alone does not create a shop or
   grant permissions.
3. A trusted operator reviews pending applications in **Supabase → SQL
   Editor** using the postgres role:

   ```sql
   select id, user_id, store_name, store_city, support_phone, status, created_at
   from public.shop_owner_applications
   where status = 'pending'
   order by created_at;
   ```

4. Approve only after verifying the applicant. Use the application UUID from
   the reviewed row:

   ```sql
   select public.approve_shop_owner_application('APPLICATION_UUID'::uuid);
   ```

   This transaction creates the shop, its initial settings and the active
   owner membership. It returns the new shop UUID. The function is not
   executable by ordinary signed-in users. Do not manually create a
   membership or grant owner access in the browser.

5. To reject a reviewed pending application instead:

   ```sql
   select public.reject_shop_owner_application('APPLICATION_UUID'::uuid);
   ```

6. The applicant can sign in again and see their application status, then
   open `/owner/settings` to complete shop configuration.

Keep the SQL Editor restricted to trusted operators. The approval/rejection
calls are manual operator actions; no public self-approval or automatic
membership grant exists.

## 5. Invite staff and configure a store

1. The owner opens `/owner/staff`, selects their authorized store and invites
   an existing registered account by its exact account email, assigning only
   the permissions that person needs.
2. The invitation does not send an email automatically. The owner must notify
   the staff member through their approved channel.
3. The staff member signs in with that same account and accepts the invitation
   from `/account`. The invitation becomes active only after acceptance.
4. The owner opens `/owner/settings` and configures the store's languages,
   contact number, timezone, pickup days/hours, advance notice and pickup
   windows. Configure catalog, units and stock from the owner workspaces
   before accepting real orders.
5. Verify a customer can select the intended store, see its active catalogue
   and place a test order; verify only the authorized owner/staff accounts can
   see or change that store's operational data.

## 6. Owner and staff: prepare the store, then fulfil orders

### Owner's first setup

1. Sign in to the web dashboard with the approved owner account. Select the
   correct store if the owner manages more than one.
2. In `/owner/settings`, save the customer-facing store name and city, support
   phone, supported/default languages, pickup days and opening/closing times,
   pickup slot length, and minimum advance notice. The business timezone is
   `Asia/Kolkata`.
3. In `/owner/inventory`, add categories and products. For every product,
   configure its canonical stock unit, customer-facing selling units and
   conversion factors, integer-paise-backed prices, minimum/maximum order
   quantities, availability and any low-stock threshold. Record opening stock
   or purchases before making stock-tracked products available. Do not mix
   kilograms and grams when entering stock.
4. Invite each staff member from `/owner/staff` using the email on their
   existing account. Assign only the permissions their job requires. The
   staff member signs in at `/auth`, opens `/account`, accepts the invitation,
   then uses the web staff dashboard. Invitations do not send email
   automatically, so the owner must tell staff to sign in.
5. Place and fulfil a test order in staging before sharing the store publicly.
   Confirm the selected store, catalogue, pickup windows, staff permissions
   and customer-facing order updates.

### Normal order-to-pickup workflow

1. A customer request creates a **requested** order; it is not automatically
   accepted. The owner reviews the customer, phone, requested items,
   quantities, pickup time and stock in `/owner/orders`.
2. Accepting reserves/rechecks stock atomically. If the store cannot fulfil
   the request, reject it with a reason. The customer can see the status in
   their account.
3. Staff prepare the accepted order and mark it **ready** in `/staff/orders`.
   When the customer arrives, verify all items and mark the order **collected**.
4. Record any in-person payment in the staff order workspace when the account
   has payment permission. The receipt reflects the recorded payments and
   remaining balance.

Order request and status changes create private in-app notifications. Actual
push delivery needs the Expo credentials and scheduled outbox worker described
in [`notification-providers.md`](./notification-providers.md). SMS and
WhatsApp sending are disabled until their providers and templates are
configured. Staff can tap the customer's phone number to call; automatic
phone calls are not enabled.

## 7. Customer: place and track an order on mobile

1. After the shared app has been published, the customer installs **Maramaralu
   Business Suite** from Google Play or the Apple App Store. Until then, only
   an internal/preview build can be used for testing.
2. On first use, choose a language, sign in with a phone number and verify the
   SMS one-time code. Complete the customer profile when prompted. Phone OTP
   requires a configured Supabase SMS provider.
3. Choose the store by name/city on the app home or catalogue. The choice is
   saved on that device; the customer can switch stores later.
4. Browse/search the chosen store's catalogue, open a product, choose a
   selling unit (for example, a packet size), set a valid quantity and review
   the estimate. Availability shown in the catalogue is indicative; the store
   confirms it when reviewing the request.
5. Add products to the order. Review the customer details and items, choose an
   available pickup date and time window, add an optional note, then submit
   the order request.
6. The app shows the order reference and status. The customer can reopen it
   from account/order history to view the pickup details, item snapshots and
   status timeline. In-app updates are available; push notifications require
   the separate setup above.
7. Collect the order from the store at the confirmed time. This release is
   **pickup-based**: online card/UPI checkout and delivery dispatch are not
   configured. The customer pays the store using its agreed in-person method;
   staff records the payment and marks the order collected.

## 8. Build and publish the one shared customer app

1. Confirm the final shared app identifiers, publisher-owned Apple and Google
   developer accounts, app privacy disclosures, support contact, screenshots
   and store listing text.
2. Set the production EAS environment variables and verify they refer to the
   production Supabase project.
3. Build an internal/preview release first:

   ```sh
   corepack pnpm eas:preview:android
   corepack pnpm eas:preview:ios
   ```

4. Test store switching, authentication, account recovery, orders,
   notifications and deep links on physical devices. Then create the
   production builds and submit through the Apple App Store Connect and Google
   Play Console workflows configured for the publisher.
5. Configure and verify the production Supabase redirect allowlist and any
   app-association files before public release. See
   [`deployment.md`](./deployment.md) and
   [`pwa-deep-links.md`](./pwa-deep-links.md).

The project does not create Apple/Google developer accounts, register app
identifiers, set up paid SMS/email delivery, approve owners, or publish a
release automatically. Those are manual account-owner/operator steps.
