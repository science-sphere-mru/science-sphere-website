-- Science Sphere: database setup, part 4 (saving office hours in one go).
-- Supabase → SQL Editor → New query → paste all of this → Run.
-- Safe to run again.
--
-- The dashboard saves the whole week at once: the room, the pause, and every
-- time slot. Doing it in one step means a half-finished save can never leave
-- the timetable empty. It runs with the signed-in person's own rights, so the
-- usual rules apply: only owners can do it.

create or replace function public.save_office_hours(p_room text, p_paused_until date, p_slots jsonb)
returns void
language plpgsql security invoker set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only owners can change office hours';
  end if;
  if jsonb_typeof(p_slots) <> 'array' or jsonb_array_length(p_slots) > 60 then
    raise exception 'Office hours must be a list of up to 60 times';
  end if;

  update public.office_settings set room = p_room, paused_until = p_paused_until where id;
  delete from public.office_hours where true;
  insert into public.office_hours (day, start_minute, end_minute)
  select (s ->> 'day')::smallint, (s ->> 'start')::smallint, (s ->> 'end')::smallint
  from jsonb_array_elements(p_slots) as s;
end;
$$;

revoke execute on function public.save_office_hours(text, date, jsonb) from public, anon;
grant execute on function public.save_office_hours(text, date, jsonb) to authenticated;
