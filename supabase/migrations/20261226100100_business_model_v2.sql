-- =============================================================================
-- Business model v2 (docs/product/commercial-rules.md)
--   · The commission is 4% of the real closing price, only when the buyer came through TLV.
--   · The owner can sell to their own buyer: commission zero, and the sale is recorded anyway.
--   · Attribution is a decision of a person, with its evidence and its history.
--   · Buyer qualification: what the person said, nothing more.
-- Earlier migrations are not edited.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Commission terms: configurable, dated, never rewritten
-- ---------------------------------------------------------------------------
create table public.commission_terms (
  id bigint generated always as identity primary key,
  rate_bp integer not null check (rate_bp between 1 and 10000),
  base_label text not null default 'final_price' check (base_label = 'final_price'),
  effective_from date not null unique,
  source text not null check (char_length(btrim(source)) between 3 and 200),
  created_at timestamptz not null default now()
);
alter table public.commission_terms enable row level security;
create policy commission_terms_staff_read on public.commission_terms for select to authenticated
  using ((select private.is_staff()));
revoke all on public.commission_terms from anon, authenticated, service_role;
grant select on public.commission_terms to authenticated;

insert into public.commission_terms (rate_bp, effective_from, source)
values (400, date '2026-01-01', 'Modelo comercial v2, definido por Mariano Vita');

-- DBA only: a new condition is a new row; the ones already agreed keep their snapshot.
create function private.set_commission_terms(p_rate_bp integer, p_from date, p_source text) returns bigint
language plpgsql
set search_path = ''
as $$
declare
  v_id bigint;
begin
  insert into public.commission_terms (rate_bp, effective_from, source)
  values (p_rate_bp, p_from, btrim(p_source)) returning id into v_id;
  perform private.write_audit('commission_terms.set', 'commission_terms', gen_random_uuid(), null, null, p_rate_bp::text);
  return v_id;
end
$$;
create function private.commission_terms_on(p_on date) returns public.commission_terms
language sql stable security definer
set search_path = ''
as $$
  select t from public.commission_terms t where t.effective_from <= p_on order by t.effective_from desc limit 1
$$;

alter table public.commissions add column terms_id bigint references public.commission_terms (id) on delete restrict;
comment on column public.commissions.terms_id is 'Standard terms applied as they are. Null: an exception, explained in the note.';

-- ---------------------------------------------------------------------------
-- Sales: attribution, and the ones the owner closes alone
-- ---------------------------------------------------------------------------
alter table public.sales
  add column attribution public.sale_attribution not null default 'pending',
  alter column opportunity_id drop not null,
  alter column authorization_id drop not null,
  alter column final_price drop not null,
  alter column currency drop not null,
  -- Without an opportunity there is no work of TLV to attribute.
  add constraint sales_tlv_needs_opportunity check (opportunity_id is not null or attribution <> 'tlv'),
  -- Only the owner's own sale may miss the price: they do not have to tell it.
  add constraint sales_price_known check (
    (final_price is null) = (currency is null) and (opportunity_id is null or (final_price is not null and authorization_id is not null)));
alter table public.sale_corrections
  alter column previous_price drop not null,
  alter column previous_currency drop not null;

create table public.sale_attributions (
  id bigint generated always as identity primary key,
  sale_id uuid not null references public.sales (id) on delete restrict,
  attribution public.sale_attribution not null,
  reason text not null check (char_length(btrim(reason)) between 5 and 500),
  decided_by uuid references public.profiles (id) on delete set null,
  decided_at timestamptz not null default now()
);
create index sale_attributions_sale_idx on public.sale_attributions (sale_id, id desc);
create index sales_attribution_pending_idx on public.sales (closed_on) where status = 'confirmed' and attribution = 'pending';
alter table public.sale_attributions enable row level security;
create policy sale_attributions_staff_read on public.sale_attributions for select to authenticated
  using ((select private.is_staff()));
revoke all on public.sale_attributions from anon, authenticated, service_role;
grant select on public.sale_attributions to authenticated;

-- Same lock order as before (asset first), also for a sale without opportunity.
create or replace function private.lock_sale(p_id uuid) returns public.sales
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
  if s.opportunity_id is null then
    perform 1 from public.assets where id = s.asset_id for update;
  else
    perform private.lock_opportunity(s.opportunity_id);
  end if;
  select * into s from public.sales where id = p_id for update;
  if s.status <> 'confirmed' then
    perform private.conflict('sale_annulled');
  end if;
  return s;
end
$$;

create function public.set_sale_attribution(
  p_sale_id uuid, p_attribution public.sale_attribution, p_reason text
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
  if p_attribution = s.attribution then
    raise exception 'nothing changes' using errcode = 'TLV03', detail = 'unchanged';
  end if;
  if p_attribution = 'tlv' and s.opportunity_id is null then
    perform private.conflict('no_opportunity');
  end if;
  if exists (select 1 from public.commissions where sale_id = s.id and status <> 'void') then
    perform private.conflict('commission_standing');
  end if;
  update public.sales set attribution = p_attribution where id = s.id;
  insert into public.sale_attributions (sale_id, attribution, reason, decided_by)
  values (s.id, p_attribution, btrim(p_reason), (select auth.uid()));
  perform private.write_audit('sale.attributed', 'sale', s.id, null, s.attribution::text, p_attribution::text);
  if s.opportunity_id is not null then
    perform private.log_activity(s.opportunity_id, 'sale', 'system', 'attributed_' || p_attribution, p_reason);
  end if;
end
$$;

-- The owner sold it alone. If the team had already spoken with buyers for this asset, the answer is
-- not obvious: it stays pending for a person to review.
create function public.record_owner_sale(
  p_asset_id uuid, p_final_price numeric, p_currency text, p_closed_on date, p_notes text, p_idempotency_key uuid
) returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_staff();
  a public.assets;
  v_id uuid;
  v_attended boolean;
begin
  if p_idempotency_key is null then
    raise exception 'idempotency key required' using errcode = 'TLV01';
  end if;
  select * into a from public.assets where id = p_asset_id for update;
  if a.id is null then
    raise exception 'asset not found' using errcode = 'P0002';
  end if;
  select id into v_id from public.sales where idempotency_key = p_idempotency_key and asset_id = a.id;
  if v_id is not null then
    return v_id;
  end if;
  if exists (select 1 from public.sales where asset_id = a.id and status = 'confirmed') then
    perform private.conflict('already_sold');
  end if;
  if a.owner_id = v_uid then
    raise exception 'staff cannot sell their own asset' using errcode = '42501';
  end if;
  if exists (select 1 from public.reservations where asset_id = a.id and status = 'active') then
    perform private.conflict('active_reservation');
  end if;
  if a.availability not in ('available', 'reserved') then
    perform private.conflict('asset_unavailable');
  end if;
  if p_final_price is not null then
    perform private.check_amount(p_final_price, p_currency);
  end if;
  perform private.check_closing_date(p_closed_on);
  v_attended := exists (select 1 from public.opportunities where asset_id = a.id and contacted_at is not null);

  insert into public.sales (asset_id, owner_id, authorization_id, final_price, currency, closed_on, notes,
    responsible_id, idempotency_key, created_by, attribution)
  values (a.id, a.owner_id, private.authorization_for(a.id, p_closed_on), p_final_price,
    case when p_final_price is not null then p_currency end, p_closed_on, nullif(btrim(p_notes), ''), v_uid, p_idempotency_key, v_uid,
    case when v_attended then 'pending' else 'owner' end::public.sale_attribution)
  returning id into v_id;
  if not v_attended then
    insert into public.sale_attributions (sale_id, attribution, reason, decided_by)
    values (v_id, 'owner', 'Venta del propietario, sin interesados atendidos por el equipo', v_uid);
  end if;
  -- The listing stays as «sold» until somebody withdraws it, like before.
  update public.assets set availability = 'sold' where id = a.id;
  return v_id;
end
$$;

-- «Sold» without a record would leave a sale that no report can see.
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
  if p_availability = 'sold' then
    perform private.conflict('sale_required');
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

create or replace function public.correct_sale(
  p_sale_id uuid, p_final_price numeric, p_currency text, p_closed_on date, p_notes text, p_reason text
) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  s public.sales := private.lock_sale(p_sale_id);
  v_currency text := case when p_final_price is not null then p_currency end;
begin
  if char_length(btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'explain why' using errcode = 'TLV03', detail = 'reason';
  end if;
  if p_final_price is not null or s.opportunity_id is not null then
    perform private.check_amount(p_final_price, p_currency);
  end if;
  perform private.check_closing_date(p_closed_on);
  if (p_final_price, v_currency, p_closed_on, nullif(btrim(p_notes), ''))
     is not distinct from (s.final_price, s.currency, s.closed_on, s.notes) then
    raise exception 'nothing changes' using errcode = 'TLV03', detail = 'unchanged';
  end if;
  insert into public.sale_corrections
    (sale_id, previous_price, previous_currency, previous_closed_on, previous_notes, reason, corrected_by)
  values (s.id, s.final_price, s.currency, s.closed_on, s.notes, btrim(p_reason), (select auth.uid()));
  update public.sales set final_price = p_final_price, currency = v_currency, closed_on = p_closed_on,
    notes = nullif(btrim(p_notes), '') where id = s.id;
  if s.opportunity_id is not null then
    perform private.log_activity(s.opportunity_id, 'sale', 'system', 'corrected', p_reason);
  end if;
  perform private.write_audit('sale.corrected', 'sale', s.id, null, 'confirmed', 'confirmed');
end
$$;

create or replace function public.annul_sale(p_sale_id uuid, p_reason text) returns void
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
  if s.opportunity_id is not null then
    perform private.set_stage(s.opportunity_id, 'negotiating');
    perform private.log_activity(s.opportunity_id, 'sale', 'system', 'annulled', p_reason);
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- Commissions: only for a buyer attributed to TLV; anything but the standard terms is explained
-- ---------------------------------------------------------------------------
create or replace function public.record_commission(
  p_sale_id uuid, p_status public.commission_status, p_method public.commission_method,
  p_rate_bp integer, p_base_amount numeric, p_amount numeric, p_currency text, p_terms_source text, p_note text
) returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_staff();
  s public.sales;
  c public.commissions;
  t public.commission_terms;
  v_amount numeric := p_amount;
  v_base numeric;
  v_standard boolean;
  v_id uuid;
begin
  perform private.require_feature('commissions');
  s := private.lock_sale(p_sale_id);
  if p_status not in ('estimated', 'agreed') then
    raise exception 'a commission starts as estimated or agreed' using errcode = 'TLV02';
  end if;
  if s.attribution = 'owner' then
    perform private.conflict('attribution_owner');
  elsif s.attribution = 'pending' and p_status = 'agreed' then
    perform private.conflict('attribution_pending');
  elsif s.final_price is null then
    perform private.conflict('price_unknown');
  end if;
  if char_length(btrim(coalesce(p_terms_source, ''))) < 3 then
    raise exception 'say where the condition comes from' using errcode = 'TLV03', detail = 'terms_source';
  end if;
  if p_method = 'percentage' then
    if p_rate_bp is null or p_rate_bp not between 1 and 10000 then
      raise exception 'invalid rate' using errcode = 'TLV03', detail = 'rate';
    end if;
    -- A percentage stays in the currency of its base; there are no conversions.
    if p_currency is distinct from s.currency then
      raise exception 'currency differs from the sale' using errcode = 'TLV03', detail = 'currency';
    end if;
    v_base := coalesce(p_base_amount, s.final_price);
    perform private.check_amount(v_base, p_currency);
    v_amount := private.percentage_of(v_base, p_rate_bp, p_currency);
  end if;
  perform private.check_amount(v_amount, p_currency);
  t := private.commission_terms_on(s.closed_on);
  v_standard := t.id is not null and p_method = 'percentage' and p_rate_bp = t.rate_bp and v_base = s.final_price;
  if not v_standard and char_length(btrim(coalesce(p_note, ''))) < 5 then
    raise exception 'explain the exception' using errcode = 'TLV03', detail = 'exception';
  end if;

  select * into c from public.commissions where sale_id = s.id and status <> 'void' for update;
  if c.id is not null then
    if c.status <> 'estimated' then
      perform private.conflict('commission_standing');
    end if;
    update public.commissions set status = 'void', voided_at = now(), void_reason = 'replaced' where id = c.id;
  end if;
  insert into public.commissions (sale_id, authorization_id, status, method, rate_bp, base_label, base_amount,
    amount, currency, terms_source, note, set_on, created_by, terms_id)
  values (s.id, s.authorization_id, p_status, p_method,
    case when p_method = 'percentage' then p_rate_bp end,
    case when p_method = 'percentage' then case when v_base = s.final_price then 'final_price' else 'other' end end,
    v_base, v_amount, p_currency, btrim(p_terms_source), nullif(btrim(p_note), ''), private.today(), v_uid,
    case when v_standard then t.id end)
  returning id into v_id;
  return v_id;
end
$$;

-- ---------------------------------------------------------------------------
-- Buyer qualification and presentation to the owner
-- ---------------------------------------------------------------------------
alter table public.opportunities
  add column qualification public.buyer_qualification not null default 'unreviewed',
  add column purchase_timeframe public.purchase_timeframe,
  add column declared_intent text check (declared_intent is null or char_length(declared_intent) <= 300),
  add column budget_max numeric(14,2),
  add column budget_currency text check (budget_currency in ('COP', 'USD')),
  add constraint opportunities_budget_complete check (
    (budget_max is null) = (budget_currency is null) and (budget_max is null or private.amount_ok(budget_max, budget_currency)));

create function public.qualify_buyer(
  p_opportunity_id uuid, p_qualification public.buyer_qualification, p_timeframe public.purchase_timeframe,
  p_intent text, p_budget_max numeric, p_budget_currency text
) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  o public.opportunities := private.lock_open_opportunity(p_opportunity_id);
begin
  if o.contacted_at is null then
    perform private.conflict('not_contacted');
  end if;
  if p_budget_max is not null then
    perform private.check_amount(p_budget_max, p_budget_currency);
  end if;
  update public.opportunities set qualification = p_qualification, purchase_timeframe = p_timeframe,
    declared_intent = nullif(btrim(p_intent), ''), budget_max = p_budget_max,
    budget_currency = case when p_budget_max is not null then p_budget_currency end
  where id = o.id;
  if p_qualification is distinct from o.qualification then
    perform private.log_activity(o.id, 'qualification', 'system', p_qualification::text);
    perform private.write_audit('opportunity.qualified', 'opportunity', o.id, null, o.qualification::text, p_qualification::text);
  end if;
end
$$;

create or replace function public.record_activity(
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
  if p_kind not in ('note', 'call', 'whatsapp', 'email', 'visit', 'presentation') then
    raise exception 'this kind is written by the system' using errcode = 'TLV01';
  end if;
  if p_kind = 'note' and btrim(coalesce(p_body, '')) = '' then
    raise exception 'empty note' using errcode = 'TLV03', detail = 'body';
  end if;
  if v_at > now() + interval '5 minutes' or v_at < now() - interval '1 year' then
    raise exception 'date out of range' using errcode = 'TLV01';
  end if;
  -- Evidence is written while things happen, not after the sale.
  if o.stage in ('won', 'lost') and p_kind <> 'note' then
    perform private.conflict('opportunity_closed');
  end if;
  v_id := private.log_activity(o.id, p_kind, 'manual',
    case when p_kind = 'note' then null when p_kind = 'presentation' then 'to_owner'
      when p_reached or p_kind = 'visit' then 'reached' else 'no_answer' end, p_body, v_at);
  if p_kind = 'visit' or (p_kind not in ('note', 'presentation') and p_reached) then
    perform private.mark_contacted(o.id, v_at);
  end if;
  return v_id;
end
$$;

-- ---------------------------------------------------------------------------
-- Views: new columns at the end
-- ---------------------------------------------------------------------------
create or replace view public.opportunity_board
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
  private.search_text(o.reference_code, o.buyer_name, o.buyer_phone_e164, a.reference_code, t.title) as search_text,
  o.qualification, o.purchase_timeframe, o.declared_intent, o.budget_max, o.budget_currency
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

create or replace view public.sale_ledger
with (security_invoker = true)
as
select
  s.id, s.reference_code, s.status, s.final_price, s.currency, s.closed_on, s.notes, s.created_at,
  s.annulled_at, s.annulment_reason, s.opportunity_id, s.asset_id, s.owner_id, s.responsible_id, s.authorization_id,
  o.reference_code as opportunity_reference, o.buyer_name, o.source, a.reference_code as asset_reference,
  r.title as asset_title, a.kind,
  p.display_name as responsible_name, z.agreement_reference,
  c.id as commission_id, c.status as commission_status, c.amount as commission_amount, c.currency as commission_currency,
  coalesce(t.collected, 0)::numeric(14,2) as commission_collected,
  (select count(*) from public.sale_corrections k where k.sale_id = s.id)::int as corrections,
  s.attribution
from public.sales s
join public.assets a on a.id = s.asset_id
left join public.opportunities o on o.id = s.opportunity_id
left join lateral (
  select x.title from public.asset_revisions x where x.asset_id = a.id
  order by (x.status = 'approved') desc, x.revision_number desc limit 1
) r on true
left join public.commercial_authorizations z on z.id = s.authorization_id
left join public.profiles p on p.id = s.responsible_id
left join public.commissions c on c.sale_id = s.id and c.status <> 'void'
left join lateral (select sum(y.amount) as collected from public.commission_payments y where y.commission_id = c.id) t on true;

-- ---------------------------------------------------------------------------
-- Reports, pending work and privacy, with the new data
-- ---------------------------------------------------------------------------
create or replace function public.commercial_report(p_from date, p_to date, p_kind public.asset_kind default null) returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_from timestamptz := p_from::timestamp at time zone 'America/Bogota';
  v_to timestamptz := (p_to + 1)::timestamp at time zone 'America/Bogota';
begin
  perform private.require_staff();
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 3660 then
    raise exception 'invalid period' using errcode = 'TLV01';
  end if;
  return (
    with
    d as (
      select l.*, a.kind from public.leads l join public.assets a on a.id = l.asset_id
      where l.created_at >= v_from and l.created_at < v_to and (p_kind is null or a.kind = p_kind)
    ),
    o as (
      select o.*, a.kind from public.opportunities o join public.assets a on a.id = o.asset_id
      where p_kind is null or a.kind = p_kind
    ),
    s as (
      select s.*, l.first_published_at from public.sales s join public.assets a on a.id = s.asset_id
      left join public.listings l on l.asset_id = s.asset_id
      where s.status = 'confirmed' and (p_kind is null or a.kind = p_kind)
    ),
    all_sales as (select * from s where closed_on between p_from and p_to),
    -- Through the team. What the owner sold alone is counted apart and adds no amount.
    sp as (select * from all_sales where opportunity_id is not null and attribution <> 'owner'),
    c as (
      select c.*, private.commission_collected(c.id) as collected from public.commissions c join s on s.id = c.sale_id
      where c.status <> 'void'
    )
    select jsonb_build_object(
      'inquiries', jsonb_build_object(
        'total', (select count(*) from d),
        'machinery', (select count(*) from d where kind = 'machinery'),
        'vehicle', (select count(*) from d where kind = 'vehicle'),
        'with_opportunity', (select count(*) from d where opportunity_id is not null),
        'contacted', (select count(*) from d where contacted_at is not null),
        'median_hours_to_contact', (select round((percentile_cont(0.5) within group
          (order by extract(epoch from contacted_at - created_at) / 3600))::numeric, 1) from d where contacted_at is not null)),
      'opportunities', jsonb_build_object(
        'opened', (select count(*) from o where created_at >= v_from and created_at < v_to),
        'opened_won', (select count(*) from o where created_at >= v_from and created_at < v_to and stage = 'won'),
        'now', (select coalesce(jsonb_object_agg(stage, n), '{}') from (select stage, count(*) n from o group by stage) x),
        'lost_reasons', (select coalesce(jsonb_agg(jsonb_build_object('reason', lost_reason, 'count', n) order by n desc, lost_reason), '[]')
          from (select lost_reason, count(*) n from o where stage = 'lost' and closed_at >= v_from and closed_at < v_to group by 1) x)),
      'sales', jsonb_build_object(
        'total', (select count(*) from sp),
        'by_owner', (select count(*) from all_sales where attribution = 'owner'),
        'to_review', (select count(*) from all_sales where attribution = 'pending'),
        'by_currency', (select coalesce(jsonb_agg(jsonb_build_object('currency', currency, 'count', n, 'amount', amount) order by currency), '[]')
          from (select currency, count(*) n, sum(final_price) amount from sp group by 1) x),
        'published_before', (select count(*) from sp where (first_published_at at time zone 'America/Bogota')::date <= closed_on),
        'median_days_to_sale', (select round((percentile_cont(0.5) within group
          (order by closed_on - (first_published_at at time zone 'America/Bogota')::date))::numeric, 0)
          from sp where (first_published_at at time zone 'America/Bogota')::date <= closed_on)),
      'commissions', jsonb_build_object(
        'agreed', (select coalesce(jsonb_agg(jsonb_build_object('currency', currency, 'count', n, 'amount', amount) order by currency), '[]')
          from (select currency, count(*) n, sum(amount) amount from c
                where status in ('agreed', 'confirmed') and set_on between p_from and p_to group by 1) x),
        'collected', (select coalesce(jsonb_agg(jsonb_build_object('currency', currency, 'amount', amount) order by currency), '[]')
          from (select c.currency, sum(y.amount) amount from public.commission_payments y join c on c.id = y.commission_id
                where y.paid_on between p_from and p_to group by 1) x),
        'confirmed', (select coalesce(jsonb_agg(jsonb_build_object('currency', currency, 'count', n, 'amount', amount) order by currency), '[]')
          from (select currency, count(*) n, sum(amount) amount from c where status = 'confirmed'
                and (confirmed_at at time zone 'America/Bogota')::date between p_from and p_to group by 1) x),
        'pending_now', (select coalesce(jsonb_agg(jsonb_build_object('currency', currency, 'count', n, 'amount', amount) order by currency), '[]')
          from (select currency, count(*) n, sum(amount - collected) amount from c
                where status = 'confirmed' and collected < amount group by 1) x))
    )
  );
end
$$;

create or replace function public.commercial_today() returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
begin
  perform private.require_staff();
  return jsonb_build_object(
    'inquiries', (select count(*) from public.leads where status = 'new' and opportunity_id is null),
    'seller_requests', (select count(*) from public.seller_requests where status = 'new'),
    'to_contact', (select count(*) from public.opportunities where stage = 'new'),
    'overdue', (select count(*) from public.follow_ups where status = 'pending' and due_on < private.today()),
    'today', (select count(*) from public.follow_ups where status = 'pending' and due_on = private.today()),
    'without_next_step', (select count(*) from public.opportunities o where o.stage in ('contacted', 'negotiating', 'reserved')
      and not exists (select 1 from public.follow_ups f where f.opportunity_id = o.id and f.status = 'pending')),
    'reservations', (select count(*) from public.reservations where status = 'active' and expires_on <= private.today() + 3),
    'attribution', (select count(*) from public.sales where status = 'confirmed' and attribution = 'pending'),
    'published', (select count(*) from public.public_listings where availability <> 'sold'));
end
$$;

create or replace function private.anonymize_person(p_phone text, p_reason text) returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_ids uuid[];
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
  perform set_config('tlv.allow_purge', '', true);
  -- The trail says that it happened, not to whom.
  perform private.write_audit('person.anonymized', 'person', gen_random_uuid(), null, null, v_total::text);
  return v_total;
end
$$;

revoke all on function
  public.set_sale_attribution(uuid, public.sale_attribution, text),
  public.record_owner_sale(uuid, numeric, text, date, text, uuid),
  public.qualify_buyer(uuid, public.buyer_qualification, public.purchase_timeframe, text, numeric, text),
  private.set_commission_terms(integer, date, text), private.commission_terms_on(date)
from public, anon, authenticated, service_role;
grant execute on function
  public.set_sale_attribution(uuid, public.sale_attribution, text),
  public.record_owner_sale(uuid, numeric, text, date, text, uuid),
  public.qualify_buyer(uuid, public.buyer_qualification, public.purchase_timeframe, text, numeric, text)
to authenticated;
