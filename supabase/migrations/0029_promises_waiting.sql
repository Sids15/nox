-- Nox 0029: "Promise to a friend" and "Waiting on".
--
-- Promise: a task can now be shared as a read-only link (shares.kind = 'task'). The friend sees its
-- title, due day and whether it's done; never its notes. Same rules as 0018: only the task's owner
-- can share it, the token is made here, and removing the row ends the link.
--
-- Waiting on: who a task is stuck on and since when, so Nox can remind you to chase them.
-- Safe to re-run.

alter table public.shares drop constraint if exists shares_kind_check;
alter table public.shares add constraint shares_kind_check check (kind in ('note', 'idea', 'space', 'task'));

create or replace function public.shares_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.token := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  elsif new.token is distinct from old.token or new.target_id is distinct from old.target_id or new.kind is distinct from old.kind then
    raise exception 'a share link cannot be changed, only removed' using errcode = '42501';
  end if;
  if (new.kind = 'note'  and not exists (select 1 from public.notes  n where n.id = new.target_id and n.user_id = new.user_id))
  or (new.kind = 'idea'  and not exists (select 1 from public.ideas  i where i.id = new.target_id and i.user_id = new.user_id))
  or (new.kind = 'space' and not exists (select 1 from public.spaces s where s.id = new.target_id and s.user_id = new.user_id))
  or (new.kind = 'task'  and not exists (select 1 from public.tasks  t where t.id = new.target_id and t.user_id = new.user_id)) then
    raise exception 'that belongs to another account' using errcode = '42501';
  end if;
  return new;
end $$;

alter table public.tasks add column if not exists waiting_on text;
alter table public.tasks add column if not exists waiting_since timestamptz;
alter table public.tasks drop constraint if exists tasks_waiting_on_len;
alter table public.tasks add constraint tasks_waiting_on_len check (waiting_on is null or char_length(waiting_on) between 1 and 80);
