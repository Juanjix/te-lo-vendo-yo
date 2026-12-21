-- RFC-005 · 2/4 · Owner portal and Smart Listing.
--
-- Reuses the RFC-003 model: an owner listing is an asset with an owner, a versioned revision and
-- private photos. New: fields the guided form asks for, one save function with optimistic
-- concurrency, owner photos per slot, itemised corrections and submission rules for owners.
-- Publication is untouched: nothing here can make a listing public.

-- ---------------------------------------------------------------------------
-- Profile
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column surname text not null default '' check (char_length(surname) <= 80),
  add column location_department text
    check (location_department is null or char_length(location_department) between 2 and 40),
  add column location_city text check (location_city is null or char_length(location_city) between 2 and 80),
  add column privacy_version text check (privacy_version is null or char_length(privacy_version) <= 60),
  add column privacy_accepted_at timestamptz;
grant update (surname, location_department, location_city) on public.profiles to authenticated;

-- Name, phone and accepted text version come from the sign-up form (user metadata). They are information,
-- never authorization. The time is the server's.
create or replace function private.handle_new_user() returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_clean constant text := '[[:cntrl:]]';
  v_privacy text := nullif(left(regexp_replace(coalesce(new.raw_user_meta_data ->> 'privacy_version', ''), v_clean, '', 'g'), 60), '');
  v_phone text := new.raw_user_meta_data ->> 'phone';
begin
  insert into public.profiles (id, display_name, surname, phone_e164, privacy_version, privacy_accepted_at)
  values (
    new.id,
    left(regexp_replace(coalesce(new.raw_user_meta_data ->> 'display_name', ''), v_clean, '', 'g'), 80),
    left(regexp_replace(coalesce(new.raw_user_meta_data ->> 'surname', ''), v_clean, '', 'g'), 80),
    case when v_phone ~ '^\+[1-9][0-9]{7,14}$' then v_phone end,
    v_privacy, case when v_privacy is not null then now() end
  );
  return new;
end
$$;

-- ---------------------------------------------------------------------------
-- Listing content the guided form needs
-- ---------------------------------------------------------------------------
create type public.maintenance_records as enum ('complete', 'partial', 'none');
create type public.operating_state as enum ('working', 'working_with_issues', 'not_working');

alter table public.asset_revisions
  add column operating_state public.operating_state,
  add column maintenance public.maintenance_records,
  -- «No lo sé / no funciona el medidor»: an honest answer, not a missing one.
  add column usage_unknown boolean not null default false,
  add column no_known_defects boolean not null default false,
  -- For the team only: never projected.
  add column owner_note text not null default '' check (char_length(owner_note) <= 1000),
  add column declaration_version text check (declaration_version is null or char_length(declaration_version) <= 60);

alter table public.photo_slots
  add column max_photos smallint not null default 1 check (max_photos between 1 and 10);
update public.photo_slots set max_photos = 6 where id in ('vehicle.defects', 'machinery.defects');
update public.photo_slots set max_photos = 4 where id = 'machinery.attachments';

-- Automatic observations about a photo. Advisory: they never reject a photo or verify the asset.
alter table public.asset_media
  add column quality_flags text[] not null default '{}'
    check (quality_flags <@ array['dark', 'bright', 'blurry', 'small', 'duplicate']::text[]),
  add column perceptual_hash text check (perceptual_hash is null or perceptual_hash ~ '^[0-9a-f]{16}$');

-- Same creation request, same listing: a double tap or a retry never creates two.
alter table public.assets add column client_key uuid;
create unique index assets_owner_client_key_idx on public.assets (owner_id, client_key) where client_key is not null;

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
       new.price_visibility, new.known_defects, new.operating_state, new.maintenance,
       new.usage_unknown, new.no_known_defects, new.owner_note, new.declaration_version
     ) is distinct from (
       old.title, old.description, old.brand, old.model, old.year, old.condition,
       old.location_department, old.location_city, old.asking_price_cop, old.currency,
       old.price_visibility, old.known_defects, old.operating_state, old.maintenance,
       old.usage_unknown, old.no_known_defects, old.owner_note, old.declaration_version
     ) then
    raise exception 'revision content is locked in status %', old.status using errcode = 'TLV01';
  end if;

  new.updated_at := now();
  return new;
end
$$;

-- ---------------------------------------------------------------------------
-- Corrections: each one points at a field or a photo, so the owner knows what to touch
-- ---------------------------------------------------------------------------
create table public.revision_corrections (
  id uuid primary key default gen_random_uuid(),
  revision_id uuid not null,
  asset_id uuid not null,
  event_id bigint not null references public.moderation_events (id) on delete cascade,
  target_kind text not null check (target_kind in ('field', 'photo', 'general')),
  target text check (target is null or target ~ '^[a-z0-9_.-]{2,60}$'),
  message text not null check (char_length(btrim(message)) between 3 and 500),
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (revision_id, asset_id) references public.asset_revisions (id, asset_id) on delete cascade,
  check ((target_kind = 'general') = (target is null))
);
create index revision_corrections_revision_idx on public.revision_corrections (revision_id);
create index revision_corrections_event_idx on public.revision_corrections (event_id);
alter table public.revision_corrections enable row level security;
create policy revision_corrections_read on public.revision_corrections
  for select to authenticated
  using ((select private.owns_asset(asset_id)) or (select private.is_staff()));
revoke all on public.revision_corrections from anon, authenticated, service_role;
grant select on public.revision_corrections to authenticated, service_role;

create function private.resolve_corrections(p_revision_id uuid, p_kind text, p_targets text[]) returns void
language sql security definer
set search_path = ''
as $$
  update public.revision_corrections set resolved_at = now()
  where revision_id = p_revision_id and target_kind = p_kind and target = any (p_targets) and resolved_at is null
$$;

-- ---------------------------------------------------------------------------
-- One writer for the content of a draft, shared by staff and owners
-- ---------------------------------------------------------------------------
create function private.draft_content(p_revision_id uuid) returns jsonb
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
    'serial_or_vin', p.serial_or_vin, 'plate', p.plate, 'private_address', p.private_address
  )
  from public.asset_revisions r
  left join public.machinery_specs ms on ms.revision_id = r.id
  left join public.vehicle_specs vs on vs.revision_id = r.id
  left join public.asset_private_details p on p.asset_id = r.asset_id
  where r.id = p_revision_id
$$;

create function private.write_draft_content(r public.asset_revisions, c jsonb) returns timestamptz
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
    insert into public.machinery_specs (revision_id, hours_used, operating_weight_kg, attachments)
    values (r.id, (c ->> 'hours_used')::integer, (c ->> 'operating_weight_kg')::integer,
            btrim(coalesce(c ->> 'attachments', '')))
    on conflict (revision_id) do update set hours_used = excluded.hours_used,
      operating_weight_kg = excluded.operating_weight_kg, attachments = excluded.attachments;
  else
    insert into public.vehicle_specs (revision_id, mileage_km, transmission, fuel, documents_up_to_date)
    values (r.id, (c ->> 'mileage_km')::integer, (c ->> 'transmission')::public.transmission,
            (c ->> 'fuel')::public.fuel, (c ->> 'documents_up_to_date')::boolean)
    on conflict (revision_id) do update set mileage_km = excluded.mileage_km,
      transmission = excluded.transmission, fuel = excluded.fuel,
      documents_up_to_date = excluded.documents_up_to_date;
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

-- Fields the staff form does not send are kept as they were.
create or replace function public.save_managed_draft(p_revision_id uuid, p_expected_version timestamptz, p_content jsonb)
returns timestamptz
language plpgsql security definer
set search_path = ''
as $$
declare
  r public.asset_revisions := private.require_managed_draft(p_revision_id);
begin
  if r.updated_at is distinct from p_expected_version then
    raise exception 'the draft changed since it was opened' using errcode = 'TLV06';
  end if;
  return private.write_draft_content(r, private.draft_content(r.id) || p_content);
end
$$;

-- ---------------------------------------------------------------------------
-- Owner: start, save, discard
-- ---------------------------------------------------------------------------
create function private.require_owner_draft(p_revision_id uuid) returns public.asset_revisions
language plpgsql security definer
set search_path = ''
as $$
declare
  r public.asset_revisions;
begin
  select * into r from public.asset_revisions where id = p_revision_id for update;
  if r.id is null or (select auth.uid()) is null or not private.owns_asset(r.asset_id) then
    raise exception 'revision not found' using errcode = 'P0002';
  end if;
  if r.status not in ('draft', 'changes_requested') then
    raise exception 'revision is already %', r.status using errcode = 'TLV02';
  end if;
  return r;
end
$$;

-- Abuse limit, for every path that creates an owned asset: unsubmitted first versions per owner.
create function private.assets_owner_quota() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.owner_id is not null then
    perform pg_advisory_xact_lock(hashtextextended(new.owner_id::text, 5));
    if (select count(*) from public.assets a
        where a.owner_id = new.owner_id
          and not exists (select 1 from public.asset_revisions r where r.asset_id = a.id and r.submitted_at is not null)
       ) >= 15 then
      raise exception 'too many unfinished listings' using errcode = 'TLV07';
    end if;
  end if;
  return new;
end
$$;
create trigger assets_owner_quota before insert on public.assets
  for each row execute function private.assets_owner_quota();

create function public.start_owner_listing(p_client_key uuid, p_kind public.asset_kind, p_category_code text)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_asset uuid;
  v_revision uuid;
begin
  if v_uid is null then
    raise exception 'sign-in required' using errcode = '42501';
  end if;
  if p_client_key is null or not exists (
    select 1 from public.asset_categories where code = p_category_code and kind = p_kind and active
  ) then
    raise exception 'unknown category' using errcode = 'TLV01';
  end if;
  select id into v_asset from public.assets where owner_id = v_uid and client_key = p_client_key;
  if v_asset is not null then
    return v_asset;
  end if;
  insert into public.assets (kind, category_code, owner_id, client_key)
  values (p_kind, p_category_code, v_uid, p_client_key)
  on conflict (owner_id, client_key) where client_key is not null do nothing
  returning id into v_asset;
  if v_asset is null then
    select id into v_asset from public.assets where owner_id = v_uid and client_key = p_client_key;
    return v_asset;
  end if;
  insert into public.asset_revisions (asset_id, kind) values (v_asset, p_kind) returning id into v_revision;
  if p_kind = 'machinery' then
    insert into public.machinery_specs (revision_id) values (v_revision);
  else
    insert into public.vehicle_specs (revision_id) values (v_revision);
  end if;
  return v_asset;
end
$$;

-- Autosave. p_patch holds only the fields that changed. Retrying a save whose answer was lost is
-- harmless: if everything in the patch is already stored, the current version is returned.
create function public.save_owner_draft(p_revision_id uuid, p_expected_version timestamptz, p_patch jsonb)
returns timestamptz
language plpgsql security definer
set search_path = ''
as $$
declare
  r public.asset_revisions := private.require_owner_draft(p_revision_id);
  v_current jsonb := private.draft_content(p_revision_id);
  v_next jsonb;
  v_changed text[];
  v_version timestamptz;
  v_category text := p_patch ->> 'category_code';
begin
  if jsonb_typeof(p_patch) is distinct from 'object' then
    raise exception 'invalid patch' using errcode = 'TLV01';
  end if;
  v_next := v_current || (
    select coalesce(jsonb_object_agg(key, value), '{}') from jsonb_each(p_patch) where v_current ? key
  );
  select coalesce(array_agg(key), '{}') into v_changed
  from jsonb_each(v_next) n where n.value is distinct from v_current -> n.key;

  if v_category is not null and v_category <> (select category_code from public.assets where id = r.asset_id) then
    if exists (select 1 from public.asset_revisions where asset_id = r.asset_id and status = 'approved') then
      raise exception 'the category of an approved asset cannot change' using errcode = 'TLV02';
    end if;
    if not exists (select 1 from public.asset_categories where code = v_category and kind = r.kind and active) then
      raise exception 'unknown category' using errcode = 'TLV01';
    end if;
    v_changed := array_append(v_changed, 'category_code');
  end if;

  if cardinality(v_changed) = 0 then
    return r.updated_at;
  end if;
  if r.updated_at is distinct from p_expected_version then
    raise exception 'the draft changed since it was opened' using errcode = 'TLV06';
  end if;
  if 'category_code' = any (v_changed) then
    update public.assets set category_code = v_category where id = r.asset_id;
  end if;
  v_version := private.write_draft_content(r, v_next);
  perform private.resolve_corrections(r.id, 'field', v_changed);
  return v_version;
end
$$;

-- Throws away an unsent draft. A listing never sent disappears completely; otherwise only the
-- unsent version does. Sent, corrected or decided versions are history and stay.
create function public.discard_owner_draft(p_revision_id uuid) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  r public.asset_revisions := private.require_owner_draft(p_revision_id);
begin
  if r.status <> 'draft' then
    raise exception 'only unsent drafts can be discarded' using errcode = 'TLV02';
  end if;
  if exists (select 1 from public.asset_revisions where asset_id = r.asset_id and id <> r.id) then
    delete from public.asset_revisions where id = r.id;
    delete from public.asset_media m
    where m.asset_id = r.asset_id and m.status = 'pending' and m.public_object_path is null
      and not exists (select 1 from public.revision_media rm where rm.media_id = m.id);
  else
    delete from public.assets where id = r.asset_id;
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- Owner photos: one per slot (some slots take several), ordered by slot, so the cover is always the
-- general view. The owner never has to sort anything.
-- ---------------------------------------------------------------------------
create function private.arrange_by_slot(p_revision_id uuid) returns void
language sql security definer
set search_path = ''
as $$
  update public.revision_media rm set position = o.n - 1
  from (
    select x.media_id, row_number() over (order by s.sort_order nulls last, m.created_at, m.id) as n
    from public.revision_media x
    join public.asset_media m on m.id = x.media_id
    left join public.photo_slots s on s.id = x.slot_id
    where x.revision_id = p_revision_id
  ) o
  where rm.revision_id = p_revision_id and rm.media_id = o.media_id and rm.position <> o.n - 1
$$;

-- p_object_path ends in the upload id chosen by the client: repeating an upload returns the same photo.
create function public.attach_owner_media(
  p_revision_id uuid, p_slot_id text, p_object_path text, p_byte_size bigint, p_width integer, p_height integer,
  p_hash text, p_flags text[], p_replace_media_id uuid default null
) returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  r public.asset_revisions := private.require_owner_draft(p_revision_id);
  s public.photo_slots;
  v_media uuid;
  v_old uuid;
begin
  select rm.media_id into v_media
  from public.asset_media m join public.revision_media rm on rm.media_id = m.id and rm.revision_id = r.id
  where m.bucket_id = 'asset-drafts' and m.object_path = p_object_path;
  if v_media is not null then
    return v_media;
  end if;

  select * into s from public.photo_slots where id = p_slot_id and kind = r.kind and active;
  if s.id is null
     or p_object_path not like (select auth.uid()) || '/' || r.asset_id || '/' || r.id || '/' || s.id || '/%.webp'
     or not exists (select 1 from storage.objects o where o.bucket_id = 'asset-drafts' and o.name = p_object_path) then
    raise exception 'file does not belong to this photo slot' using errcode = 'TLV01';
  end if;
  if p_replace_media_id is not null then
    select media_id into v_old from public.revision_media
    where revision_id = r.id and media_id = p_replace_media_id and slot_id = s.id;
    if v_old is null then
      raise exception 'photo to replace not found' using errcode = 'P0002';
    end if;
  elsif (select count(*) from public.revision_media where revision_id = r.id and slot_id = s.id) >= s.max_photos then
    raise exception 'photo slot is full' using errcode = 'TLV02';
  end if;

  insert into public.asset_media
    (asset_id, bucket_id, object_path, mime_type, byte_size, width, height, uploaded_by, perceptual_hash, quality_flags)
  values (r.asset_id, 'asset-drafts', p_object_path, 'image/webp', p_byte_size, p_width, p_height,
          (select auth.uid()), p_hash, coalesce(p_flags, '{}'))
  returning id into v_media;
  if v_old is not null then
    delete from public.revision_media where revision_id = r.id and media_id = v_old;
    perform private.drop_media_if_unused(v_old);
  end if;
  insert into public.revision_media (revision_id, media_id, asset_id, slot_id, position)
  values (r.id, v_media, r.asset_id, s.id, 99);
  perform private.arrange_by_slot(r.id);
  perform private.resolve_corrections(r.id, 'photo', array[s.id]);
  return v_media;
end
$$;

create function public.detach_owner_media(p_revision_id uuid, p_media_id uuid) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  r public.asset_revisions := private.require_owner_draft(p_revision_id);
begin
  delete from public.revision_media where revision_id = r.id and media_id = p_media_id;
  if not found then
    raise exception 'photo not found' using errcode = 'P0002';
  end if;
  perform private.drop_media_if_unused(p_media_id);
  perform private.arrange_by_slot(r.id);
end
$$;

-- «Ya lo corregí»: for comments that a change of field or photo does not resolve by itself.
create function public.set_correction_resolved(p_correction_id uuid, p_resolved boolean) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  c public.revision_corrections;
begin
  select * into c from public.revision_corrections where id = p_correction_id;
  if c.id is null then
    raise exception 'correction not found' using errcode = 'P0002';
  end if;
  perform private.require_owner_draft(c.revision_id);
  update public.revision_corrections
  set resolved_at = case when p_resolved then coalesce(resolved_at, now()) end where id = c.id;
end
$$;

-- Per-revision cap on private files, on top of the RFC-003 path rules.
create or replace function private.storage_draft_path_ok(p_name text) returns boolean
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
    )
    and (
      select count(*) from storage.objects o
      where o.bucket_id = 'asset-drafts'
        and o.name like v_parts[1] || '/' || v_parts[2] || '/' || v_parts[3] || '/%'
    ) < 80;
end
$$;

-- A file in use is never deletable; the rest only while its version is open or was discarded.
create or replace function private.storage_draft_deletable(p_name text) returns boolean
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
    and not exists (select 1 from public.asset_media m where m.bucket_id = 'asset-drafts' and m.object_path = p_name)
    and (
      private.revision_is_editable_by_owner(v_parts[3]::uuid)
      or not exists (select 1 from public.asset_revisions r where r.id = v_parts[3]::uuid)
    );
end
$$;

-- ---------------------------------------------------------------------------
-- Submission
-- ---------------------------------------------------------------------------
create function private.missing_content(r public.asset_revisions) returns text[]
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v text[] := '{}';
begin
  if char_length(btrim(r.title)) < 5 then v := array_append(v, 'title'); end if;
  if char_length(btrim(r.brand)) = 0 then v := array_append(v, 'brand'); end if;
  if char_length(btrim(r.model)) = 0 then v := array_append(v, 'model'); end if;
  if r.year is null then v := array_append(v, 'year'); end if;
  if r.condition is null then v := array_append(v, 'condition'); end if;
  if r.location_department is null then v := array_append(v, 'location_department'); end if;
  if r.location_city is null then v := array_append(v, 'location_city'); end if;
  if r.kind = 'machinery' and not r.usage_unknown and not exists (
    select 1 from public.machinery_specs s where s.revision_id = r.id and s.hours_used is not null
  ) then v := array_append(v, 'hours_used'); end if;
  if r.kind = 'vehicle' and not exists (
    select 1 from public.vehicle_specs s
    where s.revision_id = r.id and (s.mileage_km is not null or r.usage_unknown)
      and s.transmission is not null and s.fuel is not null
  ) then v := array_append(v, 'vehicle_specs'); end if;
  return v;
end
$$;

-- What an owner still has to complete: content, honest declarations about the state, every required
-- photo of the category (with its file) and every correction asked by the team.
create function private.missing_for_owner(r public.asset_revisions) returns text[]
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v text[] := private.missing_content(r);
begin
  if r.operating_state is null then v := array_append(v, 'operating_state'); end if;
  if btrim(r.known_defects) = '' and not r.no_known_defects then v := array_append(v, 'known_defects'); end if;
  v := v || array(
    select 'photo:' || s.id from public.photo_slots s
    where s.kind = r.kind and s.required and s.active and not exists (
      select 1 from public.revision_media rm
      join public.asset_media m on m.id = rm.media_id
      join storage.objects o on o.bucket_id = m.bucket_id and o.name = m.object_path
      where rm.revision_id = r.id and rm.slot_id = s.id
    )
    order by s.sort_order
  );
  if exists (select 1 from public.revision_corrections c where c.revision_id = r.id and c.resolved_at is null) then
    v := array_append(v, 'corrections');
  end if;
  return v;
end
$$;

create function private.mark_submitted(r public.asset_revisions, p_missing text[]) returns public.revision_status
language plpgsql security definer
set search_path = ''
as $$
begin
  if cardinality(p_missing) > 0 then
    raise exception 'revision is incomplete' using errcode = 'TLV03', detail = array_to_string(p_missing, ',');
  end if;
  update public.asset_revisions set status = 'submitted', submitted_at = now() where id = r.id;
  insert into public.moderation_events (asset_id, revision_id, action, actor_id)
  values (r.asset_id, r.id, 'submitted', (select auth.uid()));
  return 'submitted';
end
$$;

-- Staff only from now on: owners go through submit_owner_listing, which asks for more.
create or replace function public.submit_revision(p_revision_id uuid)
returns public.revision_status
language plpgsql security definer
set search_path = ''
as $$
declare
  r public.asset_revisions := private.require_managed_draft(p_revision_id);
begin
  return private.mark_submitted(r, private.missing_content(r));
end
$$;

create function public.submit_owner_listing(
  p_revision_id uuid, p_expected_version timestamptz, p_declaration_version text
) returns public.revision_status
language plpgsql security definer
set search_path = ''
as $$
declare
  r public.asset_revisions := private.require_owner_draft(p_revision_id);
begin
  if r.updated_at is distinct from p_expected_version then
    raise exception 'the draft changed since it was reviewed' using errcode = 'TLV06';
  end if;
  if char_length(btrim(coalesce(p_declaration_version, ''))) < 3 then
    raise exception 'the owner declaration is required' using errcode = 'TLV03', detail = 'declaration';
  end if;
  update public.asset_revisions set declaration_version = btrim(p_declaration_version) where id = r.id returning * into r;
  return private.mark_submitted(r, private.missing_for_owner(r));
end
$$;

create function public.owner_listing_missing(p_revision_id uuid) returns text[]
language plpgsql stable security definer
set search_path = ''
as $$
declare
  r public.asset_revisions;
begin
  select * into r from public.asset_revisions where id = p_revision_id;
  if r.id is null or not (private.owns_asset(r.asset_id) or private.is_staff()) then
    raise exception 'revision not found' using errcode = 'P0002';
  end if;
  return private.missing_for_owner(r);
end
$$;

-- ---------------------------------------------------------------------------
-- Staff: itemised corrections, in the same transaction as the decision
-- ---------------------------------------------------------------------------
create function public.request_listing_corrections(
  p_revision_id uuid, p_items jsonb, p_message text default null, p_internal_note text default null
) returns public.revision_status
language plpgsql security definer
set search_path = ''
as $$
declare
  v_message text := btrim(coalesce(p_message, ''));
  v_count integer;
begin
  perform private.require_staff();
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 30 then
    raise exception 'between 1 and 30 corrections are required' using errcode = 'TLV03', detail = 'corrections';
  end if;
  if v_message = '' then
    v_message := 'Revisá los puntos marcados y volvé a enviarla.';
  end if;
  perform private.decide_revision(p_revision_id, 'changes_requested', 'changes_requested', v_message, p_internal_note);
  insert into public.revision_corrections (revision_id, asset_id, event_id, target_kind, target, message)
  select e.revision_id, e.asset_id, e.id, i ->> 'kind', nullif(i ->> 'target', ''), btrim(i ->> 'message')
  from jsonb_array_elements(p_items) i,
       lateral (select * from public.moderation_events where revision_id = p_revision_id order by id desc limit 1) e
  where i ->> 'kind' <> 'photo' or exists (
    select 1 from public.photo_slots s join public.asset_revisions r on r.kind = s.kind
    where s.id = i ->> 'target' and r.id = p_revision_id
  );
  get diagnostics v_count = row_count;
  if v_count <> jsonb_array_length(p_items) then
    raise exception 'a correction points to an unknown photo' using errcode = 'TLV01';
  end if;
  return 'changes_requested';
end
$$;

-- Contact of the owner, for the people who moderate. Reads auth.users, so it is a function.
create function public.owner_contact(p_asset_id uuid)
returns table (display_name text, surname text, phone_e164 text, email text)
language plpgsql stable security definer
set search_path = ''
as $$
begin
  perform private.require_staff();
  return query
    select p.display_name, p.surname, p.phone_e164, u.email::text
    from public.assets a join public.profiles p on p.id = a.owner_id join auth.users u on u.id = p.id
    where a.id = p_asset_id;
end
$$;

-- New columns travel to the next version. Same rules as before.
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
  private.resolve_corrections(uuid, text, text[]), private.draft_content(uuid),
  private.write_draft_content(public.asset_revisions, jsonb), private.require_owner_draft(uuid),
  private.assets_owner_quota(), private.arrange_by_slot(uuid), private.missing_content(public.asset_revisions),
  private.missing_for_owner(public.asset_revisions), private.mark_submitted(public.asset_revisions, text[]),
  public.start_owner_listing(uuid, public.asset_kind, text), public.save_owner_draft(uuid, timestamptz, jsonb),
  public.discard_owner_draft(uuid),
  public.attach_owner_media(uuid, text, text, bigint, integer, integer, text, text[], uuid),
  public.detach_owner_media(uuid, uuid), public.set_correction_resolved(uuid, boolean),
  public.submit_owner_listing(uuid, timestamptz, text), public.owner_listing_missing(uuid),
  public.request_listing_corrections(uuid, jsonb, text, text), public.owner_contact(uuid)
from public, anon, authenticated, service_role;
grant execute on function
  public.start_owner_listing(uuid, public.asset_kind, text), public.save_owner_draft(uuid, timestamptz, jsonb),
  public.discard_owner_draft(uuid),
  public.attach_owner_media(uuid, text, text, bigint, integer, integer, text, text[], uuid),
  public.detach_owner_media(uuid, uuid), public.set_correction_resolved(uuid, boolean),
  public.submit_owner_listing(uuid, timestamptz, text), public.owner_listing_missing(uuid),
  public.request_listing_corrections(uuid, jsonb, text, text), public.owner_contact(uuid)
to authenticated;

-- ---------------------------------------------------------------------------
-- Lists (security_invoker: the caller's RLS decides the rows)
-- ---------------------------------------------------------------------------
-- Even for someone who is also staff, only their OWN listings.
create view public.my_listings
with (security_invoker = true)
as
select
  a.id as asset_id, a.reference_code, a.kind, c.label as category_label, a.availability,
  r.id as revision_id, r.revision_number, r.status as revision_status, r.title, r.brand, r.model, r.year,
  r.updated_at, r.submitted_at, l.status as listing_status, l.slug, l.published_revision_id,
  exists (
    select 1 from public.commercial_authorizations ca
    where ca.asset_id = a.id and ca.status = 'active'
      and ca.valid_from <= current_date and (ca.valid_until is null or ca.valid_until >= current_date)
  ) as authorized,
  (select count(*) from public.revision_corrections rc where rc.revision_id = r.id and rc.resolved_at is null)::int
    as open_corrections,
  (select rm.media_id from public.revision_media rm where rm.revision_id = r.id order by rm.position limit 1)
    as cover_media_id
from public.assets a
join public.asset_categories c on c.code = a.category_code
join lateral (
  select * from public.asset_revisions x where x.asset_id = a.id order by x.revision_number desc limit 1
) r on true
left join public.listings l on l.asset_id = a.id
where a.owner_id = (select auth.uid());

-- Owner submissions, for moderation.
create view public.moderation_queue
with (security_invoker = true)
as
select
  a.id as asset_id, a.reference_code, a.kind, c.label as category_label, a.availability,
  r.id as revision_id, r.revision_number, r.status as revision_status, r.title, r.submitted_at, r.updated_at,
  l.status as listing_status,
  (l.published_revision_id is not distinct from r.id and l.status = 'published') as latest_is_published,
  btrim(p.display_name || ' ' || p.surname) as owner_name,
  exists (
    select 1 from public.commercial_authorizations ca
    where ca.asset_id = a.id and ca.status = 'active'
      and ca.valid_from <= current_date and (ca.valid_until is null or ca.valid_until >= current_date)
  ) as authorized,
  (select count(*) from public.revision_media rm where rm.revision_id = r.id)::int as photo_count,
  (select count(*) from public.revision_media rm join public.asset_media m on m.id = rm.media_id
   where rm.revision_id = r.id and cardinality(m.quality_flags) > 0)::int as flagged_photos,
  (select count(*) from public.photo_slots s
   where s.kind = a.kind and s.required and s.active
     and not exists (select 1 from public.revision_media rm where rm.revision_id = r.id and rm.slot_id = s.id))::int
    as missing_photos,
  (select count(*) from public.revision_corrections rc where rc.revision_id = r.id and rc.resolved_at is null)::int
    as open_corrections
from public.assets a
join public.asset_categories c on c.code = a.category_code
join public.profiles p on p.id = a.owner_id
join lateral (
  select * from public.asset_revisions x where x.asset_id = a.id order by x.revision_number desc limit 1
) r on true
left join public.listings l on l.asset_id = a.id
where (select private.is_staff());

create index asset_revisions_submitted_idx on public.asset_revisions (submitted_at) where status = 'submitted';

revoke all on public.my_listings, public.moderation_queue from anon, authenticated, service_role;
grant select on public.my_listings, public.moderation_queue to authenticated;

-- ---------------------------------------------------------------------------
-- Public projection: append the new public fields. owner_note is deliberately not here.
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
  r.operating_state, r.maintenance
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
