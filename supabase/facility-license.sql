-- Facility licenses: one code that any number of staff at a facility can redeem for 12 months.
-- Paste into Supabase > SQL Editor > New query, then Run. Safe to run more than once.

create table if not exists public.facility_licenses (
  code text primary key,
  course_id text not null,
  facility_name text not null,
  buyer_id uuid references auth.users(id) on delete set null,
  buyer_email text,
  stripe_session_id text unique not null,
  stripe_payment_intent_id text,
  status text not null default 'active',
  valid_until timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists facility_licenses_buyer on public.facility_licenses(buyer_id);
alter table public.facility_licenses enable row level security;
grant all on public.facility_licenses to service_role;

create table if not exists public.facility_redemptions (
  code text not null references public.facility_licenses(code) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  email text,
  redeemed_at timestamptz not null default now(),
  primary key (code, user_id)
);
alter table public.facility_redemptions enable row level security;
grant all on public.facility_redemptions to service_role;
