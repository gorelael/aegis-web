-- CHP question bank update 2 (December 2026). Paste into Supabase > SQL Editor > New query, then Run.
-- Adds learner problem reports and topic concept notes. Safe to run more than once.
-- Supabase may warn about "destructive operations": the only drop lines remove old copies of these
-- same permission rules before recreating them. No data is deleted.

create table if not exists public.question_reports (
  id bigserial primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  question_id text not null references public.questions(id) on delete cascade,
  message text not null check (char_length(message) between 3 and 2000),
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists question_reports_q on public.question_reports(question_id);
alter table public.question_reports enable row level security;
drop policy if exists "own reports read" on public.question_reports;
create policy "own reports read" on public.question_reports for select using (auth.uid() = user_id);
drop policy if exists "own reports insert" on public.question_reports;
create policy "own reports insert" on public.question_reports for insert with check (auth.uid() = user_id and public.is_subscriber());
grant select, insert on public.question_reports to authenticated;
grant usage, select on sequence public.question_reports_id_seq to authenticated;
grant all on public.question_reports to service_role;
grant usage, select on sequence public.question_reports_id_seq to service_role;

create table if not exists public.topic_notes (
  topic text primary key,
  body text not null,
  refs jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.topic_notes enable row level security;
drop policy if exists "subscribers read notes" on public.topic_notes;
create policy "subscribers read notes" on public.topic_notes for select using (public.is_subscriber());
grant select on public.topic_notes to authenticated;
grant all on public.topic_notes to service_role;
