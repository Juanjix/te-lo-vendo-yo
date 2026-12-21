-- RFC-006 · 1/5 · Opportunities, activity and follow-ups.
--
-- One opportunity = one buyer and one asset. It is not the inquiry (what the buyer wrote), nor the
-- availability of the asset, nor the sale. See docs/architecture/commercial-pipeline.md.
--
--   new → contacted ⇄ negotiating → reserved → won
--   new, contacted, negotiating → lost → (reopen) new or contacted
--
-- «contacted» needs a recorded conversation, «reserved» an active reservation and «won» a confirmed
-- sale (next migration): no function moves an opportunity to those stages directly.
--
-- Access: everything here is staff only (membership + second factor), read under RLS and written only
-- by functions. Lock order is always asset → opportunity, so concurrent operations on one asset queue.
--
-- New error code:
--   TLV09  commercial conflict. DETAIL carries a code the application translates.

-- ---------------------------------------------------------------------------
-- New switches, closed by default like the previous ones
-- ---------------------------------------------------------------------------
--   manual_contacts   the team writes down buyers who did not use the form (their authorization to
--                     store personal data has no approved procedure yet: D-LEG-03)
--   seller_requests   requests for help to sell, from the public site
--   commissions       every write about commissions (terms not confirmed: D-COM-01 to D-COM-05)
alter table private.feature_switches drop constraint feature_switches_feature_check;
alter table private.feature_switches add constraint feature_switches_feature_check
  check (feature in ('owner_portal', 'buyer_inquiries', 'manual_contacts', 'seller_requests', 'commissions'));
insert into private.feature_switches (feature) values ('manual_contacts'), ('seller_requests'), ('commissions');

create function private.require_feature(p_feature text) returns void
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if not private.feature_enabled(p_feature) then
    raise exception 'feature % is closed', p_feature using errcode = 'TLV08', detail = p_feature;
  end if;
end
$$;

-- Business dates are Colombian dates, whatever the time zone of the server.
create function private.today() returns date
language sql stable
set search_path = ''
as $$ select (now() at time zone 'America/Bogota')::date $$;

-- ---------------------------------------------------------------------------
-- Types and tables
-- ---------------------------------------------------------------------------
create type public.opportunity_stage as enum ('new', 'contacted', 'negotiating', 'reserved', 'won', 'lost');
create type public.opportunity_source as enum ('inquiry', 'whatsapp', 'phone', 'in_person', 'referral', 'other');
create type public.lost_reason as enum (
  'price', 'condition', 'financing', 'unresponsive', 'bought_elsewhere', 'other', 'asset_sold', 'asset_withdrawn');
create type public.activity_kind as enum (
  'note', 'call', 'whatsapp', 'email', 'visit', 'offer', 'follow_up', 'stage_change', 'reservation', 'sale');
create type public.follow_up_kind as enum ('call', 'whatsapp', 'email', 'visit', 'other');
create type public.follow_up_status as enum ('pending', 'done', 'cancelled');

create sequence public.opportunity_code_seq;

create table public.opportunities (
  id uuid primary key default gen_random_uuid(),
  reference_code text not null unique default 'OPO-' || lpad(nextval('public.opportunity_code_seq')::text, 5, '0'),
  asset_id uuid not null references public.assets (id) on delete restrict,
  stage public.opportunity_stage not null default 'new',
  source public.opportunity_source not null,
  -- Copied from the inquiry, which keeps its own original data.
  buyer_name text not null check (char_length(btrim(buyer_name)) between 2 and 80),
  buyer_phone_e164 text not null check (buyer_phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  -- Only without an inquiry: how the person got in touch and agreed to be contacted.
  contact_basis text check (contact_basis is null or char_length(btrim(contact_basis)) between 3 and 200),
  assigned_to uuid references public.profiles (id) on delete set null,
  contacted_at timestamptz,
  lost_reason public.lost_reason,
  lost_note text check (lost_note is null or char_length(lost_note) <= 500),
  closed_at timestamptz,
  stage_changed_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, asset_id),
  check ((stage in ('won', 'lost')) = (closed_at is not null)),
  check ((stage = 'lost') = (lost_reason is not null)),
  check (stage = 'new' or stage = 'lost' or contacted_at is not null),
  check ((source = 'inquiry') = (contact_basis is null))
);
-- Same person, same asset: one open conversation.
create unique index opportunities_one_open_idx on public.opportunities (asset_id, buyer_phone_e164)
  where stage not in ('won', 'lost');
create index opportunities_stage_idx on public.opportunities (stage, stage_changed_at);
create index opportunities_asset_idx on public.opportunities (asset_id);
create index opportunities_phone_idx on public.opportunities (buyer_phone_e164);
create index opportunities_assigned_idx on public.opportunities (assigned_to) where assigned_to is not null;
comment on table public.opportunities is 'A buyer interested in an asset. Personal data: staff only.';

-- Several inquiries of the same person about the same asset can feed one opportunity.
alter table public.leads add column opportunity_id uuid;
alter table public.leads add constraint leads_opportunity_fk
  foreign key (opportunity_id, asset_id) references public.opportunities (id, asset_id);
create index leads_opportunity_idx on public.leads (opportunity_id) where opportunity_id is not null;

create table public.follow_ups (
  id uuid primary key default gen_random_uuid(),
  opportunity_id uuid not null references public.opportunities (id) on delete restrict,
  kind public.follow_up_kind not null,
  action text not null check (char_length(btrim(action)) between 3 and 200),
  due_on date not null,
  due_time time,
  status public.follow_up_status not null default 'pending',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  finished_at timestamptz,
  finished_by uuid references public.profiles (id) on delete set null,
  check ((status = 'pending') = (finished_at is null))
);
create index follow_ups_pending_idx on public.follow_ups (due_on, due_time) where status = 'pending';
create index follow_ups_opportunity_idx on public.follow_ups (opportunity_id);

-- Append-only history. origin says who vouches for the entry: a person who typed it, or the system
-- because the operation happened here. 'integration' is reserved: nothing writes it today.
create table public.opportunity_activities (
  id bigint generated always as identity primary key,
  opportunity_id uuid not null references public.opportunities (id) on delete restrict,
  kind public.activity_kind not null,
  origin text not null check (origin in ('manual', 'system', 'integration')),
  -- Machine-readable outcome: reached, no_answer, scheduled, contacted… Never free text.
  detail text check (detail is null or detail ~ '^[a-z0-9_.>-]{1,60}$'),
  body text check (body is null or char_length(body) <= 1000),
  occurred_at timestamptz not null default now(),
  recorded_at timestamptz not null default now(),
  actor_id uuid references public.profiles (id) on delete set null
);
create index opportunity_activities_idx on public.opportunity_activities (opportunity_id, id);

create trigger opportunities_touch before update on public.opportunities
  for each row execute function private.touch_updated_at();

create function private.activities_append_only() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if coalesce(current_setting('tlv.allow_purge', true), '') = 'on' then
    return coalesce(new, old); -- private.anonymize_person()
  end if;
  raise exception 'the commercial history is append-only' using errcode = '42501';
end
$$;
create trigger activities_no_change before update or delete on public.opportunity_activities
  for each row execute function private.activities_append_only();

-- States and ids only, as every audited resource. Shared by the commercial tables (argument: type).
create function private.audit_commercial() returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_new text := to_jsonb(new) ->> tg_argv[1];
  v_old text := case when tg_op = 'UPDATE' then to_jsonb(old) ->> tg_argv[1] end;
begin
  if tg_op = 'INSERT' then
    perform private.write_audit(tg_argv[0] || '.created', tg_argv[0], new.id, null, null, v_new);
  elsif v_new is distinct from v_old then
    perform private.write_audit(tg_argv[0] || '.' || v_new, tg_argv[0], new.id, null, v_old, v_new);
  end if;
  return null;
end
$$;
create trigger audit_opportunity after insert or update on public.opportunities
  for each row execute function private.audit_commercial('opportunity', 'stage');

-- ---------------------------------------------------------------------------
-- RLS: staff read, nobody writes directly
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array['opportunities', 'follow_ups', 'opportunity_activities'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for select to authenticated using ((select private.is_staff()))', t || '_staff_read', t);
    execute format('revoke all on public.%I from anon, authenticated, service_role', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end
$$;
revoke all on sequence public.opportunity_code_seq from anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Internal helpers
-- ---------------------------------------------------------------------------
create function private.conflict(p_code text) returns void
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'commercial conflict: %', p_code using errcode = 'TLV09', detail = p_code;
end
$$;

-- Locks the asset and then the opportunity, always in that order.
create function private.lock_opportunity(p_id uuid) returns public.opportunities
language plpgsql security definer
set search_path = ''
as $$
declare
  o public.opportunities;
begin
  perform private.require_staff();
  select * into o from public.opportunities where id = p_id;
  if o.id is null then
    raise exception 'opportunity not found' using errcode = 'P0002';
  end if;
  perform 1 from public.assets where id = o.asset_id for update;
  select * into o from public.opportunities where id = p_id for update;
  return o;
end
$$;

create function private.lock_open_opportunity(p_id uuid) returns public.opportunities
language plpgsql security definer
set search_path = ''
as $$
declare
  o public.opportunities := private.lock_opportunity(p_id);
begin
  if o.stage in ('won', 'lost') then
    perform private.conflict('opportunity_closed');
  end if;
  return o;
end
$$;

create function private.log_activity(
  p_opportunity uuid, p_kind public.activity_kind, p_origin text, p_detail text,
  p_body text default null, p_at timestamptz default null
) returns bigint
language sql security definer
set search_path = ''
as $$
  insert into public.opportunity_activities (opportunity_id, kind, origin, detail, body, occurred_at, actor_id)
  values (p_opportunity, p_kind, p_origin, p_detail, nullif(btrim(p_body), ''), coalesce(p_at, now()), (select auth.uid()))
  returning id
$$;

-- The only place that writes a stage. The caller has checked that the change is legitimate.
create function private.set_stage(
  p_opportunity uuid, p_to public.opportunity_stage,
  p_reason public.lost_reason default null, p_note text default null
) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_from public.opportunity_stage;
begin
  select stage into v_from from public.opportunities where id = p_opportunity for update;
  if v_from = p_to then
    return;
  end if;
  update public.opportunities
  set stage = p_to, stage_changed_at = now(),
      closed_at = case when p_to in ('won', 'lost') then now() end,
      lost_reason = case when p_to = 'lost' then p_reason end,
      lost_note = case when p_to = 'lost' then nullif(btrim(p_note), '') end
  where id = p_opportunity;
  if p_to in ('won', 'lost') then
    update public.follow_ups set status = 'cancelled', finished_at = now(), finished_by = (select auth.uid())
    where opportunity_id = p_opportunity and status = 'pending';
  end if;
  perform private.log_activity(p_opportunity, 'stage_change', 'system', v_from || '>' || p_to, p_note);
end
$$;

-- A conversation took place: first contact of the opportunity and of the inquiries behind it.
create function private.mark_contacted(p_opportunity uuid, p_at timestamptz) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  update public.opportunities set contacted_at = p_at where id = p_opportunity and contacted_at is null;
  update public.leads set status = 'contacted', contacted_at = greatest(p_at, created_at), contacted_by = v_uid
  where opportunity_id = p_opportunity and status = 'new';
  if (select stage from public.opportunities where id = p_opportunity) = 'new' then
    perform private.set_stage(p_opportunity, 'contacted');
  end if;
end
$$;

-- An asset that is sold or withdrawn closes what was still open for it, whoever changed it.
-- History stays; the winner is already «won» at this point.
create function private.close_opportunities_of_asset() returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  for v_id in select id from public.opportunities
    where asset_id = new.id and stage not in ('won', 'lost') order by id loop
    perform private.set_stage(v_id, 'lost',
      case new.availability when 'sold' then 'asset_sold' else 'asset_withdrawn' end::public.lost_reason);
  end loop;
  return null;
end
$$;
create trigger close_opportunities after update of availability on public.assets
  for each row when (new.availability in ('sold', 'withdrawn') and old.availability is distinct from new.availability)
  execute function private.close_opportunities_of_asset();

-- ---------------------------------------------------------------------------
-- Staff operations
-- ---------------------------------------------------------------------------
create function private.require_team_member(p_user uuid) returns void
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if p_user is not null and not exists (select 1 from public.staff_members where user_id = p_user and active) then
    raise exception 'not an active member of the team' using errcode = 'TLV01';
  end if;
end
$$;

-- From an inquiry. Repeating it returns the same opportunity.
create function public.open_opportunity(p_lead_id uuid) returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_staff();
  d public.leads;
  v_availability public.asset_availability;
  v_id uuid;
begin
  select * into d from public.leads where id = p_lead_id;
  if d.id is null then
    raise exception 'inquiry not found' using errcode = 'P0002';
  end if;
  select availability into v_availability from public.assets where id = d.asset_id for update;
  select * into d from public.leads where id = p_lead_id for update;
  if d.opportunity_id is not null then
    return d.opportunity_id;
  end if;
  if d.status = 'archived' then
    raise exception 'archived inquiry' using errcode = 'TLV02';
  end if;
  if v_availability not in ('available', 'reserved') then
    perform private.conflict('asset_unavailable');
  end if;

  select id into v_id from public.opportunities
  where asset_id = d.asset_id and buyer_phone_e164 = d.phone_e164 and stage not in ('won', 'lost') for update;
  if v_id is null then
    insert into public.opportunities
      (asset_id, stage, source, buyer_name, buyer_phone_e164, assigned_to, contacted_at, created_by)
    values (d.asset_id, case when d.status = 'contacted' then 'contacted' else 'new' end::public.opportunity_stage,
            'inquiry', d.name, d.phone_e164, v_uid, d.contacted_at, v_uid)
    returning id into v_id;
    perform private.log_activity(v_id, 'stage_change', 'system', 'opened');
  else
    perform private.log_activity(v_id, 'stage_change', 'system', 'inquiry_added');
  end if;
  update public.leads set opportunity_id = v_id where id = d.id;
  -- The person was already spoken to: this inquiry does not wait for a first contact.
  if d.status = 'new' and exists (select 1 from public.opportunities where id = v_id and contacted_at is not null) then
    update public.leads set status = 'contacted', contacted_at = now(), contacted_by = v_uid where id = d.id;
  end if;
  return v_id;
end
$$;

-- A buyer who called, wrote or came in person. The team already talked to them.
create function public.create_manual_opportunity(
  p_asset_id uuid, p_source public.opportunity_source, p_name text, p_phone text, p_basis text
) returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_staff();
  v_availability public.asset_availability;
  v_id uuid;
begin
  perform private.require_feature('manual_contacts');
  if p_source = 'inquiry' or btrim(coalesce(p_basis, '')) = '' then
    raise exception 'source and basis of the contact are required' using errcode = 'TLV03', detail = 'basis';
  end if;
  select availability into v_availability from public.assets where id = p_asset_id for update;
  if v_availability is null then
    raise exception 'asset not found' using errcode = 'P0002';
  end if;
  if v_availability not in ('available', 'reserved') then
    perform private.conflict('asset_unavailable');
  end if;
  if exists (select 1 from public.opportunities
    where asset_id = p_asset_id and buyer_phone_e164 = p_phone and stage not in ('won', 'lost')) then
    perform private.conflict('buyer_already_open');
  end if;
  insert into public.opportunities
    (asset_id, stage, source, buyer_name, buyer_phone_e164, contact_basis, assigned_to, contacted_at, created_by)
  values (p_asset_id, 'contacted', p_source, btrim(regexp_replace(coalesce(p_name, ''), '[[:cntrl:]]', ' ', 'g')),
          p_phone, btrim(p_basis), v_uid, now(), v_uid)
  returning id into v_id;
  perform private.log_activity(v_id, 'stage_change', 'system', 'opened');
  return v_id;
end
$$;

create function public.assign_opportunity(p_opportunity_id uuid, p_user_id uuid) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  o public.opportunities := private.lock_open_opportunity(p_opportunity_id);
begin
  perform private.require_team_member(p_user_id);
  update public.opportunities set assigned_to = p_user_id where id = o.id;
end
$$;

-- What a person says happened. Opening WhatsApp or the phone app records nothing: somebody has to
-- come here and state it, and only «reached» counts as contact.
create function public.record_activity(
  p_opportunity_id uuid, p_kind public.activity_kind, p_body text, p_reached boolean default false,
  p_occurred_at timestamptz default null
) returns bigint
language plpgsql security definer
set search_path = ''
as $$
declare
  o public.opportunities := private.lock_opportunity(p_opportunity_id);
  v_at timestamptz := coalesce(p_occurred_at, now());
  v_id bigint;
begin
  if p_kind not in ('note', 'call', 'whatsapp', 'email', 'visit') then
    raise exception 'this kind is written by the system' using errcode = 'TLV01';
  end if;
  if p_kind = 'note' and btrim(coalesce(p_body, '')) = '' then
    raise exception 'empty note' using errcode = 'TLV03', detail = 'body';
  end if;
  if v_at > now() + interval '5 minutes' or v_at < now() - interval '1 year' then
    raise exception 'date out of range' using errcode = 'TLV01';
  end if;
  if o.stage in ('won', 'lost') and p_kind <> 'note' then
    perform private.conflict('opportunity_closed');
  end if;
  v_id := private.log_activity(o.id, p_kind, 'manual',
    case when p_kind = 'note' then null when p_reached or p_kind = 'visit' then 'reached' else 'no_answer' end, p_body, v_at);
  if p_kind = 'visit' or (p_kind <> 'note' and p_reached) then
    perform private.mark_contacted(o.id, v_at);
  end if;
  return v_id;
end
$$;

-- The two stages a person moves by hand.
create function public.move_opportunity(p_opportunity_id uuid, p_to public.opportunity_stage) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  o public.opportunities := private.lock_open_opportunity(p_opportunity_id);
begin
  if not ((o.stage = 'contacted' and p_to = 'negotiating') or (o.stage = 'negotiating' and p_to = 'contacted')) then
    raise exception 'invalid stage change % -> %', o.stage, p_to using errcode = 'TLV02';
  end if;
  perform private.set_stage(o.id, p_to);
end
$$;

create function public.close_opportunity(p_opportunity_id uuid, p_reason public.lost_reason, p_note text default null)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  o public.opportunities := private.lock_open_opportunity(p_opportunity_id);
begin
  if p_reason is null or p_reason in ('asset_sold', 'asset_withdrawn') then
    raise exception 'choose a reason' using errcode = 'TLV03', detail = 'reason';
  end if;
  if p_reason = 'other' and btrim(coalesce(p_note, '')) = '' then
    raise exception 'explain the reason' using errcode = 'TLV03', detail = 'note';
  end if;
  if o.stage = 'reserved' then
    perform private.conflict('active_reservation');
  end if;
  perform private.set_stage(o.id, 'lost', p_reason, p_note);
end
$$;

create function public.reopen_opportunity(p_opportunity_id uuid, p_note text) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  o public.opportunities := private.lock_opportunity(p_opportunity_id);
begin
  if o.stage <> 'lost' then
    raise exception 'only lost opportunities are reopened' using errcode = 'TLV02';
  end if;
  if btrim(coalesce(p_note, '')) = '' then
    raise exception 'explain why' using errcode = 'TLV03', detail = 'note';
  end if;
  if (select availability from public.assets where id = o.asset_id) not in ('available', 'reserved') then
    perform private.conflict('asset_unavailable');
  end if;
  if exists (select 1 from public.opportunities where asset_id = o.asset_id
    and buyer_phone_e164 = o.buyer_phone_e164 and stage not in ('won', 'lost')) then
    perform private.conflict('buyer_already_open');
  end if;
  perform private.set_stage(o.id, case when o.contacted_at is null then 'new' else 'contacted' end::public.opportunity_stage,
    null, p_note);
end
$$;

-- ---------------------------------------------------------------------------
-- Follow-ups
-- ---------------------------------------------------------------------------
create function private.check_due(p_due_on date) returns void
language plpgsql stable
set search_path = ''
as $$
begin
  if p_due_on is null or p_due_on < private.today() or p_due_on > private.today() + 730 then
    raise exception 'choose a date from today on' using errcode = 'TLV03', detail = 'due_on';
  end if;
end
$$;

create function public.schedule_follow_up(
  p_opportunity_id uuid, p_kind public.follow_up_kind, p_action text, p_due_on date, p_due_time time default null
) returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  o public.opportunities := private.lock_open_opportunity(p_opportunity_id);
  v_id uuid;
begin
  perform private.check_due(p_due_on);
  -- Double tap: the same pending action is one.
  select id into v_id from public.follow_ups where opportunity_id = o.id and status = 'pending'
    and kind = p_kind and action = btrim(p_action) and due_on = p_due_on and due_time is not distinct from p_due_time;
  if v_id is not null then
    return v_id;
  end if;
  insert into public.follow_ups (opportunity_id, kind, action, due_on, due_time, created_by)
  values (o.id, p_kind, btrim(p_action), p_due_on, p_due_time, (select auth.uid())) returning id into v_id;
  perform private.log_activity(o.id, 'follow_up', 'system', 'scheduled', p_due_on || ' · ' || btrim(p_action));
  return v_id;
end
$$;

create function private.lock_pending_follow_up(p_id uuid) returns public.follow_ups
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
  perform private.lock_opportunity(f.opportunity_id);
  select * into f from public.follow_ups where id = p_id for update;
  if f.status <> 'pending' then
    perform private.conflict('follow_up_finished');
  end if;
  return f;
end
$$;

-- p_reached: null = nothing to say about a conversation; true/false = whether the person answered.
create function public.complete_follow_up(p_follow_up_id uuid, p_result text default null, p_reached boolean default null)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  f public.follow_ups := private.lock_pending_follow_up(p_follow_up_id);
begin
  update public.follow_ups set status = 'done', finished_at = now(), finished_by = (select auth.uid()) where id = f.id;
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
end
$$;

create function public.reschedule_follow_up(p_follow_up_id uuid, p_due_on date, p_due_time time default null)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  f public.follow_ups := private.lock_pending_follow_up(p_follow_up_id);
begin
  perform private.check_due(p_due_on);
  if (p_due_on, p_due_time) is not distinct from (f.due_on, f.due_time) then
    return;
  end if;
  update public.follow_ups set due_on = p_due_on, due_time = p_due_time where id = f.id;
  perform private.log_activity(f.opportunity_id, 'follow_up', 'system', 'rescheduled',
    f.due_on || ' → ' || p_due_on || ' · ' || f.action);
end
$$;

create function public.cancel_follow_up(p_follow_up_id uuid) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  f public.follow_ups := private.lock_pending_follow_up(p_follow_up_id);
begin
  update public.follow_ups set status = 'cancelled', finished_at = now(), finished_by = (select auth.uid()) where id = f.id;
  perform private.log_activity(f.opportunity_id, 'follow_up', 'system', 'cancelled', f.action);
end
$$;

-- ---------------------------------------------------------------------------
-- Inquiries: once there is an opportunity, the conversation is followed there
-- ---------------------------------------------------------------------------
create or replace function public.set_lead_status(p_lead_id uuid, p_status public.lead_status) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_staff();
  d public.leads;
begin
  select * into d from public.leads where id = p_lead_id for update;
  if d.id is null then
    raise exception 'inquiry not found' using errcode = 'P0002';
  end if;
  if d.opportunity_id is not null then
    perform private.conflict('lead_has_opportunity');
  end if;
  if not ((d.status = 'new' and p_status in ('contacted', 'archived'))
       or (d.status = 'contacted' and p_status = 'archived')
       or (d.status = 'archived' and p_status = 'new')) then
    raise exception 'invalid inquiry transition % -> %', d.status, p_status using errcode = 'TLV02';
  end if;
  -- The first contact is recorded once: reopening an inquiry does not erase it.
  update public.leads set status = p_status,
    contacted_at = case when p_status = 'contacted' then coalesce(contacted_at, now()) else contacted_at end,
    contacted_by = case when p_status = 'contacted' then coalesce(contacted_by, v_uid) else contacted_by end
  where id = p_lead_id;
end
$$;

create or replace view public.lead_inbox
with (security_invoker = true)
as
select
  d.id, d.reference_code, d.status, d.interest, d.name, d.phone_e164, d.message, d.source_channel,
  d.created_at, d.contacted_at, d.consent_version, d.consented_at,
  d.asset_id, a.reference_code as asset_reference, a.kind, a.availability, r.title as asset_title,
  l.slug, l.status as listing_status,
  (select count(*) from public.lead_notes n where n.lead_id = d.id)::int as note_count,
  d.opportunity_id, o.reference_code as opportunity_reference, o.stage as opportunity_stage,
  o.assigned_to, p.display_name as assigned_name,
  -- Waiting for the team: not archived, not spoken to and nobody has taken it.
  (d.status = 'new' and d.opportunity_id is null) as pending,
  private.search_text(d.reference_code, d.name, d.phone_e164, a.reference_code, r.title, d.message) as search_text
from public.leads d
join public.assets a on a.id = d.asset_id
join public.asset_revisions r on r.id = d.revision_id
left join public.listings l on l.asset_id = d.asset_id
left join public.opportunities o on o.id = d.opportunity_id
left join public.profiles p on p.id = o.assigned_to;

revoke all on function
  private.require_feature(text), private.today(), private.activities_append_only(), private.audit_commercial(),
  private.conflict(text), private.lock_opportunity(uuid), private.lock_open_opportunity(uuid),
  private.log_activity(uuid, public.activity_kind, text, text, text, timestamptz),
  private.set_stage(uuid, public.opportunity_stage, public.lost_reason, text),
  private.mark_contacted(uuid, timestamptz), private.close_opportunities_of_asset(),
  private.require_team_member(uuid), private.check_due(date), private.lock_pending_follow_up(uuid),
  public.open_opportunity(uuid),
  public.create_manual_opportunity(uuid, public.opportunity_source, text, text, text),
  public.assign_opportunity(uuid, uuid),
  public.record_activity(uuid, public.activity_kind, text, boolean, timestamptz),
  public.move_opportunity(uuid, public.opportunity_stage),
  public.close_opportunity(uuid, public.lost_reason, text), public.reopen_opportunity(uuid, text),
  public.schedule_follow_up(uuid, public.follow_up_kind, text, date, time),
  public.complete_follow_up(uuid, text, boolean), public.reschedule_follow_up(uuid, date, time),
  public.cancel_follow_up(uuid)
from public, anon, authenticated, service_role;
-- Views run as the caller.
grant execute on function private.today() to authenticated;
grant execute on function
  public.open_opportunity(uuid),
  public.create_manual_opportunity(uuid, public.opportunity_source, text, text, text),
  public.assign_opportunity(uuid, uuid),
  public.record_activity(uuid, public.activity_kind, text, boolean, timestamptz),
  public.move_opportunity(uuid, public.opportunity_stage),
  public.close_opportunity(uuid, public.lost_reason, text), public.reopen_opportunity(uuid, text),
  public.schedule_follow_up(uuid, public.follow_up_kind, text, date, time),
  public.complete_follow_up(uuid, text, boolean), public.reschedule_follow_up(uuid, date, time),
  public.cancel_follow_up(uuid)
to authenticated;
