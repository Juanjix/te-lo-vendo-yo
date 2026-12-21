-- RFC-005 · 3/4 · Buyer inquiries (leads).
--
-- Personal data of people without an account. Access:
--   anonymous   one function, public.submit_listing_inquiry(). No table privilege: cannot read, list
--               or even confirm whether an inquiry exists.
--   owners      nothing (inquiries and notes belong to the team).
--   staff       read under RLS (membership + second factor); state changes only through functions.
--
-- Life cycle: new → contacted → archived, new → archived, archived → new (reopen).
-- «contacted» means a person of the team actually spoke to the buyer. Opening WhatsApp is a product
-- event, never a lead state; a sale is not modelled here.

create type public.lead_status as enum ('new', 'contacted', 'archived');
create type public.lead_interest as enum ('information', 'visit', 'offer');

create sequence public.lead_code_seq;

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  reference_code text not null unique default 'CON-' || lpad(nextval('public.lead_code_seq')::text, 5, '0'),
  asset_id uuid not null references public.assets (id) on delete restrict,
  -- What the buyer was looking at, resolved by the server from the public address.
  revision_id uuid not null,
  interest public.lead_interest not null,
  name text not null check (char_length(btrim(name)) between 2 and 80),
  phone_e164 text not null check (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  message text not null default '' check (char_length(message) <= 600),
  source_channel text not null default 'listing_form' check (source_channel in ('listing_form')),
  status public.lead_status not null default 'new',
  consent_version text not null check (char_length(consent_version) between 3 and 60),
  consented_at timestamptz not null default now(),
  idempotency_key uuid not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  contacted_at timestamptz,
  contacted_by uuid references public.profiles (id) on delete set null,
  foreign key (revision_id, asset_id) references public.asset_revisions (id, asset_id),
  check (status <> 'contacted' or contacted_at is not null)
);
create index leads_status_idx on public.leads (status, created_at desc);
create index leads_asset_idx on public.leads (asset_id, created_at desc);
create index leads_phone_idx on public.leads (phone_e164, created_at desc);
comment on table public.leads is 'Buyer inquiries. Personal data: staff only, never projected.';

create table public.lead_notes (
  id bigint generated always as identity primary key,
  lead_id uuid not null references public.leads (id) on delete cascade,
  note text not null check (char_length(btrim(note)) between 1 and 1000),
  author_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index lead_notes_lead_idx on public.lead_notes (lead_id, id);

create trigger leads_touch before update on public.leads
  for each row execute function private.touch_updated_at();

create function private.audit_lead() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform private.write_audit('lead.received', 'lead', new.id, null, null, new.status::text);
  elsif new.status <> old.status then
    perform private.write_audit('lead.' || case new.status when 'new' then 'reopened' else new.status::text end,
      'lead', new.id, null, old.status::text, new.status::text);
  end if;
  return null;
end
$$;
create trigger audit_lead after insert or update on public.leads
  for each row execute function private.audit_lead();

alter table public.leads enable row level security;
alter table public.lead_notes enable row level security;
create policy leads_staff_read on public.leads for select to authenticated using ((select private.is_staff()));
create policy lead_notes_staff_read on public.lead_notes for select to authenticated using ((select private.is_staff()));
revoke all on public.leads, public.lead_notes from anon, authenticated, service_role;
revoke all on sequence public.lead_code_seq from anon, authenticated, service_role;
grant select on public.leads, public.lead_notes to authenticated;

-- ---------------------------------------------------------------------------
-- Rate limiting without storing addresses: keyed hash with a random salt that changes every day
-- and is deleted after two. Outside the exposed schemas.
-- ---------------------------------------------------------------------------
create table private.rate_salts (day date primary key, salt text not null);
create table private.rate_hits (
  bucket text not null,
  client text not null,
  hit_at timestamptz not null default now()
);
create index rate_hits_idx on private.rate_hits (bucket, client, hit_at);
revoke all on private.rate_salts, private.rate_hits from public, anon, authenticated, service_role;

-- Counts this attempt and says whether it is within the limit. A null client counts as one shared client.
create function private.within_rate(p_bucket text, p_client text, p_limit integer, p_window interval)
returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare
  v_client text;
begin
  delete from private.rate_salts where day < current_date - 1;
  delete from private.rate_hits where hit_at < now() - interval '1 day';
  insert into private.rate_salts (day, salt) values (current_date, gen_random_uuid()::text || gen_random_uuid()::text)
  on conflict (day) do nothing;
  select encode(sha256(convert_to(salt || coalesce(p_client, ''), 'UTF8')), 'hex') into v_client
  from private.rate_salts where day = current_date;
  perform pg_advisory_xact_lock(hashtextextended(p_bucket || v_client, 7));
  if (select count(*) from private.rate_hits
      where bucket = p_bucket and client = v_client and hit_at > now() - p_window) >= p_limit then
    return false;
  end if;
  insert into private.rate_hits (bucket, client) values (p_bucket, v_client);
  return true;
end
$$;

-- ---------------------------------------------------------------------------
-- The only anonymous write path
-- ---------------------------------------------------------------------------
-- Takes the public address of the listing, never an asset id, a price or a state. Limits that do not
-- depend on the caller being honest (per phone, per listing, overall) are enforced here as well as
-- the per-address one, whose value comes from the web server.
create function public.submit_listing_inquiry(
  p_slug text, p_idempotency_key uuid, p_interest public.lead_interest, p_name text, p_phone text,
  p_message text, p_consent_version text, p_client text default null
) returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  v_reference text;
  v_asset uuid;
  v_revision uuid;
  v_name text := btrim(regexp_replace(coalesce(p_name, ''), '[[:cntrl:]]', ' ', 'g'));
begin
  if p_idempotency_key is null then
    raise exception 'idempotency key required' using errcode = 'TLV01';
  end if;
  -- Same request again (double tap, retry after a lost answer): same receipt, no new inquiry.
  select reference_code into v_reference from public.leads
  where idempotency_key = p_idempotency_key and phone_e164 = p_phone;
  if v_reference is not null then
    return v_reference;
  end if;

  select l.asset_id, l.published_revision_id into v_asset, v_revision
  from public.listings l
  join public.assets a on a.id = l.asset_id and a.availability in ('available', 'reserved')
  where l.slug = p_slug
    and exists (select 1 from public.public_listings p where p.slug = l.slug);
  if v_asset is null then
    raise exception 'listing not found' using errcode = 'P0002';
  end if;
  if btrim(coalesce(p_consent_version, '')) = '' then
    raise exception 'consent is required' using errcode = 'TLV03', detail = 'consent';
  end if;

  -- The same person asking again about the same asset within a day: keep one inquiry.
  perform pg_advisory_xact_lock(hashtextextended(p_phone || v_asset, 11));
  select reference_code into v_reference from public.leads
  where phone_e164 = p_phone and asset_id = v_asset and status = 'new' and interest = p_interest
    and message = btrim(coalesce(p_message, '')) and created_at > now() - interval '1 day';
  if v_reference is not null then
    return v_reference;
  end if;

  if (p_client is not null and not private.within_rate('inquiry', p_client, 6, '10 minutes'))
     or not private.within_rate('inquiry-phone', p_phone, 8, '1 day')
     or not private.within_rate('inquiry-asset', v_asset::text, 40, '1 hour')
     or not private.within_rate('inquiry-all', '', 300, '1 hour') then
    raise exception 'too many inquiries' using errcode = 'TLV07';
  end if;

  insert into public.leads
    (asset_id, revision_id, interest, name, phone_e164, message, consent_version, idempotency_key)
  values (v_asset, v_revision, p_interest, v_name, p_phone, btrim(coalesce(p_message, '')),
          btrim(p_consent_version), p_idempotency_key)
  on conflict (idempotency_key) do nothing
  returning reference_code into v_reference;
  if v_reference is null then
    -- Two identical requests at the same time, or somebody else's key.
    select reference_code into v_reference from public.leads
    where idempotency_key = p_idempotency_key and phone_e164 = p_phone;
    if v_reference is null then
      raise exception 'request already used' using errcode = 'TLV01';
    end if;
  end if;
  return v_reference;
end
$$;

-- ---------------------------------------------------------------------------
-- Staff
-- ---------------------------------------------------------------------------
create function public.set_lead_status(p_lead_id uuid, p_status public.lead_status) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_staff();
  v_current public.lead_status;
begin
  select status into v_current from public.leads where id = p_lead_id for update;
  if v_current is null then
    raise exception 'inquiry not found' using errcode = 'P0002';
  end if;
  if not ((v_current = 'new' and p_status in ('contacted', 'archived'))
       or (v_current = 'contacted' and p_status = 'archived')
       or (v_current = 'archived' and p_status = 'new')) then
    raise exception 'invalid inquiry transition % -> %', v_current, p_status using errcode = 'TLV02';
  end if;
  update public.leads set status = p_status,
    contacted_at = case when p_status = 'contacted' then now() else contacted_at end,
    contacted_by = case when p_status = 'contacted' then v_uid else contacted_by end
  where id = p_lead_id;
end
$$;

create function public.add_lead_note(p_lead_id uuid, p_note text) returns bigint
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_staff();
  v_id bigint;
begin
  if not exists (select 1 from public.leads where id = p_lead_id) then
    raise exception 'inquiry not found' using errcode = 'P0002';
  end if;
  insert into public.lead_notes (lead_id, note, author_id) values (p_lead_id, btrim(p_note), v_uid)
  returning id into v_id;
  return v_id;
end
$$;

create view public.lead_inbox
with (security_invoker = true)
as
select
  d.id, d.reference_code, d.status, d.interest, d.name, d.phone_e164, d.message, d.source_channel,
  d.created_at, d.contacted_at, d.consent_version, d.consented_at,
  d.asset_id, a.reference_code as asset_reference, a.kind, a.availability, r.title as asset_title,
  l.slug, l.status as listing_status,
  (select count(*) from public.lead_notes n where n.lead_id = d.id)::int as note_count
from public.leads d
join public.assets a on a.id = d.asset_id
join public.asset_revisions r on r.id = d.revision_id
left join public.listings l on l.asset_id = d.asset_id;
revoke all on public.lead_inbox from anon, authenticated, service_role;
grant select on public.lead_inbox to authenticated;

revoke all on function
  private.audit_lead(), private.within_rate(text, text, integer, interval),
  public.submit_listing_inquiry(text, uuid, public.lead_interest, text, text, text, text, text),
  public.set_lead_status(uuid, public.lead_status), public.add_lead_note(uuid, text)
from public, anon, authenticated, service_role;
grant execute on function
  public.submit_listing_inquiry(text, uuid, public.lead_interest, text, text, text, text, text)
to anon, authenticated;
grant execute on function public.set_lead_status(uuid, public.lead_status), public.add_lead_note(uuid, text)
to authenticated;
