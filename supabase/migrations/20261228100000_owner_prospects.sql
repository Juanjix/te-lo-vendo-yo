-- RFC-006.1 · 1/2 · Owner acquisition: the owners TE LO VENDO YO wants as clients of its service.
-- See docs/architecture/owner-acquisition.md.
--
-- A prospect is an owner (a person or a company) who may hire the professional service. It is not:
--   · the request for help sent from the site (public.seller_requests): that is one way in;
--   · an account (public.profiles): a prospect never needs one;
--   · the owner of an asset (public.assets.owner_id): assets are linked later, by the service order.
-- A prospect becomes a client when one of its proposals is accepted (next migration). Moving a card
-- never makes anybody a client.
--
--   new → contacted ⇄ interested → proposal_sent → contracted
--   new, contacted, interested, proposal_sent → lost → (reopen) new or contacted
--
-- «contacted» needs a recorded conversation; «proposal_sent» a proposal marked as sent; «contracted» an
-- accepted proposal. A client («contracted») keeps its history, contacts and follow-ups, and can
-- receive more proposals: it is never «lost».
--
-- Follow-ups now belong to an opportunity OR to a prospect: the team keeps one agenda.
--
-- Switches, closed by default:
--   owner_acquisition   every write of RFC-006.1. Contract and refunds are not approved (pending
--                       decisions 16 and 17): the module is not used with clients until they are.
--   manual_contacts     (existing) also required to write down a prospect by hand: storing personal data
--                       of somebody who did not fill a form has no approved procedure (decision 19).

alter table private.feature_switches drop constraint feature_switches_feature_check;
alter table private.feature_switches add constraint feature_switches_feature_check
  check (feature in ('owner_portal', 'buyer_inquiries', 'manual_contacts', 'seller_requests', 'commissions',
                     'owner_acquisition'));
insert into private.feature_switches (feature) values ('owner_acquisition');

-- ---------------------------------------------------------------------------
-- Types and tables
-- ---------------------------------------------------------------------------
create type public.prospect_stage as enum ('new', 'contacted', 'interested', 'proposal_sent', 'contracted', 'lost');
create type public.prospect_party as enum ('person', 'company');
-- How the owner first arrived. Written once: later channels go to the history, never over it.
create type public.prospect_source as enum (
  'facebook_marketplace', 'instagram', 'tiktok', 'web', 'whatsapp', 'referral', 'construction_company', 'direct', 'other');
create type public.prospect_lost_reason as enum ('not_interested', 'price', 'sells_alone', 'unresponsive', 'other');
create type public.prospect_activity_kind as enum (
  'note', 'call', 'whatsapp', 'email', 'visit', 'follow_up', 'stage_change', 'request', 'assignment', 'update',
  'contact_person', 'proposal', 'service');

create sequence public.prospect_code_seq;

create table public.owner_prospects (
  id uuid primary key default gen_random_uuid(),
  reference_code text not null unique default 'PRO-' || lpad(nextval('public.prospect_code_seq')::text, 5, '0'),
  stage public.prospect_stage not null default 'new',
  party_type public.prospect_party not null default 'person',
  -- A person's name, or the trade name of a company.
  name text not null check (char_length(btrim(name)) between 2 and 120),
  contact_name text check (contact_name is null or char_length(btrim(contact_name)) between 2 and 80),
  phone_e164 text not null check (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  email text check (email is null or (char_length(email) <= 160 and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$')),
  location text check (location is null or char_length(btrim(location)) between 2 and 120),
  source public.prospect_source not null,
  -- Where it came from: the link of a listing, the name of who referred them, the request code.
  source_reference text check (source_reference is null or char_length(btrim(source_reference)) between 2 and 300),
  machine_count smallint check (machine_count is null or machine_count between 1 and 999),
  machine_types text check (machine_types is null or char_length(btrim(machine_types)) between 2 and 200),
  notes text check (notes is null or char_length(notes) <= 1000),
  from_request boolean not null default false,
  -- Only when written down by hand: how the person got in touch and agreed to be contacted.
  contact_basis text check (contact_basis is null or char_length(btrim(contact_basis)) between 3 and 200),
  -- What the person asked about being contacted («solo por WhatsApp», «después de las 10»).
  contact_restriction text check (contact_restriction is null or char_length(btrim(contact_restriction)) between 2 and 200),
  -- They asked not to be contacted: the history stays, nobody schedules or records a new contact.
  do_not_contact boolean not null default false,
  assigned_to uuid references public.profiles (id) on delete set null,
  contacted_at timestamptz,
  contracted_at timestamptz,
  lost_reason public.prospect_lost_reason,
  lost_note text check (lost_note is null or char_length(lost_note) <= 500),
  closed_at timestamptz,
  stage_changed_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((stage = 'lost') = (closed_at is not null)),
  check ((stage = 'lost') = (lost_reason is not null)),
  check (stage in ('new', 'lost') or contacted_at is not null),
  check (stage <> 'contracted' or contracted_at is not null),
  check (from_request = (contact_basis is null))
);
-- Same phone: one live record. A client stays the record of that person.
create unique index owner_prospects_one_live_idx on public.owner_prospects (phone_e164) where stage <> 'lost';
create index owner_prospects_stage_idx on public.owner_prospects (stage, stage_changed_at);
create index owner_prospects_phone_idx on public.owner_prospects (phone_e164);
create index owner_prospects_email_idx on public.owner_prospects (lower(email)) where email is not null;
create index owner_prospects_source_idx on public.owner_prospects (source, created_at);
create index owner_prospects_assigned_idx on public.owner_prospects (assigned_to) where assigned_to is not null;
comment on table public.owner_prospects is 'Owners who may hire, or hired, the service. Personal data: staff only.';

-- People to talk to inside a company, or a second phone of a person. Archived, never deleted.
create table public.prospect_contacts (
  id uuid primary key default gen_random_uuid(),
  prospect_id uuid not null references public.owner_prospects (id) on delete restrict,
  name text not null check (char_length(btrim(name)) between 2 and 80),
  role text check (role is null or char_length(btrim(role)) between 2 and 80),
  phone_e164 text check (phone_e164 is null or phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  email text check (email is null or (char_length(email) <= 160 and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$')),
  archived_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check (phone_e164 is not null or email is not null)
);
create index prospect_contacts_idx on public.prospect_contacts (prospect_id) where archived_at is null;

alter table public.seller_requests add column prospect_id uuid references public.owner_prospects (id) on delete restrict;
create index seller_requests_prospect_idx on public.seller_requests (prospect_id) where prospect_id is not null;

-- Append-only, like the history of an opportunity.
create table public.prospect_activities (
  id bigint generated always as identity primary key,
  prospect_id uuid not null references public.owner_prospects (id) on delete restrict,
  kind public.prospect_activity_kind not null,
  origin text not null check (origin in ('manual', 'system')),
  detail text check (detail is null or detail ~ '^[a-z0-9_.>-]{1,60}$'),
  body text check (body is null or char_length(body) <= 1000),
  occurred_at timestamptz not null default now(),
  recorded_at timestamptz not null default now(),
  actor_id uuid references public.profiles (id) on delete set null
);
create index prospect_activities_idx on public.prospect_activities (prospect_id, id);
create trigger prospect_activities_no_change before update or delete on public.prospect_activities
  for each row execute function private.activities_append_only();

create trigger owner_prospects_touch before update on public.owner_prospects
  for each row execute function private.touch_updated_at();
create trigger audit_owner_prospect after insert or update on public.owner_prospects
  for each row execute function private.audit_commercial('owner_prospect', 'stage');

-- One agenda: a follow-up belongs to exactly one of them.
alter table public.follow_ups alter column opportunity_id drop not null;
alter table public.follow_ups add column prospect_id uuid references public.owner_prospects (id) on delete restrict;
alter table public.follow_ups add constraint follow_ups_one_subject check (num_nonnulls(opportunity_id, prospect_id) = 1);
create index follow_ups_prospect_idx on public.follow_ups (prospect_id) where prospect_id is not null;

do $$
declare
  t text;
begin
  foreach t in array array['owner_prospects', 'prospect_contacts', 'prospect_activities'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for select to authenticated using ((select private.is_staff()))', t || '_staff_read', t);
    execute format('revoke all on public.%I from anon, authenticated, service_role', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end
$$;
revoke all on sequence public.prospect_code_seq from anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Internal helpers
-- ---------------------------------------------------------------------------
create function private.clean(p_text text) returns text
language sql immutable
set search_path = ''
as $$ select nullif(btrim(regexp_replace(coalesce(p_text, ''), '[[:cntrl:]]', ' ', 'g')), '') $$;

create function private.lock_prospect(p_id uuid) returns public.owner_prospects
language plpgsql security definer
set search_path = ''
as $$
declare
  p public.owner_prospects;
begin
  perform private.require_staff();
  select * into p from public.owner_prospects where id = p_id for update;
  if p.id is null then
    raise exception 'prospect not found' using errcode = 'P0002';
  end if;
  return p;
end
$$;

-- Lost prospects keep their history and accept notes; nothing else happens to them until reopened.
create function private.lock_live_prospect(p_id uuid) returns public.owner_prospects
language plpgsql security definer
set search_path = ''
as $$
declare
  p public.owner_prospects := private.lock_prospect(p_id);
begin
  if p.stage = 'lost' then
    perform private.conflict('prospect_closed');
  end if;
  return p;
end
$$;

create function private.log_prospect_activity(
  p_prospect uuid, p_kind public.prospect_activity_kind, p_origin text, p_detail text,
  p_body text default null, p_at timestamptz default null
) returns bigint
language sql security definer
set search_path = ''
as $$
  insert into public.prospect_activities (prospect_id, kind, origin, detail, body, occurred_at, actor_id)
  values (p_prospect, p_kind, p_origin, p_detail, nullif(btrim(p_body), ''), coalesce(p_at, now()), (select auth.uid()))
  returning id
$$;

-- The only place that writes a stage. The caller has checked that the change is legitimate.
create function private.set_prospect_stage(
  p_prospect uuid, p_to public.prospect_stage,
  p_reason public.prospect_lost_reason default null, p_note text default null
) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_from public.prospect_stage;
begin
  select stage into v_from from public.owner_prospects where id = p_prospect for update;
  if v_from = p_to then
    return;
  end if;
  update public.owner_prospects
  set stage = p_to, stage_changed_at = now(),
      closed_at = case when p_to = 'lost' then now() end,
      contracted_at = case when p_to = 'contracted' then coalesce(contracted_at, now()) else contracted_at end,
      lost_reason = case when p_to = 'lost' then p_reason end,
      lost_note = case when p_to = 'lost' then nullif(btrim(p_note), '') end
  where id = p_prospect;
  if p_to = 'lost' then
    update public.follow_ups set status = 'cancelled', finished_at = now(), finished_by = (select auth.uid())
    where prospect_id = p_prospect and status = 'pending';
  end if;
  perform private.log_prospect_activity(p_prospect, 'stage_change', 'system', v_from || '>' || p_to, p_note);
end
$$;

-- A conversation took place: first contact of the prospect and of the requests behind it.
create function private.mark_prospect_contacted(p_prospect uuid, p_at timestamptz) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  update public.owner_prospects set contacted_at = p_at where id = p_prospect and contacted_at is null;
  update public.seller_requests set status = 'contacted', contacted_at = greatest(p_at, created_at), contacted_by = v_uid
  where prospect_id = p_prospect and status = 'new';
  if (select stage from public.owner_prospects where id = p_prospect) = 'new' then
    perform private.set_prospect_stage(p_prospect, 'contacted');
  end if;
end
$$;

-- Two operations about the same phone queue here, so neither creates a second live record.
create function private.lock_phone(p_phone text) returns void
language sql
set search_path = ''
as $$ select pg_advisory_xact_lock(hashtextextended(coalesce(p_phone, ''), 61)) $$;

create function private.check_prospect_fields(
  p_name text, p_contact text, p_phone text, p_email text, p_location text, p_reference text,
  p_count integer, p_types text, p_notes text, p_restriction text
) returns void
language plpgsql immutable
set search_path = ''
as $$
begin
  if char_length(coalesce(private.clean(p_name), '')) not between 2 and 120 then
    raise exception 'name' using errcode = 'TLV03', detail = 'name';
  end if;
  if coalesce(p_phone, '') !~ '^\+[1-9][0-9]{7,14}$' then
    raise exception 'phone' using errcode = 'TLV03', detail = 'phone';
  end if;
  if private.clean(p_email) is not null and (char_length(p_email) > 160 or btrim(p_email) !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$') then
    raise exception 'email' using errcode = 'TLV03', detail = 'email';
  end if;
  if p_count is not null and p_count not between 1 and 999 then
    raise exception 'machine_count' using errcode = 'TLV03', detail = 'machine_count';
  end if;
  if char_length(coalesce(private.clean(p_contact), 'xx')) not between 2 and 80
     or char_length(coalesce(private.clean(p_location), 'xx')) not between 2 and 120
     or char_length(coalesce(private.clean(p_reference), 'xx')) not between 2 and 300
     or char_length(coalesce(private.clean(p_types), 'xx')) not between 2 and 200
     or char_length(coalesce(p_notes, '')) > 1000
     or char_length(coalesce(private.clean(p_restriction), 'xx')) not between 2 and 200 then
    raise exception 'details' using errcode = 'TLV03', detail = 'details';
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- Staff operations
-- ---------------------------------------------------------------------------

-- Written down by hand, from a phone: name, phone, channel and how they agreed are enough.
create function public.create_prospect(
  p_party_type public.prospect_party, p_name text, p_phone text, p_source public.prospect_source, p_basis text,
  p_idempotency_key uuid,
  p_contact_name text default null, p_email text default null, p_location text default null,
  p_source_reference text default null, p_machine_count integer default null, p_machine_types text default null,
  p_notes text default null
) returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_staff();
  v_id text;
begin
  perform private.require_feature('owner_acquisition');
  perform private.require_feature('manual_contacts');
  if p_idempotency_key is null then
    raise exception 'idempotency key required' using errcode = 'TLV01';
  end if;
  v_id := private.claim_operation(p_idempotency_key, 'prospect', jsonb_build_array(p_party_type, p_name, p_phone,
    p_source, p_basis, p_contact_name, p_email, p_location, p_source_reference, p_machine_count, p_machine_types, p_notes));
  if v_id is not null then
    return v_id::uuid;
  end if;
  if p_source is null or p_party_type is null then
    raise exception 'source' using errcode = 'TLV03', detail = 'source';
  end if;
  perform private.check_prospect_fields(p_name, p_contact_name, p_phone, p_email, p_location, p_source_reference,
    p_machine_count, p_machine_types, p_notes, null);
  if char_length(coalesce(private.clean(p_basis), '')) not between 3 and 200 then
    raise exception 'basis' using errcode = 'TLV03', detail = 'basis';
  end if;
  perform private.lock_phone(p_phone);
  if exists (select 1 from public.owner_prospects where phone_e164 = p_phone and stage <> 'lost') then
    perform private.conflict('prospect_open');
  end if;
  insert into public.owner_prospects (party_type, name, contact_name, phone_e164, email, location, source,
    source_reference, machine_count, machine_types, notes, contact_basis, created_by)
  values (p_party_type, private.clean(p_name), private.clean(p_contact_name), p_phone, lower(private.clean(p_email)),
    private.clean(p_location), p_source, private.clean(p_source_reference), p_machine_count, private.clean(p_machine_types),
    nullif(btrim(p_notes), ''), private.clean(p_basis), v_uid)
  returning id::text into v_id;
  perform private.log_prospect_activity(v_id::uuid, 'note', 'system', 'created', null);
  perform private.settle_operation(p_idempotency_key, v_id);
  return v_id::uuid;
end
$$;

-- The rest of the data, whenever it is known. The channel of arrival is not editable.
create function public.update_prospect(
  p_prospect_id uuid, p_party_type public.prospect_party, p_name text, p_contact_name text, p_phone text,
  p_email text, p_location text, p_source_reference text, p_machine_count integer, p_machine_types text,
  p_notes text, p_contact_restriction text, p_do_not_contact boolean
) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  p public.owner_prospects;
  v_changed text[] := '{}';
begin
  perform private.require_staff();
  perform private.require_feature('owner_acquisition');
  select * into p from public.owner_prospects where id = p_prospect_id;
  if p.id is null then
    raise exception 'prospect not found' using errcode = 'P0002';
  end if;
  if p_phone is distinct from p.phone_e164 then
    perform private.lock_phone(p_phone);
  end if;
  p := private.lock_prospect(p_prospect_id);
  perform private.check_prospect_fields(p_name, p_contact_name, p_phone, p_email, p_location, p_source_reference,
    p_machine_count, p_machine_types, p_notes, p_contact_restriction);
  if p_phone <> p.phone_e164 and p.stage <> 'lost'
     and exists (select 1 from public.owner_prospects where phone_e164 = p_phone and stage <> 'lost' and id <> p.id) then
    perform private.conflict('prospect_open');
  end if;
  if p_phone <> p.phone_e164 then v_changed := v_changed || 'phone'::text; end if;
  if p_do_not_contact is distinct from p.do_not_contact then
    v_changed := v_changed || case when p_do_not_contact then 'do_not_contact' else 'contact_allowed' end;
  end if;
  update public.owner_prospects set party_type = coalesce(p_party_type, party_type), name = private.clean(p_name),
    contact_name = private.clean(p_contact_name), phone_e164 = p_phone, email = lower(private.clean(p_email)),
    location = private.clean(p_location), source_reference = private.clean(p_source_reference),
    machine_count = p_machine_count, machine_types = private.clean(p_machine_types), notes = nullif(btrim(p_notes), ''),
    contact_restriction = private.clean(p_contact_restriction), do_not_contact = coalesce(p_do_not_contact, false)
  where id = p.id;
  -- Which kind of change, never the old personal data.
  perform private.log_prospect_activity(p.id, 'update', 'system',
    coalesce(nullif(array_to_string(v_changed, '.'), ''), 'details'), null);
end
$$;

-- From a request of the site, without typing it again. Repeating it returns the same prospect; another
-- request of somebody already followed joins their record.
create function public.convert_seller_request(p_request_id uuid) returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_staff();
  r public.seller_requests;
  v_id uuid;
begin
  perform private.require_feature('owner_acquisition');
  select * into r from public.seller_requests where id = p_request_id;
  if r.id is null then
    raise exception 'request not found' using errcode = 'P0002';
  end if;
  perform private.lock_phone(r.phone_e164);
  select * into r from public.seller_requests where id = p_request_id for update;
  if r.prospect_id is not null then
    return r.prospect_id;
  end if;
  if r.phone_e164 = '+10000000000' then
    perform private.conflict('request_erased');
  end if;
  select id into v_id from public.owner_prospects where phone_e164 = r.phone_e164 and stage <> 'lost' for update;
  if v_id is null then
    insert into public.owner_prospects (party_type, name, phone_e164, location, source, source_reference, machine_types,
      notes, from_request, created_by, contacted_at, stage)
    values ('person', r.name, r.phone_e164, r.city, 'web', r.reference_code,
            case r.kind when 'machinery' then 'Maquinaria' else 'Carro o camioneta' end, r.description, true, v_uid,
            r.contacted_at, case when r.status = 'contacted' then 'contacted' else 'new' end::public.prospect_stage)
    returning id into v_id;
    perform private.log_prospect_activity(v_id, 'request', 'system', 'created', r.reference_code, r.created_at);
  else
    perform private.log_prospect_activity(v_id, 'request', 'system', 'joined', r.reference_code, r.created_at);
  end if;
  update public.seller_requests set prospect_id = v_id where id = r.id;
  return v_id;
end
$$;

create function public.assign_prospect(p_prospect_id uuid, p_user_id uuid) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  p public.owner_prospects := private.lock_prospect(p_prospect_id);
begin
  perform private.require_feature('owner_acquisition');
  perform private.require_team_member(p_user_id);
  if p.assigned_to is not distinct from p_user_id then
    return;
  end if;
  update public.owner_prospects set assigned_to = p_user_id where id = p.id;
  perform private.log_prospect_activity(p.id, 'assignment', 'system', case when p_user_id is null then 'none' else 'assigned' end,
    (select display_name from public.profiles where id = p_user_id));
end
$$;

create function public.add_prospect_contact(
  p_prospect_id uuid, p_name text, p_role text, p_phone text, p_email text, p_idempotency_key uuid
) returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  p public.owner_prospects;
  v_id text;
begin
  perform private.require_staff();
  perform private.require_feature('owner_acquisition');
  if p_idempotency_key is null then
    raise exception 'idempotency key required' using errcode = 'TLV01';
  end if;
  v_id := private.claim_operation(p_idempotency_key, 'prospect_contact', jsonb_build_array(p_prospect_id, p_name, p_role, p_phone, p_email));
  if v_id is not null then
    return v_id::uuid;
  end if;
  p := private.lock_live_prospect(p_prospect_id);
  if char_length(coalesce(private.clean(p_name), '')) not between 2 and 80 then
    raise exception 'name' using errcode = 'TLV03', detail = 'name';
  end if;
  if private.clean(p_phone) is null and private.clean(p_email) is null then
    raise exception 'phone' using errcode = 'TLV03', detail = 'phone';
  end if;
  if private.clean(p_phone) is not null and p_phone !~ '^\+[1-9][0-9]{7,14}$' then
    raise exception 'phone' using errcode = 'TLV03', detail = 'phone';
  end if;
  if private.clean(p_email) is not null and btrim(p_email) !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'email' using errcode = 'TLV03', detail = 'email';
  end if;
  insert into public.prospect_contacts (prospect_id, name, role, phone_e164, email, created_by)
  values (p.id, private.clean(p_name), private.clean(p_role), private.clean(p_phone), lower(private.clean(p_email)), (select auth.uid()))
  returning id::text into v_id;
  perform private.log_prospect_activity(p.id, 'contact_person', 'system', 'added', private.clean(p_name));
  perform private.settle_operation(p_idempotency_key, v_id);
  return v_id::uuid;
end
$$;

create function public.archive_prospect_contact(p_contact_id uuid) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  c public.prospect_contacts;
begin
  perform private.require_staff();
  perform private.require_feature('owner_acquisition');
  select * into c from public.prospect_contacts where id = p_contact_id;
  if c.id is null then
    raise exception 'contact not found' using errcode = 'P0002';
  end if;
  perform private.lock_prospect(c.prospect_id);
  update public.prospect_contacts set archived_at = now() where id = c.id and archived_at is null;
  if found then
    perform private.log_prospect_activity(c.prospect_id, 'contact_person', 'system', 'archived', c.name);
  end if;
end
$$;

-- A conversation or a note. p_reached: whether the person answered (calls, messages, e-mails).
create function public.record_prospect_activity(
  p_prospect_id uuid, p_kind public.prospect_activity_kind, p_body text, p_reached boolean default false,
  p_occurred_at timestamptz default null, p_idempotency_key uuid default null
) returns bigint
language plpgsql security definer
set search_path = ''
as $$
declare
  p public.owner_prospects;
  v_at timestamptz := coalesce(p_occurred_at, now());
  v_id text;
begin
  perform private.require_staff();
  perform private.require_feature('owner_acquisition');
  if p_idempotency_key is not null then
    v_id := private.claim_operation(p_idempotency_key, 'prospect_activity',
      jsonb_build_array(p_prospect_id, p_kind, p_body, p_reached, p_occurred_at));
    if v_id is not null then
      return v_id::bigint;
    end if;
  end if;
  p := private.lock_prospect(p_prospect_id);
  if p_kind is null or p_kind not in ('note', 'call', 'whatsapp', 'email', 'visit') then
    raise exception 'this kind is written by the system' using errcode = 'TLV01';
  end if;
  if p_kind = 'note' and btrim(coalesce(p_body, '')) = '' then
    raise exception 'empty note' using errcode = 'TLV03', detail = 'body';
  end if;
  if v_at > now() + interval '5 minutes' or v_at < now() - interval '1 year' then
    raise exception 'date out of range' using errcode = 'TLV01';
  end if;
  if p_kind <> 'note' and p.stage = 'lost' then
    perform private.conflict('prospect_closed');
  end if;
  if p_kind <> 'note' and p.do_not_contact then
    perform private.conflict('do_not_contact');
  end if;
  v_id := private.log_prospect_activity(p.id, p_kind, 'manual',
    case when p_kind = 'note' then null when p_reached or p_kind = 'visit' then 'reached' else 'no_answer' end,
    p_body, v_at)::text;
  if p_kind = 'visit' or (p_kind <> 'note' and p_reached) then
    perform private.mark_prospect_contacted(p.id, v_at);
  end if;
  perform private.settle_operation(p_idempotency_key, v_id);
  return v_id::bigint;
end
$$;

-- The only manual moves: interested and back. Proposals and contracts move the rest.
create function public.move_prospect(p_prospect_id uuid, p_to public.prospect_stage) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  p public.owner_prospects := private.lock_prospect(p_prospect_id);
begin
  perform private.require_feature('owner_acquisition');
  if p.stage = p_to then
    return;
  end if;
  if p_to = 'interested' and p.stage = 'new' then
    perform private.conflict('not_contacted');
  end if;
  if not ((p.stage = 'contacted' and p_to = 'interested') or (p.stage = 'interested' and p_to = 'contacted')) then
    raise exception 'invalid transition % -> %', p.stage, p_to using errcode = 'TLV02';
  end if;
  perform private.set_prospect_stage(p.id, p_to);
end
$$;

-- Repeating it changes nothing: a lost prospect stays lost with its first reason.
create function public.close_prospect(p_prospect_id uuid, p_reason public.prospect_lost_reason, p_note text) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  p public.owner_prospects := private.lock_prospect(p_prospect_id);
begin
  perform private.require_feature('owner_acquisition');
  if p.stage = 'lost' then
    return;
  end if;
  if p.stage = 'contracted' then
    perform private.conflict('prospect_contracted');
  end if;
  if p_reason is null then
    raise exception 'reason' using errcode = 'TLV03', detail = 'reason';
  end if;
  if p_reason = 'other' and char_length(btrim(coalesce(p_note, ''))) < 2 then
    raise exception 'note' using errcode = 'TLV03', detail = 'note';
  end if;
  perform private.set_prospect_stage(p.id, 'lost', p_reason, p_note);
end
$$;

create function public.reopen_prospect(p_prospect_id uuid, p_note text) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  p public.owner_prospects;
begin
  perform private.require_staff();
  perform private.require_feature('owner_acquisition');
  select * into p from public.owner_prospects where id = p_prospect_id;
  if p.id is null then
    raise exception 'prospect not found' using errcode = 'P0002';
  end if;
  perform private.lock_phone(p.phone_e164);
  p := private.lock_prospect(p_prospect_id);
  if p.stage <> 'lost' then
    return;
  end if;
  if char_length(btrim(coalesce(p_note, ''))) < 5 then
    raise exception 'reason' using errcode = 'TLV03', detail = 'reason';
  end if;
  if exists (select 1 from public.owner_prospects where phone_e164 = p.phone_e164 and stage <> 'lost') then
    perform private.conflict('prospect_open');
  end if;
  perform private.set_prospect_stage(p.id, case when p.contacted_at is null then 'new' else 'contacted' end::public.prospect_stage,
    null, p_note);
end
$$;

-- ---------------------------------------------------------------------------
-- Follow-ups: the same table and the same rules for both
-- ---------------------------------------------------------------------------
create function public.schedule_prospect_follow_up(
  p_prospect_id uuid, p_kind public.follow_up_kind, p_action text, p_due_on date, p_due_time time default null
) returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  p public.owner_prospects;
  v_id uuid;
begin
  perform private.require_staff();
  perform private.require_feature('owner_acquisition');
  p := private.lock_live_prospect(p_prospect_id);
  if p.do_not_contact and p_kind <> 'other' then
    perform private.conflict('do_not_contact');
  end if;
  perform private.check_due(p_due_on);
  -- Double tap: the same pending action is one.
  select id into v_id from public.follow_ups where prospect_id = p.id and status = 'pending'
    and kind = p_kind and action = btrim(p_action) and due_on = p_due_on and due_time is not distinct from p_due_time;
  if v_id is not null then
    return v_id;
  end if;
  insert into public.follow_ups (prospect_id, kind, action, due_on, due_time, created_by)
  values (p.id, p_kind, btrim(p_action), p_due_on, p_due_time, (select auth.uid())) returning id into v_id;
  perform private.log_prospect_activity(p.id, 'follow_up', 'system', 'scheduled', p_due_on || ' · ' || btrim(p_action));
  return v_id;
end
$$;

-- Finishing what is already on the agenda does not need the switch: closing the module must not leave
-- pending work that nobody can mark as done.
create or replace function private.lock_pending_follow_up(p_id uuid) returns public.follow_ups
language plpgsql security definer
set search_path = ''
as $$
declare
  f public.follow_ups;
begin
  perform private.require_staff();
  select * into f from public.follow_ups where id = p_id;
  if f.id is null then
    raise exception 'follow-up not found' using errcode = 'P0002';
  end if;
  if f.opportunity_id is not null then
    perform private.lock_opportunity(f.opportunity_id);
  else
    perform private.lock_prospect(f.prospect_id);
  end if;
  select * into f from public.follow_ups where id = p_id for update;
  if f.status <> 'pending' then
    perform private.conflict('follow_up_finished');
  end if;
  return f;
end
$$;

create or replace function public.complete_follow_up(p_follow_up_id uuid, p_result text default null, p_reached boolean default null)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  f public.follow_ups := private.lock_pending_follow_up(p_follow_up_id);
  v_at timestamptz := now();
begin
  update public.follow_ups set status = 'done', finished_at = now(), finished_by = (select auth.uid()) where id = f.id;
  if f.opportunity_id is not null then
    perform private.log_activity(f.opportunity_id, 'follow_up', 'system', 'completed', f.action);
    if f.kind <> 'other' and p_reached is not null then
      if f.kind = 'visit' and not p_reached then
        perform private.log_activity(f.opportunity_id, 'visit', 'manual', 'no_show', p_result);
      else
        perform public.record_activity(f.opportunity_id, f.kind::text::public.activity_kind, p_result, p_reached);
      end if;
    elsif btrim(coalesce(p_result, '')) <> '' then
      perform private.log_activity(f.opportunity_id, 'note', 'manual', null, p_result);
    end if;
    return;
  end if;
  perform private.log_prospect_activity(f.prospect_id, 'follow_up', 'system', 'completed', f.action);
  if f.kind <> 'other' and p_reached is not null then
    if f.kind = 'visit' and not p_reached then
      perform private.log_prospect_activity(f.prospect_id, 'visit', 'manual', 'no_show', p_result);
    else
      perform private.log_prospect_activity(f.prospect_id, f.kind::text::public.prospect_activity_kind, 'manual',
        case when p_reached then 'reached' else 'no_answer' end, p_result, v_at);
      if p_reached then
        perform private.mark_prospect_contacted(f.prospect_id, v_at);
      end if;
    end if;
  elsif btrim(coalesce(p_result, '')) <> '' then
    perform private.log_prospect_activity(f.prospect_id, 'note', 'manual', null, p_result);
  end if;
end
$$;

create or replace function public.reschedule_follow_up(p_follow_up_id uuid, p_due_on date, p_due_time time default null)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  f public.follow_ups := private.lock_pending_follow_up(p_follow_up_id);
  v_text text;
begin
  perform private.check_due(p_due_on);
  if (p_due_on, p_due_time) is not distinct from (f.due_on, f.due_time) then
    return;
  end if;
  update public.follow_ups set due_on = p_due_on, due_time = p_due_time where id = f.id;
  v_text := f.due_on || ' → ' || p_due_on || ' · ' || f.action;
  if f.opportunity_id is not null then
    perform private.log_activity(f.opportunity_id, 'follow_up', 'system', 'rescheduled', v_text);
  else
    perform private.log_prospect_activity(f.prospect_id, 'follow_up', 'system', 'rescheduled', v_text);
  end if;
end
$$;

create or replace function public.cancel_follow_up(p_follow_up_id uuid) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  f public.follow_ups := private.lock_pending_follow_up(p_follow_up_id);
begin
  update public.follow_ups set status = 'cancelled', finished_at = now(), finished_by = (select auth.uid()) where id = f.id;
  if f.opportunity_id is not null then
    perform private.log_activity(f.opportunity_id, 'follow_up', 'system', 'cancelled', f.action);
  else
    perform private.log_prospect_activity(f.prospect_id, 'follow_up', 'system', 'cancelled', f.action);
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- Views: the board of prospects, and the agenda with both kinds (new columns at the end)
-- ---------------------------------------------------------------------------
create view public.prospect_board
with (security_invoker = true)
as
select
  p.id, p.reference_code, p.stage, p.party_type, p.name, p.contact_name, p.phone_e164, p.email, p.location, p.source,
  p.source_reference, p.machine_count, p.machine_types, p.notes, p.from_request, p.contact_basis, p.contact_restriction,
  p.do_not_contact, p.assigned_to, m.display_name as assigned_name, p.contacted_at, p.contracted_at, p.lost_reason,
  p.lost_note, p.closed_at, p.stage_changed_at, p.created_at,
  n.id as next_id, n.kind as next_kind, n.action as next_action, n.due_on as next_due_on, n.due_time as next_due_time,
  (select count(*) from public.seller_requests r where r.prospect_id = p.id)::integer as requests,
  private.search_text(p.reference_code, p.name, p.contact_name, p.phone_e164, p.email, p.location, p.machine_types) as search_text
from public.owner_prospects p
left join public.profiles m on m.id = p.assigned_to
left join lateral (
  select * from public.follow_ups u where u.prospect_id = p.id and u.status = 'pending'
  order by u.due_on, u.due_time nulls last, u.created_at limit 1
) n on true;

create or replace view public.follow_up_agenda
with (security_invoker = true)
as
select
  u.id, u.opportunity_id, u.kind, u.action, u.due_on, u.due_time, u.status,
  o.reference_code as opportunity_reference, o.buyer_name, o.buyer_phone_e164, o.stage, o.asset_title,
  o.asset_reference, coalesce(o.assigned_to, p.assigned_to) as assigned_to,
  coalesce(o.assigned_name, m.display_name) as assigned_name,
  u.prospect_id, p.reference_code as prospect_reference, p.name as prospect_name,
  p.phone_e164 as prospect_phone_e164, p.stage as prospect_stage
from public.follow_ups u
left join public.opportunity_board o on o.id = u.opportunity_id
left join public.owner_prospects p on p.id = u.prospect_id
left join public.profiles m on m.id = p.assigned_to;

revoke all on public.prospect_board, public.follow_up_agenda from anon, authenticated, service_role;
grant select on public.prospect_board, public.follow_up_agenda to authenticated;

-- Notices of the agenda: a follow-up of a prospect leads to the prospect (same columns, new kinds).
create or replace view public.team_notices
with (security_invoker = true)
as
with n as (
  select 'lead:' || d.id as key, 'lead_received' as kind, d.id as target_id, d.reference_code as reference,
    d.asset_title as title, d.created_at as happened_at, false as urgent, null::date as due_on
  from public.lead_inbox d where d.pending
  union all
  select 'seller:' || q.id, 'seller_request', q.id, q.reference_code, q.description, q.created_at, false, null
  from public.seller_requests q where q.status = 'new'
  union all
  -- A version that comes back after corrections is a different notice from the first submission.
  select 'review:' || r.id || ':' || extract(epoch from r.submitted_at)::bigint,
    case when exists (select 1 from public.moderation_events e where e.revision_id = r.id and e.action = 'changes_requested')
      then 'listing_corrected' else 'listing_submitted' end,
    r.asset_id, a.reference_code, r.title, r.submitted_at, false, null
  from public.asset_revisions r join public.assets a on a.id = r.asset_id
  where r.status = 'submitted' and r.submitted_at is not null and a.owner_id is not null
  union all
  select 'follow-up:' || u.id || ':' || u.due_on || case when u.due_on < private.today() then ':late' else '' end,
    case when u.prospect_id is not null then 'prospect_' else '' end
      || case when u.due_on < private.today() then 'follow_up_overdue' else 'follow_up_today' end,
    coalesce(u.opportunity_id, u.prospect_id), coalesce(u.opportunity_reference, u.prospect_reference), u.action,
    u.due_on::timestamp at time zone 'America/Bogota',
    u.due_on < private.today(), u.due_on
  from public.follow_up_agenda u where u.status = 'pending' and u.due_on <= private.today()
  union all
  select 'reservation:' || v.id || ':' || v.expires_on || case when v.expires_on < private.today() then ':late' else '' end,
    case when v.expires_on < private.today() then 'reservation_expired' else 'reservation_expiring' end,
    v.opportunity_id, a.reference_code, null, (v.expires_on - 3)::timestamp at time zone 'America/Bogota',
    v.expires_on < private.today(), v.expires_on
  from public.reservations v join public.assets a on a.id = v.asset_id
  where v.status = 'active' and v.expires_on <= private.today() + 3
  union all
  select 'sale:' || s.id, 'sale_registered', s.id, s.reference_code, s.asset_title, s.created_at, false, null
  from public.sale_ledger s where s.status = 'confirmed' and s.created_at > now() - interval '14 days'
  union all
  select 'commission:' || s.commission_id, 'commission_pending', s.id, s.reference_code, s.asset_title,
    c.confirmed_at, false, null
  from public.sale_ledger s join public.commissions c on c.id = s.commission_id
  where s.commission_status = 'confirmed' and s.commission_collected < s.commission_amount
)
select n.*, (r.notice_key is null) as unread
from n left join public.notice_reads r on r.notice_key = n.key and r.user_id = (select auth.uid())
where (select private.is_staff());
revoke all on public.team_notices from anon, authenticated, service_role;
grant select on public.team_notices to authenticated;

-- ---------------------------------------------------------------------------
-- Privacy: erasing a person also erases them as a prospect (same function, one more part)
-- ---------------------------------------------------------------------------
create or replace function private.anonymize_person(p_phone text, p_reason text) returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_ids uuid[];
  v_prospects uuid[];
  v_count integer;
  v_total integer := 0;
begin
  if char_length(btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'a reason is required' using errcode = 'TLV01';
  end if;
  select coalesce(array_agg(id), '{}') into v_ids from public.opportunities where buyer_phone_e164 = p_phone;
  if exists (select 1 from public.opportunities where id = any (v_ids) and stage not in ('won', 'lost')) then
    raise exception 'close the open opportunities first' using errcode = 'TLV09', detail = 'open_opportunities';
  end if;
  select coalesce(array_agg(id), '{}') into v_prospects from public.owner_prospects where phone_e164 = p_phone;
  -- A client has contracts and payments: those records are kept as long as the law asks (decision 20).
  if exists (select 1 from public.owner_prospects where id = any (v_prospects) and stage <> 'lost') then
    raise exception 'close the prospects first' using errcode = 'TLV09', detail = 'open_prospects';
  end if;
  perform set_config('tlv.allow_purge', 'on', true);
  update public.lead_notes set note = '[eliminado]' where lead_id in (select id from public.leads where phone_e164 = p_phone);
  update public.leads set name = '[eliminado]', message = '', phone_e164 = '+10000000000',
    status = case when status = 'new' then 'archived' else status end::public.lead_status where phone_e164 = p_phone;
  get diagnostics v_count = row_count; v_total := v_total + v_count;
  update public.seller_requests set name = '[eliminado]', description = '[eliminado]', city = null, team_note = null,
    phone_e164 = '+10000000000', status = 'archived' where phone_e164 = p_phone;
  get diagnostics v_count = row_count; v_total := v_total + v_count;
  update public.opportunity_activities set body = null where opportunity_id = any (v_ids) and body is not null;
  update public.follow_ups set action = '[eliminado]' where opportunity_id = any (v_ids);
  update public.offers set note = null where opportunity_id = any (v_ids);
  update public.reservations set note = null, end_reason = null where opportunity_id = any (v_ids);
  update public.sale_corrections set previous_notes = null, reason = '[eliminado]'
    where sale_id in (select id from public.sales where opportunity_id = any (v_ids));
  update public.sale_attributions set reason = '[eliminado]'
    where sale_id in (select id from public.sales where opportunity_id = any (v_ids));
  update public.commissions set note = null
    where sale_id in (select id from public.sales where opportunity_id = any (v_ids));
  update public.sales set notes = null,
    annulment_reason = case when annulment_reason is not null then '[eliminado]' end where opportunity_id = any (v_ids);
  update public.opportunities set buyer_name = '[eliminado]', buyer_phone_e164 = '+10000000000', lost_note = null,
    declared_intent = null, budget_max = null, budget_currency = null,
    contact_basis = case when contact_basis is not null then '[eliminado]' end where id = any (v_ids);
  get diagnostics v_count = row_count; v_total := v_total + v_count;
  update public.prospect_activities set body = null where prospect_id = any (v_prospects) and body is not null;
  update public.follow_ups set action = '[eliminado]' where prospect_id = any (v_prospects);
  update public.prospect_contacts set name = '[eliminado]', role = null, phone_e164 = null, email = '[eliminado]@tlv.invalid',
    archived_at = coalesce(archived_at, now()) where prospect_id = any (v_prospects);
  update public.owner_prospects set name = '[eliminado]', contact_name = null, phone_e164 = '+10000000000', email = null,
    location = null, source_reference = null, machine_types = null, notes = null, contact_restriction = null, lost_note = null,
    contact_basis = case when contact_basis is not null then '[eliminado]' end where id = any (v_prospects);
  get diagnostics v_count = row_count; v_total := v_total + v_count;
  perform set_config('tlv.allow_purge', '', true);
  -- The trail says that it happened, not to whom.
  perform private.write_audit('person.anonymized', 'person', gen_random_uuid(), null, null, v_total::text);
  return v_total;
end
$$;

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------
revoke all on function
  private.clean(text), private.lock_prospect(uuid), private.lock_live_prospect(uuid),
  private.log_prospect_activity(uuid, public.prospect_activity_kind, text, text, text, timestamptz),
  private.set_prospect_stage(uuid, public.prospect_stage, public.prospect_lost_reason, text),
  private.mark_prospect_contacted(uuid, timestamptz), private.lock_phone(text),
  private.check_prospect_fields(text, text, text, text, text, text, integer, text, text, text)
from public, anon, authenticated, service_role;

revoke all on function
  public.create_prospect(public.prospect_party, text, text, public.prospect_source, text, uuid, text, text, text, text, integer, text, text),
  public.update_prospect(uuid, public.prospect_party, text, text, text, text, text, text, integer, text, text, text, boolean),
  public.convert_seller_request(uuid),
  public.assign_prospect(uuid, uuid),
  public.add_prospect_contact(uuid, text, text, text, text, uuid),
  public.archive_prospect_contact(uuid),
  public.record_prospect_activity(uuid, public.prospect_activity_kind, text, boolean, timestamptz, uuid),
  public.move_prospect(uuid, public.prospect_stage),
  public.close_prospect(uuid, public.prospect_lost_reason, text),
  public.reopen_prospect(uuid, text),
  public.schedule_prospect_follow_up(uuid, public.follow_up_kind, text, date, time)
from public, anon, authenticated, service_role;
grant execute on function
  public.create_prospect(public.prospect_party, text, text, public.prospect_source, text, uuid, text, text, text, text, integer, text, text),
  public.update_prospect(uuid, public.prospect_party, text, text, text, text, text, text, integer, text, text, text, boolean),
  public.convert_seller_request(uuid),
  public.assign_prospect(uuid, uuid),
  public.add_prospect_contact(uuid, text, text, text, text, uuid),
  public.archive_prospect_contact(uuid),
  public.record_prospect_activity(uuid, public.prospect_activity_kind, text, boolean, timestamptz, uuid),
  public.move_prospect(uuid, public.prospect_stage),
  public.close_prospect(uuid, public.prospect_lost_reason, text),
  public.reopen_prospect(uuid, text),
  public.schedule_prospect_follow_up(uuid, public.follow_up_kind, text, date, time)
to authenticated;
