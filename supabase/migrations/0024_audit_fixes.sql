-- Nox 0024: fixes from the December 2026 audit. Apply after 0001–0023. Safe to re-run.
--
--   1. Task lengths saved before 0008 reached this database lived in tasks.repeat_config.duration.
--      They move into tasks.duration_minutes, so the app reads one place and "no length" sticks.
--   2. People in a shared space can open the pictures and voice notes in its notes, ideas and saved
--      links. Files stay private to everyone else.
--   3. A space owner can change a member's role but not turn a member row into someone else's.

-- ── 1. One home for a task's length ─────────────────────────────────────────────────────────────
update public.tasks
   set duration_minutes = least(greatest((repeat_config ->> 'duration')::int, 5), 1440)
 where duration_minutes is null
   and repeat_config ? 'duration'
   and (repeat_config ->> 'duration') ~ '^[0-9]{1,5}$';

update public.tasks
   set repeat_config = nullif(repeat_config - 'duration', '{}'::jsonb)
 where repeat_config ? 'duration';

-- ── 2. Shared-space media ────────────────────────────────────────────────────────────────────────
-- Files are stored as {uploader}/{note or idea id}/{file}, and a saved link's picture as
-- {uploader}/resources/{file} (its path is the link's thumbnail_url). A member may read a file when
-- the note, idea or link it belongs to is in a space they're in. Note and idea ids are unique and
-- can't be chosen to match someone else's; a link's picture is also checked against its uploader.
-- Writing files stays owner-only (0003, 0006).
drop policy if exists space_media_read on storage.objects;
create policy space_media_read on storage.objects for select
  using (
    bucket_id in ('images', 'audio', 'sketches')
    and auth.uid() is not null
    and (
      exists (select 1 from public.notes n
               where n.id::text = (storage.foldername(name))[2]
                 and n.space_id is not null and not n.deleted
                 and public.is_space_member(n.space_id, auth.uid()))
      or exists (select 1 from public.ideas i
                  where i.id::text = (storage.foldername(name))[2]
                    and i.space_id is not null and not i.deleted
                    and public.is_space_member(i.space_id, auth.uid()))
      -- A link's picture path is text anyone can write on a link of their own, so the file must also
      -- have been uploaded by someone in that space (the first folder is the uploader). Pointing a
      -- link in your own space at someone else's path gets nothing.
      or exists (select 1 from public.resources r
                  where r.thumbnail_url = name
                    and r.space_id is not null and not r.deleted
                    and public.is_space_member(r.space_id, auth.uid())
                    and (exists (select 1 from public.spaces s
                                  where s.id = r.space_id and s.user_id::text = (storage.foldername(name))[1])
                         or exists (select 1 from public.space_members m
                                     where m.space_id = r.space_id and m.user_id::text = (storage.foldername(name))[1])))
    )
  );

-- ── 3. Member rows keep their person and space ──────────────────────────────────────────────────
create or replace function public.space_members_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.user_id is distinct from old.user_id or new.space_id is distinct from old.space_id then
    raise exception 'only a member''s role can be changed' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists space_members_guard on public.space_members;
create trigger space_members_guard before update on public.space_members
  for each row execute function public.space_members_guard();
