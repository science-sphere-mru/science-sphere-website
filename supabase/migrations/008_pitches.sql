-- Science Sphere: database setup, part 8 (pitches).
-- Supabase → SQL Editor → New query → paste all of this → Run.
-- Safe to run again. (Supabase may warn that it is "destructive": it only
-- replaces the rules below with new versions.)
--
-- Who can do what:
--   * Visitors: nothing directly. The website's server (with the secret key)
--     saves each pitch after checking it, and makes one-time upload links for
--     its files.
--   * Owners: see every pitch and its files, and remove them.
--   * Team members editing their own card: nothing here.

-- ---------------------------------------------------------------------------
-- 1. The pitches
-- ---------------------------------------------------------------------------
create table if not exists public.pitches (
  id               uuid primary key,
  created_at       timestamptz not null default now(),
  name             text not null check (length(name) between 1 and 120),
  email            text not null check (length(email) between 3 and 200),
  program          text not null check (length(program) <= 160),
  year             text not null check (length(year) <= 40),
  story_type       text not null check (length(story_type) <= 40),
  story_type_other text not null default '' check (length(story_type_other) <= 160),
  subject          text not null check (length(subject) <= 40),
  subject_other    text not null default '' check (length(subject_other) <= 160),
  formats          text[] not null default '{}',
  angle            text not null check (length(angle) <= 3000),
  why              text not null check (length(why) <= 3000),
  files            jsonb not null default '[]' check (jsonb_typeof(files) = 'array' and jsonb_array_length(files) <= 5),  -- [{name, path, size}]
  emailed          boolean not null default false,   -- false if the email to the magazine inbox didn't go
  sender_hash      text not null default ''          -- a scrambled internet address, only to count pitches an hour
);
create index if not exists pitches_recent on public.pitches (created_at desc);
create index if not exists pitches_sender on public.pitches (sender_hash, created_at);

alter table public.pitches enable row level security;
drop policy if exists "pitches: owners see" on public.pitches;
drop policy if exists "pitches: owners remove" on public.pitches;
create policy "pitches: owners see" on public.pitches for select to authenticated using (public.is_admin());
create policy "pitches: owners remove" on public.pitches for delete to authenticated using (public.is_admin());

grant select, delete on public.pitches to authenticated;
grant select, insert, update on public.pitches to service_role;

-- ---------------------------------------------------------------------------
-- 2. Files sent with pitches (private; up to 50MB each)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pitch-files', 'pitch-files', false, 52428800,
        array['application/pdf', 'application/msword',
              'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
              'application/vnd.openxmlformats-officedocument.presentationml.presentation',
              'application/vnd.oasis.opendocument.text', 'application/rtf', 'text/rtf', 'text/plain',
              'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif',
              'audio/mpeg', 'audio/mp4', 'audio/x-m4a', 'audio/wav', 'audio/x-wav', 'audio/aac',
              'video/mp4', 'video/quicktime', 'video/webm'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "pitch files: owners see" on storage.objects;
drop policy if exists "pitch files: owners remove" on storage.objects;
create policy "pitch files: owners see" on storage.objects for select to authenticated using (bucket_id = 'pitch-files' and public.is_admin());
create policy "pitch files: owners remove" on storage.objects for delete to authenticated using (bucket_id = 'pitch-files' and public.is_admin());
