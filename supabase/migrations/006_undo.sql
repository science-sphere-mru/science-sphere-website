-- Science Sphere: database setup, part 6 (undo).
-- Supabase → SQL Editor → New query → paste all of this → Run.
-- Safe to run again. (Supabase may warn that it is "destructive" because the
-- undo can delete or put back rows; running this file only adds the function.)
--
-- Every change is already written in the change log, with the row as it was
-- before. Undo takes one save (everything changed in the same moment by the
-- same person: e.g. a whole week of office hours) and reverses it, newest first.
-- It runs with the signed-in person's own rights, so only owners can use it,
-- and the undo is itself logged (so an undo can be undone).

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
      and table_name in ('landing_cards', 'office_hours', 'office_settings', 'team_members')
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
