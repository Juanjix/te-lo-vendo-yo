-- RFC-003 · 6/6 · Public listing projection.
--
-- Deliberate, reviewed projection (not an accidental RLS bypass):
--  * The views run with the owner's privileges (security_invoker = false) so that
--    anonymous visitors need NO privileges on the private base tables.
--  * security_barrier = true: caller-supplied filters cannot be evaluated before
--    the view's own WHERE clause (no leaky-function side channels).
--  * Hard filter: listings.status = 'published' joined to the exact revision the
--    listing points at. The listings trigger guarantees that revision is approved.
--  * Fixed column list: no owner, no private details, no internal timestamps, no
--    moderation data, and the asking price only when price_visibility = 'shown'.
-- Covered by supabase/tests/database/03_public_projection.test.sql.

create view public.public_listings
with (security_invoker = false, security_barrier = true)
as
select
  l.slug,
  a.reference_code,
  a.kind,
  a.category_code,
  c.label as category_label,
  a.availability,
  r.title,
  r.description,
  r.brand,
  r.model,
  r.year,
  r.condition,
  r.location_department,
  r.location_city,
  r.price_visibility,
  case when r.price_visibility = 'shown' then r.asking_price_cop end as price_cop,
  r.currency,
  ms.hours_used,
  ms.operating_weight_kg,
  vs.mileage_km,
  vs.transmission,
  vs.fuel,
  l.first_published_at,
  l.last_published_at
from public.listings l
join public.assets a on a.id = l.asset_id
join public.asset_revisions r on r.id = l.published_revision_id and r.asset_id = l.asset_id
join public.asset_categories c on c.code = a.category_code
left join public.machinery_specs ms on ms.revision_id = r.id
left join public.vehicle_specs vs on vs.revision_id = r.id
where l.status = 'published'
  and r.status = 'approved';

comment on view public.public_listings is
  'Public projection of published listings (approved revision only). Safe for anon.';

-- Approved media of the published revision, public copies only (never the private path).
create view public.public_listing_media
with (security_invoker = false, security_barrier = true)
as
select
  l.slug,
  rm.slot_id,
  rm.position,
  m.public_object_path,
  m.mime_type,
  m.width,
  m.height
from public.listings l
join public.asset_revisions r on r.id = l.published_revision_id and r.status = 'approved'
join public.revision_media rm on rm.revision_id = r.id
join public.asset_media m on m.id = rm.media_id and m.asset_id = l.asset_id
left join public.photo_slots s on s.id = rm.slot_id
where l.status = 'published'
  and m.status = 'approved'
  and m.public_object_path is not null
  and coalesce(s.visibility, 'public') = 'public';

comment on view public.public_listing_media is
  'Approved, promoted media of published listings. Verification-only slots are excluded.';

revoke all on public.public_listings, public.public_listing_media from anon, authenticated, service_role;
grant select on public.public_listings, public.public_listing_media to anon, authenticated, service_role;
