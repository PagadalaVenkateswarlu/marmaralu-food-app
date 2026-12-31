# Security and reliability hardening

## Structured logging

Edge Functions and server modules must emit structured JSON fields:
`correlation_id`, `worker`, `environment`, `status`, `processed_count`,
`error_code` and UTC timestamp. Never log passwords, OTPs, JWTs, LiveKit
secrets, raw audio, private message bodies or complete payment details.

Sentry web/mobile initialization scrubs authorization/cookie headers and
request data. DSNs are public configuration values only; auth tokens and
payment/provider secrets remain server-side.

## Audit coverage

Existing audit events cover stock movement, order transitions, payment
correction, staff permission changes and operational exports. Profile deletion
requests and sensitive voice cleanup are added through audited server paths.

## Health and alerts

`worker_health` stores worker status, processed count, correlation ID and error
code. Configure dashboard alerts for:

- repeated notification worker failures or outbox dead-letter growth,
- translation/voice worker failures,
- payment webhook retry/dead-letter state,
- Edge Function 5xx/error spikes,
- repeated call-token abuse or rate-limit denial.

## Backup and restore

Supabase backup features vary by plan and must be confirmed in the selected
project/dashboard. The repository does not assume PITR or daily backups.
Before production:

1. Confirm the plan's backup type, retention and restore mechanism.
2. Schedule a restore drill in a fresh staging project.
3. Apply migrations and restore a bounded, redacted dataset.
4. Run SQL authorization tests and critical RPC smoke tests.
5. Record the restore time, data loss window and responsible operator.
6. Never run `db reset --remote` or manual destructive production SQL.

## Retention and deletion

- Profiles: 3650-day policy, anonymize where legally permitted.
- Conversations: 365 days after documented closure policy.
- Voice audio/transcripts: 30 days, then delete objects and metadata.
- Call metadata: 365 days; no raw media by default.
- Payment records and stock ledgers: retain according to accounting law and
  do not delete merely to satisfy chat retention.

The profile deletion RPC records an audited request; irreversible data deletion
requires an approved operator workflow.

## Abuse protection

Database abuse counters enforce:

- chat: 10 sends per 60 seconds per user,
- call tokens: 20 mint attempts per 60 seconds per user,
- configurable order/upload/translation/OTP limits for their trusted RPC/Edge
  entry points.

Add provider/Supabase Edge/WAF dashboard limits for distributed IP abuse and
auth OTP retries. UI controls are not the authorization boundary.

## Threat model

| Threat | Control |
|---|---|
| Customer A reads customer B data | Participant/user RLS and PII-permission export checks |
| Staff privilege escalation | Owner-only membership RPC, direct DML revoked, audit events |
| Secret leakage | Secrets in Supabase/Vercel/EAS environments only; scrubbing in logs/Sentry |
| Spam/abuse | Per-user action counters, provider quotas, WAF/dashboard limits |
| Order replay | Idempotency keys and atomic order operations |
| Stock race | Row locking and atomic inventory RPC transactions |
| Call-token abuse | JWT and participant checks plus short-lived scoped LiveKit grants/rate limits |
| Voice retention leak | Deleted status denies Storage reads; worker removes deleted/expired objects |
| Spreadsheet export injection | CSV cells neutralize formula-leading characters |

## Manual dashboard configuration

- Sentry web/mobile DSN and source maps.
- Supabase Auth OTP/provider limits and redirect allowlists.
- Supabase plan backup/PITR configuration and restore drill.
- Storage bucket MIME/size enforcement and delete lifecycle.
- Edge Function cron schedules and alert destinations.
- WAF/rate-limit rules for public auth/chat/upload endpoints.
