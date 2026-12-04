-- Nox 0025: security hardening from the December 2026 review. Apply after 0001–0024. Safe to re-run.
--
--   1. A profile's email always matches the sign-in email: nobody can show teammates a made-up
--      address. Display names are capped; profile settings have a size limit.
--   2. Per-account limits on how much one account can store, so a single account can't fill the
--      database or file storage for everyone.
--   3. Teammates see each other's names; only a space's owner sees members' emails. An invite link
--      shows the inviter's name, never part of their email.
--   4. Helper functions can't be called by signed-out visitors (Supabase grants them to `anon`
--      directly, so "revoke from public" alone never removed it); the old AI counter is dropped.

-- ── 1. Honest profiles ───────────────────────────────────────────────────────────────────────────
create or replace function public.users_guard()
returns trigger language plpgsql security definer set search_path = public, auth as $$
begin
  new.email := (select u.email from auth.users u where u.id = new.id);
  if new.display_name is not null then
    new.display_name := nullif(left(btrim(new.display_name), 80), '');
  end if;
  if coalesce(pg_column_size(new.settings), 0) > 32768 or coalesce(pg_column_size(new.push_prefs), 0) > 4096 then
    raise exception 'profile settings are too large' using errcode = '54000';
  end if;
  return new;
end $$;
drop trigger if exists users_guard on public.users;
create trigger users_guard before insert or update on public.users
  for each row execute function public.users_guard();

-- When someone changes their sign-in email (and confirms it), the profile follows.
create or replace function public.sync_user_email()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.users set email = new.email where id = new.id;
  return new;
end $$;
drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed after update of email on auth.users
  for each row execute function public.sync_user_email();

-- Put back the real email on any profile that was changed before this.
update public.users p set email = u.email from auth.users u where u.id = p.id and p.email is distinct from u.email;

-- ── 2. Per-account limits ────────────────────────────────────────────────────────────────────────
-- Generous for a real person; a wall for a script. Deleted rows count too (they're still stored).
create or replace function public.enforce_row_quota()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  cap integer := tg_argv[0]::integer;
  owner_col text := coalesce(tg_argv[1], 'user_id');
  owner uuid;
  n integer;
begin
  execute format('select ($1).%I', owner_col) into owner using new;
  if owner is null then
    return new;
  end if;
  execute format('select count(*) from public.%I where %I = $1', tg_table_name, owner_col) into n using owner;
  if n >= cap then
    raise exception 'This account has reached its limit of % % — delete some to add more.', cap, replace(tg_table_name, '_', ' ')
      using errcode = '54000';
  end if;
  return new;
end $$;

create index if not exists space_invites_created_by_idx on public.space_invites (created_by);

do $$
declare
  q record;
begin
  for q in
    select * from (values
      ('tasks', 20000, 'user_id'), ('notes', 10000, 'user_id'), ('ideas', 10000, 'user_id'),
      ('resources', 10000, 'user_id'), ('folders', 1000, 'user_id'), ('tags', 500, 'user_id'),
      ('spaces', 300, 'user_id'), ('templates', 500, 'user_id'), ('focus_sessions', 50000, 'user_id'),
      ('shares', 1000, 'user_id'), ('space_invites', 1000, 'created_by'), ('push_devices', 50, 'user_id'),
      ('inbound_addresses', 20, 'user_id')
    ) as t(tbl, cap, col)
  loop
    execute format('drop trigger if exists enforce_row_quota on public.%I', q.tbl);
    execute format('create trigger enforce_row_quota before insert on public.%I for each row execute function public.enforce_row_quota(%L, %L)', q.tbl, q.cap, q.col);
  end loop;
end $$;

-- Files: at most 5,000 files and 1 GB per account. A separate "restrictive" rule, so it applies on
-- top of the owner-only rules in 0003 / 0006 rather than replacing them.
drop policy if exists storage_quota on storage.objects;
create policy storage_quota on storage.objects as restrictive for insert to authenticated
  with check (
    (select count(*) from storage.objects o
      where o.bucket_id in ('images', 'audio', 'sketches')
        and (storage.foldername(o.name))[1] = auth.uid()::text) < 5000
    and (select coalesce(sum((o.metadata ->> 'size')::bigint), 0) from storage.objects o
          where o.bucket_id in ('images', 'audio', 'sketches')
            and (storage.foldername(o.name))[1] = auth.uid()::text) < 1073741824
  );

-- ── 3. Who sees whose email ──────────────────────────────────────────────────────────────────────
create or replace function public.space_people(p_space uuid)
returns table (user_id uuid, display_name text, email text, role text)
language sql stable security definer set search_path = public as $$
  select u.id, u.display_name,
         case when public.owns_space(p_space, auth.uid()) or u.id = auth.uid() then u.email end,
         'owner'::text
    from public.spaces s join public.users u on u.id = s.user_id
   where s.id = p_space and public.is_space_member(p_space, auth.uid())
  union all
  select u.id, u.display_name,
         case when public.owns_space(p_space, auth.uid()) or u.id = auth.uid() then u.email end,
         m.role
    from public.space_members m join public.users u on u.id = m.user_id
   where m.space_id = p_space and public.is_space_member(p_space, auth.uid());
$$;

create or replace function public.peek_space_invite(p_token text)
returns table (space_name text, space_icon text, invited_by text, role text)
language sql stable security definer set search_path = public as $$
  select s.name, s.icon, coalesce(u.display_name, 'Someone'), i.role
  from public.space_invites i
  join public.spaces s on s.id = i.space_id and not s.deleted
  left join public.users u on u.id = i.created_by
  where p_token ~ '^[0-9a-f]{64}$' and i.token = p_token and not i.revoked;
$$;

-- ── 4. No helper functions for signed-out visitors ───────────────────────────────────────────────
drop function if exists public.bump_ai_usage(integer);

do $$
declare
  f record;
begin
  for f in
    select p.oid::regprocedure as sig, p.proname
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
  loop
    execute format('revoke execute on function %s from anon', f.sig);
    -- Only reading an invite link (what it's for, who sent it) works signed out.
    if f.proname = 'peek_space_invite' then
      execute format('grant execute on function %s to anon', f.sig);
    end if;
  end loop;
end $$;

-- New functions in public no longer get handed to signed-out visitors automatically.
alter default privileges in schema public revoke execute on functions from anon;
