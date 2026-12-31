create function public.refresh_customer_phone_verification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  next_verified_at timestamptz;
begin
  if new.phone_confirmed_at is not null then
    next_verified_at := new.phone_confirmed_at;
  end if;

  update public.customers as customer
     set phone_verified_at = case
       when customer.phone_number = new.phone then next_verified_at
       else null
     end
   where customer.user_id = new.id
     and customer.phone_verified_at is distinct from case
       when customer.phone_number = new.phone then next_verified_at
       else null
     end;

  return new;
end;
$$;

revoke all on function public.refresh_customer_phone_verification()
  from public, anon, authenticated;

create trigger auth_user_refresh_customer_phone_verification
  after update of phone, phone_confirmed_at
  on auth.users
  for each row execute function public.refresh_customer_phone_verification();
