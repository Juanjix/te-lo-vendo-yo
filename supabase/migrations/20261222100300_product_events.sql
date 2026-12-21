-- RFC-005 · 4/4 · First-party product events.
--
-- Facts of the funnel, written by the database at the moment the operation is confirmed, in the same
-- transaction. No names, phones, e-mails, texts or addresses: event, asset, step and time. Nothing is
-- sent to third parties. dedupe_key makes a repeated operation count once.
-- Two events are only signals of intent, reported by the web server: owner_registration_started and
-- whatsapp_clicked. Neither is a conversion and neither creates a lead.

create table public.product_events (
  id bigint generated always as identity primary key,
  name text not null check (name in (
    'owner_registration_started', 'owner_registration_completed', 'listing_started',
    'listing_step_completed', 'listing_draft_saved', 'listing_photo_uploaded', 'listing_photo_warning',
    'listing_submitted', 'listing_changes_requested', 'listing_approved', 'listing_published',
    'lead_received', 'whatsapp_clicked')),
  occurred_at timestamptz not null default now(),
  asset_id uuid,
  kind public.asset_kind,
  detail text check (detail is null or detail ~ '^[a-z0-9_.,-]{1,80}$'),
  dedupe_key text unique
);
create index product_events_name_idx on public.product_events (name, occurred_at);
create index product_events_asset_idx on public.product_events (asset_id, occurred_at);
alter table public.product_events enable row level security;
create policy product_events_staff_read on public.product_events
  for select to authenticated using ((select private.is_staff()));
revoke all on public.product_events from anon, authenticated, service_role;
grant select on public.product_events to authenticated;

create function private.track(p_name text, p_asset uuid, p_detail text, p_dedupe text) returns void
language sql security definer
set search_path = ''
as $$
  insert into public.product_events (name, asset_id, kind, detail, dedupe_key)
  values (p_name, p_asset, (select kind from public.assets where id = p_asset), p_detail, p_dedupe)
  on conflict (dedupe_key) do nothing
$$;

create function private.track_revision() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  -- Staff-managed inventory is not part of the owner funnel.
  if not exists (select 1 from public.assets where id = new.asset_id and owner_id is not null) then
    return null;
  end if;
  if tg_op = 'INSERT' then
    if new.revision_number = 1 then
      perform private.track('listing_started', new.asset_id, null, 'started:' || new.asset_id);
    end if;
  elsif new.status <> old.status then
    perform private.track(
      case new.status when 'submitted' then 'listing_submitted' when 'approved' then 'listing_approved'
        when 'changes_requested' then 'listing_changes_requested' end,
      new.asset_id, 'version-' || new.revision_number, null)
    where new.status in ('submitted', 'approved', 'changes_requested');
  elsif new.updated_at is distinct from old.updated_at then
    perform private.track('listing_draft_saved', new.asset_id, null, 'saved:' || new.id || ':' || current_date);
  end if;
  return null;
end
$$;
create trigger track_revision after insert or update on public.asset_revisions
  for each row execute function private.track_revision();

create function private.track_listing() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.status = 'published'
     and (tg_op = 'INSERT' or old.status <> 'published' or new.published_revision_id <> old.published_revision_id) then
    perform private.track('listing_published', new.asset_id, null, null);
  end if;
  return null;
end
$$;
create trigger track_listing after insert or update on public.listings
  for each row execute function private.track_listing();

create function private.track_media() returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_flags text[];
begin
  select m.quality_flags into v_flags from public.asset_media m join public.assets a on a.id = m.asset_id
  where m.id = new.media_id and a.owner_id is not null;
  if v_flags is not null then
    perform private.track('listing_photo_uploaded', new.asset_id, new.slot_id, 'photo:' || new.media_id);
    if cardinality(v_flags) > 0 then
      perform private.track('listing_photo_warning', new.asset_id, array_to_string(v_flags, ','), 'warning:' || new.media_id);
    end if;
  end if;
  return null;
end
$$;
create trigger track_media after insert on public.revision_media
  for each row execute function private.track_media();

create function private.track_lead() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  perform private.track('lead_received', new.asset_id, new.interest::text, 'lead:' || new.id);
  return null;
end
$$;
create trigger track_lead after insert on public.leads
  for each row execute function private.track_lead();

create function private.track_registration() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.email_confirmed_at is not null and (tg_op = 'INSERT' or old.email_confirmed_at is null) then
    -- The event carries no user id; the key only prevents duplicates.
    perform private.track('owner_registration_completed', null, null, 'registered:' || md5(new.id::text));
  end if;
  return null;
end
$$;
create trigger track_registration after insert or update of email_confirmed_at on auth.users
  for each row execute function private.track_registration();

-- A step counts once per version, and only while the version is open.
create function public.complete_listing_step(p_revision_id uuid, p_step text) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  r public.asset_revisions := private.require_owner_draft(p_revision_id);
begin
  if p_step not in ('datos', 'estado', 'fotos', 'precio') then
    raise exception 'unknown step' using errcode = 'TLV01';
  end if;
  perform private.track('listing_step_completed', r.asset_id, p_step, 'step:' || r.id || ':' || p_step);
end
$$;

-- Signals of intent. Capped, and never proof of anything.
create function public.record_public_signal(p_name text, p_slug text default null) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_asset uuid;
begin
  if p_name not in ('owner_registration_started', 'whatsapp_clicked') then
    raise exception 'unknown signal' using errcode = 'TLV01';
  end if;
  if p_name = 'whatsapp_clicked' then
    select l.asset_id into v_asset from public.listings l
    where l.slug = p_slug and exists (select 1 from public.public_listings p where p.slug = l.slug);
    if v_asset is null then
      return;
    end if;
  end if;
  if private.within_rate('signal-' || p_name, '', 500, '1 hour') then
    perform private.track(p_name, v_asset, null, null);
  end if;
end
$$;

revoke all on function
  private.track(text, uuid, text, text), private.track_revision(), private.track_listing(), private.track_media(),
  private.track_lead(), private.track_registration(),
  public.complete_listing_step(uuid, text), public.record_public_signal(text, text)
from public, anon, authenticated, service_role;
grant execute on function public.complete_listing_step(uuid, text) to authenticated;
grant execute on function public.record_public_signal(text, text) to anon, authenticated;
