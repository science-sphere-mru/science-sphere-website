-- Science Sphere: database setup, part 9 (trap visits).
-- Supabase → SQL Editor → New query → paste all of this → Run.
-- Safe to run again. (Supabase may warn that it is "destructive": it only
-- replaces the rules below with new versions.)
--
-- Visits to trap pages (addresses like /wp-admin that only scanners try), and
-- dashboard visits from outside Canada. The website's server records them;
-- owners can see them. Each visit is kept for 30 days.

create table if not exists public.trap_visits (
  id        bigserial primary key,
  at        timestamptz not null default now(),
  trap      text not null check (length(trap) <= 60),     -- which trap, from a fixed list (never what the visitor typed)
  country   text not null default '' check (length(country) <= 16),
  ip        text not null default '' check (length(ip) <= 64),
  reported  boolean not null default false              -- included in a summary email yet?
);
create index if not exists trap_visits_at on public.trap_visits (at desc);
create index if not exists trap_visits_unreported on public.trap_visits (id) where not reported;

alter table public.trap_visits enable row level security;
drop policy if exists "trap visits: owners see" on public.trap_visits;
create policy "trap visits: owners see" on public.trap_visits for select to authenticated using (public.is_admin());

grant select on public.trap_visits to authenticated;
grant select, insert, update, delete on public.trap_visits to service_role;
grant usage on sequence public.trap_visits_id_seq to service_role;
