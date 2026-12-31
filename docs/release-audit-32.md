# Maramaralu final release audit

Audit date: 2026-12-31

## Overall status

**Conditionally ready for staging**, with the following release blockers:

- Supabase production migrations remain unapplied.
- Vercel is not authenticated or linked and no production web deployment exists.
- Placeholder mobile bundle/package IDs remain; final owner-approved IDs are required.
- No Android/iOS EAS binaries or store submissions were created.
- Azure/Azure Speech, SMS/WhatsApp, LiveKit and Sentry credentials are not configured.
- SMS/WhatsApp delivery remains disabled.
- Translated calls remain experimental; real two-device Azure streaming translation
  has not been manually verified.
- Supabase backup/PITR capability and retention are not confirmed for the selected
  hosted plan.

## Customer release readiness

| Requirement | Status | Evidence |
|---|---|---|
| Telugu-default UI with English/Hindi | PASS | Shared i18n dictionaries and locale tests |
| Product browse and quantity selection | PASS | Catalogue and product detail web/mobile surfaces |
| Scheduled pickup order request | PASS | Pickup settings and order creation RPC/tests |
| Unique order reference | PASS | Customer order sequence and idempotency constraints |
| Order tracking and history | PASS | Customer order tracking/history repositories and UI |
| Repeat order | PASS | Customer history/reorder implementation |
| Text chat and translations | PASS for text chat; provider-dependent translation | Private chat/translation schema, mock and Azure worker |
| Voice messages | IMPLEMENTED; provider credentials required | Private upload, transcript/translation worker and playback UI |
| Audio/video calls | IMPLEMENTED; experimental translation | LiveKit call path, POC translated-call control plane |
| Read-aloud guidance | PASS | Browser/Expo provider abstraction and settings |

## Owner/staff release readiness

| Requirement | Status | Evidence |
|---|---|---|
| Product and selling-unit management | PASS | Catalogue/inventory repositories and UI |
| On-hand/reserved/available stock | PASS | Inventory balances and atomic RPCs |
| Stock purchases and adjustments | PASS | Purchase/ledger migration and inventory tests |
| Approval/rejection/preparation/ready/collection | PASS | Order state machine and fulfilment SQL/UI |
| Atomic reservation/release/deduction | PASS | Transactional state-machine and fulfilment RPCs |
| Customer history | PASS | Customer history and internal-note repositories |
| Payments and receipts | PASS | Payment ledger, reconciliation and printable receipt |
| Expenses and profit reports | PASS | Expense RPC and server-side financial report |
| Asia/Kolkata date filters | PASS | Shared date presets/report SQL |
| Staff permission checks | PASS | Membership permissions and PG TAP authorization tests |

## Engineering release readiness

| Requirement | Status | Evidence |
|---|---|---|
| Strict TypeScript | PASS | Workspace typecheck passes |
| Lint | PASS | Workspace lint passes |
| Unit tests | PASS | Domain/i18n/Supabase/web/mobile test runners pass |
| Production web build | PASS | Next.js build passes |
| Database migrations | PASS locally | Clean local reset replayed every migration |
| RLS | PASS locally | RLS enabled on every public table audited |
| Authorization tests | PASS | 261 pgTAP assertions pass locally |
| Secret isolation | PASS in source review | Provider/service secrets are server-only placeholders |
| Idempotent critical operations | PASS | Order, stock, payment, export, chat and notification constraints |
| Loading/empty/error states | IMPLEMENTED | Web/mobile workspaces include explicit states |
| CI | PASS | PR lint/type/test/build; SQL/E2E jobs added |
| Web E2E smoke | PASS | 3 public/private tests pass; 2 authenticated tests opt-in |
| Supabase deployment | BLOCKED | Linked production project has pending migrations |
| Vercel preview/production | BLOCKED | Vercel CLI not authenticated and project not linked |
| Sentry | CONFIGURED but DSN required | Web/mobile scrubbing configuration is installed |
| Backup/restore | DOCUMENTED; capability unconfirmed | Restore drill required against selected plan |
| EAS Android/iOS | CONFIGURED; builds not run | Placeholder IDs and signing credentials remain |

## Production go/no-go blockers

1. Confirm production Supabase project/environment and owner approval.
2. Apply migrations through the approval-gated workflow after dry-run review.
3. Set Vercel environment variables for preview and production.
4. Configure real Supabase Auth provider and redirect settings.
5. Confirm Storage bucket policies and notification provider secrets.
6. Configure Sentry DSN and verify sensitive-data scrubbing.
7. Confirm Supabase backup/PITR and perform a restore drill.
8. Replace mobile placeholder IDs and icons/splash assets.
9. Create Apple and Google signing credentials and run Android/iOS builds.
10. Run authenticated Playwright tests with disposable test accounts.
11. Perform manual two-device LiveKit test.
12. Verify real Azure Telugu speech translation/voice before advertising production
    translated calls.
