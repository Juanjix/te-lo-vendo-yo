-- RFC-003 · 2/6 · Asset domain: categories, stable assets, versioned revisions,
-- typed category specifications, photo slots, media, listings, commercial
-- authorizations and moderation history.
--
-- Separate state concepts (never one generic status):
--   1. asset_revisions.status          → submission moderation
--   2. listings.status                 → public publication
--   3. commercial_authorizations.status→ commercial authorization
--   4. assets.availability             → asset availability
--   5. negotiation / commission        → future RFCs (not modelled here)

create type public.asset_kind as enum ('machinery', 'vehicle');
create type public.revision_status as enum ('draft', 'submitted', 'changes_requested', 'approved', 'rejected');
create type public.asset_availability as enum ('available', 'reserved', 'sold', 'withdrawn');
create type public.listing_status as enum ('published', 'paused', 'withdrawn');
create type public.authorization_status as enum ('active', 'revoked');
create type public.asset_condition as enum ('excellent', 'good', 'fair', 'needs_repair');
create type public.price_visibility as enum ('shown', 'on_request');
create type public.transmission as enum ('manual', 'automatic');
create type public.fuel as enum ('gasoline', 'diesel', 'hybrid', 'electric', 'gas');
create type public.slot_visibility as enum ('public', 'verification_only');
create type public.media_status as enum ('pending', 'approved', 'rejected');
create type public.moderation_action as enum ('submitted', 'changes_requested', 'approved', 'rejected');

-- ---------------------------------------------------------------------------
-- Catalogues (configuration as data)
-- ---------------------------------------------------------------------------
create table public.asset_categories (
  code text primary key check (code ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(code) <= 40),
  kind public.asset_kind not null,
  label text not null check (char_length(label) between 2 and 60),
  active boolean not null default true,
  sort_order smallint not null default 0,
  unique (code, kind)
);

create table public.photo_slots (
  id text primary key check (id ~ '^(machinery|vehicle)\.[a-z0-9-]+$'),
  kind public.asset_kind not null,
  title text not null check (char_length(title) between 2 and 80),
  required boolean not null default false,
  sort_order smallint not null,
  visibility public.slot_visibility not null default 'public',
  active boolean not null default true,
  unique (kind, sort_order)
);

-- ---------------------------------------------------------------------------
-- Assets: stable identity. Content lives in revisions.
-- owner_id NULL = asset managed directly by staff (owner without account, e.g. WhatsApp intake).
-- ---------------------------------------------------------------------------
create sequence public.asset_machinery_code_seq;
create sequence public.asset_vehicle_code_seq;

create table public.assets (
  id uuid primary key default gen_random_uuid(),
  reference_code text not null unique check (reference_code ~ '^(TLV|VEH)-[0-9]{4,}$'),
  kind public.asset_kind not null,
  category_code text not null,
  owner_id uuid references public.profiles (id) on delete restrict,
  availability public.asset_availability not null default 'available',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, kind),
  foreign key (category_code, kind) references public.asset_categories (code, kind)
);
create index assets_owner_idx on public.assets (owner_id);

-- Private, never projected: identifiers and exact location.
create table public.asset_private_details (
  asset_id uuid primary key references public.assets (id) on delete cascade,
  serial_or_vin text check (serial_or_vin is null or serial_or_vin ~ '^[A-Za-z0-9-]{3,40}$'),
  plate text check (plate is null or plate ~ '^[A-Z0-9-]{4,10}$'),
  private_address text check (private_address is null or char_length(private_address) <= 200),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Revisions: versioned, owner-editable while open, immutable once decided.
-- Money: whole Colombian pesos in bigint (exact; COP has no minor unit in practice).
-- ---------------------------------------------------------------------------
create table public.asset_revisions (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null,
  kind public.asset_kind not null,
  revision_number integer not null check (revision_number > 0),
  based_on_revision_id uuid,
  status public.revision_status not null default 'draft',
  title text not null default '' check (char_length(title) <= 120),
  description text not null default '' check (char_length(description) <= 4000),
  brand text not null default '' check (char_length(brand) <= 60),
  model text not null default '' check (char_length(model) <= 80),
  year smallint check (year is null or year between 1950 and 2100),
  condition public.asset_condition,
  location_department text check (location_department is null or char_length(location_department) between 2 and 40),
  location_city text check (location_city is null or char_length(location_city) between 2 and 80),
  asking_price_cop bigint check (asking_price_cop is null or asking_price_cop between 1000000 and 99999999999),
  currency text not null default 'COP' check (currency = 'COP'),
  price_visibility public.price_visibility not null default 'on_request',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  submitted_at timestamptz,
  decided_at timestamptz,
  decided_by uuid references public.profiles (id) on delete set null,
  unique (asset_id, revision_number),
  unique (id, asset_id),
  unique (id, kind),
  foreign key (asset_id, kind) references public.assets (id, kind) on delete cascade,
  foreign key (based_on_revision_id, asset_id) references public.asset_revisions (id, asset_id),
  check (price_visibility = 'on_request' or asking_price_cop is not null)
);
-- At most one open revision per asset: duplicate drafts/submissions are rejected.
create unique index asset_revisions_one_open_idx on public.asset_revisions (asset_id)
  where status in ('draft', 'submitted', 'changes_requested');
create index asset_revisions_status_idx on public.asset_revisions (status);

-- Typed category specifications (one table per asset kind; see database-model.md §JSONB).
create table public.machinery_specs (
  revision_id uuid primary key,
  kind public.asset_kind not null default 'machinery' check (kind = 'machinery'),
  hours_used integer check (hours_used is null or hours_used between 0 and 200000),
  operating_weight_kg integer check (operating_weight_kg is null or operating_weight_kg between 100 and 1000000),
  foreign key (revision_id, kind) references public.asset_revisions (id, kind) on delete cascade
);

create table public.vehicle_specs (
  revision_id uuid primary key,
  kind public.asset_kind not null default 'vehicle' check (kind = 'vehicle'),
  mileage_km integer check (mileage_km is null or mileage_km between 0 and 2000000),
  transmission public.transmission,
  fuel public.fuel,
  documents_up_to_date boolean,
  foreign key (revision_id, kind) references public.asset_revisions (id, kind) on delete cascade
);

-- ---------------------------------------------------------------------------
-- Media: a file belongs to one asset; revisions select files (so an approved
-- photo can be reused by a later revision without copying it).
-- ---------------------------------------------------------------------------
create table public.asset_media (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null references public.assets (id) on delete cascade,
  bucket_id text not null check (bucket_id in ('asset-drafts', 'asset-documents')),
  object_path text not null check (char_length(object_path) <= 400),
  public_object_path text check (public_object_path is null or char_length(public_object_path) <= 400),
  mime_type text not null check (mime_type ~ '^(image|video|application)/[a-z0-9.+-]+$'),
  byte_size bigint not null check (byte_size > 0),
  width integer check (width is null or width > 0),
  height integer check (height is null or height > 0),
  status public.media_status not null default 'pending',
  uploaded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (bucket_id, object_path),
  unique (id, asset_id),
  check (status = 'approved' or public_object_path is null)
);

create table public.revision_media (
  revision_id uuid not null,
  media_id uuid not null,
  asset_id uuid not null,
  slot_id text references public.photo_slots (id),
  position smallint not null default 0 check (position between 0 and 99),
  primary key (revision_id, media_id),
  foreign key (revision_id, asset_id) references public.asset_revisions (id, asset_id) on delete cascade,
  foreign key (media_id, asset_id) references public.asset_media (id, asset_id) on delete cascade
);

-- ---------------------------------------------------------------------------
-- Publication: one listing row per asset, always pointing at an APPROVED
-- revision of the same asset.
-- ---------------------------------------------------------------------------
create table public.listings (
  asset_id uuid primary key references public.assets (id) on delete restrict,
  published_revision_id uuid not null,
  status public.listing_status not null,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  first_published_at timestamptz not null default now(),
  last_published_at timestamptz not null default now(),
  published_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now(),
  foreign key (published_revision_id, asset_id) references public.asset_revisions (id, asset_id)
);

-- ---------------------------------------------------------------------------
-- Commercial authorization: separate from moderation and publication.
-- Holds a reference to the signed agreement, never the (pending) commercial terms.
-- ---------------------------------------------------------------------------
create table public.commercial_authorizations (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null references public.assets (id) on delete cascade,
  status public.authorization_status not null default 'active',
  agreement_reference text not null check (char_length(agreement_reference) between 1 and 120),
  valid_from date not null default current_date,
  valid_until date,
  recorded_by uuid references public.profiles (id) on delete set null,
  recorded_at timestamptz not null default now(),
  revoked_by uuid references public.profiles (id) on delete set null,
  revoked_at timestamptz,
  check (valid_until is null or valid_until >= valid_from),
  check ((status = 'revoked') = (revoked_at is not null))
);
create unique index commercial_authorizations_one_active_idx
  on public.commercial_authorizations (asset_id) where status = 'active';

-- ---------------------------------------------------------------------------
-- Moderation history. Internal notes are a separate, staff-only table.
-- ---------------------------------------------------------------------------
create table public.moderation_events (
  id bigint generated always as identity primary key,
  asset_id uuid not null,
  revision_id uuid not null,
  action public.moderation_action not null,
  message_to_owner text check (message_to_owner is null or char_length(message_to_owner) <= 2000),
  actor_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (revision_id, asset_id) references public.asset_revisions (id, asset_id) on delete cascade
);
create index moderation_events_revision_idx on public.moderation_events (revision_id);

create table public.moderation_notes (
  event_id bigint primary key references public.moderation_events (id) on delete cascade,
  note text not null check (char_length(note) between 1 and 4000)
);

-- ---------------------------------------------------------------------------
-- Ownership helpers (SECURITY DEFINER: no RLS recursion, no extra grants)
-- ---------------------------------------------------------------------------
create function private.owns_asset(p_asset_id uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.assets a
    where a.id = p_asset_id and a.owner_id = (select auth.uid())
  )
$$;

create function private.revision_is_editable_by_owner(p_revision_id uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.asset_revisions r
    join public.assets a on a.id = r.asset_id
    where r.id = p_revision_id
      and a.owner_id = (select auth.uid())
      and r.status in ('draft', 'changes_requested')
  )
$$;

grant execute on function
  private.owns_asset(uuid),
  private.revision_is_editable_by_owner(uuid)
to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Integrity triggers (apply to every role, including the table owner)
-- ---------------------------------------------------------------------------

-- Assets: server-assigned identity fields.
create function private.assets_before_insert() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  new.availability := 'available';
  new.created_by := coalesce((select auth.uid()), new.created_by);
  new.reference_code := case new.kind
    when 'machinery' then 'TLV-' || lpad(nextval('public.asset_machinery_code_seq')::text, 4, '0')
    else 'VEH-' || lpad(nextval('public.asset_vehicle_code_seq')::text, 4, '0')
  end;
  return new;
end
$$;

create trigger assets_before_insert before insert on public.assets
  for each row execute function private.assets_before_insert();
create trigger assets_touch before update on public.assets
  for each row execute function private.touch_updated_at();
create trigger asset_private_details_touch before update on public.asset_private_details
  for each row execute function private.touch_updated_at();

create function private.assets_guard_identity() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.id <> old.id or new.kind <> old.kind or new.reference_code <> old.reference_code then
    raise exception 'asset identity is immutable' using errcode = 'TLV01';
  end if;
  return new;
end
$$;

create trigger assets_guard_identity before update on public.assets
  for each row execute function private.assets_guard_identity();

-- Revisions: numbering and forced initial state.
create function private.revisions_before_insert() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  -- Serialise numbering per asset.
  perform 1 from public.assets where id = new.asset_id for update;
  select coalesce(max(revision_number), 0) + 1 into new.revision_number
  from public.asset_revisions where asset_id = new.asset_id;
  new.status := 'draft';
  new.submitted_at := null;
  new.decided_at := null;
  new.decided_by := null;
  new.created_by := coalesce((select auth.uid()), new.created_by);
  return new;
end
$$;

create trigger revisions_before_insert before insert on public.asset_revisions
  for each row execute function private.revisions_before_insert();

-- Revisions: legal transitions + immutable content once submitted.
create function private.revisions_guard_update() returns trigger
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
       new.price_visibility
     ) is distinct from (
       old.title, old.description, old.brand, old.model, old.year, old.condition,
       old.location_department, old.location_city, old.asking_price_cop, old.currency,
       old.price_visibility
     ) then
    raise exception 'revision content is locked in status %', old.status using errcode = 'TLV01';
  end if;

  new.updated_at := now();
  return new;
end
$$;

create trigger revisions_guard_update before update on public.asset_revisions
  for each row execute function private.revisions_guard_update();

create function private.revisions_guard_delete() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status <> 'draft' and coalesce(current_setting('tlv.allow_purge', true), '') <> 'on' then
    raise exception 'only draft revisions can be deleted' using errcode = 'TLV01';
  end if;
  return old;
end
$$;

create trigger revisions_guard_delete before delete on public.asset_revisions
  for each row execute function private.revisions_guard_delete();

-- Specs and media selection follow the editability of their revision.
create function private.child_of_open_revision() returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_revision uuid := case when tg_op = 'DELETE' then old.revision_id else new.revision_id end;
  v_status public.revision_status;
begin
  select status into v_status from public.asset_revisions where id = v_revision;
  if v_status is null then
    return case when tg_op = 'DELETE' then old else new end; -- parent being deleted (cascade)
  end if;
  if v_status not in ('draft', 'changes_requested')
     and coalesce(current_setting('tlv.allow_purge', true), '') <> 'on' then
    raise exception 'revision % is locked (%)', v_revision, v_status using errcode = 'TLV01';
  end if;
  if tg_op = 'UPDATE' and new.revision_id <> old.revision_id then
    raise exception 'revision reference is immutable' using errcode = 'TLV01';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end
$$;

create trigger machinery_specs_open before insert or update or delete on public.machinery_specs
  for each row execute function private.child_of_open_revision();
create trigger vehicle_specs_open before insert or update or delete on public.vehicle_specs
  for each row execute function private.child_of_open_revision();
create trigger revision_media_open before insert or update or delete on public.revision_media
  for each row execute function private.child_of_open_revision();

-- Photo slot must match the asset kind.
create function private.revision_media_slot_kind() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.slot_id is not null and not exists (
    select 1 from public.photo_slots s join public.assets a on a.kind = s.kind
    where s.id = new.slot_id and a.id = new.asset_id
  ) then
    raise exception 'photo slot % does not belong to this asset kind', new.slot_id using errcode = 'TLV01';
  end if;
  return new;
end
$$;

create trigger revision_media_slot_kind before insert or update on public.revision_media
  for each row execute function private.revision_media_slot_kind();

-- Listings may only ever point at an approved revision (holds for every role).
create function private.listings_guard() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.asset_revisions r
    where r.id = new.published_revision_id and r.asset_id = new.asset_id and r.status = 'approved'
  ) then
    raise exception 'a listing can only reference an approved revision of the same asset'
      using errcode = 'TLV01';
  end if;
  new.updated_at := now();
  return new;
end
$$;

create trigger listings_guard before insert or update on public.listings
  for each row execute function private.listings_guard();

revoke all on function
  private.assets_before_insert(), private.assets_guard_identity(),
  private.revisions_before_insert(), private.revisions_guard_update(), private.revisions_guard_delete(),
  private.child_of_open_revision(), private.revision_media_slot_kind(), private.listings_guard()
from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.asset_categories enable row level security;
alter table public.photo_slots enable row level security;
alter table public.assets enable row level security;
alter table public.asset_private_details enable row level security;
alter table public.asset_revisions enable row level security;
alter table public.machinery_specs enable row level security;
alter table public.vehicle_specs enable row level security;
alter table public.asset_media enable row level security;
alter table public.revision_media enable row level security;
alter table public.listings enable row level security;
alter table public.commercial_authorizations enable row level security;
alter table public.moderation_events enable row level security;
alter table public.moderation_notes enable row level security;

-- Catalogues: public.
create policy asset_categories_read on public.asset_categories
  for select to anon, authenticated using (active or (select private.is_staff()));
create policy photo_slots_read on public.photo_slots
  for select to anon, authenticated using (active or (select private.is_staff()));

-- Assets
-- Base tables are private: owner + staff only. Anonymous visitors (and other
-- users) read published data exclusively through the public_* projection views
-- (migration 6), which never expose unapproved revisions or "on request" prices.
create policy assets_read on public.assets
  for select to authenticated
  using (owner_id = (select auth.uid()) or (select private.is_staff()));
create policy assets_owner_insert on public.assets
  for insert to authenticated
  with check (owner_id = (select auth.uid()));

-- Private details: owner and staff only.
create policy asset_private_details_read on public.asset_private_details
  for select to authenticated
  using ((select private.owns_asset(asset_id)) or (select private.is_staff()));
create policy asset_private_details_owner_insert on public.asset_private_details
  for insert to authenticated with check ((select private.owns_asset(asset_id)));
create policy asset_private_details_owner_update on public.asset_private_details
  for update to authenticated
  using ((select private.owns_asset(asset_id)))
  with check ((select private.owns_asset(asset_id)));

-- Revisions
create policy asset_revisions_read on public.asset_revisions
  for select to authenticated
  using ((select private.owns_asset(asset_id)) or (select private.is_staff()));
create policy asset_revisions_owner_insert on public.asset_revisions
  for insert to authenticated
  with check ((select private.owns_asset(asset_id)));
create policy asset_revisions_owner_update on public.asset_revisions
  for update to authenticated
  using ((select private.revision_is_editable_by_owner(id)))
  with check ((select private.owns_asset(asset_id)) and status in ('draft', 'changes_requested'));
create policy asset_revisions_owner_delete on public.asset_revisions
  for delete to authenticated
  using ((select private.owns_asset(asset_id)) and status = 'draft');

-- Specs (same rules for both kinds)
create policy machinery_specs_read on public.machinery_specs
  for select to authenticated
  using (exists (select 1 from public.asset_revisions r where r.id = revision_id));
create policy machinery_specs_owner_write on public.machinery_specs
  for all to authenticated
  using ((select private.revision_is_editable_by_owner(revision_id)))
  with check ((select private.revision_is_editable_by_owner(revision_id)));
create policy vehicle_specs_read on public.vehicle_specs
  for select to authenticated
  using (exists (select 1 from public.asset_revisions r where r.id = revision_id));
create policy vehicle_specs_owner_write on public.vehicle_specs
  for all to authenticated
  using ((select private.revision_is_editable_by_owner(revision_id)))
  with check ((select private.revision_is_editable_by_owner(revision_id)));

-- Media: owner/staff only (public media is projected by public_listing_media).
create policy asset_media_read on public.asset_media
  for select to authenticated
  using ((select private.owns_asset(asset_id)) or (select private.is_staff()));
create policy revision_media_read on public.revision_media
  for select to authenticated
  using ((select private.owns_asset(asset_id)) or (select private.is_staff()));
create policy revision_media_owner_write on public.revision_media
  for all to authenticated
  using ((select private.revision_is_editable_by_owner(revision_id)))
  with check ((select private.revision_is_editable_by_owner(revision_id)));

-- Listings: owner and staff. No write policies (workflow functions only).
create policy listings_read on public.listings
  for select to authenticated
  using ((select private.owns_asset(asset_id)) or (select private.is_staff()));

-- Commercial authorizations: owner sees their own; staff all. No write policies.
create policy commercial_authorizations_read on public.commercial_authorizations
  for select to authenticated
  using ((select private.owns_asset(asset_id)) or (select private.is_staff()));

-- Moderation: owner sees decisions on their assets; notes are staff-only.
create policy moderation_events_read on public.moderation_events
  for select to authenticated
  using ((select private.owns_asset(asset_id)) or (select private.is_staff()));
create policy moderation_notes_read on public.moderation_notes
  for select to authenticated
  using ((select private.is_staff()));

-- ---------------------------------------------------------------------------
-- Grants (explicit; column-level where owners write)
-- ---------------------------------------------------------------------------
revoke all on
  public.asset_categories, public.photo_slots, public.assets, public.asset_private_details,
  public.asset_revisions, public.machinery_specs, public.vehicle_specs, public.asset_media,
  public.revision_media, public.listings, public.commercial_authorizations,
  public.moderation_events, public.moderation_notes
from anon, authenticated;
revoke all on sequence public.asset_machinery_code_seq, public.asset_vehicle_code_seq from anon, authenticated;

grant select on public.asset_categories, public.photo_slots to anon, authenticated;

-- Anonymous visitors get NO base-table privileges (see public_* views).

-- Authenticated users (owners and staff; rows filtered by RLS).
grant select on
  public.assets, public.asset_private_details, public.asset_revisions, public.machinery_specs,
  public.vehicle_specs, public.asset_media, public.revision_media, public.commercial_authorizations,
  public.moderation_events, public.moderation_notes
to authenticated;
grant select (asset_id, published_revision_id, status, slug, first_published_at, last_published_at)
  on public.listings to authenticated;

grant insert (kind, category_code, owner_id) on public.assets to authenticated;
grant insert (asset_id, serial_or_vin, plate, private_address),
      update (serial_or_vin, plate, private_address)
  on public.asset_private_details to authenticated;

grant insert (
  asset_id, kind, based_on_revision_id, title, description, brand, model, year, condition,
  location_department, location_city, asking_price_cop, price_visibility
) on public.asset_revisions to authenticated;
grant update (
  title, description, brand, model, year, condition, location_department, location_city,
  asking_price_cop, price_visibility
) on public.asset_revisions to authenticated;
grant delete on public.asset_revisions to authenticated;

grant insert, update (hours_used, operating_weight_kg), delete on public.machinery_specs to authenticated;
grant insert, update (mileage_km, transmission, fuel, documents_up_to_date), delete on public.vehicle_specs to authenticated;
grant insert, update (slot_id, position), delete on public.revision_media to authenticated;

-- Server-only role: read access for privileged server operations (documented in
-- authentication-and-authorization.md). Writes go through the workflow functions.
grant select on all tables in schema public to service_role;
