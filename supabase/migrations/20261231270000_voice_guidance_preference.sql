alter table public.user_profiles
  add column if not exists voice_guidance_enabled boolean not null default true;

grant update (voice_guidance_enabled) on public.user_profiles to authenticated;

create function public.save_voice_guidance_preference(p_enabled boolean)
returns void
language plpgsql
volatile
security definer
set search_path = ''
set row_security = off
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication is required.' using errcode = '42501';
  end if;
  update public.user_profiles
  set voice_guidance_enabled = p_enabled,
      updated_at = pg_catalog.now()
  where id = auth.uid();
  if not found then
    raise exception 'User profile was not found.' using errcode = '22023';
  end if;
end;
$$;

revoke all on function public.save_voice_guidance_preference(boolean)
  from public, anon, authenticated;
grant execute on function public.save_voice_guidance_preference(boolean)
  to authenticated;
