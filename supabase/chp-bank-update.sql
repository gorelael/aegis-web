-- CHP question bank update (December 2026). Paste into Supabase > SQL Editor > New query, then Run.
-- Adds flags that follow each learner across devices, and the owner's question review table.
-- Safe to run more than once.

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
