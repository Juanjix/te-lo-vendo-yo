-- RFC-004 · 2/2 · Photos of staff-managed assets and promotion to the public bucket.
--
-- Paths
--   asset-drafts:   staff/{asset_id}/{revision_id}/photos/{uuid}.webp      private master
--   listing-media:  {asset_id}/{media_id}/{480|960|1600}.webp              public variants
--
-- No privileged key is needed: the server promotes with the signed-in staff member's session and
-- the policies below only accept a variant of an APPROVED photo, of an APPROVED revision, of an
-- asset with a commercial authorization in force. Order: approve → authorize → promote → publish.

-- ---------------------------------------------------------------------------
-- Private masters
-- ---------------------------------------------------------------------------
create function private.storage_staff_draft_path_ok(p_name text) returns boolean
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v text[] := string_to_array(p_name, '/');
  v_uuid constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
  if cardinality(v) <> 5 or v[1] <> 'staff' or v[2] !~ v_uuid or v[3] !~ v_uuid or v[4] <> 'photos'
     or v[5] !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$' then
    return false;
  end if;
  return private.staff_manages_asset(v[2]::uuid) and exists (
    select 1 from public.asset_revisions r
    where r.id = v[3]::uuid and r.asset_id = v[2]::uuid and r.status in ('draft', 'changes_requested')
  );
end
$$;

-- A master can only be deleted once no revision uses it.
create function private.storage_staff_draft_deletable(p_name text) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select private.is_staff() and p_name like 'staff/%'
    and not exists (select 1 from public.asset_media m where m.bucket_id = 'asset-drafts' and m.object_path = p_name)
$$;

create function private.is_public_slot(p_slot_id text) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select p_slot_id is null
    or exists (select 1 from public.photo_slots s where s.id = p_slot_id and s.visibility = 'public')
$$;

create function private.media_is_promotable(p_media_id uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select private.is_staff() and exists (
    select 1
    from public.asset_media m
    join public.revision_media rm on rm.media_id = m.id
    join public.asset_revisions r on r.id = rm.revision_id and r.status = 'approved'
    where m.id = p_media_id and m.status = 'approved' and m.bucket_id = 'asset-drafts'
      and private.is_public_slot(rm.slot_id)
      and exists (
        select 1 from public.commercial_authorizations c
        where c.asset_id = m.asset_id and c.status = 'active'
          and c.valid_from <= current_date and (c.valid_until is null or c.valid_until >= current_date)
      )
  )
$$;

-- In use by what the public sees right now.
create function private.media_is_live(p_media_id uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.listings l
    join public.revision_media rm on rm.revision_id = l.published_revision_id
    where rm.media_id = p_media_id and l.status = 'published' and private.is_public_slot(rm.slot_id)
  )
$$;

create function private.storage_public_media_id(p_name text) returns uuid
language sql stable security definer
set search_path = ''
as $$
  select m.id from public.asset_media m
  where p_name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/(480|960|1600)\.webp$'
    and m.asset_id::text = split_part(p_name, '/', 1)
    and m.id::text = split_part(p_name, '/', 2)
$$;

create function private.storage_promotion_path_ok(p_name text) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce(private.media_is_promotable(private.storage_public_media_id(p_name)), false)
$$;

create function private.storage_public_deletable(p_name text) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select private.is_staff() and not coalesce(private.media_is_live(private.storage_public_media_id(p_name)), false)
$$;

revoke all on function
  private.storage_staff_draft_path_ok(text), private.storage_staff_draft_deletable(text),
  private.is_public_slot(text), private.media_is_promotable(uuid), private.media_is_live(uuid),
  private.storage_public_media_id(text), private.storage_promotion_path_ok(text),
  private.storage_public_deletable(text)
from public, anon, authenticated, service_role;
grant execute on function
  private.storage_staff_draft_path_ok(text), private.storage_staff_draft_deletable(text),
  private.storage_promotion_path_ok(text), private.storage_public_deletable(text)
to authenticated;

create policy tlv_drafts_staff_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'asset-drafts' and (select private.storage_staff_draft_path_ok(name)));
create policy tlv_drafts_staff_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'asset-drafts' and (select private.storage_staff_draft_deletable(name)));
create policy tlv_public_staff_read on storage.objects
  for select to authenticated
  using (bucket_id = 'listing-media' and (select private.is_staff()));
create policy tlv_public_staff_promote on storage.objects
  for insert to authenticated
  with check (bucket_id = 'listing-media' and (select private.storage_promotion_path_ok(name)));
create policy tlv_public_staff_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'listing-media' and (select private.storage_public_deletable(name)));

-- ---------------------------------------------------------------------------
-- Photo selection of an open draft
-- ---------------------------------------------------------------------------
create function private.drop_media_if_unused(p_media_id uuid) returns void
language sql security definer
set search_path = ''
as $$
  delete from public.asset_media m
  where m.id = p_media_id and m.public_object_path is null
    and not exists (select 1 from public.revision_media rm where rm.media_id = m.id)
$$;
revoke all on function private.drop_media_if_unused(uuid) from public, anon, authenticated, service_role;

-- The file must already be in private storage, inside the folder of this same revision.
create function public.attach_managed_media(
  p_revision_id uuid, p_object_path text, p_byte_size bigint, p_width integer, p_height integer,
  p_slot_id text default null, p_replace_media_id uuid default null
) returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  r public.asset_revisions := private.require_managed_draft(p_revision_id);
  v_old public.revision_media;
  v_media uuid;
  v_position smallint;
begin
  if p_object_path not like 'staff/' || r.asset_id || '/' || r.id || '/photos/%'
     or not exists (select 1 from storage.objects o where o.bucket_id = 'asset-drafts' and o.name = p_object_path) then
    raise exception 'file does not belong to this revision' using errcode = 'TLV01';
  end if;
  if p_replace_media_id is not null then
    select * into v_old from public.revision_media where revision_id = r.id and media_id = p_replace_media_id;
    if v_old.media_id is null then
      raise exception 'photo to replace not found' using errcode = 'P0002';
    end if;
    v_position := v_old.position;
  else
    if (select count(*) from public.revision_media where revision_id = r.id) >= 40 then
      raise exception 'too many photos' using errcode = 'TLV01';
    end if;
    select coalesce(max(position) + 1, 0) into v_position from public.revision_media where revision_id = r.id;
  end if;

  insert into public.asset_media (asset_id, bucket_id, object_path, mime_type, byte_size, width, height, uploaded_by)
  values (r.asset_id, 'asset-drafts', p_object_path, 'image/webp', p_byte_size, p_width, p_height, (select auth.uid()))
  returning id into v_media;
  if v_old.media_id is not null then
    delete from public.revision_media where revision_id = r.id and media_id = v_old.media_id;
    perform private.drop_media_if_unused(v_old.media_id);
  end if;
  insert into public.revision_media (revision_id, media_id, asset_id, slot_id, position)
  values (r.id, v_media, r.asset_id, coalesce(p_slot_id, v_old.slot_id), v_position);
  return v_media;
end
$$;

create function public.detach_managed_media(p_revision_id uuid, p_media_id uuid) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  r public.asset_revisions := private.require_managed_draft(p_revision_id);
begin
  delete from public.revision_media where revision_id = r.id and media_id = p_media_id;
  if not found then
    raise exception 'photo not found' using errcode = 'P0002';
  end if;
  perform private.drop_media_if_unused(p_media_id);
end
$$;

-- Order (first = cover) and slot of every photo, in one call. Must list exactly the current photos.
create function public.arrange_managed_media(p_revision_id uuid, p_media_ids uuid[], p_slot_ids text[]) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  r public.asset_revisions := private.require_managed_draft(p_revision_id);
begin
  if cardinality(p_media_ids) is distinct from cardinality(p_slot_ids)
     or (select array_agg(media_id order by media_id) from public.revision_media where revision_id = r.id)
        is distinct from (select array_agg(x order by x) from unnest(p_media_ids) x) then
    raise exception 'the photo list changed' using errcode = 'TLV06';
  end if;
  update public.revision_media rm
  set position = o.n - 1, slot_id = nullif(o.slot, '')
  from unnest(p_media_ids, p_slot_ids) with ordinality as o (media, slot, n)
  where rm.revision_id = r.id and rm.media_id = o.media;
end
$$;

-- ---------------------------------------------------------------------------
-- Promotion bookkeeping (idempotent: safe to retry after a partial failure)
-- ---------------------------------------------------------------------------
create function public.mark_media_promoted(p_media_id uuid) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  m public.asset_media;
begin
  perform private.require_staff();
  select * into m from public.asset_media where id = p_media_id for update;
  if m.id is null or not private.media_is_promotable(m.id) then
    raise exception 'photo cannot be public' using errcode = 'TLV04';
  end if;
  if (select count(*) from storage.objects o
      where o.bucket_id = 'listing-media'
        and o.name in (m.asset_id || '/' || m.id || '/480.webp', m.asset_id || '/' || m.id || '/960.webp',
                       m.asset_id || '/' || m.id || '/1600.webp')) <> 3 then
    raise exception 'public variants are missing' using errcode = 'TLV05';
  end if;
  update public.asset_media set public_object_path = m.asset_id || '/' || m.id || '/1600.webp' where id = m.id;
end
$$;

-- Called after deleting the public files of a photo that is no longer published.
create function public.clear_media_promotion(p_media_id uuid) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  m public.asset_media;
begin
  perform private.require_staff();
  select * into m from public.asset_media where id = p_media_id for update;
  if m.id is null then
    raise exception 'photo not found' using errcode = 'P0002';
  end if;
  if private.media_is_live(m.id) or exists (
    select 1 from storage.objects o where o.bucket_id = 'listing-media' and o.name like m.asset_id || '/' || m.id || '/%'
  ) then
    raise exception 'photo is still public' using errcode = 'TLV02';
  end if;
  update public.asset_media set public_object_path = null where id = m.id;
  perform private.drop_media_if_unused(m.id);
end
$$;

-- Public files that nothing published uses any more (withdrawn listing, photo dropped in a newer version).
create function public.stale_public_media(p_asset_id uuid)
returns table (media_id uuid)
language plpgsql stable security definer
set search_path = ''
as $$
begin
  perform private.require_staff();
  return query
    select m.id from public.asset_media m
    where m.asset_id = p_asset_id and m.public_object_path is not null and not private.media_is_live(m.id);
end
$$;

revoke all on function
  public.attach_managed_media(uuid, text, bigint, integer, integer, text, uuid),
  public.detach_managed_media(uuid, uuid),
  public.arrange_managed_media(uuid, uuid[], text[]),
  public.mark_media_promoted(uuid), public.clear_media_promotion(uuid), public.stale_public_media(uuid)
from public, anon, authenticated, service_role;
grant execute on function
  public.attach_managed_media(uuid, text, bigint, integer, integer, text, uuid),
  public.detach_managed_media(uuid, uuid),
  public.arrange_managed_media(uuid, uuid[], text[]),
  public.mark_media_promoted(uuid), public.clear_media_promotion(uuid), public.stale_public_media(uuid)
to authenticated;

-- ---------------------------------------------------------------------------
-- Approval also approves the selected photos; publication requires them to be promoted
-- ---------------------------------------------------------------------------
create or replace function private.decide_revision(
  p_revision_id uuid,
  p_to public.revision_status,
  p_action public.moderation_action,
  p_message_to_owner text,
  p_internal_note text
) returns public.revision_status
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_staff();
  r public.asset_revisions;
  v_owner uuid;
  v_event bigint;
begin
  select * into r from public.asset_revisions where id = p_revision_id for update;
  if r.id is null then
    raise exception 'revision not found' using errcode = 'P0002';
  end if;
  select owner_id into v_owner from public.assets where id = r.asset_id;
  if v_owner = v_uid then
    raise exception 'staff cannot moderate their own asset' using errcode = '42501';
  end if;
  if r.status <> 'submitted' then
    raise exception 'only submitted revisions can be decided (current: %)', r.status using errcode = 'TLV02';
  end if;
  if p_to in ('changes_requested', 'rejected') and coalesce(btrim(p_message_to_owner), '') = '' then
    raise exception 'a message to the owner is required' using errcode = 'TLV03';
  end if;

  update public.asset_revisions
  set status = p_to, decided_at = now(), decided_by = v_uid
  where id = r.id;
  if p_to = 'approved' then
    update public.asset_media m set status = 'approved'
    from public.revision_media rm
    where rm.revision_id = r.id and rm.media_id = m.id and m.status = 'pending';
  end if;

  insert into public.moderation_events (asset_id, revision_id, action, message_to_owner, actor_id)
  values (r.asset_id, r.id, p_action, nullif(btrim(p_message_to_owner), ''), v_uid)
  returning id into v_event;

  if coalesce(btrim(p_internal_note), '') <> '' then
    insert into public.moderation_notes (event_id, note) values (v_event, btrim(p_internal_note));
  end if;
  return p_to;
end
$$;

create or replace function public.publish_revision(p_revision_id uuid)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_staff();
  r public.asset_revisions;
  a public.assets;
  v_slug text;
begin
  select * into r from public.asset_revisions where id = p_revision_id;
  if r.id is null then
    raise exception 'revision not found' using errcode = 'P0002';
  end if;
  -- Lock the asset: concurrent publications of the same asset are serialised.
  select * into a from public.assets where id = r.asset_id for update;
  select * into r from public.asset_revisions where id = p_revision_id for share;

  if r.status <> 'approved' then
    raise exception 'only approved revisions can be published (current: %)', r.status using errcode = 'TLV02';
  end if;
  if a.owner_id = v_uid then
    raise exception 'staff cannot publish their own asset' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.commercial_authorizations c
    where c.asset_id = a.id and c.status = 'active'
      and c.valid_from <= current_date and (c.valid_until is null or c.valid_until >= current_date)
  ) then
    raise exception 'publication requires an active commercial authorization' using errcode = 'TLV04';
  end if;
  if a.availability not in ('available', 'reserved') then
    raise exception 'asset is not available (%)', a.availability using errcode = 'TLV04';
  end if;
  if exists (
    select 1 from public.revision_media rm join public.asset_media m on m.id = rm.media_id
    where rm.revision_id = r.id and m.status = 'approved' and m.public_object_path is null
      and m.mime_type like 'image/%' and private.is_public_slot(rm.slot_id)
  ) then
    raise exception 'approved photos are not public yet' using errcode = 'TLV05';
  end if;

  v_slug := lower(a.reference_code);
  insert into public.listings (asset_id, published_revision_id, status, slug, published_by)
  values (a.id, r.id, 'published', v_slug, v_uid)
  on conflict (asset_id) do update
    set published_revision_id = excluded.published_revision_id,
        status = 'published',
        last_published_at = now(),
        published_by = excluded.published_by;
  return v_slug;
end
$$;
