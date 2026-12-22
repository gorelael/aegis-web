-- Nuclear medicine technologist (NMT) question bank: tables and access rules (December 2026).
-- Paste into Supabase > SQL Editor > New query, then Run. Safe to run more than once.
-- The questions themselves are loaded separately (kept out of this repository).
-- Supabase may warn about "destructive operations": the only drop lines remove old copies of these
-- same access rules before recreating them. No data is deleted.

-- 1. Who may use the NMT bank: anyone with an active, unexpired purchase of course "nmt-bank",
--    plus owner and tester accounts listed in bank_staff (by sign-in email).
create table if not exists public.bank_staff (
  email text primary key,
  note text
);
alter table public.bank_staff enable row level security;
grant all on public.bank_staff to service_role;

create or replace function public.has_nmt_access()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.course_purchases p
    where p.user_id = auth.uid() and p.course_id = 'nmt-bank' and p.status = 'active'
      and (p.access_until is null or p.access_until > now())
  ) or exists (
    select 1 from public.bank_staff s join auth.users u on lower(u.email) = lower(s.email)
    where u.id = auth.uid()
  );
$$;
grant execute on function public.has_nmt_access() to authenticated;

-- Shown in the app as "Access through ..." (null for owner and tester accounts).
create or replace function public.nmt_access_until()
returns timestamptz language sql stable security definer set search_path = public as $$
  select max(p.access_until) from public.course_purchases p
  where p.user_id = auth.uid() and p.course_id = 'nmt-bank' and p.status = 'active';
$$;
grant execute on function public.nmt_access_until() to authenticated;

-- 2. Questions (same columns as the CHP questions table), readable only with access
create table if not exists public.nm_questions (like public.questions including all);
alter table public.nm_questions enable row level security;
drop policy if exists "nmt read questions" on public.nm_questions;
create policy "nmt read questions" on public.nm_questions for select using (public.has_nmt_access());
grant select on public.nm_questions to authenticated;
grant all on public.nm_questions to service_role;

-- 3. Each learner's answers
create table if not exists public.nm_attempts (
  id bigserial primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  question_id text not null references public.nm_questions(id) on delete cascade,
  exam int not null,
  mode text not null check (mode in ('practice','exam')),
  choice int not null,
  correct boolean not null,
  created_at timestamptz not null default now()
);
create index if not exists nm_attempts_user on public.nm_attempts(user_id, exam);
alter table public.nm_attempts enable row level security;
drop policy if exists "nmt own attempts read" on public.nm_attempts;
create policy "nmt own attempts read" on public.nm_attempts for select using (auth.uid() = user_id);
drop policy if exists "nmt own attempts insert" on public.nm_attempts;
create policy "nmt own attempts insert" on public.nm_attempts for insert with check (auth.uid() = user_id and public.has_nmt_access());
drop policy if exists "nmt own attempts delete" on public.nm_attempts;
create policy "nmt own attempts delete" on public.nm_attempts for delete using (auth.uid() = user_id);
grant select, insert, delete on public.nm_attempts to authenticated;
grant usage, select on sequence public.nm_attempts_id_seq to authenticated, service_role;
grant all on public.nm_attempts to service_role;

-- 4. Flagged questions
create table if not exists public.nm_flags (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  question_id text not null references public.nm_questions(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, question_id)
);
alter table public.nm_flags enable row level security;
drop policy if exists "nmt own flags read" on public.nm_flags;
create policy "nmt own flags read" on public.nm_flags for select using (auth.uid() = user_id);
drop policy if exists "nmt own flags insert" on public.nm_flags;
create policy "nmt own flags insert" on public.nm_flags for insert with check (auth.uid() = user_id and public.has_nmt_access());
drop policy if exists "nmt own flags delete" on public.nm_flags;
create policy "nmt own flags delete" on public.nm_flags for delete using (auth.uid() = user_id);
grant select, insert, delete on public.nm_flags to authenticated;
grant all on public.nm_flags to service_role;

-- 5. Learner problem reports
create table if not exists public.nm_question_reports (
  id bigserial primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  question_id text not null references public.nm_questions(id) on delete cascade,
  message text not null check (char_length(message) between 3 and 2000),
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.nm_question_reports enable row level security;
drop policy if exists "nmt own reports read" on public.nm_question_reports;
create policy "nmt own reports read" on public.nm_question_reports for select using (auth.uid() = user_id);
drop policy if exists "nmt own reports insert" on public.nm_question_reports;
create policy "nmt own reports insert" on public.nm_question_reports for insert with check (auth.uid() = user_id and public.has_nmt_access());
grant select, insert on public.nm_question_reports to authenticated;
grant usage, select on sequence public.nm_question_reports_id_seq to authenticated, service_role;
grant all on public.nm_question_reports to service_role;

-- 6. Topic concept notes (none yet; the app shows them when added)
create table if not exists public.nm_topic_notes (
  topic text primary key,
  body text not null,
  refs jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.nm_topic_notes enable row level security;
drop policy if exists "nmt read notes" on public.nm_topic_notes;
create policy "nmt read notes" on public.nm_topic_notes for select using (public.has_nmt_access());
grant select on public.nm_topic_notes to authenticated;
grant all on public.nm_topic_notes to service_role;

-- 7. Owner account: full access to the NMT bank. Testers are added the same way, in a separate query.
insert into public.bank_staff (email, note) values ('info@aegishealthphysics.com', 'owner')
  on conflict (email) do nothing;
