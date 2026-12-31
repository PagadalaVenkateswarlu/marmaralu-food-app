create or replace function public.update_call_session(
  p_call_id uuid,
  p_action text
)
returns public.call_status
language plpgsql
volatile
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_call public.call_sessions%rowtype;
  v_next public.call_status;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required.' using errcode = '42501';
  end if;
  select * into v_call
  from public.call_sessions
  where id = p_call_id;
  if v_call.id is null
    or (auth.uid() <> v_call.caller_id and auth.uid() <> v_call.callee_id)
    or not public.can_access_conversation(v_call.conversation_id) then
    raise exception 'Call participant access is required.' using errcode = '42501';
  end if;

  v_next := case p_action
    when 'accept' then 'accepted'
    when 'reject' then 'rejected'
    when 'miss' then 'missed'
    when 'cancel' then 'cancelled'
    when 'end' then 'ended'
    else null
  end;
  if v_next is null then
    raise exception 'Invalid call action.' using errcode = '22023';
  end if;

  if p_action = 'accept' and auth.uid() <> v_call.callee_id then
    raise exception 'Only the callee may accept.' using errcode = '42501';
  end if;
  if p_action in ('reject', 'miss') and auth.uid() <> v_call.callee_id then
    raise exception 'Only the callee may reject or mark missed.' using errcode = '42501';
  end if;

  if v_call.status in ('rejected', 'missed', 'ended', 'cancelled') then
    return v_call.status;
  end if;

  update public.call_sessions
  set status = v_next,
      outcome = case
        when p_action in ('accept', 'reject', 'miss', 'cancel', 'end')
        then v_next::text
        else outcome
      end,
      started_at = case
        when p_action = 'accept' and started_at is null then pg_catalog.now()
        else started_at
      end,
      ended_at = case
        when p_action in ('reject', 'miss', 'cancel', 'end') then pg_catalog.now()
        else ended_at
      end,
      duration_seconds = case
        when p_action = 'end' and started_at is not null
        then greatest(
          0,
          floor(extract(epoch from (pg_catalog.now() - started_at)))::integer
        )
        else duration_seconds
      end,
      updated_at = pg_catalog.now()
  where id = p_call_id
  returning status into v_next;

  return v_next;
end;
$$;

revoke all on function public.update_call_session(uuid, text) from public, anon, authenticated;
grant execute on function public.update_call_session(uuid, text) to authenticated;
