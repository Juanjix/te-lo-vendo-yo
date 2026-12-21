-- RFC-004 closure · Safe failure and recovery of the publication step, and least privilege.
--
-- Defects reproduced on 2026-12-21 against the previous version of these functions:
--   1. A public variant uploaded before a failure had no record, so the clean-up never saw it.
--   2. A listing could be published after somebody else had deleted its public photos.
--   3. A listing (and its photos) stayed public after its commercial authorization expired.
--   4. service_role could delete a staff member's profile and, by cascade, their membership.
--
-- Protocol: publish, mark and delete all lock the asset_media row and re-check the state after
-- obtaining the lock. Clean-up is claim (clear_media_promotion) → delete the files. A public file
-- can only be deleted when its photo is neither live nor marked as promoted.

-- ---------------------------------------------------------------------------
-- 1. "Live" also requires a commercial authorization in force
-- ---------------------------------------------------------------------------
create or replace function private.media_is_live(p_media_id uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.listings l
    join public.revision_media rm on rm.revision_id = l.published_revision_id
    where rm.media_id = p_media_id and l.status = 'published' and private.is_public_slot(rm.slot_id)
      and exists (
        select 1 from public.commercial_authorizations c
        where c.asset_id = l.asset_id and c.status = 'active'
          and c.valid_from <= current_date and (c.valid_until is null or c.valid_until >= current_date)
      )
  )
$$;

create or replace view public.public_listings
with (security_invoker = false, security_barrier = true)
as
select
  l.slug, a.reference_code, a.kind, a.category_code, c.label as category_label, a.availability,
  r.title, r.description, r.brand, r.model, r.year, r.condition, r.location_department, r.location_city,
  r.price_visibility,
  case when r.price_visibility = 'shown' then r.asking_price_cop end as price_cop,
  r.currency, ms.hours_used, ms.operating_weight_kg, vs.mileage_km, vs.transmission, vs.fuel,
  l.first_published_at, l.last_published_at,
  r.known_defects,
  ms.attachments,
  private.search_text(a.reference_code, r.title, r.brand, r.model, r.location_city, r.location_department, c.label)
    as search_text
from public.listings l
join public.assets a on a.id = l.asset_id
join public.asset_revisions r on r.id = l.published_revision_id and r.asset_id = l.asset_id
join public.asset_categories c on c.code = a.category_code
left join public.machinery_specs ms on ms.revision_id = r.id
left join public.vehicle_specs vs on vs.revision_id = r.id
where l.status = 'published'
  and r.status = 'approved'
  and exists (
    select 1 from public.commercial_authorizations ca
    where ca.asset_id = l.asset_id and ca.status = 'active'
      and ca.valid_from <= current_date and (ca.valid_until is null or ca.valid_until >= current_date)
  );

create or replace view public.public_listing_media
with (security_invoker = false, security_barrier = true)
as
select
  l.slug, rm.slot_id, rm.position, m.public_object_path, m.mime_type, m.width, m.height,
  s.title as slot_title
from public.listings l
join public.asset_revisions r on r.id = l.published_revision_id and r.status = 'approved'
join public.revision_media rm on rm.revision_id = r.id
join public.asset_media m on m.id = rm.media_id and m.asset_id = l.asset_id
left join public.photo_slots s on s.id = rm.slot_id
where l.status = 'published'
  and m.status = 'approved'
  and m.public_object_path is not null
  and coalesce(s.visibility, 'public') = 'public'
  and exists (
    select 1 from public.commercial_authorizations ca
    where ca.asset_id = l.asset_id and ca.status = 'active'
      and ca.valid_from <= current_date and (ca.valid_until is null or ca.valid_until >= current_date)
  );

-- ---------------------------------------------------------------------------
-- 2. Deleting a public file: serialised with promotion and publication of the same photo
-- ---------------------------------------------------------------------------
-- VOLATILE on purpose: every statement takes a new snapshot, so the check runs after the lock.
create or replace function private.storage_public_deletable(p_name text) returns boolean
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  v_media uuid;
  v_marked text;
begin
  if not private.is_staff() then
    return false;
  end if;
  v_media := private.storage_public_media_id(p_name);
  if v_media is null then
    return true; -- no photo refers to this file
  end if;
  select public_object_path into v_marked from public.asset_media where id = v_media for share;
  return v_marked is null and not private.media_is_live(v_media);
end
$$;

-- Claims a photo for clean-up, BEFORE deleting its files. From here on a publication that needs
-- it fails (TLV05) and has to prepare it again.
create or replace function public.clear_media_promotion(p_media_id uuid) returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  perform private.require_staff();
  perform 1 from public.asset_media where id = p_media_id for update;
  if not found then
    raise exception 'photo not found' using errcode = 'P0002';
  end if;
  if private.media_is_live(p_media_id) then
    raise exception 'photo is still public' using errcode = 'TLV02';
  end if;
  update public.asset_media set public_object_path = null where id = p_media_id;
end
$$;

-- What has to be cleaned, read from the bucket itself: also finds files left by an interrupted
-- promotion. p_min_age protects a publication in progress during a general sweep.
drop function public.stale_public_media(uuid);
create function public.stale_public_files(p_asset_id uuid default null, p_min_age interval default '0')
returns table (media_id uuid, object_name text)
language plpgsql stable security definer
set search_path = ''
as $$
begin
  perform private.require_staff();
  return query
    select m.id, o.name
    from storage.objects o
    left join public.asset_media m on m.id = private.storage_public_media_id(o.name)
    where o.bucket_id = 'listing-media'
      and (p_asset_id is null or o.name like p_asset_id || '/%')
      and o.created_at <= now() - p_min_age
      and not coalesce(private.media_is_live(m.id), false)
    union all
    -- Marked as public but its files are gone: the mark has to go so it can be prepared again.
    select m.id, null
    from public.asset_media m
    where m.public_object_path is not null
      and (p_asset_id is null or m.asset_id = p_asset_id)
      and not private.media_is_live(m.id)
      and not exists (
        select 1 from storage.objects o
        where o.bucket_id = 'listing-media' and o.name = m.public_object_path
      )
    limit 600;
end
$$;
revoke all on function public.stale_public_files(uuid, interval) from public, anon, authenticated, service_role;
grant execute on function public.stale_public_files(uuid, interval) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Publication: checks the public files while holding a lock on every photo
-- ---------------------------------------------------------------------------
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
  -- Hold every photo so nobody can delete its public files between this check and the commit.
  perform 1 from public.asset_media m
  where m.id in (select rm.media_id from public.revision_media rm where rm.revision_id = r.id)
  order by m.id
  for update;
  if exists (
    select 1 from public.revision_media rm join public.asset_media m on m.id = rm.media_id
    where rm.revision_id = r.id and m.status = 'approved'
      and m.mime_type like 'image/%' and private.is_public_slot(rm.slot_id)
      and (
        m.public_object_path is null
        or (select count(*) from storage.objects o
            where o.bucket_id = 'listing-media'
              and o.name in (m.asset_id || '/' || m.id || '/480.webp', m.asset_id || '/' || m.id || '/960.webp',
                             m.asset_id || '/' || m.id || '/1600.webp')) <> 3
      )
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

-- ---------------------------------------------------------------------------
-- 4. service_role: read only, without exceptions
-- ---------------------------------------------------------------------------
-- Nothing uses the write access to profiles: the row is created by a trigger on auth.users and
-- edited by its owner. Deleting it cascades to staff_members.
revoke insert, update, delete, truncate, references, trigger on public.profiles from service_role;
