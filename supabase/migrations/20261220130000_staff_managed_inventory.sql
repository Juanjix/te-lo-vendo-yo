-- RFC-004 · 1/2 · Staff-managed inventory.
--
-- Staff manage ONLY assets without an owner account (assets.owner_id is null). Assets that belong
-- to an owner keep the RFC-003 rules untouched: staff read, moderate and publish them, never edit.
-- The versioned model does not change: approval, commercial authorization and publication stay
-- separate steps, and approved content stays immutable.
--
-- New error codes (src/domain/workflow/errors.ts):
--   TLV05  approved photos are not ready to be public yet
--   TLV06  the draft changed since it was opened (optimistic concurrency)

-- ---------------------------------------------------------------------------
-- Fields the listing needs and RFC-003 did not model
-- ---------------------------------------------------------------------------
alter table public.asset_revisions
  add column known_defects text not null default '' check (char_length(known_defects) <= 2000);
alter table public.machinery_specs
  add column attachments text not null default '' check (char_length(attachments) <= 500);
grant insert (known_defects), update (known_defects) on public.asset_revisions to authenticated;
grant update (attachments) on public.machinery_specs to authenticated;

create index asset_media_asset_idx on public.asset_media (asset_id);
create index revision_media_media_idx on public.revision_media (media_id);
create index listings_published_idx on public.listings (last_published_at desc) where status = 'published';

-- known_defects is content: locked after submission like every other content field.
create or replace function private.revisions_guard_update() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.id <> old.id or new.asset_id <> old.asset_id or new.kind <> old.kind
     or new.revision_number <> old.revision_number
     or new.based_on_revision_id is distinct from old.based_on_revision_id
     or new.created_by is distinct from old.created_by then
    raise exception 'revision identity is immutable' using errcode = 'TLV01';
  end if;

  if new.status <> old.status and not (
       (old.status in ('draft', 'changes_requested') and new.status = 'submitted')
    or (old.status = 'submitted' and new.status in ('approved', 'changes_requested', 'rejected'))
  ) then
    raise exception 'invalid revision transition % -> %', old.status, new.status using errcode = 'TLV01';
  end if;

  if old.status not in ('draft', 'changes_requested') and (
       new.title, new.description, new.brand, new.model, new.year, new.condition,
       new.location_department, new.location_city, new.asking_price_cop, new.currency,
       new.price_visibility, new.known_defects
     ) is distinct from (
       old.title, old.description, old.brand, old.model, old.year, old.condition,
       old.location_department, old.location_city, old.asking_price_cop, old.currency,
       old.price_visibility, old.known_defects
     ) then
    raise exception 'revision content is locked in status %', old.status using errcode = 'TLV01';
  end if;

  new.updated_at := now();
  return new;
end
$$;

-- ---------------------------------------------------------------------------
-- Authorization helpers
-- ---------------------------------------------------------------------------
create function private.staff_manages_asset(p_asset_id uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select private.is_staff() and exists (
    select 1 from public.assets a where a.id = p_asset_id and a.owner_id is null
  )
$$;

create function private.can_author_asset(p_asset_id uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select private.owns_asset(p_asset_id) or private.staff_manages_asset(p_asset_id)
$$;

-- Locks and returns an open revision of a staff-managed asset, or raises.
create function private.require_managed_draft(p_revision_id uuid) returns public.asset_revisions
language plpgsql security definer
set search_path = ''
as $$
declare
  r public.asset_revisions;
begin
  perform private.require_staff();
  select * into r from public.asset_revisions where id = p_revision_id for update;
  if r.id is null or not private.staff_manages_asset(r.asset_id) then
    raise exception 'revision not found' using errcode = 'P0002';
  end if;
  if r.status not in ('draft', 'changes_requested') then
    raise exception 'revision is already %', r.status using errcode = 'TLV02';
  end if;
  return r;
end
$$;

revoke all on function
  private.staff_manages_asset(uuid), private.can_author_asset(uuid), private.require_managed_draft(uuid)
from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Create and edit
-- ---------------------------------------------------------------------------
create function public.create_managed_asset(p_kind public.asset_kind, p_category_code text, p_title text)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_asset uuid;
  v_revision uuid;
begin
  perform private.require_staff();
  if not exists (select 1 from public.asset_categories where code = p_category_code and kind = p_kind and active) then
    raise exception 'unknown category' using errcode = 'TLV01';
  end if;
  insert into public.assets (kind, category_code, owner_id) values (p_kind, p_category_code, null)
  returning id into v_asset;
  insert into public.asset_revisions (asset_id, kind, title)
  values (v_asset, p_kind, btrim(coalesce(p_title, ''))) returning id into v_revision;
  if p_kind = 'machinery' then
    insert into public.machinery_specs (revision_id) values (v_revision);
  else
    insert into public.vehicle_specs (revision_id) values (v_revision);
  end if;
  return v_asset;
end
$$;

-- Saves the whole form in one transaction. Column constraints stay the authority on ranges.
create function public.save_managed_draft(p_revision_id uuid, p_expected_version timestamptz, p_content jsonb)
returns timestamptz
language plpgsql security definer
set search_path = ''
as $$
declare
  r public.asset_revisions := private.require_managed_draft(p_revision_id);
  v_version timestamptz;
begin
  if r.updated_at is distinct from p_expected_version then
    raise exception 'the draft changed since it was opened' using errcode = 'TLV06';
  end if;

  update public.asset_revisions set
    title = btrim(coalesce(p_content ->> 'title', '')),
    description = btrim(coalesce(p_content ->> 'description', '')),
    known_defects = btrim(coalesce(p_content ->> 'known_defects', '')),
    brand = btrim(coalesce(p_content ->> 'brand', '')),
    model = btrim(coalesce(p_content ->> 'model', '')),
    year = (p_content ->> 'year')::smallint,
    condition = (p_content ->> 'condition')::public.asset_condition,
    location_department = nullif(btrim(p_content ->> 'location_department'), ''),
    location_city = nullif(btrim(p_content ->> 'location_city'), ''),
    asking_price_cop = (p_content ->> 'asking_price_cop')::bigint,
    price_visibility = coalesce((p_content ->> 'price_visibility')::public.price_visibility, 'on_request')
  where id = r.id
  returning updated_at into v_version;

  if r.kind = 'machinery' then
    insert into public.machinery_specs (revision_id, hours_used, operating_weight_kg, attachments)
    values (r.id, (p_content ->> 'hours_used')::integer, (p_content ->> 'operating_weight_kg')::integer,
            btrim(coalesce(p_content ->> 'attachments', '')))
    on conflict (revision_id) do update set hours_used = excluded.hours_used,
      operating_weight_kg = excluded.operating_weight_kg, attachments = excluded.attachments;
  else
    insert into public.vehicle_specs (revision_id, mileage_km, transmission, fuel, documents_up_to_date)
    values (r.id, (p_content ->> 'mileage_km')::integer, (p_content ->> 'transmission')::public.transmission,
            (p_content ->> 'fuel')::public.fuel, (p_content ->> 'documents_up_to_date')::boolean)
    on conflict (revision_id) do update set mileage_km = excluded.mileage_km,
      transmission = excluded.transmission, fuel = excluded.fuel,
      documents_up_to_date = excluded.documents_up_to_date;
  end if;

  -- Internal identifiers: never projected, not versioned.
  insert into public.asset_private_details (asset_id, serial_or_vin, plate, private_address)
  values (r.asset_id, nullif(btrim(p_content ->> 'serial_or_vin'), ''),
          nullif(upper(btrim(p_content ->> 'plate')), ''), nullif(btrim(p_content ->> 'private_address'), ''))
  on conflict (asset_id) do update set serial_or_vin = excluded.serial_or_vin,
    plate = excluded.plate, private_address = excluded.private_address;

  return v_version;
end
$$;

-- ---------------------------------------------------------------------------
-- Same owner workflow, now also available to staff for the assets they manage
-- ---------------------------------------------------------------------------
create or replace function public.submit_revision(p_revision_id uuid)
returns public.revision_status
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  r public.asset_revisions;
  v_missing text[] := '{}';
begin
  select * into r from public.asset_revisions where id = p_revision_id for update;
  if r.id is null or v_uid is null or not private.can_author_asset(r.asset_id) then
    raise exception 'revision not found' using errcode = 'P0002';
  end if;
  if r.status not in ('draft', 'changes_requested') then
    raise exception 'revision is already %', r.status using errcode = 'TLV02';
  end if;

  if char_length(btrim(r.title)) < 5 then v_missing := array_append(v_missing, 'title'); end if;
  if char_length(btrim(r.brand)) = 0 then v_missing := array_append(v_missing, 'brand'); end if;
  if char_length(btrim(r.model)) = 0 then v_missing := array_append(v_missing, 'model'); end if;
  if r.year is null then v_missing := array_append(v_missing, 'year'); end if;
  if r.condition is null then v_missing := array_append(v_missing, 'condition'); end if;
  if r.location_department is null then v_missing := array_append(v_missing, 'location_department'); end if;
  if r.location_city is null then v_missing := array_append(v_missing, 'location_city'); end if;
  if r.kind = 'machinery' and not exists (
    select 1 from public.machinery_specs s where s.revision_id = r.id and s.hours_used is not null
  ) then v_missing := array_append(v_missing, 'hours_used'); end if;
  if r.kind = 'vehicle' and not exists (
    select 1 from public.vehicle_specs s
    where s.revision_id = r.id and s.mileage_km is not null and s.transmission is not null and s.fuel is not null
  ) then v_missing := array_append(v_missing, 'vehicle_specs'); end if;

  if cardinality(v_missing) > 0 then
    raise exception 'revision is incomplete' using errcode = 'TLV03', detail = array_to_string(v_missing, ',');
  end if;

  update public.asset_revisions set status = 'submitted', submitted_at = now() where id = r.id;
  insert into public.moderation_events (asset_id, revision_id, action, actor_id)
  values (r.asset_id, r.id, 'submitted', v_uid);
  return 'submitted';
end
$$;

create or replace function public.create_revision_from_latest(p_asset_id uuid)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  a public.assets;
  base public.asset_revisions;
  v_new uuid;
begin
  select * into a from public.assets where id = p_asset_id for update;
  if a.id is null or v_uid is null or not private.can_author_asset(a.id) then
    raise exception 'asset not found' using errcode = 'P0002';
  end if;
  if exists (
    select 1 from public.asset_revisions
    where asset_id = a.id and status in ('draft', 'submitted', 'changes_requested')
  ) then
    raise exception 'there is already an open revision for this asset' using errcode = 'TLV02';
  end if;

  -- Staff may also restart from a rejected first version; owners need an approved one (RFC-003).
  select * into base from public.asset_revisions
  where asset_id = a.id and (status = 'approved' or a.owner_id is null)
  order by (status = 'approved') desc, revision_number desc limit 1;
  if base.id is null then
    raise exception 'no approved revision to start from' using errcode = 'TLV02';
  end if;

  insert into public.asset_revisions (
    asset_id, kind, based_on_revision_id, title, description, known_defects, brand, model, year, condition,
    location_department, location_city, asking_price_cop, price_visibility
  ) values (
    a.id, a.kind, base.id, base.title, base.description, base.known_defects, base.brand, base.model, base.year,
    base.condition, base.location_department, base.location_city, base.asking_price_cop,
    base.price_visibility
  ) returning id into v_new;

  insert into public.machinery_specs (revision_id, hours_used, operating_weight_kg, attachments)
  select v_new, hours_used, operating_weight_kg, attachments from public.machinery_specs where revision_id = base.id;
  insert into public.vehicle_specs (revision_id, mileage_km, transmission, fuel, documents_up_to_date)
  select v_new, mileage_km, transmission, fuel, documents_up_to_date
  from public.vehicle_specs where revision_id = base.id;
  -- Previously approved media are reused by reference, never copied or exposed anew.
  insert into public.revision_media (revision_id, media_id, asset_id, slot_id, position)
  select v_new, media_id, asset_id, slot_id, position from public.revision_media where revision_id = base.id;

  return v_new;
end
$$;

revoke all on function
  public.create_managed_asset(public.asset_kind, text, text),
  public.save_managed_draft(uuid, timestamptz, jsonb)
from public, anon, authenticated, service_role;
grant execute on function
  public.create_managed_asset(public.asset_kind, text, text),
  public.save_managed_draft(uuid, timestamptz, jsonb)
to authenticated;

-- ---------------------------------------------------------------------------
-- Search text: lower case, without accents (no extension needed)
-- ---------------------------------------------------------------------------
create function private.search_text(variadic p_parts text[]) returns text
language sql immutable
set search_path = ''
as $$
  select translate(lower(array_to_string(p_parts, ' ')), 'áéíóúüñ', 'aeiouun')
$$;
revoke all on function private.search_text(text[]) from public;
grant execute on function private.search_text(text[]) to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Inventory list: security_invoker, so the caller's own RLS decides the rows
-- (staff: everything; owner: their assets; anonymous: no privilege at all).
-- ---------------------------------------------------------------------------
create view public.staff_inventory
with (security_invoker = true)
as
select
  a.id as asset_id,
  a.reference_code,
  a.kind,
  a.category_code,
  c.label as category_label,
  a.availability,
  (a.owner_id is null) as managed_by_staff,
  a.created_at,
  r.id as latest_revision_id,
  r.revision_number,
  r.status as revision_status,
  r.title,
  r.brand,
  r.model,
  r.year,
  r.asking_price_cop,
  greatest(a.updated_at, r.updated_at) as updated_at,
  l.status as listing_status,
  l.slug,
  l.published_revision_id,
  l.last_published_at,
  private.search_text(a.reference_code, r.title, r.brand, r.model, r.location_city, c.label) as search_text
from public.assets a
join public.asset_categories c on c.code = a.category_code
join lateral (
  select * from public.asset_revisions x where x.asset_id = a.id order by x.revision_number desc limit 1
) r on true
left join public.listings l on l.asset_id = a.id;

comment on view public.staff_inventory is
  'Inventory list with the latest revision. security_invoker: rows are limited by the caller''s RLS.';

-- ---------------------------------------------------------------------------
-- Public projection: append the new public fields (same filters, same guarantees)
-- ---------------------------------------------------------------------------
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
  and r.status = 'approved';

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
  and coalesce(s.visibility, 'public') = 'public';

revoke all on public.staff_inventory, public.public_listings, public.public_listing_media
  from anon, authenticated, service_role;
grant select on public.staff_inventory to authenticated, service_role;
grant select on public.public_listings, public.public_listing_media to anon, authenticated, service_role;
