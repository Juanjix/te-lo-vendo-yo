-- RFC-003 · 3/6 · Workflow transitions (the only write path for moderation,
-- commercial authorization, publication and availability).
--
-- Every function: SECURITY DEFINER, search_path = '', explicit authorization
-- check, row locks for atomicity, executable only by `authenticated`.
--
-- Error codes (mapped to Spanish messages in src/server/workflow-errors.ts):
--   42501  not authorized for this action
--   TLV01  integrity rule (raised by triggers)
--   TLV02  invalid transition (wrong current state, duplicate submission…)
--   TLV03  incomplete revision (cannot be submitted yet)
--   TLV04  publication preconditions not met (authorization / availability)
--   P0002  resource not found (or not visible to the caller)

create function private.require_staff() returns uuid
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null or not (select private.is_staff()) then
    raise exception 'staff authorization required' using errcode = '42501';
  end if;
  return v_uid;
end
$$;
revoke all on function private.require_staff() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Owner: submit a draft (or a corrected revision) for moderation.
-- ---------------------------------------------------------------------------
create function public.submit_revision(p_revision_id uuid)
returns public.revision_status
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  r public.asset_revisions;
  v_owner uuid;
  v_missing text[] := '{}';
begin
  select * into r from public.asset_revisions where id = p_revision_id for update;
  select owner_id into v_owner from public.assets where id = r.asset_id;
  if r.id is null or v_uid is null or v_owner is distinct from v_uid then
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

-- ---------------------------------------------------------------------------
-- Owner: open a new draft based on the latest approved revision (edits to a
-- published asset). The published revision stays public until a new one is
-- approved AND published.
-- ---------------------------------------------------------------------------
create function public.create_revision_from_latest(p_asset_id uuid)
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
  if a.id is null or v_uid is null or a.owner_id is distinct from v_uid then
    raise exception 'asset not found' using errcode = 'P0002';
  end if;
  if exists (
    select 1 from public.asset_revisions
    where asset_id = a.id and status in ('draft', 'submitted', 'changes_requested')
  ) then
    raise exception 'there is already an open revision for this asset' using errcode = 'TLV02';
  end if;

  select * into base from public.asset_revisions
  where asset_id = a.id and status = 'approved'
  order by revision_number desc limit 1;
  if base.id is null then
    raise exception 'no approved revision to start from' using errcode = 'TLV02';
  end if;

  insert into public.asset_revisions (
    asset_id, kind, based_on_revision_id, title, description, brand, model, year, condition,
    location_department, location_city, asking_price_cop, price_visibility
  ) values (
    a.id, a.kind, base.id, base.title, base.description, base.brand, base.model, base.year,
    base.condition, base.location_department, base.location_city, base.asking_price_cop,
    base.price_visibility
  ) returning id into v_new;

  insert into public.machinery_specs (revision_id, hours_used, operating_weight_kg)
  select v_new, hours_used, operating_weight_kg from public.machinery_specs where revision_id = base.id;
  insert into public.vehicle_specs (revision_id, mileage_km, transmission, fuel, documents_up_to_date)
  select v_new, mileage_km, transmission, fuel, documents_up_to_date
  from public.vehicle_specs where revision_id = base.id;
  -- Previously approved media are reused by reference, never copied or exposed anew.
  insert into public.revision_media (revision_id, media_id, asset_id, slot_id, position)
  select v_new, media_id, asset_id, slot_id, position from public.revision_media where revision_id = base.id;

  return v_new;
end
$$;

-- ---------------------------------------------------------------------------
-- Staff: moderation decisions. A staff member never decides on an asset they own.
-- ---------------------------------------------------------------------------
create function private.decide_revision(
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

  insert into public.moderation_events (asset_id, revision_id, action, message_to_owner, actor_id)
  values (r.asset_id, r.id, p_action, nullif(btrim(p_message_to_owner), ''), v_uid)
  returning id into v_event;

  if coalesce(btrim(p_internal_note), '') <> '' then
    insert into public.moderation_notes (event_id, note) values (v_event, btrim(p_internal_note));
  end if;
  return p_to;
end
$$;
revoke all on function private.decide_revision(uuid, public.revision_status, public.moderation_action, text, text)
  from public, anon, authenticated;

create function public.approve_revision(p_revision_id uuid, p_internal_note text default null)
returns public.revision_status
language sql security definer
set search_path = ''
as $$
  select private.decide_revision(p_revision_id, 'approved', 'approved', null, p_internal_note)
$$;

create function public.request_revision_changes(
  p_revision_id uuid, p_message_to_owner text, p_internal_note text default null
) returns public.revision_status
language sql security definer
set search_path = ''
as $$
  select private.decide_revision(p_revision_id, 'changes_requested', 'changes_requested', p_message_to_owner, p_internal_note)
$$;

create function public.reject_revision(
  p_revision_id uuid, p_message_to_owner text, p_internal_note text default null
) returns public.revision_status
language sql security definer
set search_path = ''
as $$
  select private.decide_revision(p_revision_id, 'rejected', 'rejected', p_message_to_owner, p_internal_note)
$$;

-- ---------------------------------------------------------------------------
-- Staff: commercial authorization (separate from moderation).
-- ---------------------------------------------------------------------------
create function public.record_commercial_authorization(
  p_asset_id uuid, p_agreement_reference text, p_valid_until date default null
) returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_staff();
  v_id uuid;
begin
  perform 1 from public.assets where id = p_asset_id for update;
  if not found then
    raise exception 'asset not found' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.commercial_authorizations where asset_id = p_asset_id and status = 'active') then
    raise exception 'asset already has an active commercial authorization' using errcode = 'TLV02';
  end if;
  insert into public.commercial_authorizations (asset_id, agreement_reference, valid_until, recorded_by)
  values (p_asset_id, btrim(p_agreement_reference), p_valid_until, v_uid)
  returning id into v_id;
  return v_id;
end
$$;

-- Revoking the authorization withdraws a published listing in the same transaction.
create function public.revoke_commercial_authorization(p_asset_id uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_staff();
begin
  perform 1 from public.assets where id = p_asset_id for update;
  update public.commercial_authorizations
  set status = 'revoked', revoked_at = now(), revoked_by = v_uid
  where asset_id = p_asset_id and status = 'active';
  if not found then
    raise exception 'no active commercial authorization' using errcode = 'TLV02';
  end if;
  update public.listings set status = 'withdrawn' where asset_id = p_asset_id and status <> 'withdrawn';
end
$$;

-- ---------------------------------------------------------------------------
-- Staff: publication. Atomic switch of the public pointer.
-- Preconditions: approved revision + active, in-date commercial authorization +
-- asset available or reserved. Visual/moderation approval alone never publishes.
-- ---------------------------------------------------------------------------
create function public.publish_revision(p_revision_id uuid)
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

create function public.withdraw_listing(p_asset_id uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  perform private.require_staff();
  update public.listings set status = 'withdrawn' where asset_id = p_asset_id and status <> 'withdrawn';
  if not found then
    raise exception 'no active listing for this asset' using errcode = 'TLV02';
  end if;
end
$$;

create function public.set_asset_availability(p_asset_id uuid, p_availability public.asset_availability)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_current public.asset_availability;
begin
  perform private.require_staff();
  select availability into v_current from public.assets where id = p_asset_id for update;
  if v_current is null then
    raise exception 'asset not found' using errcode = 'P0002';
  end if;
  if v_current in ('sold', 'withdrawn') then
    raise exception 'availability % is final', v_current using errcode = 'TLV02';
  end if;
  update public.assets set availability = p_availability where id = p_asset_id;
  if p_availability = 'withdrawn' then
    update public.listings set status = 'withdrawn' where asset_id = p_asset_id and status <> 'withdrawn';
  end if;
end
$$;

-- Explicit grants: owners and staff are both `authenticated`; each function
-- checks the caller itself. Anonymous visitors cannot call any of them.
revoke all on function
  public.submit_revision(uuid),
  public.create_revision_from_latest(uuid),
  public.approve_revision(uuid, text),
  public.request_revision_changes(uuid, text, text),
  public.reject_revision(uuid, text, text),
  public.record_commercial_authorization(uuid, text, date),
  public.revoke_commercial_authorization(uuid),
  public.publish_revision(uuid),
  public.withdraw_listing(uuid),
  public.set_asset_availability(uuid, public.asset_availability)
from public, anon;

grant execute on function
  public.submit_revision(uuid),
  public.create_revision_from_latest(uuid),
  public.approve_revision(uuid, text),
  public.request_revision_changes(uuid, text, text),
  public.reject_revision(uuid, text, text),
  public.record_commercial_authorization(uuid, text, date),
  public.revoke_commercial_authorization(uuid),
  public.publish_revision(uuid),
  public.withdraw_listing(uuid),
  public.set_asset_availability(uuid, public.asset_availability)
to authenticated;
