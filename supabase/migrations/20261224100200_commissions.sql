-- RFC-006 · 3/5 · Commissions of confirmed sales.
--
-- The terms are NOT decided (D-COM-01 to D-COM-05): there is no default percentage, base or due date.
-- Everything is typed by the team for one sale, with the source of the condition, and stored as a
-- snapshot: nothing recalculates it later. Not an accounting, tax or billing record.
--
--   estimated   a guess of the team. Never counted as agreed nor as money.
--   agreed      an amount agreed with whoever pays it.
--   confirmed   a person states that it can already be collected. The system does not infer it.
--   void        cancelled or replaced, with a reason.
-- «Collected» is not a state: it is the sum of the recorded payments.
--
-- Every write needs the switch «commissions», closed by default. Reading is always staff only.

create type public.commission_status as enum ('estimated', 'agreed', 'confirmed', 'void');
create type public.commission_method as enum ('percentage', 'fixed', 'manual');

create table public.commissions (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales (id) on delete restrict,
  authorization_id uuid not null references public.commercial_authorizations (id) on delete restrict,
  status public.commission_status not null,
  method public.commission_method not null,
  -- Percentage: basis points (1% = 100) over an explicit base, copied here.
  rate_bp integer check (rate_bp between 1 and 10000),
  base_label text check (base_label is null or base_label in ('final_price', 'other')),
  base_amount numeric(14,2),
  amount numeric(14,2) not null,
  currency text not null check (currency in ('COP', 'USD')),
  rounding text not null default 'half_up' check (rounding = 'half_up'),
  -- Where the condition comes from: contract, message, conversation. Not the text of the contract.
  terms_source text not null check (char_length(btrim(terms_source)) between 3 and 200),
  note text check (note is null or char_length(note) <= 1000),
  set_on date not null,
  confirmed_at timestamptz,
  voided_at timestamptz,
  void_reason text check (void_reason is null or char_length(btrim(void_reason)) between 5 and 500),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check (private.amount_ok(amount, currency)),
  check ((method = 'percentage') = (rate_bp is not null and base_amount is not null and base_label is not null)),
  check ((status = 'void') = (voided_at is not null and void_reason is not null))
);
create unique index commissions_one_standing_idx on public.commissions (sale_id) where status <> 'void';
create index commissions_status_idx on public.commissions (status, set_on);

create table public.commission_payments (
  id uuid primary key default gen_random_uuid(),
  commission_id uuid not null references public.commissions (id) on delete restrict,
  -- Negative only when it reverses another payment, for the same amount.
  amount numeric(14,2) not null check (amount <> 0),
  paid_on date not null,
  reference text not null check (char_length(btrim(reference)) between 2 and 120),
  reverses_id uuid unique references public.commission_payments (id) on delete restrict,
  idempotency_key uuid not null unique,
  recorded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check ((amount < 0) = (reverses_id is not null))
);
create index commission_payments_idx on public.commission_payments (commission_id, created_at);
create index commission_payments_date_idx on public.commission_payments (paid_on);

create trigger audit_commission after insert or update on public.commissions
  for each row execute function private.audit_commercial('commission', 'status');

create function private.audit_payment() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  perform private.write_audit(case when new.reverses_id is null then 'commission.collected' else 'commission.collection_reversed' end,
    'commission', new.commission_id, null, null, null);
  return null;
end
$$;
create trigger audit_payment after insert on public.commission_payments
  for each row execute function private.audit_payment();

alter table public.commissions enable row level security;
alter table public.commission_payments enable row level security;
create policy commissions_staff_read on public.commissions for select to authenticated using ((select private.is_staff()));
create policy commission_payments_staff_read on public.commission_payments for select to authenticated using ((select private.is_staff()));
revoke all on public.commissions, public.commission_payments from anon, authenticated, service_role;
grant select on public.commissions, public.commission_payments to authenticated;

-- ---------------------------------------------------------------------------
-- Rounding rule: half up, to the peso (COP) or to the cent (USD). numeric rounds half away from
-- zero, which is half up for positive amounts. Proposed in D-COM-05, not confirmed.
create function private.percentage_of(p_base numeric, p_rate_bp integer, p_currency text) returns numeric
language sql immutable
set search_path = ''
as $$ select round(p_base * p_rate_bp / 10000, case p_currency when 'COP' then 0 else 2 end) $$;

create function private.lock_commission(p_id uuid) returns public.commissions
language plpgsql security definer
set search_path = ''
as $$
declare
  c public.commissions;
begin
  perform private.require_staff();
  perform private.require_feature('commissions');
  select * into c from public.commissions where id = p_id;
  if c.id is null then
    raise exception 'commission not found' using errcode = 'P0002';
  end if;
  perform 1 from public.sales where id = c.sale_id for update;
  select * into c from public.commissions where id = p_id for update;
  return c;
end
$$;

create function private.commission_collected(p_id uuid) returns numeric
language sql stable security definer
set search_path = ''
as $$ select coalesce(sum(amount), 0) from public.commission_payments where commission_id = p_id $$;

-- Records an estimate or an agreed amount. An estimate is replaced by the next record; an agreed or
-- confirmed commission has to be voided first, with a reason.
create function public.record_commission(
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
  v_amount numeric := p_amount;
  v_base numeric;
  v_id uuid;
begin
  perform private.require_feature('commissions');
  s := private.lock_sale(p_sale_id);
  if p_status not in ('estimated', 'agreed') then
    raise exception 'a commission starts as estimated or agreed' using errcode = 'TLV02';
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

  select * into c from public.commissions where sale_id = s.id and status <> 'void' for update;
  if c.id is not null then
    if c.status <> 'estimated' then
      perform private.conflict('commission_standing');
    end if;
    update public.commissions set status = 'void', voided_at = now(), void_reason = 'replaced' where id = c.id;
  end if;
  insert into public.commissions (sale_id, authorization_id, status, method, rate_bp, base_label, base_amount,
    amount, currency, terms_source, note, set_on, created_by)
  values (s.id, s.authorization_id, p_status, p_method,
    case when p_method = 'percentage' then p_rate_bp end,
    case when p_method = 'percentage' then case when v_base = s.final_price then 'final_price' else 'other' end end,
    v_base, v_amount, p_currency, btrim(p_terms_source), nullif(btrim(p_note), ''), private.today(), v_uid)
  returning id into v_id;
  return v_id;
end
$$;

create function public.confirm_commission(p_commission_id uuid) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  c public.commissions := private.lock_commission(p_commission_id);
begin
  if c.status <> 'agreed' then
    raise exception 'only an agreed commission can be confirmed' using errcode = 'TLV02';
  end if;
  update public.commissions set status = 'confirmed', confirmed_at = now() where id = c.id;
end
$$;

create function public.void_commission(p_commission_id uuid, p_reason text) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  c public.commissions := private.lock_commission(p_commission_id);
begin
  if c.status = 'void' then
    raise exception 'already void' using errcode = 'TLV02';
  end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'explain why' using errcode = 'TLV03', detail = 'reason';
  end if;
  if private.commission_collected(c.id) <> 0 then
    perform private.conflict('commission_collected');
  end if;
  update public.commissions set status = 'void', voided_at = now(), void_reason = btrim(p_reason) where id = c.id;
end
$$;

-- Money that already arrived by other means. The platform moves no money.
create function public.record_commission_payment(
  p_commission_id uuid, p_amount numeric, p_paid_on date, p_reference text, p_idempotency_key uuid
) returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  c public.commissions := private.lock_commission(p_commission_id);
  v_id uuid;
begin
  select id into v_id from public.commission_payments where idempotency_key = p_idempotency_key and commission_id = c.id;
  if v_id is not null then
    return v_id;
  end if;
  if c.status <> 'confirmed' then
    perform private.conflict('commission_not_confirmed');
  end if;
  perform private.check_amount(p_amount, c.currency);
  if p_paid_on is null or p_paid_on > private.today() or p_paid_on < private.today() - 730 then
    raise exception 'date out of range' using errcode = 'TLV03', detail = 'paid_on';
  end if;
  if private.commission_collected(c.id) + p_amount > c.amount then
    perform private.conflict('payment_exceeds');
  end if;
  insert into public.commission_payments (commission_id, amount, paid_on, reference, idempotency_key, recorded_by)
  values (c.id, p_amount, p_paid_on, btrim(p_reference), p_idempotency_key, (select auth.uid()))
  returning id into v_id;
  return v_id;
end
$$;

-- A payment typed by mistake is reversed with an opposite entry; both stay.
create function public.reverse_commission_payment(p_payment_id uuid, p_reason text) returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  p public.commission_payments;
  v_id uuid;
begin
  perform private.require_staff();
  perform private.require_feature('commissions');
  if char_length(btrim(coalesce(p_reason, ''))) not between 5 and 120 then
    raise exception 'explain why' using errcode = 'TLV03', detail = 'reason';
  end if;
  select * into p from public.commission_payments where id = p_payment_id;
  if p.id is null then
    raise exception 'payment not found' using errcode = 'P0002';
  end if;
  perform private.lock_commission(p.commission_id);
  if p.reverses_id is not null or exists (select 1 from public.commission_payments where reverses_id = p.id) then
    perform private.conflict('payment_reversed');
  end if;
  insert into public.commission_payments (commission_id, amount, paid_on, reference, reverses_id, idempotency_key, recorded_by)
  values (p.commission_id, -p.amount, private.today(), btrim(p_reason), p.id, gen_random_uuid(), (select auth.uid()))
  returning id into v_id;
  return v_id;
end
$$;

-- A sale cannot be annulled over a commission that still stands: void it first, on purpose.
create function private.sale_without_commission() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.commissions where sale_id = new.id and status <> 'void') then
    perform private.conflict('commission_standing');
  end if;
  return new;
end
$$;
create trigger sale_without_commission before update of status on public.sales
  for each row when (new.status = 'annulled' and old.status <> 'annulled')
  execute function private.sale_without_commission();

create view public.sale_ledger
with (security_invoker = true)
as
select
  s.id, s.reference_code, s.status, s.final_price, s.currency, s.closed_on, s.notes, s.created_at,
  s.annulled_at, s.annulment_reason, s.opportunity_id, s.asset_id, s.owner_id, s.responsible_id, s.authorization_id,
  o.reference_code as opportunity_reference, o.buyer_name, o.source, o.asset_reference, o.asset_title, o.kind,
  p.display_name as responsible_name, z.agreement_reference,
  c.id as commission_id, c.status as commission_status, c.amount as commission_amount, c.currency as commission_currency,
  coalesce(t.collected, 0)::numeric(14,2) as commission_collected,
  (select count(*) from public.sale_corrections k where k.sale_id = s.id)::int as corrections
from public.sales s
join public.opportunity_board o on o.id = s.opportunity_id
join public.commercial_authorizations z on z.id = s.authorization_id
left join public.profiles p on p.id = s.responsible_id
left join public.commissions c on c.sale_id = s.id and c.status <> 'void'
left join lateral (select sum(y.amount) as collected from public.commission_payments y where y.commission_id = c.id) t on true;
revoke all on public.sale_ledger from anon, authenticated, service_role;
grant select on public.sale_ledger to authenticated;

revoke all on function
  private.audit_payment(), private.percentage_of(numeric, integer, text), private.lock_commission(uuid),
  private.commission_collected(uuid), private.sale_without_commission(),
  public.record_commission(uuid, public.commission_status, public.commission_method, integer, numeric, numeric, text, text, text),
  public.confirm_commission(uuid), public.void_commission(uuid, text),
  public.record_commission_payment(uuid, numeric, date, text, uuid), public.reverse_commission_payment(uuid, text)
from public, anon, authenticated, service_role;
grant execute on function
  public.record_commission(uuid, public.commission_status, public.commission_method, integer, numeric, numeric, text, text, text),
  public.confirm_commission(uuid), public.void_commission(uuid, text),
  public.record_commission_payment(uuid, numeric, date, text, uuid), public.reverse_commission_payment(uuid, text)
to authenticated;
