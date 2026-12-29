-- Run once in Supabase: SQL Editor > New query > paste > Run
create table if not exists public.app_users (
  email         text primary key,
  name          text not null,
  password_hash text not null,
  created_at    timestamptz not null default now()
);

-- Only your Flask server (secret key) may access this table.
alter table public.app_users enable row level security;
revoke all on table public.app_users from anon, authenticated;
grant select, insert on table public.app_users to service_role;
