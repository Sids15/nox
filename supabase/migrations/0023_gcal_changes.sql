-- Nox 0023: a history of what Google Calendar sync changed. Two-way sync settles a clash by the
-- later change winning (gcal/map.ts); this table keeps what each step replaced, so a task edited or
-- un-timed from Google (or an event Nox changed or removed) can be seen and put back. Each person
-- reads only their own rows; only the sync function (service key) writes. Rows older than 30 days
-- are removed by the sync itself, and all of them go with the account. Safe to re-run.
create table if not exists public.gcal_changes (
  id        bigint generated always as identity primary key,
  user_id   uuid not null references public.users(id) on delete cascade,
  task_id   uuid not null,
  event_id  text,
  op        text not null check (op in ('create-event', 'update-event', 'delete-event', 'update-task', 'untime-task')),
  before    jsonb,
  after     jsonb,
  at        timestamptz not null default now()
);
create index if not exists gcal_changes_user_at_idx on public.gcal_changes (user_id, at desc);

alter table public.gcal_changes enable row level security;
revoke all on public.gcal_changes from anon, authenticated;
grant select on public.gcal_changes to authenticated;
drop policy if exists gcal_changes_owner_read on public.gcal_changes;
create policy gcal_changes_owner_read on public.gcal_changes for select using (auth.uid() = user_id);
