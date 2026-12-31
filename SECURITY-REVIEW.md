# Security review

## Findings fixed

1. **Operational PII exports**: export/search now require customer PII permission
   before returning customer names or phone numbers. Export filters are applied
   to order status and pickup date.
2. **Remote call termination**: web/mobile polling disconnects an active LiveKit
   room when the latest call state becomes terminal.
3. **Deleted voice access**: Storage read policy now excludes deleted voice
   rows, and the voice worker removes deleted or expired objects.

## Residual/manual items

- Confirm Supabase plan backup/PITR capability and retention.
- Configure Sentry DSNs and source maps; no secrets are committed.
- Configure provider/webhook alert destinations and Edge Function cron schedules.
- Configure WAF, OTP and distributed upload/rate limits in Supabase/provider dashboards.
- Test LiveKit room egress/participant revocation with real credentials.
- Review service-role Edge logs for secret redaction.
