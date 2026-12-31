# Azure AI Translator setup

## Resource setup

1. Create an Azure AI / Translator resource in a supported region.
2. Confirm text translation support for Telugu (`te`), English (`en`) and Hindi
   (`hi`) in the selected endpoint before production enablement.
3. Record the resource endpoint, subscription key and optional region.
4. Add the following as Supabase Edge Function secrets only:

   - `AZURE_TRANSLATOR_ENDPOINT`
   - `AZURE_TRANSLATOR_KEY`
   - `AZURE_TRANSLATOR_REGION`
   - `AZURE_TRANSLATOR_API_VERSION` (normally `3.0`)

Do not place Azure credentials in `NEXT_PUBLIC_*`, `EXPO_PUBLIC_*`, source
code or generated database types.

## Worker deployment

Deploy `process-chat-translations` and invoke it periodically or after message
creation. It claims pending translation rows, preserves original chat text,
saves completed translations separately, and records character/status metadata
without storing message bodies in usage logs.

## Safety behavior

- Only `te`, `en` and `hi` are enabled initially.
- URLs, phone numbers, order references, numbers, dates and currency values are
  protected during translation and validated before completion.
- Source/target hashes cache translations privately. The original text is never
  replaced.
- Provider failures remain retryable up to ten attempts, then become `failed`.
- `failed` translations display the original text with a translation-unavailable
  label.
