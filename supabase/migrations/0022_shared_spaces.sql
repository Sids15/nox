-- Nox 0022: shared spaces. Apply after 0001–0021. Safe to re-run.
--
-- A space's owner can invite people by link, as editors (add and change things) or viewers (read
-- only). What's shared is exactly what's in the space — its tasks, notes, ideas and links. Nothing
-- outside a shared space becomes visible to anyone.
--
--   space_members   who else is in a space, and as what. The owner is spaces.user_id (not a row here).
--   space_invites   invite links: a token made by the database, a role, revocable.
--   tasks.assignee_id   who a shared task is for; it shows on that person's Tasks page.
--
-- Rows keep user_id = the person who made them. Access to someone else's row comes only from the
-- space it's in: members can read it, the owner and editors can change it. Triggers stop anyone
-- taking over a row (changing its user_id) or moving a teammate's row out of the space.

-- ── Tables ───────────────────────────────────────────────────────────────────────────────────────
create table if not exists public.space_members (
  space_id    uuid not null references public.spaces(id) on delete cascade,
  user_id     uuid not null references public.users(id) on delete cascade,
  role        text not null check (role in ('editor', 'viewer')),
  invited_by  uuid references public.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  primary key (space_id, user_id)
);
create index if not exists space_members_user_idx on public.space_members (user_id);

create table if not exists public.space_invites (
  id          uuid primary key default gen_random_uuid(),
  space_id    uuid not null references public.spaces(id) on delete cascade,
  -- 64 hex characters (two random UUIDs, ~244 bits); made by the database, never by the client.
  token       text not null unique,
  role        text not null check (role in ('editor', 'viewer')),
  created_by  uuid not null references public.users(id) on delete cascade,
  revoked     boolean not null default false,
  created_at  timestamptz not null default now(),
  constraint space_invites_token_format check (token ~ '^[0-9a-f]{64}$')
);
create index if not exists space_invites_space_idx on public.space_invites (space_id) where not revoked;

alter table public.tasks add column if not exists assignee_id uuid references public.users(id) on delete set null;
create index if not exists tasks_assignee_idx on public.tasks (assignee_id) where assignee_id is not null;

-- ── Who may do what (security definer: they read past RLS, so policies can call them safely) ─────
create or replace function public.is_space_member(p_space uuid, p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select p_space is not null and p_user is not null and (
    exists (select 1 from public.spaces s where s.id = p_space and s.user_id = p_user and not s.deleted)
    or exists (select 1 from public.space_members m join public.spaces s on s.id = m.space_id
               where m.space_id = p_space and m.user_id = p_user and not s.deleted)
  );
$$;

create or replace function public.can_edit_space(p_space uuid, p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select p_space is not null and p_user is not null and (
    exists (select 1 from public.spaces s where s.id = p_space and s.user_id = p_user and not s.deleted)
    or exists (select 1 from public.space_members m join public.spaces s on s.id = m.space_id
               where m.space_id = p_space and m.user_id = p_user and m.role = 'editor' and not s.deleted)
  );
$$;

create or replace function public.owns_space(p_space uuid, p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.spaces s where s.id = p_space and s.user_id = p_user and not s.deleted);
$$;

revoke all on function public.is_space_member(uuid, uuid) from public;
revoke all on function public.can_edit_space(uuid, uuid) from public;
revoke all on function public.owns_space(uuid, uuid) from public;
grant execute on function public.is_space_member(uuid, uuid) to authenticated;
grant execute on function public.can_edit_space(uuid, uuid) to authenticated;
grant execute on function public.owns_space(uuid, uuid) to authenticated;

-- ── Row Level Security ───────────────────────────────────────────────────────────────────────────
alter table public.space_members enable row level security;
alter table public.space_invites enable row level security;

-- Members: everyone in a space sees who's in it; the owner changes roles and removes people;
-- anyone may remove themselves (leave). Joining happens only through accept_space_invite().
drop policy if exists space_members_read on public.space_members;
create policy space_members_read on public.space_members for select using (public.is_space_member(space_id, auth.uid()));
drop policy if exists space_members_owner_update on public.space_members;
create policy space_members_owner_update on public.space_members for update
  using (public.owns_space(space_id, auth.uid())) with check (public.owns_space(space_id, auth.uid()));
drop policy if exists space_members_remove on public.space_members;
create policy space_members_remove on public.space_members for delete
  using (public.owns_space(space_id, auth.uid()) or user_id = auth.uid());

-- Invites: only the space's owner sees, makes and revokes them.
drop policy if exists space_invites_owner on public.space_invites;
create policy space_invites_owner on public.space_invites for all
  using (public.owns_space(space_id, auth.uid()))
  with check (public.owns_space(space_id, auth.uid()) and created_by = auth.uid());

-- Spaces: members can see a space they're in (changing it stays with the owner policy from 0012).
drop policy if exists spaces_member_read on public.spaces;
create policy spaces_member_read on public.spaces for select using (public.is_space_member(id, auth.uid()));

-- The space's things: members read; owner and editors add and change. These sit beside each table's
-- existing owner policy, which still covers everything a person makes outside shared spaces.
do $$
declare t text;
begin
  foreach t in array array['tasks', 'notes', 'ideas', 'resources'] loop
    execute format('drop policy if exists %I_space_read on public.%I', t, t);
    execute format('create policy %I_space_read on public.%I for select using (space_id is not null and public.is_space_member(space_id, auth.uid()))', t, t);
    execute format('drop policy if exists %I_space_insert on public.%I', t, t);
    execute format('create policy %I_space_insert on public.%I for insert with check (user_id = auth.uid() and space_id is not null and public.can_edit_space(space_id, auth.uid()))', t, t);
    execute format('drop policy if exists %I_space_update on public.%I', t, t);
    execute format('create policy %I_space_update on public.%I for update using (space_id is not null and public.can_edit_space(space_id, auth.uid())) with check (space_id is not null and public.can_edit_space(space_id, auth.uid()))', t, t);
  end loop;
end $$;

-- Access follows the space: an assigned task shows on the assignee's Tasks page only while they're a member.

-- ── Guards on writes ─────────────────────────────────────────────────────────────────────────────
-- One per table, as in 0011/0012 (a trigger function naming a column its table lacks fails).
-- Now: a row may sit in any space its maker can edit (theirs, or one they're an editor of); nobody
-- can change who made a row; and only the maker can move their row out of its space.
create or replace function public.guard_row_ownership()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    if new.user_id is distinct from old.user_id then
      raise exception 'a row''s owner cannot be changed' using errcode = '42501';
    end if;
    if new.space_id is distinct from old.space_id and auth.uid() is distinct from old.user_id then
      raise exception 'only its maker can move this out of its space' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

create or replace function public.notes_same_owner()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.folder_id is not null
     and not exists (select 1 from public.folders f where f.id = new.folder_id and f.user_id = new.user_id) then
    raise exception 'folder belongs to another account' using errcode = '42501';
  end if;
  if new.space_id is not null and not public.can_edit_space(new.space_id, new.user_id) then
    raise exception 'space belongs to another account' using errcode = '42501';
  end if;
  return new;
end $$;

create or replace function public.tasks_same_owner()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.origin_task_id is not null
     and not exists (select 1 from public.tasks t where t.id = new.origin_task_id
                     and (t.user_id = new.user_id or (t.space_id is not null and t.space_id = new.space_id))) then
    raise exception 'origin task belongs to another account' using errcode = '42501';
  end if;
  if new.space_id is not null and not public.can_edit_space(new.space_id, new.user_id) then
    raise exception 'space belongs to another account' using errcode = '42501';
  end if;
  -- A task is assigned only to someone who can work on it: its space's owner or an editor.
  if new.assignee_id is not null and new.assignee_id is distinct from new.user_id
     and (new.space_id is null or not public.can_edit_space(new.space_id, new.assignee_id)) then
    raise exception 'assign tasks only to people who can edit this space' using errcode = '42501';
  end if;
  return new;
end $$;

create or replace function public.ideas_same_owner()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.space_id is not null and not public.can_edit_space(new.space_id, new.user_id) then
    raise exception 'space belongs to another account' using errcode = '42501';
  end if;
  return new;
end $$;

create or replace function public.resources_same_owner()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.space_id is not null and not public.can_edit_space(new.space_id, new.user_id) then
    raise exception 'space belongs to another account' using errcode = '42501';
  end if;
  return new;
end $$;

-- Focus time on a shared task counts for whoever focused, if they're in that task's space.
create or replace function public.focus_sessions_same_owner()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.task_id is not null
     and not exists (select 1 from public.tasks t where t.id = new.task_id
                     and (t.user_id = new.user_id or (t.space_id is not null and public.is_space_member(t.space_id, new.user_id)))) then
    raise exception 'task belongs to another account' using errcode = '42501';
  end if;
  if new.space_id is not null and not public.is_space_member(new.space_id, new.user_id) then
    raise exception 'space belongs to another account' using errcode = '42501';
  end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['tasks', 'notes', 'ideas', 'resources'] loop
    execute format('drop trigger if exists guard_row_ownership on public.%I', t);
    execute format('create trigger guard_row_ownership before update on public.%I for each row execute function public.guard_row_ownership()', t);
  end loop;
end $$;

-- Invite tokens are made here, never chosen by the client, and can't be changed (only revoked).
create or replace function public.space_invites_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.token := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  elsif new.token is distinct from old.token or new.space_id is distinct from old.space_id or new.role is distinct from old.role then
    raise exception 'an invite can only be revoked, not changed' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists space_invites_guard on public.space_invites;
create trigger space_invites_guard before insert or update on public.space_invites
  for each row execute function public.space_invites_guard();

-- ── Joining, and seeing who's in a space ─────────────────────────────────────────────────────────
-- What an invite is for, before accepting: the space's name and who's inviting. Token-gated.
create or replace function public.peek_space_invite(p_token text)
returns table (space_name text, space_icon text, invited_by text, role text)
language sql stable security definer set search_path = public as $$
  select s.name, s.icon, coalesce(u.display_name, split_part(u.email, '@', 1)), i.role
  from public.space_invites i
  join public.spaces s on s.id = i.space_id and not s.deleted
  left join public.users u on u.id = i.created_by
  where p_token ~ '^[0-9a-f]{64}$' and i.token = p_token and not i.revoked;
$$;

-- Join a space with an invite link. Returns the space's id, or raises when the link doesn't work.
create or replace function public.accept_space_invite(p_token text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  inv public.space_invites;
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'sign in first' using errcode = '42501';
  end if;
  select i.* into inv from public.space_invites i join public.spaces s on s.id = i.space_id and not s.deleted
   where p_token ~ '^[0-9a-f]{64}$' and i.token = p_token and not i.revoked;
  if not found then
    raise exception 'this invite link doesn''t work any more' using errcode = 'P0002';
  end if;
  -- The owner is already in; an existing member keeps their role.
  if not public.owns_space(inv.space_id, me) then
    insert into public.space_members (space_id, user_id, role, invited_by)
    values (inv.space_id, me, inv.role, inv.created_by)
    on conflict (space_id, user_id) do nothing;
  end if;
  return inv.space_id;
end $$;

-- Everyone in a space, for its members: names, emails and roles (the owner first).
create or replace function public.space_people(p_space uuid)
returns table (user_id uuid, display_name text, email text, role text)
language sql stable security definer set search_path = public as $$
  select u.id, u.display_name, u.email, 'owner'::text
    from public.spaces s join public.users u on u.id = s.user_id
   where s.id = p_space and public.is_space_member(p_space, auth.uid())
  union all
  select u.id, u.display_name, u.email, m.role
    from public.space_members m join public.users u on u.id = m.user_id
   where m.space_id = p_space and public.is_space_member(p_space, auth.uid());
$$;

revoke all on function public.peek_space_invite(text) from public;
revoke all on function public.accept_space_invite(text) from public;
revoke all on function public.space_people(uuid) from public;
-- Anyone holding the link may see what it's for (signed out too): the token is the secret.
grant execute on function public.peek_space_invite(text) to anon, authenticated;
grant execute on function public.accept_space_invite(text) to authenticated;
grant execute on function public.space_people(uuid) to authenticated;

-- ── Realtime: membership changes reach the app live ──────────────────────────────────────────────
alter table public.space_members replica identity full;
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'space_members') then
    alter publication supabase_realtime add table public.space_members;
  end if;
end $$;
