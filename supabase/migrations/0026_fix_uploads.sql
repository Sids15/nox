-- Nox 0026: uploads work again.
--
-- 0025's storage limit counted a person's files with a query on storage.objects from inside a rule on
-- storage.objects. Postgres applies the table's read rules to that query and stops with "infinite
-- recursion detected in policy", so every picture and voice note upload failed. The count now lives in
-- a function that runs as its owner, which those rules don't apply to.

create or replace function public.within_storage_quota()
returns boolean language sql stable security definer set search_path = '' as $$
  select count(*) < 5000 and coalesce(sum((o.metadata ->> 'size')::bigint), 0) < 1073741824
    from storage.objects o
   where o.bucket_id in ('images', 'audio', 'sketches')
     and (storage.foldername(o.name))[1] = auth.uid()::text;
$$;
revoke execute on function public.within_storage_quota() from public, anon;
grant execute on function public.within_storage_quota() to authenticated;

drop policy if exists storage_quota on storage.objects;
create policy storage_quota on storage.objects as restrictive for insert to authenticated
  with check (public.within_storage_quota());

-- 0024's rule for pictures in shared spaces checked the uploader against the SPACE's name instead of the
-- file's (inside `from spaces s`, a bare `name` means s.name). So members couldn't see the owner's
-- pictures, and someone naming a space after their own id could pass the check for any file whose full
-- path they knew. Every file name is now spelled objects.name.
drop policy if exists space_media_read on storage.objects;
create policy space_media_read on storage.objects for select
  using (
    bucket_id in ('images', 'audio', 'sketches')
    and auth.uid() is not null
    and (
      exists (select 1 from public.notes n
               where n.id::text = (storage.foldername(objects.name))[2]
                 and n.space_id is not null and not n.deleted
                 and public.is_space_member(n.space_id, auth.uid()))
      or exists (select 1 from public.ideas i
                  where i.id::text = (storage.foldername(objects.name))[2]
                    and i.space_id is not null and not i.deleted
                    and public.is_space_member(i.space_id, auth.uid()))
      or exists (select 1 from public.resources r
                  where r.thumbnail_url = objects.name
                    and r.space_id is not null and not r.deleted
                    and public.is_space_member(r.space_id, auth.uid())
                    and (exists (select 1 from public.spaces s
                                  where s.id = r.space_id and s.user_id::text = (storage.foldername(objects.name))[1])
                         or exists (select 1 from public.space_members m
                                     where m.space_id = r.space_id and m.user_id::text = (storage.foldername(objects.name))[1])))
    )
  );
