-- Give a tester access to the CHP question bank (the bank checks the subscriptions table, not TESTER_EMAILS).
-- 1. The tester first creates an account on the site with their email address.
-- 2. Replace tester@example.com below with that email, paste into Supabase > SQL Editor > New query, and Run.
insert into public.subscriptions (user_id, status, current_period_end, updated_at)
select id, 'active', now() + interval '60 days', now() from auth.users where lower(email) = lower('tester@example.com')
on conflict (user_id) do update set status = 'active', current_period_end = now() + interval '60 days', updated_at = now();

-- To end the tester's access early, run:
-- update public.subscriptions set status = 'none' where user_id = (select id from auth.users where lower(email) = lower('tester@example.com'));
