-- Product Experience V1: optional technical fields for the listing sheet.
--   vehicles:  drivetrain, engine displacement (cc), colour
--   machinery: engine model, net power (kW)
-- All nullable: an unknown value stays empty and the sheet omits it. They follow the same path as
-- the existing specs: one writer (private.write_draft_content), copied into every new revision,
-- versioned with the revision, approved with it and projected only from the published revision.

create type public.drivetrain as enum ('4x2', '4x4', 'awd');

alter table public.vehicle_specs
  add column drivetrain public.drivetrain,
  add column engine_cc integer check (engine_cc is null or engine_cc between 50 and 20000),
  add column color text check (color is null or char_length(color) between 1 and 40);

alter table public.machinery_specs
  add column engine_model text check (engine_model is null or char_length(engine_model) between 1 and 60),
  add column net_power_kw integer check (net_power_kw is null or net_power_kw between 1 and 2000);

comment on column public.vehicle_specs.drivetrain is 'Traction as the maker names it; null when not verified.';
comment on column public.machinery_specs.net_power_kw is 'Net power in kW from the maker sheet; null when not verified.';

-- Same column-level privilege as the other spec fields (RLS still limits rows to open revisions).
grant update (drivetrain, engine_cc, color) on public.vehicle_specs to authenticated;
grant update (engine_model, net_power_kw) on public.machinery_specs to authenticated;

-- ---------------------------------------------------------------------------
-- The single writer and reader of draft content, now with the new fields.
-- ---------------------------------------------------------------------------
create or replace function private.draft_content(p_revision_id uuid) returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'title', r.title, 'description', r.description, 'known_defects', r.known_defects,
    'brand', r.brand, 'model', r.model, 'year', r.year, 'condition', r.condition,
    'location_department', r.location_department, 'location_city', r.location_city,
    'asking_price_cop', r.asking_price_cop, 'price_visibility', r.price_visibility,
    'operating_state', r.operating_state, 'maintenance', r.maintenance,
    'usage_unknown', r.usage_unknown, 'no_known_defects', r.no_known_defects, 'owner_note', r.owner_note,
    'hours_used', ms.hours_used, 'operating_weight_kg', ms.operating_weight_kg,
    'attachments', coalesce(ms.attachments, ''),
    'mileage_km', vs.mileage_km, 'transmission', vs.transmission, 'fuel', vs.fuel,
    'documents_up_to_date', vs.documents_up_to_date,
    'drivetrain', vs.drivetrain, 'engine_cc', vs.engine_cc, 'color', coalesce(vs.color, ''),
    'engine_model', coalesce(ms.engine_model, ''), 'net_power_kw', ms.net_power_kw,
    'serial_or_vin', p.serial_or_vin, 'plate', p.plate, 'private_address', p.private_address
  )
  from public.asset_revisions r
  left join public.machinery_specs ms on ms.revision_id = r.id
  left join public.vehicle_specs vs on vs.revision_id = r.id
  left join public.asset_private_details p on p.asset_id = r.asset_id
  where r.id = p_revision_id
$$;

create or replace function private.write_draft_content(r public.asset_revisions, c jsonb) returns timestamptz
language plpgsql security definer
set search_path = ''
as $$
declare
  v_version timestamptz;
begin
  update public.asset_revisions set
    title = btrim(coalesce(c ->> 'title', '')),
    description = btrim(coalesce(c ->> 'description', '')),
    known_defects = btrim(coalesce(c ->> 'known_defects', '')),
    brand = btrim(coalesce(c ->> 'brand', '')),
    model = btrim(coalesce(c ->> 'model', '')),
    year = (c ->> 'year')::smallint,
    condition = (c ->> 'condition')::public.asset_condition,
    location_department = nullif(btrim(c ->> 'location_department'), ''),
    location_city = nullif(btrim(c ->> 'location_city'), ''),
    asking_price_cop = (c ->> 'asking_price_cop')::bigint,
    price_visibility = coalesce((c ->> 'price_visibility')::public.price_visibility, 'on_request'),
    operating_state = (c ->> 'operating_state')::public.operating_state,
    maintenance = (c ->> 'maintenance')::public.maintenance_records,
    usage_unknown = coalesce((c ->> 'usage_unknown')::boolean, false),
    no_known_defects = coalesce((c ->> 'no_known_defects')::boolean, false),
    owner_note = btrim(coalesce(c ->> 'owner_note', ''))
  where id = r.id
  returning updated_at into v_version;

  if r.kind = 'machinery' then
    insert into public.machinery_specs (revision_id, hours_used, operating_weight_kg, attachments, engine_model, net_power_kw)
    values (r.id, (c ->> 'hours_used')::integer, (c ->> 'operating_weight_kg')::integer,
            btrim(coalesce(c ->> 'attachments', '')), nullif(btrim(c ->> 'engine_model'), ''),
            (c ->> 'net_power_kw')::integer)
    on conflict (revision_id) do update set hours_used = excluded.hours_used,
      operating_weight_kg = excluded.operating_weight_kg, attachments = excluded.attachments,
      engine_model = excluded.engine_model, net_power_kw = excluded.net_power_kw;
  else
    insert into public.vehicle_specs (revision_id, mileage_km, transmission, fuel, documents_up_to_date,
                                     drivetrain, engine_cc, color)
    values (r.id, (c ->> 'mileage_km')::integer, (c ->> 'transmission')::public.transmission,
            (c ->> 'fuel')::public.fuel, (c ->> 'documents_up_to_date')::boolean,
            (c ->> 'drivetrain')::public.drivetrain, (c ->> 'engine_cc')::integer,
            nullif(btrim(c ->> 'color'), ''))
    on conflict (revision_id) do update set mileage_km = excluded.mileage_km,
      transmission = excluded.transmission, fuel = excluded.fuel,
      documents_up_to_date = excluded.documents_up_to_date, drivetrain = excluded.drivetrain,
      engine_cc = excluded.engine_cc, color = excluded.color;
  end if;

  -- Internal identifiers: never projected, not versioned.
  insert into public.asset_private_details (asset_id, serial_or_vin, plate, private_address)
  values (r.asset_id, nullif(btrim(c ->> 'serial_or_vin'), ''),
          nullif(upper(btrim(c ->> 'plate')), ''), nullif(btrim(c ->> 'private_address'), ''))
  on conflict (asset_id) do update set serial_or_vin = excluded.serial_or_vin,
    plate = excluded.plate, private_address = excluded.private_address;
  return v_version;
end
$$;


-- ---------------------------------------------------------------------------
-- A new revision starts from the approved one, new fields included.
-- ---------------------------------------------------------------------------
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
    location_department, location_city, asking_price_cop, price_visibility,
    operating_state, maintenance, usage_unknown, no_known_defects, owner_note
  ) values (
    a.id, a.kind, base.id, base.title, base.description, base.known_defects, base.brand, base.model, base.year,
    base.condition, base.location_department, base.location_city, base.asking_price_cop, base.price_visibility,
    base.operating_state, base.maintenance, base.usage_unknown, base.no_known_defects, base.owner_note
  ) returning id into v_new;

  insert into public.machinery_specs (revision_id, hours_used, operating_weight_kg, attachments, engine_model, net_power_kw)
  select v_new, hours_used, operating_weight_kg, attachments, engine_model, net_power_kw from public.machinery_specs where revision_id = base.id;
  insert into public.vehicle_specs (revision_id, mileage_km, transmission, fuel, documents_up_to_date,
                                   drivetrain, engine_cc, color)
  select v_new, mileage_km, transmission, fuel, documents_up_to_date, drivetrain, engine_cc, color
  from public.vehicle_specs where revision_id = base.id;
  -- Previously approved media are reused by reference, never copied or exposed anew.
  insert into public.revision_media (revision_id, media_id, asset_id, slot_id, position)
  select v_new, media_id, asset_id, slot_id, position from public.revision_media where revision_id = base.id;

  return v_new;
end
$$;


-- ---------------------------------------------------------------------------
-- Public projection: the new fields are appended (owner_note and private details stay out).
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
    as search_text,
  r.operating_state, r.maintenance,
  ms.engine_model, ms.net_power_kw, vs.drivetrain, vs.engine_cc, vs.color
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
