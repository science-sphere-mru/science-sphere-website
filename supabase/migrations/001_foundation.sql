-- Science Sphere: database setup, part 1 (people, landing card, office hours, change log).
--
-- How to use: Supabase → SQL Editor → New query → paste all of this → Run.
-- Run it once. Later parts (issues, pitches) come in their own files.
--
-- Who can do what (the "rules", called row level security):
--   * Everyone (visitors): can READ the live landing card and the office hours. Nothing else.
--   * People on the admins list, signed in: can read and change everything here.
--   * Nobody else can read or change anything, even with the site's public key.
--   * The magazine account on the admins list is protected: it can't be removed.

-- ---------------------------------------------------------------------------
-- 1. The people allowed into the dashboard (all of them are owners)
-- ---------------------------------------------------------------------------
create table public.admins (
  email      text primary key check (email = lower(email) and email like '%_@_%'),
  name       text not null default '',
  protected  boolean not null default false,
  added_at   timestamptz not null default now(),
  added_by   text
);

-- True when whoever is signed in is on the admins list.
-- (It reads the signed-in person's email from their sign-in, which Supabase signs, so it can't be faked.)
create function public.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.admins a
    where a.email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

-- The signed-in person's email, for the change log.
create function public.current_admin_email() returns text
language sql stable set search_path = ''
as $$ select lower(coalesce(auth.jwt() ->> 'email', 'system')); $$;

alter table public.admins enable row level security;
create policy "admins: owners can see the list"  on public.admins for select to authenticated using (public.is_admin());
create policy "admins: owners can add people"     on public.admins for insert to authenticated with check (public.is_admin() and not protected);
create policy "admins: owners can rename people"  on public.admins for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admins: owners can remove people"  on public.admins for delete to authenticated using (public.is_admin() and not protected);

-- Nobody may change who is protected, or someone's email, from the website.
create function public.admins_guard() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.protected is distinct from old.protected or new.email is distinct from old.email then
    raise exception 'That change is not allowed';
  end if;
  return new;
end;
$$;
create trigger admins_guard before update on public.admins for each row execute function public.admins_guard();

-- ---------------------------------------------------------------------------
-- 2. The landing card (the first card on the home page)
-- ---------------------------------------------------------------------------
-- When no live card is showing, the site shows the default "Pitch a story" card.
create table public.landing_cards (
  id            uuid primary key default gen_random_uuid(),
  kind          text not null check (kind in ('pitch_story', 'pitch_meeting', 'event', 'announcement')),
  top_line      text not null default '' check (length(top_line) <= 80),
  title         text not null check (length(title) between 1 and 80),
  starts_at     timestamptz,                       -- the day and start time (the countdown counts to this)
  ends_at       timestamptz,                       -- optional end time, for "12:30pm to 2:00pm"
  location      text not null default '' check (length(location) <= 120),
  blurb         text not null default '' check (length(blurb) <= 300),
  countdown     boolean not null default false,
  button1_label text not null default '' check (length(button1_label) <= 40),
  button1_url   text not null default '' check (button1_url = '' or button1_url ~ '^(https://|/)'),
  button2_label text not null default '' check (length(button2_label) <= 40),
  button2_url   text not null default '' check (button2_url = '' or button2_url ~ '^(https://|/)'),
  show_from     timestamptz not null default now(),
  show_until    timestamptz,                       -- after this, back to the default card
  status        text not null default 'draft' check (status in ('draft', 'live')),
  updated_at    timestamptz not null default now(),
  updated_by    text not null default public.current_admin_email(),
  check (ends_at is null or starts_at is null or ends_at >= starts_at),
  check (show_until is null or show_until > show_from)
);

alter table public.landing_cards enable row level security;
create policy "landing: everyone sees live cards" on public.landing_cards for select to anon, authenticated using (status = 'live' or public.is_admin());
create policy "landing: owners add"    on public.landing_cards for insert to authenticated with check (public.is_admin());
create policy "landing: owners change" on public.landing_cards for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "landing: owners remove" on public.landing_cards for delete to authenticated using (public.is_admin());

-- ---------------------------------------------------------------------------
-- 3. Office hours (as many times per day as needed) and the office itself
-- ---------------------------------------------------------------------------
create table public.office_hours (
  id           uuid primary key default gen_random_uuid(),
  day          smallint not null check (day between 0 and 6),          -- 0 = Sunday, 1 = Monday ... 6 = Saturday
  start_minute smallint not null check (start_minute between 0 and 1439), -- minutes after midnight, Calgary time
  end_minute   smallint not null check (end_minute between 1 and 1440),
  check (end_minute > start_minute)
);

create table public.office_settings (
  id           boolean primary key default true check (id),             -- only ever one row
  room         text not null default 'B231B' check (length(room) between 1 and 40),
  paused_until date                                                   -- office hours hidden until this day (exams, holidays)
);

alter table public.office_hours    enable row level security;
alter table public.office_settings enable row level security;
create policy "hours: everyone reads"  on public.office_hours    for select to anon, authenticated using (true);
create policy "hours: owners add"      on public.office_hours    for insert to authenticated with check (public.is_admin());
create policy "hours: owners change"   on public.office_hours    for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "hours: owners remove"   on public.office_hours    for delete to authenticated using (public.is_admin());
create policy "office: everyone reads" on public.office_settings for select to anon, authenticated using (true);
create policy "office: owners change"  on public.office_settings for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- 4. The change log: every change above is written down automatically,
--    with who made it and what the row looked like before (so it can be undone)
-- ---------------------------------------------------------------------------
create table public.change_log (
  id         bigint generated always as identity primary key,
  at         timestamptz not null default now(),
  who        text not null,
  table_name text not null,
  action     text not null,
  row_id     text,
  before     jsonb,
  after      jsonb
);

alter table public.change_log enable row level security;
create policy "log: owners read" on public.change_log for select to authenticated using (public.is_admin());
-- no insert/update/delete rules: only the automatic recorder below can write, and nobody can edit or erase it

create function public.record_change() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  old_row jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  new_row jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
begin
  insert into public.change_log (who, table_name, action, row_id, before, after)
  values (
    public.current_admin_email(),
    tg_table_name,
    lower(tg_op),
    coalesce(new_row, old_row) ->> (case when tg_table_name = 'admins' then 'email' else 'id' end),
    old_row,
    new_row
  );
  return coalesce(new, old);
end;
$$;

create trigger log_admins          after insert or update or delete on public.admins          for each row execute function public.record_change();
create trigger log_landing_cards   after insert or update or delete on public.landing_cards   for each row execute function public.record_change();
create trigger log_office_hours    after insert or update or delete on public.office_hours    for each row execute function public.record_change();
create trigger log_office_settings after insert or update or delete on public.office_settings for each row execute function public.record_change();

-- Keep "last changed by" honest on landing cards.
create function public.stamp_landing_card() returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  new.updated_by := public.current_admin_email();
  return new;
end;
$$;
create trigger stamp_landing_card before insert or update on public.landing_cards for each row execute function public.stamp_landing_card();

-- The helper functions are only for the rules above, not for calling from outside.
revoke execute on function public.admins_guard(), public.record_change(), public.stamp_landing_card() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5. Starting data: today's office hours, the room, and the magazine account
-- ---------------------------------------------------------------------------
insert into public.office_settings (room) values ('B231B');

insert into public.office_hours (day, start_minute, end_minute) values
  (1, 14 * 60,      16 * 60),       -- Monday 2:00pm to 4:00pm
  (2, 15 * 60,      16 * 60),       -- Tuesday 3:00pm to 4:00pm
  (3, 10 * 60,      13 * 60),       -- Wednesday 10:00am to 1:00pm
  (4, 11 * 60,      16 * 60),       -- Thursday 11:00am to 4:00pm
  (5, 11 * 60 + 30, 13 * 60 + 30);  -- Friday 11:30am to 1:30pm

insert into public.admins (email, name, protected, added_by)
values ('sciencesphere@mtroyal.ca', 'Science Sphere (magazine)', true, 'setup');
