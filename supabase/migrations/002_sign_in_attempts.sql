-- Science Sphere: database setup, part 2 (limits on sign-in tries).
-- Supabase → SQL Editor → New query → paste all of this → Run.
-- Safe to run again: anything already there is left as it is.
--
-- Every wrong sign-in code is written down here. After 5 wrong codes for one
-- email within 15 minutes, the sign-in page stops accepting codes for it.
-- Nobody can read or change this from the site; only the website's server can.

create table if not exists public.sign_in_attempts (
  id    bigint generated always as identity primary key,
  email text not null,
  at    timestamptz not null default now()
);
create index if not exists sign_in_attempts_recent on public.sign_in_attempts (email, at desc);

alter table public.sign_in_attempts enable row level security;
-- no rules on purpose: visitors and signed-in people can't see or touch it

-- Old tries are cleared out automatically after a day.
create or replace function public.clear_old_sign_in_attempts() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.sign_in_attempts where at < now() - interval '1 day';
  return null;
end;
$$;
revoke execute on function public.clear_old_sign_in_attempts() from public, anon, authenticated;
drop trigger if exists clear_old_sign_in_attempts on public.sign_in_attempts;
create trigger clear_old_sign_in_attempts after insert on public.sign_in_attempts
  for each statement execute function public.clear_old_sign_in_attempts();
