-- Science Sphere: database setup, part 3 (who may use which table at all).
-- Supabase → SQL Editor → New query → paste all of this → Run.
-- Safe to run again.
--
-- New Supabase projects give the website no access to new tables until it is
-- granted here. The rules in part 1 then decide, row by row, what each person
-- may actually see or change. Three kinds of access:
--   anon          = visitors (the site's public key)
--   authenticated = someone signed in (the rules only let owners do anything)
--   service_role  = the website's server with the secret key (checking the
--                   owners list before sending a sign-in code, counting wrong codes)

grant usage on schema public to anon, authenticated, service_role;

-- Visitors: read the landing card and the office hours. Nothing else.
grant select on public.landing_cards, public.office_hours, public.office_settings to anon;

-- Signed in: what the dashboard needs (the rules limit it to owners).
grant select, insert, update, delete on public.admins, public.landing_cards, public.office_hours to authenticated;
grant select, update on public.office_settings to authenticated;
grant select on public.change_log to authenticated;

-- The website's server.
grant select on public.admins to service_role;
grant select, insert, delete on public.sign_in_attempts to service_role;

-- The helpers the rules use.
grant execute on function public.is_admin(), public.current_admin_email() to anon, authenticated, service_role;
