-- Aegis CHP Part I study app: database schema
-- Paste this whole file into Supabase > SQL Editor > New query, then Run.

-- 1. Subscriptions (written only by the Stripe webhook, using the service key)
create table if not exists public.subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  stripe_customer_id text unique,
  stripe_subscription_id text,
  status text not null default 'none',
  current_period_end timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.subscriptions enable row level security;
drop policy if exists "read own subscription" on public.subscriptions;
create policy "read own subscription" on public.subscriptions
  for select using (auth.uid() = user_id);

-- 2. Is the signed-in user a paying subscriber?
create or replace function public.is_subscriber()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.subscriptions s
    where s.user_id = auth.uid()
      and s.status in ('active','trialing')
      and (s.current_period_end is null or s.current_period_end > now() - interval '2 days')
  );
$$;

-- 3. Questions (readable only by subscribers)
create table if not exists public.questions (
  id text primary key,
  exam int not null,
  seq int not null,
  code text not null,
  topic text not null,
  diff text not null,
  type text not null,
  q text not null,
  o jsonb not null,
  a int not null,
  ex text not null,
  why jsonb not null,
  ref jsonb not null,
  vizp jsonb
);
create index if not exists questions_exam_seq on public.questions(exam, seq);
alter table public.questions enable row level security;
drop policy if exists "subscribers read questions" on public.questions;
create policy "subscribers read questions" on public.questions
  for select using (public.is_subscriber());

-- 4. Answers a user has given (their own progress)
create table if not exists public.attempts (
  id bigserial primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  question_id text not null references public.questions(id) on delete cascade,
  exam int not null,
  mode text not null check (mode in ('practice','exam')),
  choice int not null,
  correct boolean not null,
  created_at timestamptz not null default now()
);
create index if not exists attempts_user_exam on public.attempts(user_id, exam);
alter table public.attempts enable row level security;
drop policy if exists "own attempts read" on public.attempts;
create policy "own attempts read" on public.attempts for select using (auth.uid() = user_id);
drop policy if exists "own attempts insert" on public.attempts;
create policy "own attempts insert" on public.attempts for insert
  with check (auth.uid() = user_id and public.is_subscriber());
drop policy if exists "own attempts delete" on public.attempts;
create policy "own attempts delete" on public.attempts for delete using (auth.uid() = user_id);

-- 5. Exam list with question counts (safe for anyone signed in: no question text)
create or replace view public.exam_summary with (security_invoker = false) as
  select exam, count(*)::int as n from public.questions group by exam order by exam;
grant select on public.exam_summary to authenticated;

-- 6. One-time purchase details (added for the $199 model)
alter table public.subscriptions add column if not exists stripe_payment_intent_id text;
alter table public.subscriptions add column if not exists amount_paid int;

-- 7. Table permissions. Newer Supabase projects do not grant these automatically.
grant usage on schema public to anon, authenticated, service_role;
grant all on public.subscriptions, public.questions, public.attempts to service_role;
grant usage, select on all sequences in schema public to service_role, authenticated;
grant select on public.subscriptions, public.questions to authenticated;
grant select, insert, delete on public.attempts to authenticated;
grant execute on function public.is_subscriber() to authenticated;

-- 8. Training course purchases and completions (written only by the server, using the service key)
create table if not exists public.course_purchases (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id text not null,
  stripe_session_id text unique,
  stripe_payment_intent_id text,
  amount_paid int,
  status text not null default 'active',
  access_until timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists course_purchases_user on public.course_purchases(user_id, course_id);
alter table public.course_purchases enable row level security;
create table if not exists public.course_completions (
  id bigserial primary key,
  user_id uuid references auth.users(id) on delete set null,
  course_id text not null,
  version text,
  certificate_id text unique not null,
  full_name text not null,
  email text not null,
  employer text,
  hazmat_function text,
  track text,
  score int,
  total int,
  completed_at timestamptz not null default now()
);
alter table public.course_completions enable row level security;
grant all on public.course_purchases, public.course_completions to service_role;
grant usage, select on all sequences in schema public to service_role;

-- 9. Course progress per learner (written only by the server)
create table if not exists public.course_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id text not null,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, course_id)
);
alter table public.course_progress enable row level security;
grant all on public.course_progress to service_role;

-- 10. Group seats: one code per seat bought; a learner redeems a code for access (written only by the server)
create table if not exists public.course_seats (
  code text primary key,
  course_id text not null,
  buyer_id uuid references auth.users(id) on delete set null,
  buyer_email text,
  stripe_session_id text not null,
  stripe_payment_intent_id text,
  status text not null default 'open',
  redeemed_by uuid references auth.users(id) on delete set null,
  redeemed_email text,
  redeemed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists course_seats_buyer on public.course_seats(buyer_id);
create index if not exists course_seats_session on public.course_seats(stripe_session_id);
alter table public.course_seats enable row level security;
grant all on public.course_seats to service_role;

-- 9. Flagged questions (each learner's own, follows them across devices)
create table if not exists public.flags (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  question_id text not null references public.questions(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, question_id)
);
alter table public.flags enable row level security;
drop policy if exists "own flags read" on public.flags;
create policy "own flags read" on public.flags for select using (auth.uid() = user_id);
drop policy if exists "own flags insert" on public.flags;
create policy "own flags insert" on public.flags for insert with check (auth.uid() = user_id and public.is_subscriber());
drop policy if exists "own flags delete" on public.flags;
create policy "own flags delete" on public.flags for delete using (auth.uid() = user_id);
grant select, insert, delete on public.flags to authenticated;
grant all on public.flags to service_role;

-- 10. Owner review of each question: question, answer and reference checked (service key only)
create table if not exists public.question_vetting (
  question_id text primary key references public.questions(id) on delete cascade,
  q_ok boolean not null default false,
  a_ok boolean not null default false,
  ref_ok boolean not null default false,
  note text,
  updated_at timestamptz not null default now(),
  updated_by text
);
alter table public.question_vetting enable row level security;
grant all on public.question_vetting to service_role;

-- 11. Learner problem reports and 12. topic concept notes: see supabase/chp-bank-update-2.sql

-- 14. Facility licenses (unlimited staff at one facility for 12 months) and who has redeemed each one.
-- See supabase/facility-license.sql for the statements; written only by the server.
