-- Nox 0028: task reminders come from the server too.
--
-- A phone only scheduled a task's reminder after Nox opened on it and loaded the task, so one set on
-- the website or the Mac never rang on the phone. The server now sends each reminder at its time to
-- every device that wants task reminders (the push function, every minute, below).
--
-- Each device says what it wants: `tasks` (task reminders) and `summaries` (the morning count,
-- overdue nudge and space deadlines). Phones sign up for task reminders by themselves; summaries
-- stay with the "Reminders when Nox is closed" switch. Browsers that turned the switch on get both.

alter table public.push_devices add column if not exists tasks boolean not null default true;
alter table public.push_devices add column if not exists summaries boolean not null default true;

-- Which reminders went out to whom, so a re-run never sends one twice.
create table if not exists public.task_reminder_log (
  task_id  uuid not null references public.tasks(id) on delete cascade,
  user_id  uuid not null references public.users(id) on delete cascade,
  at       timestamptz not null,
  sent_at  timestamptz not null default now(),
  primary key (task_id, user_id, at)
);
alter table public.task_reminder_log enable row level security;
create index if not exists task_reminder_log_sent_idx on public.task_reminder_log (sent_at);

-- Reminders due in (p_from, p_to], one row per person to tell: the task's owner, and whoever it's
-- assigned to in a shared space. Only people with a device that wants them. Server only.
-- shortcut: scans open tasks with reminders on every run; fine for thousands of tasks, add an index
-- on a "next reminder" column when it grows past that.
create or replace function public.due_task_reminders(p_from timestamptz, p_to timestamptz)
returns table (task_id uuid, user_id uuid, title text, due_time time, at timestamptz)
language sql stable security definer set search_path = '' as $$
  select distinct t.id, who.id, t.title, t.due_time, r.at
    from public.tasks t
   cross join lateral unnest(t.reminder_times) as r(at)
   cross join lateral unnest(array[t.user_id, t.assignee_id]) as who(id)
   where not t.deleted and t.status <> 'complete'
     and cardinality(t.reminder_times) > 0
     and r.at > p_from and r.at <= p_to
     and who.id is not null
     and exists (select 1 from public.push_devices d where d.user_id = who.id and d.tasks);
$$;
revoke execute on function public.due_task_reminders(timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.due_task_reminders(timestamptz, timestamptz) to service_role;

-- A phone registers for the person signed in on it now. If it was still registered to someone
-- else (a sign-out that never reached the server), that registration goes: otherwise the earlier
-- account's reminders, with their task names, would keep arriving here.
create or replace function public.register_push_device(p_kind text, p_token text, p_keys jsonb, p_tz text, p_tasks boolean, p_summaries boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  delete from public.push_devices where token = p_token and user_id <> auth.uid();
  insert into public.push_devices (user_id, kind, token, keys, tz, tasks, summaries)
  values (auth.uid(), p_kind, p_token, p_keys, left(coalesce(p_tz, 'UTC'), 64), p_tasks, p_summaries)
  on conflict (token) do update
    set kind = excluded.kind, keys = excluded.keys, tz = excluded.tz, tasks = excluded.tasks, summaries = excluded.summaries;
end $$;
revoke execute on function public.register_push_device(text, text, jsonb, text, boolean, boolean) from public, anon;
grant execute on function public.register_push_device(text, text, jsonb, text, boolean, boolean) to authenticated;

-- Every minute, the push function sends due task reminders. Reuses the hourly job's address and
-- secret, so no secret is written here; on a database without that job, nothing is scheduled.
do $$
declare
  cmd text := (select command from cron.job where jobname = 'nox-push-hourly');
begin
  if cmd is not null and position('''{}''::jsonb' in cmd) > 0 then
    perform cron.unschedule('nox-push-tasks') where exists (select 1 from cron.job where jobname = 'nox-push-tasks');
    perform cron.schedule('nox-push-tasks', '* * * * *', replace(cmd, '''{}''::jsonb', '''{"tasks": true}''::jsonb'));
  else
    raise notice 'nox-push-hourly not found: schedule nox-push-tasks by hand (see push_schedule.sql.example)';
  end if;
end $$;
