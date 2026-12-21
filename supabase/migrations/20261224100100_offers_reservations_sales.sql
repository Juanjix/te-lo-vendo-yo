-- RFC-006 · 2/5 · Offers, reservations and confirmed sales.
--
--   offer        an amount somebody proposed. Accepting it is neither a reservation nor a sale.
--   reservation  the asset is held for one opportunity. At most one active per asset.
--   sale         a person of the team states that the operation was closed. At most one in force per asset.
--
-- Money: numeric(14,2), exact. Every calculation happens here, never in JavaScript. Amounts always
-- carry their currency and are never converted or added across currencies. COP has no cents.

create type public.offer_side as enum ('buyer', 'owner');
create type public.offer_status as enum ('received', 'under_review', 'accepted', 'rejected', 'withdrawn');
create type public.reservation_status as enum ('active', 'cancelled', 'expired', 'fulfilled');
create type public.sale_status as enum ('confirmed', 'annulled');

create function private.amount_ok(p_amount numeric, p_currency text) returns boolean
language sql immutable
set search_path = ''
as $$
  select p_amount > 0 and p_amount <= 99999999999 and p_amount = round(p_amount, 2)
    and (p_currency = 'USD' or (p_currency = 'COP' and p_amount = trunc(p_amount)))
$$;
create function private.check_amount(p_amount numeric, p_currency text) returns void
language plpgsql immutable
set search_path = ''
as $$
begin
  if not coalesce(private.amount_ok(p_amount, p_currency), false) then
    raise exception 'invalid amount' using errcode = 'TLV03', detail = 'amount';
  end if;
end
$$;

create sequence public.sale_code_seq;

create table public.offers (
  id uuid primary key default gen_random_uuid(),
  opportunity_id uuid not null,
  asset_id uuid not null,
  -- Who proposes: the buyer (offer) or the owner through the team (counter-offer).
  side public.offer_side not null default 'buyer',
  amount numeric(14,2) not null,
  currency text not null check (currency in ('COP', 'USD')),
  offered_on date not null,
  status public.offer_status not null default 'received',
  note text check (note is null or char_length(note) <= 1000),
  idempotency_key uuid not null unique,
  recorded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references public.profiles (id) on delete set null,
  unique (id, opportunity_id),
  foreign key (opportunity_id, asset_id) references public.opportunities (id, asset_id) on delete restrict,
  check (private.amount_ok(amount, currency))
);
create unique index offers_one_accepted_idx on public.offers (opportunity_id) where status = 'accepted';
create index offers_opportunity_idx on public.offers (opportunity_id, created_at);

create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  opportunity_id uuid not null,
  asset_id uuid not null,
  offer_id uuid,
  status public.reservation_status not null default 'active',
  expires_on date,
  note text check (note is null or char_length(note) <= 500),
  end_reason text check (end_reason is null or char_length(end_reason) <= 500),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  ended_at timestamptz,
  ended_by uuid references public.profiles (id) on delete set null,
  foreign key (opportunity_id, asset_id) references public.opportunities (id, asset_id) on delete restrict,
  foreign key (offer_id, opportunity_id) references public.offers (id, opportunity_id),
  check ((status = 'active') = (ended_at is null))
);
create unique index reservations_one_active_idx on public.reservations (asset_id) where status = 'active';
create index reservations_opportunity_idx on public.reservations (opportunity_id);

create table public.sales (
  id uuid primary key default gen_random_uuid(),
  reference_code text not null unique default 'VEN-' || lpad(nextval('public.sale_code_seq')::text, 5, '0'),
  opportunity_id uuid not null,
  asset_id uuid not null,
  -- Copied at the moment of the sale. Null owner: asset loaded by the team for a person without account.
  owner_id uuid references public.profiles (id) on delete restrict,
  authorization_id uuid not null references public.commercial_authorizations (id) on delete restrict,
  offer_id uuid,
  final_price numeric(14,2) not null,
  currency text not null check (currency in ('COP', 'USD')),
  closed_on date not null,
  notes text check (notes is null or char_length(notes) <= 1000),
  responsible_id uuid references public.profiles (id) on delete set null,
  status public.sale_status not null default 'confirmed',
  idempotency_key uuid not null unique,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  annulled_at timestamptz,
  annulled_by uuid references public.profiles (id) on delete set null,
  annulment_reason text check (annulment_reason is null or char_length(annulment_reason) between 5 and 500),
  foreign key (opportunity_id, asset_id) references public.opportunities (id, asset_id) on delete restrict,
  foreign key (offer_id, opportunity_id) references public.offers (id, opportunity_id),
  check (private.amount_ok(final_price, currency)),
  check ((status = 'annulled') = (annulled_at is not null and annulment_reason is not null))
);
create unique index sales_one_in_force_idx on public.sales (asset_id) where status = 'confirmed';
create index sales_opportunity_idx on public.sales (opportunity_id);
create index sales_closed_idx on public.sales (closed_on) where status = 'confirmed';
create trigger sales_touch before update on public.sales
  for each row execute function private.touch_updated_at();
comment on table public.sales is
  'Sales stated by the team. The final price is private: staff only, never projected.';

-- What a sale said before each correction.
create table public.sale_corrections (
  id bigint generated always as identity primary key,
  sale_id uuid not null references public.sales (id) on delete restrict,
  previous_price numeric(14,2) not null,
  previous_currency text not null,
  previous_closed_on date not null,
  previous_notes text,
  reason text not null check (char_length(btrim(reason)) between 5 and 500),
  corrected_by uuid references public.profiles (id) on delete set null,
  corrected_at timestamptz not null default now()
);
create index sale_corrections_idx on public.sale_corrections (sale_id, id);

create trigger audit_offer after insert or update on public.offers
  for each row execute function private.audit_commercial('offer', 'status');
create trigger audit_reservation after insert or update on public.reservations
  for each row execute function private.audit_commercial('reservation', 'status');
create trigger audit_sale after insert or update on public.sales
  for each row execute function private.audit_commercial('sale', 'status');

do $$
declare
  t text;
begin
  foreach t in array array['offers', 'reservations', 'sales', 'sale_corrections'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for select to authenticated using ((select private.is_staff()))', t || '_staff_read', t);
    execute format('revoke all on public.%I from anon, authenticated, service_role', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end
$$;
revoke all on sequence public.sale_code_seq from anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Offers
-- ---------------------------------------------------------------------------
create function public.record_offer(
  p_opportunity_id uuid, p_side public.offer_side, p_amount numeric, p_currency text, p_offered_on date,
  p_note text, p_idempotency_key uuid
) returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  o public.opportunities := private.lock_open_opportunity(p_opportunity_id);
  v_id uuid;
begin
  select id into v_id from public.offers where idempotency_key = p_idempotency_key and opportunity_id = o.id;
  if v_id is not null then
    return v_id;
  end if;
  perform private.check_amount(p_amount, p_currency);
  if p_offered_on is null or p_offered_on > private.today() or p_offered_on < private.today() - 365 then
    raise exception 'date out of range' using errcode = 'TLV03', detail = 'offered_on';
  end if;
  insert into public.offers (opportunity_id, asset_id, side, amount, currency, offered_on, note, idempotency_key, recorded_by)
  values (o.id, o.asset_id, p_side, p_amount, p_currency, p_offered_on, nullif(btrim(p_note), ''), p_idempotency_key, (select auth.uid()))
  returning id into v_id;
  perform private.log_activity(o.id, 'offer', 'system', case p_side when 'buyer' then 'offer_received' else 'counter_offer' end,
    p_currency || ' ' || p_amount);
  -- An offer is a conversation, and starts the negotiation.
  perform private.mark_contacted(o.id, now());
  if (select stage from public.opportunities where id = o.id) = 'contacted' then
    perform private.set_stage(o.id, 'negotiating');
  end if;
  return v_id;
end
$$;

create function public.set_offer_status(p_offer_id uuid, p_status public.offer_status) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  f public.offers;
begin
  perform private.require_staff();
  select * into f from public.offers where id = p_offer_id;
  if f.id is null then
    raise exception 'offer not found' using errcode = 'P0002';
  end if;
  perform private.lock_open_opportunity(f.opportunity_id);
  select * into f from public.offers where id = p_offer_id for update;
  if not ((f.status = 'received' and p_status in ('under_review', 'accepted', 'rejected', 'withdrawn'))
       or (f.status = 'under_review' and p_status in ('accepted', 'rejected', 'withdrawn'))
       or (f.status = 'accepted' and p_status = 'withdrawn')) then
    raise exception 'invalid offer transition % -> %', f.status, p_status using errcode = 'TLV02';
  end if;
  if p_status = 'accepted' and exists (
    select 1 from public.offers where opportunity_id = f.opportunity_id and status = 'accepted') then
    perform private.conflict('offer_already_accepted');
  end if;
  if f.status = 'accepted' and exists (
    select 1 from public.reservations where offer_id = f.id and status = 'active') then
    perform private.conflict('active_reservation');
  end if;
  update public.offers set status = p_status, decided_at = now(), decided_by = (select auth.uid()) where id = f.id;
  perform private.log_activity(f.opportunity_id, 'offer', 'system', p_status::text, f.currency || ' ' || f.amount);
end
$$;

-- ---------------------------------------------------------------------------
-- Reservations
-- ---------------------------------------------------------------------------
create function private.authorization_for(p_asset uuid, p_on date) returns uuid
language sql stable security definer
set search_path = ''
as $$
  select id from public.commercial_authorizations
  where asset_id = p_asset and status = 'active' and valid_from <= current_date
    and (valid_until is null or valid_until >= p_on)
$$;

create function public.reserve_asset(
  p_opportunity_id uuid, p_offer_id uuid default null, p_expires_on date default null, p_note text default null
) returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  o public.opportunities := private.lock_open_opportunity(p_opportunity_id);
  v_id uuid;
begin
  select id into v_id from public.reservations where opportunity_id = o.id and status = 'active';
  if v_id is not null then
    return v_id;
  end if;
  -- Also refuses an asset reserved by hand from the inventory: somebody holds it for another reason.
  if (select availability from public.assets where id = o.asset_id) <> 'available' then
    perform private.conflict('asset_not_free');
  end if;
  if private.authorization_for(o.asset_id, private.today()) is null then
    perform private.conflict('no_authorization');
  end if;
  if o.contacted_at is null then
    perform private.conflict('not_contacted');
  end if;
  if p_expires_on is not null then
    perform private.check_due(p_expires_on);
  end if;
  if p_offer_id is not null and not exists (
    select 1 from public.offers where id = p_offer_id and opportunity_id = o.id and status = 'accepted') then
    perform private.conflict('offer_not_accepted');
  end if;
  insert into public.reservations (opportunity_id, asset_id, offer_id, expires_on, note, created_by)
  values (o.id, o.asset_id, p_offer_id, p_expires_on, nullif(btrim(p_note), ''), (select auth.uid()))
  returning id into v_id;
  update public.assets set availability = 'reserved' where id = o.asset_id;
  perform private.set_stage(o.id, 'reserved');
  perform private.log_activity(o.id, 'reservation', 'system', 'reserved', p_expires_on::text);
  return v_id;
end
$$;

create function private.lock_active_reservation(p_id uuid) returns public.reservations
language plpgsql security definer
set search_path = ''
as $$
declare
  v public.reservations;
begin
  perform private.require_staff();
  select * into v from public.reservations where id = p_id;
  if v.id is null then
    raise exception 'reservation not found' using errcode = 'P0002';
  end if;
  perform private.lock_opportunity(v.opportunity_id);
  select * into v from public.reservations where id = p_id for update;
  if v.status <> 'active' then
    perform private.conflict('reservation_ended');
  end if;
  return v;
end
$$;

create function public.extend_reservation(p_reservation_id uuid, p_expires_on date) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v public.reservations := private.lock_active_reservation(p_reservation_id);
begin
  perform private.check_due(p_expires_on);
  update public.reservations set expires_on = p_expires_on where id = v.id;
  perform private.log_activity(v.opportunity_id, 'reservation', 'system', 'extended',
    coalesce(v.expires_on::text || ' → ', '') || p_expires_on);
end
$$;

-- Nothing frees an asset on its own: an expired date is an alert, and a person ends the reservation.
create function public.end_reservation(p_reservation_id uuid, p_reason text) returns public.reservation_status
language plpgsql security definer
set search_path = ''
as $$
declare
  v public.reservations := private.lock_active_reservation(p_reservation_id);
  v_status public.reservation_status := case when v.expires_on < private.today() then 'expired' else 'cancelled' end;
begin
  if btrim(coalesce(p_reason, '')) = '' then
    raise exception 'explain why' using errcode = 'TLV03', detail = 'reason';
  end if;
  update public.reservations
  set status = v_status, ended_at = now(), ended_by = (select auth.uid()), end_reason = btrim(p_reason) where id = v.id;
  update public.assets set availability = 'available' where id = v.asset_id;
  perform private.set_stage(v.opportunity_id, 'negotiating');
  perform private.log_activity(v.opportunity_id, 'reservation', 'system', v_status::text, p_reason);
  return v_status;
end
$$;

-- ---------------------------------------------------------------------------
-- Sales
-- ---------------------------------------------------------------------------
create function private.check_closing_date(p_closed_on date) returns void
language plpgsql stable
set search_path = ''
as $$
begin
  if p_closed_on is null or p_closed_on > private.today() or p_closed_on < private.today() - 365 then
    raise exception 'date out of range' using errcode = 'TLV03', detail = 'closed_on';
  end if;
end
$$;

-- p_withdraw_listing: whether the page stops being public now. If not, it stays as «Vendido», as before.
create function public.confirm_sale(
  p_opportunity_id uuid, p_final_price numeric, p_currency text, p_closed_on date, p_notes text,
  p_withdraw_listing boolean, p_idempotency_key uuid
) returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  o public.opportunities := private.lock_opportunity(p_opportunity_id);
  a public.assets;
  v_uid uuid := (select auth.uid());
  v_authorization uuid;
  v_id uuid;
begin
  if p_idempotency_key is null then
    raise exception 'idempotency key required' using errcode = 'TLV01';
  end if;
  select id into v_id from public.sales where idempotency_key = p_idempotency_key and opportunity_id = o.id;
  if v_id is not null then
    return v_id;
  end if;
  if exists (select 1 from public.sales where asset_id = o.asset_id and status = 'confirmed') then
    perform private.conflict('already_sold');
  end if;
  if o.stage in ('won', 'lost') then
    perform private.conflict('opportunity_closed');
  end if;
  if o.contacted_at is null then
    perform private.conflict('not_contacted');
  end if;
  select * into a from public.assets where id = o.asset_id;
  if a.owner_id = v_uid then
    raise exception 'staff cannot sell their own asset' using errcode = '42501';
  end if;
  -- Free, or held for this very buyer.
  if not (a.availability = 'available' or exists (
    select 1 from public.reservations where asset_id = a.id and opportunity_id = o.id and status = 'active')) then
    perform private.conflict(case when a.availability = 'reserved' then 'asset_not_free' else 'asset_unavailable' end);
  end if;
  perform private.check_amount(p_final_price, p_currency);
  perform private.check_closing_date(p_closed_on);
  v_authorization := private.authorization_for(a.id, p_closed_on);
  if v_authorization is null then
    perform private.conflict('no_authorization');
  end if;

  insert into public.sales (opportunity_id, asset_id, owner_id, authorization_id, offer_id, final_price, currency,
    closed_on, notes, responsible_id, idempotency_key, created_by)
  values (o.id, a.id, a.owner_id, v_authorization,
    (select id from public.offers where opportunity_id = o.id and status = 'accepted'),
    p_final_price, p_currency, p_closed_on, nullif(btrim(p_notes), ''), coalesce(o.assigned_to, v_uid), p_idempotency_key, v_uid)
  returning id into v_id;
  update public.reservations set status = 'fulfilled', ended_at = now(), ended_by = v_uid
  where opportunity_id = o.id and status = 'active';
  perform private.set_stage(o.id, 'won');
  perform private.log_activity(o.id, 'sale', 'system', 'confirmed', p_currency || ' ' || p_final_price);
  -- The trigger closes the other open opportunities of this asset as «asset_sold».
  update public.assets set availability = 'sold' where id = a.id;
  if p_withdraw_listing then
    update public.listings set status = 'withdrawn' where asset_id = a.id and status <> 'withdrawn';
  end if;
  return v_id;
end
$$;

create function private.lock_sale(p_id uuid) returns public.sales
language plpgsql security definer
set search_path = ''
as $$
declare
  s public.sales;
begin
  perform private.require_staff();
  select * into s from public.sales where id = p_id;
  if s.id is null then
    raise exception 'sale not found' using errcode = 'P0002';
  end if;
  perform private.lock_opportunity(s.opportunity_id);
  select * into s from public.sales where id = p_id for update;
  if s.status <> 'confirmed' then
    perform private.conflict('sale_annulled');
  end if;
  return s;
end
$$;

-- Typing mistakes. The previous values stay in sale_corrections; a commission is not recalculated.
create function public.correct_sale(
  p_sale_id uuid, p_final_price numeric, p_currency text, p_closed_on date, p_notes text, p_reason text
) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  s public.sales := private.lock_sale(p_sale_id);
begin
  if char_length(btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'explain why' using errcode = 'TLV03', detail = 'reason';
  end if;
  perform private.check_amount(p_final_price, p_currency);
  perform private.check_closing_date(p_closed_on);
  if (p_final_price, p_currency, p_closed_on, nullif(btrim(p_notes), ''))
     is not distinct from (s.final_price, s.currency, s.closed_on, s.notes) then
    raise exception 'nothing changes' using errcode = 'TLV03', detail = 'unchanged';
  end if;
  insert into public.sale_corrections
    (sale_id, previous_price, previous_currency, previous_closed_on, previous_notes, reason, corrected_by)
  values (s.id, s.final_price, s.currency, s.closed_on, s.notes, btrim(p_reason), (select auth.uid()));
  update public.sales set final_price = p_final_price, currency = p_currency, closed_on = p_closed_on,
    notes = nullif(btrim(p_notes), '') where id = s.id;
  perform private.log_activity(s.opportunity_id, 'sale', 'system', 'corrected', p_reason);
  perform private.write_audit('sale.corrected', 'sale', s.id, null, 'confirmed', 'confirmed');
end
$$;

-- The sale did not happen. The asset is available again but NOT public, and the opportunities that
-- were closed stay closed: reopening or publishing is a separate decision. The next migration also
-- requires that no commission is left standing.
create function public.annul_sale(p_sale_id uuid, p_reason text) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  s public.sales := private.lock_sale(p_sale_id);
begin
  if char_length(btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'explain why' using errcode = 'TLV03', detail = 'reason';
  end if;
  update public.sales set status = 'annulled', annulled_at = now(), annulled_by = (select auth.uid()),
    annulment_reason = btrim(p_reason) where id = s.id;
  update public.listings set status = 'withdrawn' where asset_id = s.asset_id and status <> 'withdrawn';
  update public.assets set availability = 'available' where id = s.asset_id and availability = 'sold';
  perform private.set_stage(s.opportunity_id, 'negotiating');
  perform private.log_activity(s.opportunity_id, 'sale', 'system', 'annulled', p_reason);
end
$$;

-- The inventory panel keeps its button, but it cannot contradict a reservation. «sold» there means
-- sold outside: no sale, no price, no commission.
create or replace function public.set_asset_availability(p_asset_id uuid, p_availability public.asset_availability)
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
  if exists (select 1 from public.reservations where asset_id = p_asset_id and status = 'active') then
    perform private.conflict('active_reservation');
  end if;
  update public.assets set availability = p_availability where id = p_asset_id;
  if p_availability = 'withdrawn' then
    update public.listings set status = 'withdrawn' where asset_id = p_asset_id and status <> 'withdrawn';
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- Reading: board and agenda
-- ---------------------------------------------------------------------------
create view public.opportunity_board
with (security_invoker = true)
as
select
  o.id, o.reference_code, o.stage, o.source, o.buyer_name, o.buyer_phone_e164, o.contact_basis,
  o.assigned_to, p.display_name as assigned_name, o.contacted_at, o.lost_reason, o.lost_note, o.closed_at,
  o.stage_changed_at, o.created_at, o.updated_at,
  o.asset_id, a.reference_code as asset_reference, a.kind, a.availability, t.title as asset_title,
  l.slug, l.status as listing_status,
  n.id as next_id, n.kind as next_kind, n.action as next_action, n.due_on as next_due_on, n.due_time as next_due_time,
  f.amount as offer_amount, f.currency as offer_currency, f.status as offer_status, f.side as offer_side,
  v.id as reservation_id, v.expires_on as reservation_expires_on,
  private.search_text(o.reference_code, o.buyer_name, o.buyer_phone_e164, a.reference_code, t.title) as search_text
from public.opportunities o
join public.assets a on a.id = o.asset_id
left join public.profiles p on p.id = o.assigned_to
left join public.listings l on l.asset_id = a.id
left join lateral (
  select r.title from public.asset_revisions r where r.asset_id = a.id
  order by (r.status = 'approved') desc, r.revision_number desc limit 1
) t on true
left join lateral (
  select * from public.follow_ups u where u.opportunity_id = o.id and u.status = 'pending'
  order by u.due_on, u.due_time nulls last, u.created_at limit 1
) n on true
left join lateral (
  select * from public.offers x where x.opportunity_id = o.id order by x.created_at desc, x.id limit 1
) f on true
left join public.reservations v on v.opportunity_id = o.id and v.status = 'active';

create view public.follow_up_agenda
with (security_invoker = true)
as
select
  u.id, u.opportunity_id, u.kind, u.action, u.due_on, u.due_time, u.status,
  o.reference_code as opportunity_reference, o.buyer_name, o.buyer_phone_e164, o.stage, o.asset_title,
  o.asset_reference, o.assigned_to, o.assigned_name
from public.follow_ups u
join public.opportunity_board o on o.id = u.opportunity_id;

revoke all on public.opportunity_board, public.follow_up_agenda from anon, authenticated, service_role;
grant select on public.opportunity_board, public.follow_up_agenda to authenticated;

revoke all on function
  private.amount_ok(numeric, text), private.check_amount(numeric, text), private.authorization_for(uuid, date),
  private.lock_active_reservation(uuid), private.check_closing_date(date), private.lock_sale(uuid),
  public.record_offer(uuid, public.offer_side, numeric, text, date, text, uuid),
  public.set_offer_status(uuid, public.offer_status),
  public.reserve_asset(uuid, uuid, date, text), public.extend_reservation(uuid, date), public.end_reservation(uuid, text),
  public.confirm_sale(uuid, numeric, text, date, text, boolean, uuid),
  public.correct_sale(uuid, numeric, text, date, text, text), public.annul_sale(uuid, text)
from public, anon, authenticated, service_role;
grant execute on function
  public.record_offer(uuid, public.offer_side, numeric, text, date, text, uuid),
  public.set_offer_status(uuid, public.offer_status),
  public.reserve_asset(uuid, uuid, date, text), public.extend_reservation(uuid, date), public.end_reservation(uuid, text),
  public.confirm_sale(uuid, numeric, text, date, text, boolean, uuid),
  public.correct_sale(uuid, numeric, text, date, text, text), public.annul_sale(uuid, text)
to authenticated;
