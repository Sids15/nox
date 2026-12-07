-- Nox 0027: people in a shared space show their names, not "Member".
--
-- A space shows co-members' public.users.display_name (their email only to the owner, 0025). That
-- column was filled only from an email sign-up's own `display_name`: Google sign-ups carry
-- `full_name`/`name` instead, and renaming in Account or onboarding changes only the sign-in
-- metadata. So nearly everyone's was empty. Now the profile takes the name at sign-up from any of
-- those keys, follows later renames, and existing profiles are filled in.

create or replace function public.meta_name(meta jsonb)
returns text language sql immutable set search_path = '' as $$
  select left(nullif(btrim(coalesce(meta ->> 'display_name', meta ->> 'full_name', meta ->> 'name')), ''), 80);
$$;
revoke execute on function public.meta_name(jsonb) from anon;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.users (id, email, display_name)
  values (new.id, new.email, public.meta_name(new.raw_user_meta_data))
  on conflict (id) do nothing;
  return new;
end;
$$;

-- A rename (Account, onboarding) or a new Google sign-in's name: the profile follows. An empty name
-- keeps the old one.
create or replace function public.sync_user_name()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.meta_name(new.raw_user_meta_data) is not null then
    update public.users set display_name = public.meta_name(new.raw_user_meta_data)
     where id = new.id and display_name is distinct from public.meta_name(new.raw_user_meta_data);
  end if;
  return new;
end $$;
drop trigger if exists on_auth_user_name_changed on auth.users;
create trigger on_auth_user_name_changed after update of raw_user_meta_data on auth.users
  for each row execute function public.sync_user_name();

update public.users p set display_name = public.meta_name(u.raw_user_meta_data)
  from auth.users u
 where u.id = p.id and public.meta_name(u.raw_user_meta_data) is not null
   and p.display_name is distinct from public.meta_name(u.raw_user_meta_data);
