create function public.reject_payment_adjustment_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Payment adjustment history is immutable.'
    using errcode = '55000';
end;
$$;

create trigger payment_adjustments_immutable
before update or delete on public.payment_adjustments
for each row execute function public.reject_payment_adjustment_change();

revoke all on function public.reject_payment_adjustment_change() from public, anon, authenticated;
