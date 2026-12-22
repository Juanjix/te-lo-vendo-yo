-- RFC-006.1 · 2/2 · The professional service: catalog, proposals, orders, payments and validity.
-- See docs/architecture/service-management.md and docs/architecture/service-payments.md.
--
-- Three amounts that are never mixed:
--   · contracted: what the client agreed to pay for the service (service_orders.amount);
--   · collected: what was received (service_payments, net of reversals);
--   · commissions: a different income, in public.commissions, from attributed sales.
-- The price of a machine sold is never income of TE LO VENDO YO.
--
-- Separate states (docs/architecture/service-domain-model.md §3):
--   proposal     draft → sent → accepted · rejected · expired;  draft, sent → cancelled
--   order        active → completed (all its machines ended) · cancelled
--   collection   unpaid · partial · paid       derived from the payments, never written
--   machine      waiting → active → ended       with its own dates and its own result
--   validity     derived from the dates: waiting, in force, expiring, expired, ended
--
-- Dates are Colombian dates (private.today(), America/Bogota). A machine is in force from starts_on and
-- expires ON expires_on = starts_on + duration_days: 2027-01-01 + 180 → 2027-06-30, its first day
-- without service. Nothing derives starts_on: a person writes it (pending decision 1).
--
-- Every write needs the switch «owner_acquisition» and staff with second factor. Prices and alert days
-- change only by a database administrator, like the commission terms.

-- ---------------------------------------------------------------------------
-- Catalog: confirmed packages, dated; a change is a new row
-- ---------------------------------------------------------------------------
create table public.service_packages (
  id bigint generated always as identity primary key,
  machine_count smallint not null check (machine_count between 1 and 999),
  price numeric(14,0) not null check (price > 0),
  currency text not null default 'COP' check (currency = 'COP'),
  duration_days smallint not null check (duration_days between 1 and 730),
  active boolean not null default true,
  valid_from date not null,
  valid_until date,
  source text not null check (char_length(btrim(source)) between 3 and 200),
  created_at timestamptz not null default now(),
  check (valid_until is null or valid_until > valid_from),
  unique (machine_count, valid_from)
);
-- 1, 2, 3 and 5 machines. Other volumes have no price: they go as a custom proposal (decision 3).
insert into public.service_packages (machine_count, price, duration_days, valid_from, source) values
  (1, 1000000, 180, date '2026-12-21', 'Condiciones confirmadas por Mariano Vita el 21 de diciembre de 2026 (modelo de negocio v2)'),
  (2, 1800000, 180, date '2026-12-21', 'Condiciones confirmadas por Mariano Vita el 21 de diciembre de 2026 (modelo de negocio v2)'),
  (3, 2500000, 180, date '2026-12-21', 'Condiciones confirmadas por Mariano Vita el 21 de diciembre de 2026 (modelo de negocio v2)'),
  (5, 4000000, 180, date '2026-12-21', 'Condiciones confirmadas por Mariano Vita el 21 de diciembre de 2026 (modelo de negocio v2)');

-- One row. Alert days: «plazos a confirmar»; the monthly target is a goal, never a result.
create table public.service_settings (
  id boolean primary key default true check (id),
  alert_days smallint[] not null default '{30,15,5}'
    check (cardinality(alert_days) between 1 and 5 and 0 < all (alert_days) and 366 > all (alert_days)),
  monthly_machine_target smallint check (monthly_machine_target is null or monthly_machine_target between 1 and 9999),
  target_source text check (target_source is null or char_length(btrim(target_source)) between 3 and 200),
  updated_at timestamptz not null default now()
);
insert into public.service_settings (monthly_machine_target, target_source)
values (40, 'Objetivo inicial de Mariano Vita: 40 producciones por mes, sujeto a capacidad logística');

create function private.package_on(p_machine_count integer, p_on date) returns public.service_packages
language sql stable security definer
set search_path = ''
as $$
  select k from public.service_packages k
  where k.machine_count = p_machine_count and k.active and k.valid_from <= p_on and (k.valid_until is null or k.valid_until > p_on)
  order by k.valid_from desc limit 1
$$;

-- DBA only. A new price closes the previous row the day it starts; agreed proposals keep their copy.
create function private.set_service_package(
  p_machine_count integer, p_price numeric, p_duration_days integer, p_from date, p_source text
) returns bigint
language plpgsql
set search_path = ''
as $$
declare
  v_id bigint;
begin
  if p_price is null or p_price <= 0 or p_price <> trunc(p_price) then
    raise exception 'a price in whole pesos is required' using errcode = 'TLV01';
  end if;
  update public.service_packages set valid_until = p_from
  where machine_count = p_machine_count and valid_from < p_from and (valid_until is null or valid_until > p_from);
  insert into public.service_packages (machine_count, price, duration_days, valid_from, source)
  values (p_machine_count, p_price, p_duration_days, p_from, btrim(p_source)) returning id into v_id;
  perform private.write_audit('service_package.set', 'service_package', gen_random_uuid(), null, null,
    p_machine_count || ':' || p_price);
  return v_id;
end
$$;
create function private.set_service_package_active(p_id bigint, p_active boolean, p_reason text) returns void
language plpgsql
set search_path = ''
as $$
begin
  if char_length(btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'a reason is required' using errcode = 'TLV01';
  end if;
  update public.service_packages set active = p_active where id = p_id;
  if not found then
    raise exception 'package not found' using errcode = 'P0002';
  end if;
  perform private.write_audit(case when p_active then 'service_package.activated' else 'service_package.deactivated' end,
    'service_package', gen_random_uuid(), null, null, p_id::text);
end
$$;
create function private.set_service_settings(p_alert_days smallint[], p_target smallint, p_target_source text) returns void
language plpgsql
set search_path = ''
as $$
begin
  update public.service_settings set alert_days = p_alert_days, monthly_machine_target = p_target,
    target_source = nullif(btrim(p_target_source), ''), updated_at = now();
  perform private.write_audit('service_settings.set', 'service_settings', gen_random_uuid(), null, null,
    array_to_string(p_alert_days, ',') || ' · ' || coalesce(p_target::text, '-'));
end
$$;

-- ---------------------------------------------------------------------------
-- Proposals
-- ---------------------------------------------------------------------------
create type public.proposal_status as enum ('draft', 'sent', 'accepted', 'rejected', 'expired', 'cancelled');
create sequence public.proposal_code_seq;

create table public.service_proposals (
  id uuid primary key default gen_random_uuid(),
  reference_code text not null unique default 'PRP-' || lpad(nextval('public.proposal_code_seq')::text, 5, '0'),
  prospect_id uuid not null references public.owner_prospects (id) on delete restrict,
  status public.proposal_status not null default 'draft',
  -- Null: a custom price, for a volume without a package or a special case, with its reason.
  package_id bigint references public.service_packages (id) on delete restrict,
  machine_count smallint not null check (machine_count between 1 and 999),
  base_price numeric(14,0) not null check (base_price > 0),
  custom_reason text check (custom_reason is null or char_length(btrim(custom_reason)) between 5 and 300),
  -- Agreed by the people, written by hand: never a rule of the system.
  adjustment numeric(14,0) not null default 0,
  adjustment_reason text check (adjustment_reason is null or char_length(btrim(adjustment_reason)) between 5 and 300),
  extra_costs numeric(14,0) not null default 0 check (extra_costs >= 0),
  extra_costs_detail text check (extra_costs_detail is null or char_length(btrim(extra_costs_detail)) between 5 and 300),
  final_price numeric(14,0) generated always as (base_price + adjustment + extra_costs) stored,
  currency text not null default 'COP' check (currency = 'COP'),
  duration_days smallint not null check (duration_days between 1 and 730),
  scope text not null check (char_length(btrim(scope)) between 10 and 2000),
  proposed_on date not null,
  valid_until date,
  assigned_to uuid references public.profiles (id) on delete set null,
  replaces_id uuid unique references public.service_proposals (id) on delete restrict,
  sent_at timestamptz,
  decided_at timestamptz,
  decision_note text check (decision_note is null or char_length(decision_note) <= 500),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (final_price > 0),
  check ((package_id is null) = (custom_reason is not null)),
  check ((adjustment = 0) = (adjustment_reason is null)),
  check ((extra_costs = 0) = (extra_costs_detail is null)),
  check (valid_until is null or valid_until >= proposed_on),
  check (status = 'draft' or sent_at is not null or status = 'cancelled'),
  check ((status in ('accepted', 'rejected', 'expired', 'cancelled')) = (decided_at is not null))
);
create index service_proposals_prospect_idx on public.service_proposals (prospect_id, created_at desc);
create index service_proposals_status_idx on public.service_proposals (status, created_at);

-- Preliminary identification of each machine; the asset of the inventory when it already exists.
create table public.service_proposal_machines (
  id uuid primary key default gen_random_uuid(),
  proposal_id uuid not null references public.service_proposals (id) on delete restrict,
  position smallint not null check (position between 1 and 999),
  description text not null check (char_length(btrim(description)) between 2 and 200),
  asset_id uuid references public.assets (id) on delete restrict,
  renews_item_id uuid,
  unique (proposal_id, position)
);

-- ---------------------------------------------------------------------------
-- Orders and their machines
-- ---------------------------------------------------------------------------
create type public.service_order_status as enum ('active', 'completed', 'cancelled');
create type public.service_item_status as enum ('waiting', 'active', 'ended');
create type public.service_end_reason as enum ('sold_tlv', 'sold_owner', 'expired', 'other');
create sequence public.order_code_seq;

create table public.service_orders (
  id uuid primary key default gen_random_uuid(),
  reference_code text not null unique default 'ORD-' || lpad(nextval('public.order_code_seq')::text, 5, '0'),
  prospect_id uuid not null references public.owner_prospects (id) on delete restrict,
  proposal_id uuid not null unique references public.service_proposals (id) on delete restrict,
  package_id bigint references public.service_packages (id) on delete restrict,
  machine_count smallint not null check (machine_count between 1 and 999),
  amount numeric(14,0) not null check (amount > 0),
  currency text not null check (currency = 'COP'),
  contracted_on date not null,
  duration_days smallint not null check (duration_days between 1 and 730),
  -- What was agreed, as it was: later prices never change it.
  terms jsonb not null,
  status public.service_order_status not null default 'active',
  assigned_to uuid references public.profiles (id) on delete set null,
  cancel_reason text check (cancel_reason is null or char_length(btrim(cancel_reason)) between 5 and 500),
  completed_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((status = 'cancelled') = (cancel_reason is not null)),
  check ((status = 'completed') = (completed_at is not null))
);
create index service_orders_prospect_idx on public.service_orders (prospect_id);
create index service_orders_contracted_idx on public.service_orders (contracted_on);

create table public.service_order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.service_orders (id) on delete restrict,
  position smallint not null check (position between 1 and 999),
  description text not null check (char_length(btrim(description)) between 2 and 200),
  asset_id uuid references public.assets (id) on delete restrict,
  -- Share of the order amount, for reports per machine: largest remainder in whole pesos, so the shares
  -- always add up to the order amount. Income is still counted per order.
  allocated_amount numeric(14,0) not null check (allocated_amount >= 0),
  duration_days smallint not null check (duration_days between 1 and 730),
  status public.service_item_status not null default 'waiting',
  starts_on date,
  expires_on date generated always as (starts_on + duration_days) stored,
  ended_on date,
  end_reason public.service_end_reason,
  end_note text check (end_note is null or char_length(end_note) <= 500),
  sale_id uuid unique references public.sales (id) on delete restrict,
  renews_item_id uuid unique references public.service_order_items (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (order_id, position),
  check ((status = 'waiting') = (starts_on is null) or (status = 'ended' and starts_on is null)),
  check ((status = 'ended') = (ended_on is not null)),
  check ((status = 'ended') = (end_reason is not null)),
  check ((end_reason in ('sold_tlv', 'sold_owner')) = (sale_id is not null))
);
-- One live service per asset.
create unique index service_items_live_asset_idx on public.service_order_items (asset_id)
  where asset_id is not null and status <> 'ended';
create index service_items_order_idx on public.service_order_items (order_id);
create index service_items_expires_idx on public.service_order_items (expires_on) where status = 'active';
alter table public.service_proposal_machines add constraint service_proposal_machines_renews_fk
  foreign key (renews_item_id) references public.service_order_items (id) on delete restrict;

create table public.service_payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.service_orders (id) on delete restrict,
  -- Negative only when it reverses another payment, for the same amount.
  amount numeric(14,0) not null check (amount <> 0),
  currency text not null check (currency = 'COP'),
  paid_on date not null,
  method text not null check (char_length(btrim(method)) between 2 and 60),
  reference text check (reference is null or char_length(btrim(reference)) between 2 and 120),
  note text check (note is null or char_length(note) <= 500),
  reverses_id uuid unique references public.service_payments (id) on delete restrict,
  idempotency_key uuid not null unique,
  recorded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check ((amount < 0) = (reverses_id is not null)),
  check (reverses_id is null or char_length(btrim(coalesce(note, ''))) >= 5)
);
create index service_payments_order_idx on public.service_payments (order_id, created_at);
create index service_payments_date_idx on public.service_payments (paid_on);

-- History of the service: the same append-only rule as the commercial history.
create table public.service_events (
  id bigint generated always as identity primary key,
  order_id uuid references public.service_orders (id) on delete restrict,
  proposal_id uuid references public.service_proposals (id) on delete restrict,
  item_id uuid references public.service_order_items (id) on delete restrict,
  kind text not null check (kind ~ '^[a-z_]+\.[a-z_]+$'),
  body text check (body is null or char_length(body) <= 1000),
  occurred_at timestamptz not null default now(),
  actor_id uuid references public.profiles (id) on delete set null,
  check (num_nonnulls(order_id, proposal_id) >= 1)
);
create index service_events_order_idx on public.service_events (order_id, id);
create index service_events_proposal_idx on public.service_events (proposal_id, id);
create trigger service_events_no_change before update or delete on public.service_events
  for each row execute function private.activities_append_only();
create trigger service_payments_no_change before update or delete on public.service_payments
  for each row execute function private.activities_append_only();

create trigger service_proposals_touch before update on public.service_proposals
  for each row execute function private.touch_updated_at();
create trigger service_orders_touch before update on public.service_orders
  for each row execute function private.touch_updated_at();
create trigger service_items_touch before update on public.service_order_items
  for each row execute function private.touch_updated_at();
create trigger audit_service_proposal after insert or update on public.service_proposals
  for each row execute function private.audit_commercial('service_proposal', 'status');
create trigger audit_service_order after insert or update on public.service_orders
  for each row execute function private.audit_commercial('service_order', 'status');
create trigger audit_service_item after insert or update on public.service_order_items
  for each row execute function private.audit_commercial('service_item', 'status');

-- Amounts in separate tables from the machines: when collaborators that produce but do not see money
-- exist, one policy per table is enough. Today, staff with second factor reads everything.
do $$
declare
  t text;
begin
  foreach t in array array['service_packages', 'service_settings', 'service_proposals', 'service_proposal_machines',
                           'service_orders', 'service_order_items', 'service_payments', 'service_events'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for select to authenticated using ((select private.is_staff()))', t || '_staff_read', t);
    execute format('revoke all on public.%I from anon, authenticated, service_role', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end
$$;
revoke all on sequence public.proposal_code_seq, public.order_code_seq from anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create function private.log_service(
  p_order uuid, p_proposal uuid, p_item uuid, p_kind text, p_body text default null
) returns void
language sql security definer
set search_path = ''
as $$
  insert into public.service_events (order_id, proposal_id, item_id, kind, body, actor_id)
  values (p_order, p_proposal, p_item, p_kind, nullif(btrim(p_body), ''), (select auth.uid()))
$$;

create function private.lock_proposal(p_id uuid) returns public.service_proposals
language plpgsql security definer
set search_path = ''
as $$
declare
  r public.service_proposals;
begin
  perform private.require_staff();
  select * into r from public.service_proposals where id = p_id;
  if r.id is null then
    raise exception 'proposal not found' using errcode = 'P0002';
  end if;
  -- Always prospect first, then proposal.
  perform private.lock_prospect(r.prospect_id);
  select * into r from public.service_proposals where id = p_id for update;
  return r;
end
$$;

create function private.lock_order(p_id uuid) returns public.service_orders
language plpgsql security definer
set search_path = ''
as $$
declare
  o public.service_orders;
begin
  perform private.require_staff();
  select * into o from public.service_orders where id = p_id for update;
  if o.id is null then
    raise exception 'order not found' using errcode = 'P0002';
  end if;
  return o;
end
$$;

-- Net received for an order (reversals included).
create function private.order_collected(p_order uuid) returns numeric
language sql stable security definer
set search_path = ''
as $$ select coalesce(sum(amount), 0) from public.service_payments where order_id = p_order $$;

create function private.check_money(p_value numeric, p_field text, p_allow_zero boolean default true) returns void
language plpgsql immutable
set search_path = ''
as $$
begin
  if p_value is null or p_value <> trunc(p_value) or p_value < 0 or (p_value = 0 and not p_allow_zero)
     or p_value > 999999999999 then
    raise exception '%', p_field using errcode = 'TLV03', detail = p_field;
  end if;
end
$$;

-- Validates and writes the commercial part of a draft. The package price is read here, never sent.
create function private.write_proposal(
  r public.service_proposals, p_machine_count integer, p_use_package boolean, p_base_price numeric,
  p_custom_reason text, p_adjustment numeric, p_adjustment_reason text, p_extra_costs numeric,
  p_extra_costs_detail text, p_scope text, p_valid_until date, p_machines jsonb
) returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  k public.service_packages;
  v_base numeric;
  v_duration integer;
  v_id uuid := r.id;
  m jsonb;
  v_pos integer := 0;
  v_asset uuid;
  v_renews uuid;
begin
  if p_machine_count is null or p_machine_count not between 1 and 999 then
    raise exception 'machine_count' using errcode = 'TLV03', detail = 'machine_count';
  end if;
  if p_use_package then
    k := private.package_on(p_machine_count, private.today());
    if k.id is null then
      perform private.conflict('no_package');
    end if;
    v_base := k.price;
    v_duration := k.duration_days;
  else
    perform private.check_money(p_base_price, 'base_price', false);
    if char_length(coalesce(private.clean(p_custom_reason), '')) < 5 then
      raise exception 'custom_reason' using errcode = 'TLV03', detail = 'custom_reason';
    end if;
    v_base := p_base_price;
    -- The duration of the service is the confirmed one: 180 days, the same as every package.
    v_duration := coalesce((select duration_days from public.service_packages where active order by valid_from desc limit 1), 180);
  end if;
  if coalesce(p_adjustment, 0) <> trunc(coalesce(p_adjustment, 0)) then
    raise exception 'adjustment' using errcode = 'TLV03', detail = 'adjustment';
  end if;
  if coalesce(p_adjustment, 0) <> 0 and char_length(coalesce(private.clean(p_adjustment_reason), '')) < 5 then
    raise exception 'adjustment_reason' using errcode = 'TLV03', detail = 'adjustment_reason';
  end if;
  perform private.check_money(coalesce(p_extra_costs, 0), 'extra_costs');
  if coalesce(p_extra_costs, 0) > 0 and char_length(coalesce(private.clean(p_extra_costs_detail), '')) < 5 then
    raise exception 'extra_costs_detail' using errcode = 'TLV03', detail = 'extra_costs_detail';
  end if;
  if v_base + coalesce(p_adjustment, 0) + coalesce(p_extra_costs, 0) <= 0 then
    raise exception 'final_price' using errcode = 'TLV03', detail = 'adjustment';
  end if;
  if char_length(coalesce(btrim(p_scope), '')) not between 10 and 2000 then
    raise exception 'scope' using errcode = 'TLV03', detail = 'scope';
  end if;
  if p_valid_until is not null and p_valid_until < private.today() then
    raise exception 'valid_until' using errcode = 'TLV03', detail = 'valid_until';
  end if;
  if jsonb_typeof(coalesce(p_machines, '[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(p_machines, '[]'::jsonb)) > p_machine_count then
    raise exception 'machines' using errcode = 'TLV03', detail = 'machines';
  end if;
  if v_id is null then
    insert into public.service_proposals (prospect_id, package_id, machine_count, base_price, custom_reason, adjustment,
      adjustment_reason, extra_costs, extra_costs_detail, duration_days, scope, proposed_on, valid_until, assigned_to,
      replaces_id, created_by)
    values (r.prospect_id, k.id, p_machine_count, v_base, case when k.id is null then private.clean(p_custom_reason) end,
      coalesce(p_adjustment, 0), case when coalesce(p_adjustment, 0) <> 0 then private.clean(p_adjustment_reason) end,
      coalesce(p_extra_costs, 0), case when coalesce(p_extra_costs, 0) > 0 then private.clean(p_extra_costs_detail) end,
      v_duration, btrim(p_scope), private.today(), p_valid_until, coalesce(r.assigned_to, (select auth.uid())),
      r.replaces_id, (select auth.uid()))
    returning id into v_id;
  else
    update public.service_proposals set package_id = k.id, machine_count = p_machine_count, base_price = v_base,
      custom_reason = case when k.id is null then private.clean(p_custom_reason) end, adjustment = coalesce(p_adjustment, 0),
      adjustment_reason = case when coalesce(p_adjustment, 0) <> 0 then private.clean(p_adjustment_reason) end,
      extra_costs = coalesce(p_extra_costs, 0),
      extra_costs_detail = case when coalesce(p_extra_costs, 0) > 0 then private.clean(p_extra_costs_detail) end,
      duration_days = v_duration, scope = btrim(p_scope), valid_until = p_valid_until
    where id = v_id;
    delete from public.service_proposal_machines where proposal_id = v_id;
  end if;
  for m in select * from jsonb_array_elements(coalesce(p_machines, '[]'::jsonb)) loop
    v_pos := v_pos + 1;
    if char_length(coalesce(private.clean(m ->> 'description'), '')) not between 2 and 200 then
      raise exception 'machines' using errcode = 'TLV03', detail = 'machines';
    end if;
    v_asset := nullif(m ->> 'asset_id', '')::uuid;
    if v_asset is not null and not exists (select 1 from public.assets where id = v_asset) then
      raise exception 'machines' using errcode = 'TLV03', detail = 'machines';
    end if;
    v_renews := nullif(m ->> 'renews_item_id', '')::uuid;
    insert into public.service_proposal_machines (proposal_id, position, description, asset_id, renews_item_id)
    values (v_id, v_pos, private.clean(m ->> 'description'), v_asset, v_renews);
  end loop;
  return v_id;
end
$$;

-- ---------------------------------------------------------------------------
-- Proposals: staff operations
-- ---------------------------------------------------------------------------
create function public.create_proposal(
  p_prospect_id uuid, p_machine_count integer, p_use_package boolean, p_base_price numeric, p_custom_reason text,
  p_adjustment numeric, p_adjustment_reason text, p_extra_costs numeric, p_extra_costs_detail text, p_scope text,
  p_valid_until date, p_machines jsonb, p_idempotency_key uuid
) returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  p public.owner_prospects;
  r public.service_proposals;
  v_id text;
begin
  perform private.require_staff();
  perform private.require_feature('owner_acquisition');
  if p_idempotency_key is null then
    raise exception 'idempotency key required' using errcode = 'TLV01';
  end if;
  v_id := private.claim_operation(p_idempotency_key, 'proposal', jsonb_build_array(p_prospect_id, p_machine_count,
    p_use_package, p_base_price, p_custom_reason, p_adjustment, p_adjustment_reason, p_extra_costs, p_extra_costs_detail,
    p_scope, p_valid_until, p_machines));
  if v_id is not null then
    return v_id::uuid;
  end if;
  p := private.lock_live_prospect(p_prospect_id);
  r.prospect_id := p.id;
  r.assigned_to := p.assigned_to;
  v_id := private.write_proposal(r, p_machine_count, p_use_package, p_base_price, p_custom_reason, p_adjustment,
    p_adjustment_reason, p_extra_costs, p_extra_costs_detail, p_scope, p_valid_until, p_machines)::text;
  perform private.log_service(null, v_id::uuid, null, 'proposal.created');
  perform private.log_prospect_activity(p.id, 'proposal', 'system', 'created',
    (select reference_code from public.service_proposals where id = v_id::uuid));
  perform private.settle_operation(p_idempotency_key, v_id);
  return v_id::uuid;
end
$$;

-- Only a draft is edited. A proposal already sent is revised: a new draft that replaces it.
create function public.update_proposal(
  p_proposal_id uuid, p_machine_count integer, p_use_package boolean, p_base_price numeric, p_custom_reason text,
  p_adjustment numeric, p_adjustment_reason text, p_extra_costs numeric, p_extra_costs_detail text, p_scope text,
  p_valid_until date, p_machines jsonb
) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  r public.service_proposals := private.lock_proposal(p_proposal_id);
begin
  perform private.require_feature('owner_acquisition');
  if r.status <> 'draft' then
    perform private.conflict('proposal_not_draft');
  end if;
  perform private.write_proposal(r, p_machine_count, p_use_package, p_base_price, p_custom_reason, p_adjustment,
    p_adjustment_reason, p_extra_costs, p_extra_costs_detail, p_scope, p_valid_until, p_machines);
  perform private.log_service(null, r.id, null, 'proposal.edited');
end
$$;

-- Marks that the client received it. Sending it (WhatsApp, e-mail, printed) is done by a person.
create function public.send_proposal(p_proposal_id uuid) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  r public.service_proposals := private.lock_proposal(p_proposal_id);
  p public.owner_prospects;
begin
  perform private.require_feature('owner_acquisition');
  if r.status = 'sent' then
    return;
  end if;
  if r.status <> 'draft' then
    perform private.conflict('proposal_not_draft');
  end if;
  select * into p from public.owner_prospects where id = r.prospect_id;
  if p.stage = 'lost' then
    perform private.conflict('prospect_closed');
  end if;
  if p.stage = 'new' then
    perform private.conflict('not_contacted');
  end if;
  if (select count(*) from public.service_proposal_machines where proposal_id = r.id) <> r.machine_count then
    perform private.conflict('machines_missing');
  end if;
  update public.service_proposals set status = 'sent', sent_at = now() where id = r.id;
  perform private.log_service(null, r.id, null, 'proposal.sent');
  if p.stage in ('contacted', 'interested') then
    perform private.set_prospect_stage(p.id, 'proposal_sent');
  end if;
  perform private.log_prospect_activity(p.id, 'proposal', 'system', 'sent', r.reference_code);
end
$$;

-- rejected and expired: the client's answer (or the lack of it). cancelled: the team withdraws it.
create function public.close_proposal(p_proposal_id uuid, p_to public.proposal_status, p_note text) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  r public.service_proposals := private.lock_proposal(p_proposal_id);
  v_stage public.prospect_stage;
begin
  perform private.require_feature('owner_acquisition');
  if r.status = p_to then
    return;
  end if;
  if not ((r.status = 'sent' and p_to in ('rejected', 'expired', 'cancelled')) or (r.status = 'draft' and p_to = 'cancelled')) then
    perform private.conflict('proposal_not_open');
  end if;
  update public.service_proposals set status = p_to, decided_at = now(), decision_note = nullif(btrim(p_note), '')
  where id = r.id;
  perform private.log_service(null, r.id, null, 'proposal.' || p_to, p_note);
  perform private.log_prospect_activity(r.prospect_id, 'proposal', 'system', p_to::text, r.reference_code);
  -- Without other proposals on the table, the prospect goes back to «interested».
  select stage into v_stage from public.owner_prospects where id = r.prospect_id;
  if v_stage = 'proposal_sent'
     and not exists (select 1 from public.service_proposals where prospect_id = r.prospect_id and status = 'sent') then
    perform private.set_prospect_stage(r.prospect_id, 'interested');
  end if;
end
$$;

-- A new draft with the same content and the current price of the package; the old one is cancelled and
-- keeps its history. The link goes both ways: replaces_id.
create function public.revise_proposal(p_proposal_id uuid, p_idempotency_key uuid) returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  r public.service_proposals;
  v_new public.service_proposals;
  v_id text;
  v_machines jsonb;
begin
  perform private.require_staff();
  perform private.require_feature('owner_acquisition');
  if p_idempotency_key is null then
    raise exception 'idempotency key required' using errcode = 'TLV01';
  end if;
  v_id := private.claim_operation(p_idempotency_key, 'proposal_revision', jsonb_build_array(p_proposal_id));
  if v_id is not null then
    return v_id::uuid;
  end if;
  r := private.lock_proposal(p_proposal_id);
  if r.status not in ('draft', 'sent') then
    perform private.conflict('proposal_not_open');
  end if;
  if exists (select 1 from public.owner_prospects where id = r.prospect_id and stage = 'lost') then
    perform private.conflict('prospect_closed');
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('description', description, 'asset_id', asset_id, 'renews_item_id', renews_item_id)
    order by position), '[]') into v_machines from public.service_proposal_machines where proposal_id = r.id;
  update public.service_proposals set status = 'cancelled', decided_at = now(), decision_note = 'Reemplazada por una revisión'
  where id = r.id;
  v_new.prospect_id := r.prospect_id;
  v_new.assigned_to := r.assigned_to;
  v_new.replaces_id := r.id;
  v_id := private.write_proposal(v_new, r.machine_count, r.package_id is not null, r.base_price, r.custom_reason,
    r.adjustment, r.adjustment_reason, r.extra_costs, r.extra_costs_detail, r.scope,
    case when r.valid_until >= private.today() then r.valid_until end, v_machines)::text;
  perform private.log_service(null, r.id, null, 'proposal.replaced', (select reference_code from public.service_proposals where id = v_id::uuid));
  perform private.log_service(null, v_id::uuid, null, 'proposal.created', 'Revisión de ' || r.reference_code);
  perform private.log_prospect_activity(r.prospect_id, 'proposal', 'system', 'revised', r.reference_code);
  if (select stage from public.owner_prospects where id = r.prospect_id) = 'proposal_sent'
     and not exists (select 1 from public.service_proposals where prospect_id = r.prospect_id and status = 'sent') then
    perform private.set_prospect_stage(r.prospect_id, 'interested');
  end if;
  perform private.settle_operation(p_idempotency_key, v_id);
  return v_id::uuid;
end
$$;

-- The client said yes: the proposal, the order with one row per machine and the client, in one
-- transaction. Repeating it (same key, or the proposal already accepted) returns the same order.
create function public.accept_proposal(p_proposal_id uuid, p_contracted_on date, p_idempotency_key uuid) returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  r public.service_proposals;
  v_id text;
  v_order uuid;
  v_share numeric;
  v_rest integer;
  m public.service_proposal_machines;
begin
  perform private.require_staff();
  perform private.require_feature('owner_acquisition');
  if p_idempotency_key is null then
    raise exception 'idempotency key required' using errcode = 'TLV01';
  end if;
  v_id := private.claim_operation(p_idempotency_key, 'proposal_acceptance', jsonb_build_array(p_proposal_id, p_contracted_on));
  if v_id is not null then
    return v_id::uuid;
  end if;
  r := private.lock_proposal(p_proposal_id);
  if r.status = 'accepted' then
    select id into v_order from public.service_orders where proposal_id = r.id;
    perform private.settle_operation(p_idempotency_key, v_order::text);
    return v_order;
  end if;
  if r.status <> 'sent' then
    perform private.conflict('proposal_not_sent');
  end if;
  if exists (select 1 from public.owner_prospects where id = r.prospect_id and stage = 'lost') then
    perform private.conflict('prospect_closed');
  end if;
  if p_contracted_on is null or p_contracted_on > private.today() or p_contracted_on < private.today() - 365
     or p_contracted_on < (r.sent_at at time zone 'America/Bogota')::date then
    raise exception 'contracted_on' using errcode = 'TLV03', detail = 'contracted_on';
  end if;
  if (select count(*) from public.service_proposal_machines where proposal_id = r.id) <> r.machine_count then
    perform private.conflict('machines_missing');
  end if;
  if exists (select 1 from public.service_proposal_machines pm join public.service_order_items i on i.asset_id = pm.asset_id
             where pm.proposal_id = r.id and i.status <> 'ended') then
    perform private.conflict('asset_in_service');
  end if;
  if exists (select 1 from public.service_proposal_machines pm join public.service_order_items i on i.renews_item_id = pm.renews_item_id
             where pm.proposal_id = r.id) then
    perform private.conflict('already_renewed');
  end if;
  update public.service_proposals set status = 'accepted', decided_at = now() where id = r.id;
  insert into public.service_orders (prospect_id, proposal_id, package_id, machine_count, amount, currency, contracted_on,
    duration_days, terms, assigned_to, created_by)
  values (r.prospect_id, r.id, r.package_id, r.machine_count, r.final_price, r.currency, p_contracted_on, r.duration_days,
    jsonb_build_object('proposal', r.reference_code, 'package_id', r.package_id, 'machine_count', r.machine_count,
      'base_price', r.base_price, 'custom_reason', r.custom_reason, 'adjustment', r.adjustment,
      'adjustment_reason', r.adjustment_reason, 'extra_costs', r.extra_costs, 'extra_costs_detail', r.extra_costs_detail,
      'final_price', r.final_price, 'currency', r.currency, 'duration_days', r.duration_days, 'scope', r.scope,
      'proposed_on', r.proposed_on),
    r.assigned_to, (select auth.uid()))
  returning id into v_order;
  v_share := trunc(r.final_price / r.machine_count);
  v_rest := (r.final_price - v_share * r.machine_count)::integer;
  for m in select * from public.service_proposal_machines where proposal_id = r.id order by position loop
    insert into public.service_order_items (order_id, position, description, asset_id, allocated_amount, duration_days,
      renews_item_id)
    values (v_order, m.position, m.description, m.asset_id, v_share + case when m.position <= v_rest then 1 else 0 end,
      r.duration_days, m.renews_item_id);
  end loop;
  perform private.log_service(v_order, r.id, null, 'order.created', r.reference_code);
  perform private.set_prospect_stage(r.prospect_id, 'contracted');
  perform private.log_prospect_activity(r.prospect_id, 'service', 'system', 'contracted',
    (select reference_code from public.service_orders where id = v_order));
  perform private.settle_operation(p_idempotency_key, v_order::text);
  return v_order;
end
$$;

-- ---------------------------------------------------------------------------
-- Payments
-- ---------------------------------------------------------------------------
create function public.record_service_payment(
  p_order_id uuid, p_amount numeric, p_paid_on date, p_method text, p_reference text, p_note text, p_idempotency_key uuid
) returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  o public.service_orders;
  v_id text;
  v_collected numeric;
begin
  perform private.require_staff();
  perform private.require_feature('owner_acquisition');
  if p_idempotency_key is null then
    raise exception 'idempotency key required' using errcode = 'TLV01';
  end if;
  v_id := private.claim_operation(p_idempotency_key, 'service_payment',
    jsonb_build_array(p_order_id, p_amount, p_paid_on, p_method, p_reference, p_note));
  if v_id is not null then
    return v_id::uuid;
  end if;
  o := private.lock_order(p_order_id);
  if o.status = 'cancelled' then
    perform private.conflict('order_cancelled');
  end if;
  perform private.check_money(p_amount, 'amount', false);
  if p_paid_on is null or p_paid_on > private.today() or p_paid_on < private.today() - 365 then
    raise exception 'paid_on' using errcode = 'TLV03', detail = 'paid_on';
  end if;
  if char_length(coalesce(private.clean(p_method), '')) not between 2 and 60 then
    raise exception 'method' using errcode = 'TLV03', detail = 'method';
  end if;
  -- The same receipt twice is the same payment.
  if private.clean(p_reference) is not null and exists (
      select 1 from public.service_payments x where x.order_id = o.id and x.amount > 0 and x.reference = private.clean(p_reference)
        and not exists (select 1 from public.service_payments y where y.reverses_id = x.id)) then
    perform private.conflict('payment_duplicate');
  end if;
  v_collected := private.order_collected(o.id);
  -- No overpayment: an amount above the balance has no procedure yet.
  if v_collected + p_amount > o.amount then
    perform private.conflict('payment_exceeds');
  end if;
  insert into public.service_payments (order_id, amount, currency, paid_on, method, reference, note, idempotency_key, recorded_by)
  values (o.id, p_amount, o.currency, p_paid_on, private.clean(p_method), private.clean(p_reference), nullif(btrim(p_note), ''),
    p_idempotency_key, (select auth.uid()))
  returning id::text into v_id;
  perform private.log_service(o.id, null, null, 'payment.recorded', o.currency || ' ' || p_amount);
  perform private.settle_operation(p_idempotency_key, v_id);
  return v_id::uuid;
end
$$;

-- An error is corrected with an opposite entry and its reason; nothing is erased.
create function public.reverse_service_payment(p_payment_id uuid, p_reason text, p_idempotency_key uuid) returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  x public.service_payments;
  v_id text;
begin
  perform private.require_staff();
  perform private.require_feature('owner_acquisition');
  if p_idempotency_key is null then
    raise exception 'idempotency key required' using errcode = 'TLV01';
  end if;
  v_id := private.claim_operation(p_idempotency_key, 'service_payment_reversal', jsonb_build_array(p_payment_id, p_reason));
  if v_id is not null then
    return v_id::uuid;
  end if;
  select * into x from public.service_payments where id = p_payment_id;
  if x.id is null then
    raise exception 'payment not found' using errcode = 'P0002';
  end if;
  perform private.lock_order(x.order_id);
  if x.amount < 0 or exists (select 1 from public.service_payments where reverses_id = x.id) then
    perform private.conflict('payment_reversed');
  end if;
  if char_length(coalesce(btrim(p_reason), '')) < 5 then
    raise exception 'reason' using errcode = 'TLV03', detail = 'reason';
  end if;
  insert into public.service_payments (order_id, amount, currency, paid_on, method, reference, note, reverses_id,
    idempotency_key, recorded_by)
  values (x.order_id, -x.amount, x.currency, private.today(), x.method, x.reference, btrim(p_reason), x.id,
    p_idempotency_key, (select auth.uid()))
  returning id::text into v_id;
  perform private.log_service(x.order_id, null, null, 'payment.reversed', btrim(p_reason));
  perform private.settle_operation(p_idempotency_key, v_id);
  return v_id::uuid;
end
$$;

-- ---------------------------------------------------------------------------
-- Machines of an order: asset, start, end
-- ---------------------------------------------------------------------------
create function private.lock_item(p_id uuid) returns public.service_order_items
language plpgsql security definer
set search_path = ''
as $$
declare
  i public.service_order_items;
begin
  perform private.require_staff();
  select * into i from public.service_order_items where id = p_id;
  if i.id is null then
    raise exception 'service not found' using errcode = 'P0002';
  end if;
  -- Order first, so payments and items of one order queue together.
  perform private.lock_order(i.order_id);
  select * into i from public.service_order_items where id = p_id for update;
  return i;
end
$$;

-- The asset is loaded in the inventory as always (Smart Listing or the team); here it is only linked.
create function public.set_service_item(p_item_id uuid, p_description text, p_asset_id uuid) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  i public.service_order_items := private.lock_item(p_item_id);
begin
  perform private.require_feature('owner_acquisition');
  if i.status = 'ended' then
    perform private.conflict('service_ended');
  end if;
  if char_length(coalesce(private.clean(p_description), '')) not between 2 and 200 then
    raise exception 'description' using errcode = 'TLV03', detail = 'description';
  end if;
  if p_asset_id is not null then
    if not exists (select 1 from public.assets where id = p_asset_id) then
      raise exception 'asset not found' using errcode = 'P0002';
    end if;
    if exists (select 1 from public.service_order_items where asset_id = p_asset_id and status <> 'ended' and id <> i.id) then
      perform private.conflict('asset_in_service');
    end if;
  end if;
  if (private.clean(p_description), p_asset_id) is not distinct from (i.description, i.asset_id) then
    return;
  end if;
  update public.service_order_items set description = private.clean(p_description), asset_id = p_asset_id where id = i.id;
  perform private.log_service(i.order_id, null, i.id, 'item.updated',
    case when p_asset_id is distinct from i.asset_id then (select reference_code from public.assets where id = p_asset_id) end);
end
$$;

-- The agreed start date, written by a person. Only with the order fully paid (advance payment); the
-- exceptions are a pending decision (2). Correcting it later needs a reason.
create function public.start_service_item(p_item_id uuid, p_starts_on date, p_reason text default null) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  i public.service_order_items := private.lock_item(p_item_id);
  o public.service_orders;
begin
  perform private.require_feature('owner_acquisition');
  select * into o from public.service_orders where id = i.order_id;
  if o.status = 'cancelled' then
    perform private.conflict('order_cancelled');
  end if;
  if i.status = 'ended' then
    perform private.conflict('service_ended');
  end if;
  if p_starts_on is null or p_starts_on < o.contracted_on or p_starts_on > private.today() + 90 then
    raise exception 'starts_on' using errcode = 'TLV03', detail = 'starts_on';
  end if;
  if i.status = 'active' then
    if i.starts_on = p_starts_on then
      return;
    end if;
    if char_length(btrim(coalesce(p_reason, ''))) < 5 then
      raise exception 'reason' using errcode = 'TLV03', detail = 'reason';
    end if;
    update public.service_order_items set starts_on = p_starts_on where id = i.id;
    perform private.log_service(i.order_id, null, i.id, 'item.start_corrected', i.starts_on || ' → ' || p_starts_on || ' · ' || btrim(p_reason));
    return;
  end if;
  if private.order_collected(o.id) < o.amount then
    perform private.conflict('payment_pending');
  end if;
  update public.service_order_items set status = 'active', starts_on = p_starts_on where id = i.id;
  perform private.log_service(i.order_id, null, i.id, 'item.started', p_starts_on::text);
end
$$;

-- One machine at a time: the others of the package continue. A sale is not recorded here: it is the
-- sale of RFC-006, already confirmed and attributed by a person.
create function public.end_service_item(
  p_item_id uuid, p_reason public.service_end_reason, p_sale_id uuid, p_note text
) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  i public.service_order_items := private.lock_item(p_item_id);
  s public.sales;
  v_on date;
begin
  perform private.require_feature('owner_acquisition');
  if i.status = 'ended' then
    if i.end_reason = p_reason and i.sale_id is not distinct from p_sale_id then
      return;
    end if;
    perform private.conflict('service_ended');
  end if;
  if p_reason in ('sold_tlv', 'sold_owner') then
    select * into s from public.sales where id = p_sale_id;
    if s.id is null or s.status <> 'confirmed' then
      perform private.conflict('sale_required');
    end if;
    if i.asset_id is null or s.asset_id <> i.asset_id then
      perform private.conflict('sale_other_asset');
    end if;
    if s.attribution = 'pending' then
      perform private.conflict('attribution_pending');
    end if;
    if (s.attribution = 'tlv') <> (p_reason = 'sold_tlv') then
      perform private.conflict('attribution_mismatch');
    end if;
    v_on := s.closed_on;
  elsif p_reason = 'expired' then
    if i.status <> 'active' or private.today() < i.expires_on then
      perform private.conflict('not_expired');
    end if;
    v_on := i.expires_on;
  elsif p_reason = 'other' then
    if char_length(btrim(coalesce(p_note, ''))) < 5 then
      raise exception 'note' using errcode = 'TLV03', detail = 'note';
    end if;
    v_on := private.today();
  else
    raise exception 'reason' using errcode = 'TLV03', detail = 'reason';
  end if;
  update public.service_order_items set status = 'ended', ended_on = v_on, end_reason = p_reason,
    end_note = nullif(btrim(p_note), ''), sale_id = case when p_reason in ('sold_tlv', 'sold_owner') then s.id end
  where id = i.id;
  perform private.log_service(i.order_id, null, i.id, 'item.ended_' || p_reason, p_note);
  if not exists (select 1 from public.service_order_items where order_id = i.order_id and status <> 'ended') then
    update public.service_orders set status = 'completed', completed_at = now() where id = i.order_id and status = 'active';
  end if;
end
$$;

-- Before any machine starts. Payments stay: returning money is not decided (decisions 5 and 16).
create function public.cancel_service_order(p_order_id uuid, p_reason text) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  o public.service_orders := private.lock_order(p_order_id);
begin
  perform private.require_feature('owner_acquisition');
  if o.status = 'cancelled' then
    return;
  end if;
  if o.status <> 'active' or exists (select 1 from public.service_order_items where order_id = o.id and status <> 'waiting') then
    perform private.conflict('order_started');
  end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'reason' using errcode = 'TLV03', detail = 'reason';
  end if;
  update public.service_orders set status = 'cancelled', cancel_reason = btrim(p_reason) where id = o.id;
  perform private.log_service(o.id, null, null, 'order.cancelled', p_reason);
end
$$;

-- A renewal is a new proposal for that machine: nothing renews, charges or extends by itself.
create function public.create_renewal_proposal(p_item_id uuid, p_idempotency_key uuid) returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  i public.service_order_items;
  o public.service_orders;
  r public.service_proposals;
  v_id text;
begin
  perform private.require_staff();
  perform private.require_feature('owner_acquisition');
  if p_idempotency_key is null then
    raise exception 'idempotency key required' using errcode = 'TLV01';
  end if;
  v_id := private.claim_operation(p_idempotency_key, 'renewal', jsonb_build_array(p_item_id));
  if v_id is not null then
    return v_id::uuid;
  end if;
  select * into i from public.service_order_items where id = p_item_id;
  if i.id is null then
    raise exception 'service not found' using errcode = 'P0002';
  end if;
  select * into o from public.service_orders where id = i.order_id;
  perform private.lock_live_prospect(o.prospect_id);
  if i.status = 'waiting' or i.end_reason in ('sold_tlv', 'sold_owner') then
    perform private.conflict('not_renewable');
  end if;
  if exists (select 1 from public.service_order_items where renews_item_id = i.id)
     or exists (select 1 from public.service_proposal_machines pm join public.service_proposals x on x.id = pm.proposal_id
                where pm.renews_item_id = i.id and x.status in ('draft', 'sent')) then
    perform private.conflict('already_renewed');
  end if;
  r.prospect_id := o.prospect_id;
  r.assigned_to := o.assigned_to;
  v_id := private.write_proposal(r, 1, true, null, null, 0, null, 0, null, o.terms ->> 'scope', null,
    jsonb_build_array(jsonb_build_object('description', i.description, 'asset_id', i.asset_id, 'renews_item_id', i.id)))::text;
  perform private.log_service(i.order_id, v_id::uuid, i.id, 'item.renewal_proposed');
  perform private.log_prospect_activity(o.prospect_id, 'proposal', 'system', 'renewal',
    (select reference_code from public.service_proposals where id = v_id::uuid));
  perform private.settle_operation(p_idempotency_key, v_id);
  return v_id::uuid;
end
$$;

-- What happened with an operation whose answer was lost: the client asks with its key. Only the person
-- who sent it gets the answer; null means it did not happen (or is still running).
create function public.operation_result(p_idempotency_key uuid) returns text
language sql stable security definer
set search_path = ''
as $$
  select k.result from private.operation_keys k
  where k.key = p_idempotency_key and k.actor = private.require_staff() and k.result is not null
$$;

-- ---------------------------------------------------------------------------
-- Views
-- ---------------------------------------------------------------------------
create view public.service_order_board
with (security_invoker = true)
as
select
  o.id, o.reference_code, o.prospect_id, p.reference_code as prospect_reference, p.name as client_name,
  p.source as client_source, o.proposal_id, o.machine_count, o.amount, o.currency, o.contracted_on, o.duration_days,
  o.status, o.assigned_to, m.display_name as assigned_name, o.created_at, o.completed_at, o.cancel_reason,
  c.collected, o.amount - c.collected as balance,
  case when c.collected <= 0 then 'unpaid' when c.collected < o.amount then 'partial' else 'paid' end as payment_status,
  case when c.collected >= o.amount then c.paid_on end as fully_paid_on,
  (select count(*) from public.service_order_items i where i.order_id = o.id and i.status = 'waiting')::integer as waiting,
  (select count(*) from public.service_order_items i where i.order_id = o.id and i.status = 'active')::integer as active,
  (select count(*) from public.service_order_items i where i.order_id = o.id and i.status = 'ended')::integer as ended,
  -- Ready to plan production (RFC-006.2): fully paid and with machines still waiting.
  (o.status = 'active' and c.collected >= o.amount
    and exists (select 1 from public.service_order_items i where i.order_id = o.id and i.status = 'waiting')) as ready_for_planning,
  private.search_text(o.reference_code, p.reference_code, p.name, p.phone_e164) as search_text
from public.service_orders o
join public.owner_prospects p on p.id = o.prospect_id
left join public.profiles m on m.id = o.assigned_to
cross join lateral (
  select coalesce(sum(x.amount), 0) as collected,
    -- The day the balance reached zero, for «time to collect».
    (select min(y.paid_on) from public.service_payments y where y.order_id = o.id and y.amount > 0
       and (select sum(z.amount) from public.service_payments z where z.order_id = o.id and z.created_at <= y.created_at) >= o.amount
    ) as paid_on
  from public.service_payments x where x.order_id = o.id
) c;

create view public.service_item_board
with (security_invoker = true)
as
select
  i.id, i.order_id, o.reference_code as order_reference, o.status as order_status, o.prospect_id,
  p.name as client_name, p.location as client_location, p.phone_e164 as client_phone_e164, p.do_not_contact,
  i.position, i.description, i.asset_id, a.reference_code as asset_reference, inv.title as asset_title,
  inv.revision_status as asset_revision_status, inv.listing_status as asset_listing_status,
  (select count(*) from public.asset_media am where am.asset_id = i.asset_id and am.mime_type like 'image/%')::integer as asset_photos,
  i.allocated_amount, i.duration_days, i.status, i.starts_on, i.expires_on, i.ended_on, i.end_reason, i.end_note,
  i.sale_id, i.renews_item_id,
  (select x.id from public.service_order_items x where x.renews_item_id = i.id) as renewed_by_id,
  case when i.status = 'active' then i.expires_on - private.today() end as days_left,
  case
    when i.status = 'waiting' then 'waiting'
    when i.status = 'ended' then 'ended'
    when private.today() >= i.expires_on then 'expired'
    when i.expires_on - private.today() <= (select max(d) from public.service_settings s, unnest(s.alert_days) d) then 'expiring'
    else 'in_force'
  end as validity,
  -- A confirmed sale of this asset that nobody has used to close the service yet.
  (select s.id from public.sales s where s.asset_id = i.asset_id and s.status = 'confirmed' and i.status <> 'ended'
   order by s.closed_on desc limit 1) as pending_sale_id,
  o.collected >= o.amount as paid
from public.service_order_items i
join public.service_order_board o on o.id = i.order_id
join public.owner_prospects p on p.id = o.prospect_id
left join public.assets a on a.id = i.asset_id
left join public.staff_inventory inv on inv.asset_id = i.asset_id;

revoke all on public.service_order_board, public.service_item_board from anon, authenticated, service_role;
grant select on public.service_order_board, public.service_item_board to authenticated;

-- Notices: also the machines whose service is about to end or already ended by date.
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
  union all
  -- One notice per alert threshold passed, so «30 days» and «5 days» are read separately.
  -- Straight from the items, with the rule of service_item_board.validity: this view is read on every
  -- page of the panel, and the board carries payments, photos and sales that a notice does not need.
  select 'service:' || i.id || ':' || case when private.today() >= i.expires_on then 'expired'
      else (select min(d)::text from public.service_settings s, unnest(s.alert_days) d where d >= i.expires_on - private.today()) end,
    case when private.today() >= i.expires_on then 'service_expired' else 'service_expiring' end,
    i.order_id, o.reference_code, i.description,
    (i.expires_on - (select max(d) from public.service_settings s, unnest(s.alert_days) d))::timestamp at time zone 'America/Bogota',
    private.today() >= i.expires_on, i.expires_on
  from public.service_order_items i join public.service_orders o on o.id = i.order_id
  where i.status = 'active'
    and i.expires_on - private.today() <= (select max(d) from public.service_settings s, unnest(s.alert_days) d)
)
select n.*, (r.notice_key is null) as unread
from n left join public.notice_reads r on r.notice_key = n.key and r.user_id = (select auth.uid())
where (select private.is_staff());
revoke all on public.team_notices from anon, authenticated, service_role;
grant select on public.team_notices to authenticated;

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
    'published', (select count(*) from public.public_listings where availability <> 'sold'),
    'prospects_to_contact', (select count(*) from public.owner_prospects where stage = 'new'),
    'orders_unpaid', (select count(*) from public.service_order_board where status = 'active' and payment_status <> 'paid'),
    'ready_for_planning', (select count(*) from public.service_order_board where ready_for_planning),
    'services_expiring', (select count(*) from public.service_item_board where validity = 'expiring'),
    'services_expired', (select count(*) from public.service_item_board where validity = 'expired'),
    'services_sold', (select count(*) from public.service_item_board where pending_sale_id is not null));
end
$$;

-- ---------------------------------------------------------------------------
-- Report: acquisition, services and income, never mixed with the price of the machines
-- ---------------------------------------------------------------------------
create function public.acquisition_report(p_from date, p_to date) returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_start timestamptz;
  v_end timestamptz;
begin
  perform private.require_staff();
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 3660 then
    raise exception 'period' using errcode = 'TLV03', detail = 'period';
  end if;
  v_start := p_from::timestamp at time zone 'America/Bogota';
  v_end := (p_to + 1)::timestamp at time zone 'America/Bogota';
  return jsonb_build_object(
    'acquisition', jsonb_build_object(
      'now', (select coalesce(jsonb_object_agg(stage, n), '{}') from (select stage, count(*) n from public.owner_prospects group by stage) x),
      'created', (select count(*) from public.owner_prospects where created_at >= v_start and created_at < v_end),
      'created_contracted', (select count(*) from public.owner_prospects where created_at >= v_start and created_at < v_end and contracted_at is not null),
      'by_source', (select coalesce(jsonb_agg(jsonb_build_object('source', source, 'created', created, 'contracted', contracted) order by created desc), '[]') from (
        select source, count(*) created, count(*) filter (where contracted_at is not null) contracted
        from public.owner_prospects where created_at >= v_start and created_at < v_end group by source) x),
      'lost_reasons', (select coalesce(jsonb_agg(jsonb_build_object('reason', lost_reason, 'count', n) order by n desc), '[]') from (
        select lost_reason, count(*) n from public.owner_prospects where stage = 'lost' and closed_at >= v_start and closed_at < v_end group by lost_reason) x),
      'follow_ups_pending', (select count(*) from public.follow_ups where prospect_id is not null and status = 'pending'),
      'median_days_to_contract', (select percentile_cont(0.5) within group (order by extract(epoch from contracted_at - created_at) / 86400)
        from public.owner_prospects where contracted_at >= v_start and contracted_at < v_end)),
    'proposals', jsonb_build_object(
      'sent', (select count(*) from public.service_proposals where sent_at >= v_start and sent_at < v_end),
      'sent_accepted', (select count(*) from public.service_proposals where sent_at >= v_start and sent_at < v_end and status = 'accepted'),
      'accepted', (select count(*) from public.service_proposals where status = 'accepted' and decided_at >= v_start and decided_at < v_end),
      'open', (select count(*) from public.service_proposals where status = 'sent')),
    'services', jsonb_build_object(
      'orders', (select count(*) from public.service_orders where status <> 'cancelled' and contracted_on between p_from and p_to),
      'machines', (select coalesce(sum(machine_count), 0) from public.service_orders where status <> 'cancelled' and contracted_on between p_from and p_to),
      'clients', (select count(distinct prospect_id) from public.service_orders where status <> 'cancelled' and contracted_on between p_from and p_to),
      'unpaid', (select count(*) from public.service_order_board where status = 'active' and payment_status = 'unpaid'),
      'partial', (select count(*) from public.service_order_board where status = 'active' and payment_status = 'partial'),
      'paid', (select count(*) from public.service_order_board where status <> 'cancelled' and payment_status = 'paid'),
      'in_force', (select count(*) from public.service_item_board where validity in ('in_force', 'expiring')),
      'expiring', (select count(*) from public.service_item_board where validity = 'expiring'),
      'expired', (select count(*) from public.service_item_board where validity = 'expired'),
      'waiting', (select count(*) from public.service_item_board where validity = 'waiting' and order_status = 'active'),
      'ended', (select coalesce(jsonb_object_agg(end_reason, n), '{}') from (
        select end_reason, count(*) n from public.service_order_items where status = 'ended' and ended_on between p_from and p_to group by end_reason) x),
      'median_days_to_collect', (select percentile_cont(0.5) within group (order by fully_paid_on - contracted_on)
        from public.service_order_board where fully_paid_on between p_from and p_to)),
    -- COP only: the service is priced in pesos. Commissions keep their currencies, never added.
    'income', jsonb_build_object(
      'contracted', (select coalesce(sum(amount), 0) from public.service_orders where status <> 'cancelled' and contracted_on between p_from and p_to),
      'collected', (select coalesce(sum(amount), 0) from public.service_payments where paid_on between p_from and p_to),
      'pending_now', (select coalesce(sum(balance), 0) from public.service_order_board where status = 'active' and balance > 0),
      'commissions_confirmed', (select coalesce(jsonb_agg(jsonb_build_object('currency', currency, 'amount', total)), '[]') from (
        select c.currency, sum(c.amount) total from public.commissions c
        where c.status = 'confirmed' and c.confirmed_at >= v_start and c.confirmed_at < v_end group by c.currency) x),
      'commissions_collected', (select coalesce(jsonb_agg(jsonb_build_object('currency', currency, 'amount', total)), '[]') from (
        select c.currency, sum(cp.amount) total from public.commission_payments cp join public.commissions c on c.id = cp.commission_id
        where cp.paid_on between p_from and p_to group by c.currency) x)),
    'target', (select jsonb_build_object('monthly_machines', monthly_machine_target, 'source', target_source) from public.service_settings));
end
$$;

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------
revoke all on function
  private.package_on(integer, date),
  private.set_service_package(integer, numeric, integer, date, text),
  private.set_service_package_active(bigint, boolean, text),
  private.set_service_settings(smallint[], smallint, text),
  private.log_service(uuid, uuid, uuid, text, text),
  private.lock_proposal(uuid), private.lock_order(uuid), private.lock_item(uuid),
  private.order_collected(uuid), private.check_money(numeric, text, boolean),
  private.write_proposal(public.service_proposals, integer, boolean, numeric, text, numeric, text, numeric, text, text, date, jsonb)
from public, anon, authenticated, service_role;

revoke all on function
  public.create_proposal(uuid, integer, boolean, numeric, text, numeric, text, numeric, text, text, date, jsonb, uuid),
  public.update_proposal(uuid, integer, boolean, numeric, text, numeric, text, numeric, text, text, date, jsonb),
  public.send_proposal(uuid),
  public.close_proposal(uuid, public.proposal_status, text),
  public.revise_proposal(uuid, uuid),
  public.accept_proposal(uuid, date, uuid),
  public.record_service_payment(uuid, numeric, date, text, text, text, uuid),
  public.reverse_service_payment(uuid, text, uuid),
  public.set_service_item(uuid, text, uuid),
  public.start_service_item(uuid, date, text),
  public.end_service_item(uuid, public.service_end_reason, uuid, text),
  public.cancel_service_order(uuid, text),
  public.create_renewal_proposal(uuid, uuid),
  public.operation_result(uuid),
  public.acquisition_report(date, date)
from public, anon, authenticated, service_role;
grant execute on function
  public.create_proposal(uuid, integer, boolean, numeric, text, numeric, text, numeric, text, text, date, jsonb, uuid),
  public.update_proposal(uuid, integer, boolean, numeric, text, numeric, text, numeric, text, text, date, jsonb),
  public.send_proposal(uuid),
  public.close_proposal(uuid, public.proposal_status, text),
  public.revise_proposal(uuid, uuid),
  public.accept_proposal(uuid, date, uuid),
  public.record_service_payment(uuid, numeric, date, text, text, text, uuid),
  public.reverse_service_payment(uuid, text, uuid),
  public.set_service_item(uuid, text, uuid),
  public.start_service_item(uuid, date, text),
  public.end_service_item(uuid, public.service_end_reason, uuid, text),
  public.cancel_service_order(uuid, text),
  public.create_renewal_proposal(uuid, uuid),
  public.operation_result(uuid),
  public.acquisition_report(date, date)
to authenticated;
