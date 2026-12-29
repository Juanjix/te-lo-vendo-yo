-- Product Experience V1, milestone 2: an optional 2400 px public variant.
--
-- The three variants 480/960/1600 stay mandatory: every photo already public remains valid and the
-- publication check does not change. A photo whose master is wider than 1600 px may also get
-- {asset_id}/{media_id}/2400.webp. asset_media.public_max_width records whether it exists, so the
-- public page only offers it in srcset when the file is really there.
--
-- Order of deployment: this migration BEFORE the application that uploads 2400.webp; otherwise
-- the storage policy refuses the upload and the promotion fails (nothing is published broken).

alter table public.asset_media
  add column public_max_width smallint check (public_max_width is null or public_max_width in (1600, 2400));
comment on column public.asset_media.public_max_width is
  'Widest public variant prepared for this photo (1600 or 2400). Written only by mark_media_promoted.';

-- Paths a public file may take: one more width.
create or replace function private.storage_public_media_id(p_name text) returns uuid
language sql stable security definer
set search_path = ''
as $$
  select m.id from public.asset_media m
  where p_name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/(480|960|1600|2400)\.webp$'
    and m.asset_id::text = split_part(p_name, '/', 1)
    and m.id::text = split_part(p_name, '/', 2)
$$;

-- Same checks as before; it also records the widest variant present.
create or replace function public.mark_media_promoted(p_media_id uuid) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  m public.asset_media;
  v_prefix text;
begin
  perform private.require_staff();
  select * into m from public.asset_media where id = p_media_id for update;
  if m.id is null or not private.media_is_promotable(m.id) then
    raise exception 'photo cannot be public' using errcode = 'TLV04';
  end if;
  v_prefix := m.asset_id || '/' || m.id || '/';
  if (select count(*) from storage.objects o
      where o.bucket_id = 'listing-media'
        and o.name in (v_prefix || '480.webp', v_prefix || '960.webp', v_prefix || '1600.webp')) <> 3 then
    raise exception 'public variants are missing' using errcode = 'TLV05';
  end if;
  update public.asset_media
  set public_object_path = v_prefix || '1600.webp',
      public_max_width = case
        when exists (select 1 from storage.objects o
                     where o.bucket_id = 'listing-media' and o.name = v_prefix || '2400.webp')
        then 2400 else 1600 end
  where id = m.id;
end
$$;

-- Releasing a photo forgets both marks.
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
  update public.asset_media set public_object_path = null, public_max_width = null where id = p_media_id;
end
$$;

-- Public projection: the new column goes last (create or replace view can only append).
create or replace view public.public_listing_media
with (security_invoker = false, security_barrier = true)
as
select
  l.slug, rm.slot_id, rm.position, m.public_object_path, m.mime_type, m.width, m.height,
  s.title as slot_title, m.public_max_width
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
