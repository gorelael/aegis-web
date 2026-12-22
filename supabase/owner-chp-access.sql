-- Owner and tester accounts (bank_staff) always get into the CHP bank, like the NMT bank,
-- instead of depending on a free-access row that can expire.
create or replace function public.is_subscriber()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.subscriptions s
    where s.user_id = auth.uid()
      and s.status in ('active','trialing')
      and (s.current_period_end is null or s.current_period_end > now() - interval '2 days')
  ) or exists (
    select 1 from public.bank_staff b join auth.users u on lower(u.email) = lower(b.email)
    where u.id = auth.uid()
  );
$$;
grant execute on function public.is_subscriber() to authenticated;

-- Check: the owner accounts and any CHP access row they have.
select b.email, u.id is not null as has_account, s.status, s.current_period_end
from public.bank_staff b
left join auth.users u on lower(u.email) = lower(b.email)
left join public.subscriptions s on s.user_id = u.id;
