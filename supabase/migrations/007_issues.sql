-- Science Sphere: database setup, part 7 (issues).
-- Supabase → SQL Editor → New query → paste all of this → Run.
-- Safe to run again. (Supabase may warn that it is "destructive": it only
-- replaces the rules and the undo function below with new versions.)
--
-- Who can do what:
--   * Visitors: see published issues, and their page images, videos and sounds.
--   * Owners: everything (drafts, uploads, links, publishing).
--   * Team members editing their own card: nothing here.

-- ---------------------------------------------------------------------------
-- 1. The issues
-- ---------------------------------------------------------------------------
create table if not exists public.issues (
  id         text primary key check (id ~ '^[0-9]{1,4}$'),          -- the issue number, used in links: /issues/4
  number     integer not null unique check (number between 1 and 9999),
  season     text not null default '' check (length(season) <= 40),
  colour     text not null default '#e6f9af' check (colour ~ '^#[0-9a-fA-F]{6}$'),   -- the cover's colour
  tab        text not null default '#3e4d0e' check (tab ~ '^#[0-9a-fA-F]{6}$'),      -- its folder tab on the Issues page
  cover_url  text not null default '',
  summary    text not null default '' check (length(summary) <= 1200),
  articles   jsonb not null default '[]' check (jsonb_typeof(articles) = 'array' and jsonb_array_length(articles) <= 3),
  pages      jsonb not null default '[]' check (jsonb_typeof(pages) = 'array' and jsonb_array_length(pages) <= 200),     -- page image addresses, in order
  hotspots   jsonb not null default '[]' check (jsonb_typeof(hotspots) = 'array' and jsonb_array_length(hotspots) <= 2000), -- links, jumps, videos, sounds
  published  boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by text not null default 'setup',
  check (id = number::text)
);

alter table public.issues enable row level security;
drop policy if exists "issues: everyone sees published" on public.issues;
drop policy if exists "issues: owners add" on public.issues;
drop policy if exists "issues: owners change" on public.issues;
drop policy if exists "issues: owners remove" on public.issues;
create policy "issues: everyone sees published" on public.issues for select to anon, authenticated using (published or public.is_admin());
create policy "issues: owners add" on public.issues for insert to authenticated with check (public.is_admin());
create policy "issues: owners change" on public.issues for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "issues: owners remove" on public.issues for delete to authenticated using (public.is_admin());

create or replace function public.stamp_issue() returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  new.updated_by := public.current_admin_email();
  return new;
end;
$$;
drop trigger if exists stamp_issue on public.issues;
create trigger stamp_issue before insert or update on public.issues for each row execute function public.stamp_issue();
drop trigger if exists log_issues on public.issues;
create trigger log_issues after insert or update or delete on public.issues for each row execute function public.record_change();
revoke execute on function public.stamp_issue() from public, anon, authenticated;

grant select on public.issues to anon;
grant select, insert, update, delete on public.issues to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Files: page images, covers, videos and sounds (up to 50MB each)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('issue-files', 'issue-files', true, 52428800,
        array['image/webp', 'image/jpeg', 'image/png', 'video/mp4', 'video/webm', 'audio/mpeg', 'audio/mp4', 'audio/x-m4a', 'audio/wav'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "issue files: owners see" on storage.objects;
drop policy if exists "issue files: owners upload" on storage.objects;
drop policy if exists "issue files: owners replace" on storage.objects;
drop policy if exists "issue files: owners remove" on storage.objects;
create policy "issue files: owners see" on storage.objects for select to authenticated using (bucket_id = 'issue-files' and public.is_admin());
create policy "issue files: owners upload" on storage.objects for insert to authenticated with check (bucket_id = 'issue-files' and public.is_admin());
create policy "issue files: owners replace" on storage.objects for update to authenticated using (bucket_id = 'issue-files' and public.is_admin());
create policy "issue files: owners remove" on storage.objects for delete to authenticated using (bucket_id = 'issue-files' and public.is_admin());

-- ---------------------------------------------------------------------------
-- 3. Undo now covers issues too (same as part 6, with 'issues' added)
-- ---------------------------------------------------------------------------
create or replace function public.undo_change(p_log_id bigint)
returns integer
language plpgsql security invoker set search_path = ''
as $$
declare
  target record;
  e record;
  cols text;
  n integer := 0;
begin
  if not public.is_admin() then
    raise exception 'Only owners can undo changes';
  end if;
  select at, who into target from public.change_log where id = p_log_id;
  if not found then
    raise exception 'That change isn''t in the log';
  end if;

  for e in
    select * from public.change_log
    where at = target.at and who = target.who
      and table_name in ('landing_cards', 'office_hours', 'office_settings', 'team_members', 'issues')
    order by id desc
  loop
    if e.action = 'insert' then
      execute format('delete from public.%I where id::text = $1', e.table_name) using e.row_id;
    elsif e.action = 'delete' then
      execute format('insert into public.%I select * from jsonb_populate_record(null::public.%I, $1)', e.table_name, e.table_name)
        using e.before;
    elsif e.action = 'update' then
      select string_agg(format('%I = r.%I', c.column_name, c.column_name), ', ')
        into cols
        from information_schema.columns c
        where c.table_schema = 'public' and c.table_name = e.table_name and c.column_name <> 'id';
      execute format('update public.%I t set %s from jsonb_populate_record(null::public.%I, $1) r where t.id::text = $2', e.table_name, cols, e.table_name)
        using e.before, e.row_id;
    end if;
    n := n + 1;
  end loop;
  return n;
end;
$$;

revoke execute on function public.undo_change(bigint) from public, anon;
grant execute on function public.undo_change(bigint) to authenticated;
