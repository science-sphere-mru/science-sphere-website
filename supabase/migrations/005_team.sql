-- Science Sphere: database setup, part 5 (the Team page and editors' own cards).
-- Supabase → SQL Editor → New query → paste all of this → Run.
-- Safe to run again. (Supabase may warn that it is "destructive": it only
-- replaces the rules below with the same rules; no data is removed.)
--
-- Who can do what:
--   * Visitors: see the cards that are switched on (visible).
--   * Owners: everything (add, edit, order, hide, remove, set sign-in emails).
--   * An editor whose email is on their card: sign in, see and change only
--     their own card's words and photo. They can't change their sign-in email,
--     their place in the order, whether they're shown, or their ID numbers.

-- ---------------------------------------------------------------------------
-- 1. The cards
-- ---------------------------------------------------------------------------
create table if not exists public.team_members (
  id             text primary key check (id ~ '^[a-z0-9-]{1,40}$'),        -- used in links, e.g. /team/ids#qanita
  email          text unique check (email is null or (email = lower(email) and email like '%_@_%')),
  name           text not null check (length(name) between 1 and 80),
  role_line      text not null default '' check (length(role_line) <= 80),
  expertise      text[] not null default '{}' check (cardinality(expertise) <= 8),
  degree         text[] not null default '{}' check (cardinality(degree) <= 4),
  bio            jsonb not null default '[]' check (jsonb_typeof(bio) = 'array' and jsonb_array_length(bio) <= 8),
  id_number      text not null check (id_number ~ '^[0-9]{6}$'),
  serial         text not null check (serial ~ '^[A-Z0-9]{13}$'),
  -- photos: the site's own files (/team/...) or this project's team-photos storage
  photo_url      text not null default '' check (photo_url = '' or photo_url like '/team/%' or photo_url ~ '^https://[a-z0-9]+\.supabase\.co/storage/v1/object/public/team-photos/'),
  card_photo_url text not null default '' check (card_photo_url = '' or card_photo_url like '/team/%' or card_photo_url ~ '^https://[a-z0-9]+\.supabase\.co/storage/v1/object/public/team-photos/'),
  face_aspect    real not null default 1.092 check (face_aspect between 0.3 and 3),
  face_scale     real not null default 1 check (face_scale between 0.3 and 1.5),
  position       integer not null default 0,
  visible        boolean not null default false,
  updated_at     timestamptz not null default now(),
  updated_by     text not null default 'setup'
);

-- The card that belongs to whoever is signed in (null if none).
create or replace function public.my_team_member_id() returns text
language sql stable security definer set search_path = ''
as $$
  select t.id from public.team_members t
  where t.email is not null and t.email = lower(coalesce(auth.jwt() ->> 'email', ''));
$$;

alter table public.team_members enable row level security;
drop policy if exists "team: everyone sees shown cards" on public.team_members;
drop policy if exists "team: owners add" on public.team_members;
drop policy if exists "team: owners and the person change" on public.team_members;
drop policy if exists "team: owners remove" on public.team_members;
create policy "team: everyone sees shown cards" on public.team_members for select to anon, authenticated
  using (visible or public.is_admin() or id = public.my_team_member_id());
create policy "team: owners add" on public.team_members for insert to authenticated with check (public.is_admin());
create policy "team: owners and the person change" on public.team_members for update to authenticated
  using (public.is_admin() or id = public.my_team_member_id())
  with check (public.is_admin() or id = public.my_team_member_id());
create policy "team: owners remove" on public.team_members for delete to authenticated using (public.is_admin());

-- An editor changing their own card can't touch the owners-only parts,
-- and their photos must be in their own folder.
create or replace function public.team_member_guard() returns trigger
language plpgsql set search_path = ''
as $$
declare
  own_folder text := 'https://%.supabase.co/storage/v1/object/public/team-photos/' || new.id || '/%';
begin
  new.updated_at := now();
  new.updated_by := public.current_admin_email();
  if new.id is distinct from old.id then
    raise exception 'A card''s id can''t change';
  end if;
  if not public.is_admin() then
    if new.email is distinct from old.email or new.position is distinct from old.position
       or new.visible is distinct from old.visible or new.id_number is distinct from old.id_number
       or new.serial is distinct from old.serial then
      raise exception 'Only owners can change that';
    end if;
    if (new.photo_url is distinct from old.photo_url and new.photo_url not like own_folder)
       or (new.card_photo_url is distinct from old.card_photo_url and new.card_photo_url not like own_folder) then
      raise exception 'Photos must be uploaded to your own card';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists team_member_guard on public.team_members;
create trigger team_member_guard before update on public.team_members for each row execute function public.team_member_guard();

drop trigger if exists log_team_members on public.team_members;
create trigger log_team_members after insert or update or delete on public.team_members for each row execute function public.record_change();

revoke execute on function public.team_member_guard() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Photo storage: anyone can look at the photos (they're on the Team page);
--    owners can upload to any card's folder, an editor only to their own.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('team-photos', 'team-photos', true, 2097152, array['image/webp', 'image/png'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "team photos: owners and the person see" on storage.objects;
drop policy if exists "team photos: owners and the person upload" on storage.objects;
drop policy if exists "team photos: owners and the person replace" on storage.objects;
drop policy if exists "team photos: owners and the person remove" on storage.objects;
create policy "team photos: owners and the person see" on storage.objects for select to authenticated
  using (bucket_id = 'team-photos' and (public.is_admin() or (storage.foldername(name))[1] = public.my_team_member_id()));
create policy "team photos: owners and the person upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'team-photos' and (public.is_admin() or (storage.foldername(name))[1] = public.my_team_member_id()));
create policy "team photos: owners and the person replace" on storage.objects for update to authenticated
  using (bucket_id = 'team-photos' and (public.is_admin() or (storage.foldername(name))[1] = public.my_team_member_id()));
create policy "team photos: owners and the person remove" on storage.objects for delete to authenticated
  using (bucket_id = 'team-photos' and (public.is_admin() or (storage.foldername(name))[1] = public.my_team_member_id()));

-- ---------------------------------------------------------------------------
-- 3. Access
-- ---------------------------------------------------------------------------
grant select on public.team_members to anon;
grant select, insert, update, delete on public.team_members to authenticated;
grant select on public.team_members to service_role;          -- the sign-in page checks editors' emails
grant execute on function public.my_team_member_id() to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 4. The four editors as they are on the site today (only if the table is empty)
-- ---------------------------------------------------------------------------
insert into public.team_members (id, name, role_line, expertise, degree, bio, id_number, serial, photo_url, card_photo_url, face_aspect, face_scale, position, visible)
select * from (values
  ('sarah', 'Sarah Hewitt', 'editor in chief.', array['admin', 'inquiries'], array['Professor of Biology', 'PhD in Neuroscience'],
   '[["CLEARANCE", "Founder, est. 2025"], ["BACKGROUND", "PhD, Neuroscience. Professor of Biology."], ["FIELD STATUS", "Adventure scientist"]]'::jsonb,
   '104729', 'SS7K2Q9XH4M1B', '/team/sarah-bust.webp?v=2026-11-05', '/team/sarah-idcard.webp?v=2026-11-05', 0.898::real, 0.828::real, 1, true),
  ('hadi', 'Hadi Jafri', 'editor. writer. socials.', array['physics', 'geology', 'geography'], array['BSc in Interdisciplinary Science'],
   '[["ASSIGNMENT", "Physics and geography"], ["POST", "Socials. Questions welcome."], ["COLLECTION", "Plant fossils, the oldest 380 million years old"], ["COVER JOB", "TELUS Spark"]]'::jsonb,
   '238516', 'SS4F8R2LW9C3D', '/team/hadi-bust.webp?v=2026-11-05', '/team/hadi-idcard.webp?v=2026-11-05', 0.896::real, 0.96::real, 2, true),
  ('liam', 'Liam Rockliffe', 'editor. writer. designer.', array['chemistry', 'biology', 'environmental sci.'], array['BSc in Chemistry'],
   '[["SPECIALTY", "Analytical biochemistry"], ["SECONDARY", "Communications minor"], ["PRIOR POSTING", "The Reflector"]]'::jsonb,
   '371094', 'SS9P1T6ZV2N8K', '/team/liam-bust.webp?v=2026-11-05', '/team/liam-idcard.webp?v=2026-11-05', 1.081::real, 0.977::real, 3, true),
  ('qanita', 'Qanita Farrukh', 'editor. writer. designer.', array['computing', 'math', 'data sci.'], array['BSc in Computer Science'],
   '[["PRIMARY", "Computer science"], ["COGNATE", "Biology"], ["PRIOR POSTING", "Etherae Magazine"], ["KNOWN FOR", "Building this website"]]'::jsonb,
   '462803', 'SS3H7M5QJ1R6X', '/team/qanita-bust.webp?v=2026-11-05', '/team/qanita-idcard.webp?v=2026-11-05', 1.092::real, 1.0::real, 4, true)
) as seed(id, name, role_line, expertise, degree, bio, id_number, serial, photo_url, card_photo_url, face_aspect, face_scale, position, visible)
where not exists (select 1 from public.team_members);
