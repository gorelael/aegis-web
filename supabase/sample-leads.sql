-- Email sign-ups from the free sample pages (CHP and NMT). Written only by the /api/lead function
-- with the service key; no public read or write. Run once in Supabase > SQL Editor.
create table if not exists public.sample_leads (
  id bigint generated always as identity primary key,
  email text not null,
  bank text not null check (bank in ('chp', 'nmt')),
  answered int,
  correct int,
  consent_text text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unsubscribed_at timestamptz,
  unique (email, bank)
);
alter table public.sample_leads enable row level security;
revoke all on public.sample_leads from anon, authenticated;
grant all on public.sample_leads to service_role;
grant usage, select on sequence public.sample_leads_id_seq to service_role;

-- Check: should return 0 rows and no error.
select count(*) as sample_leads from public.sample_leads;
