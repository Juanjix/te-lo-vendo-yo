-- RFC-003 · 5/6 · Storage foundations (no user-facing upload UI yet).
--
-- Buckets
--   asset-drafts     private  owner photos/videos per revision and photo slot
--   asset-documents  private  ownership / verification documents
--   listing-media    public   ONLY approved, processed media; written exclusively by
--                             the server-side promotion job (service role), never by users
--
-- Paths
--   asset-drafts:    {owner_id}/{asset_id}/{revision_id}/{slot_id}/{uuid}.{ext}
--   asset-documents: {owner_id}/{asset_id}/{uuid}.{ext}
--   listing-media:   {asset_id}/{media_id}.{ext}
--
-- Objects are never overwritten in place (no UPDATE policy): a replacement is a
-- new object with a new uuid; the old one is deleted while the revision is open,
-- or kept if an approved revision still references it.
-- Size and MIME limits are enforced by the Storage API from the bucket row;
-- the extension check below is defence in depth.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('asset-drafts', 'asset-drafts', false, 15728640,
   array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'video/mp4', 'video/quicktime']),
  ('asset-documents', 'asset-documents', false, 10485760,
   array['application/pdf', 'image/jpeg', 'image/png']),
  ('listing-media', 'listing-media', true, 5242880,
   array['image/webp', 'image/jpeg', 'video/mp4'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create function private.storage_draft_path_ok(p_name text) returns boolean
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_parts text[] := string_to_array(p_name, '/');
  v_uuid constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
  if cardinality(v_parts) <> 5
     or v_parts[1] !~ v_uuid or v_parts[2] !~ v_uuid or v_parts[3] !~ v_uuid
     or v_parts[5] !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp|heic|heif|mp4|mov)$' then
    return false;
  end if;
  return v_parts[1]::uuid = (select auth.uid())
    and exists (
      select 1
      from public.assets a
      join public.asset_revisions r on r.asset_id = a.id
      join public.photo_slots s on s.kind = a.kind
      where a.id = v_parts[2]::uuid
        and a.owner_id = (select auth.uid())
        and r.id = v_parts[3]::uuid
        and r.status in ('draft', 'changes_requested')
        and s.id = v_parts[4]
        and s.active
    );
end
$$;

create function private.storage_document_path_ok(p_name text) returns boolean
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_parts text[] := string_to_array(p_name, '/');
  v_uuid constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
  if cardinality(v_parts) <> 3
     or v_parts[1] !~ v_uuid or v_parts[2] !~ v_uuid
     or v_parts[3] !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|jpg|jpeg|png)$' then
    return false;
  end if;
  return v_parts[1]::uuid = (select auth.uid())
    and exists (select 1 from public.assets a where a.id = v_parts[2]::uuid and a.owner_id = (select auth.uid()));
end
$$;

-- Deleting a draft object is allowed only while its revision is still open.
create function private.storage_draft_deletable(p_name text) returns boolean
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_parts text[] := string_to_array(p_name, '/');
begin
  if cardinality(v_parts) <> 5 or v_parts[3] !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;
  return v_parts[1] = (select auth.uid())::text
    and (select private.revision_is_editable_by_owner(v_parts[3]::uuid));
end
$$;

revoke all on function
  private.storage_draft_path_ok(text), private.storage_document_path_ok(text), private.storage_draft_deletable(text)
from public;
grant execute on function
  private.storage_draft_path_ok(text), private.storage_document_path_ok(text), private.storage_draft_deletable(text)
to authenticated;

-- Owners
create policy tlv_drafts_owner_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'asset-drafts' and (select private.storage_draft_path_ok(name)));

create policy tlv_drafts_owner_read on storage.objects
  for select to authenticated
  using (bucket_id = 'asset-drafts' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy tlv_drafts_owner_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'asset-drafts' and (select private.storage_draft_deletable(name)));

create policy tlv_documents_owner_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'asset-documents' and (select private.storage_document_path_ok(name)));

create policy tlv_documents_owner_read on storage.objects
  for select to authenticated
  using (bucket_id = 'asset-documents' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Staff: read private material for moderation and verification.
create policy tlv_private_staff_read on storage.objects
  for select to authenticated
  using (bucket_id in ('asset-drafts', 'asset-documents') and (select private.is_staff()));

-- listing-media: no policies for anon/authenticated → no listing, upload,
-- overwrite or delete through the API. Public files are served by URL only.
