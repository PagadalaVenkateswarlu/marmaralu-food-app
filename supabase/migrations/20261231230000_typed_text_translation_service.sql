alter table public.message_translations
  add column if not exists content_hash text,
  add column if not exists error_code text,
  add column if not exists error_message text,
  add column if not exists attempt_count integer not null default 0
    check (attempt_count between 0 and 10),
  add column if not exists next_attempt_at timestamptz not null default pg_catalog.now();

create index if not exists message_translations_pending_retry_idx
  on public.message_translations (status, next_attempt_at, created_at);

create table public.translation_cache (
  id uuid primary key default gen_random_uuid(),
  content_hash text not null check (length(content_hash) = 64),
  source_language public.language_code not null,
  target_language public.language_code not null,
  translated_text text not null check (length(btrim(translated_text)) between 1 and 10000),
  provider text not null check (length(btrim(provider)) between 1 and 80),
  model text not null check (length(btrim(model)) between 1 and 120),
  created_at timestamptz not null default pg_catalog.now(),
  constraint translation_cache_pair_unique
    unique (content_hash, source_language, target_language)
);

create table public.translation_usage (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  source_language public.language_code not null,
  target_language public.language_code not null,
  character_count integer not null check (character_count between 0 and 10000),
  status text not null check (status in ('completed', 'failed', 'cached', 'skipped')),
  error_code text,
  created_at timestamptz not null default pg_catalog.now()
);

alter table public.translation_cache enable row level security;
alter table public.translation_usage enable row level security;
revoke all on public.translation_cache from public, anon, authenticated;
revoke all on public.translation_usage from public, anon, authenticated;
