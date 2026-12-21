-- =============================================================================
-- One operation, one record (RFC-006, docs/architecture/commercial-consistency.md)
--   A person cannot always know if an operation was saved: the answer may be lost on the way. Every
--   operation that creates something carries a key made by the form. Sending it again with the same
--   key gives the first answer back; the same key with other data is refused, never ignored.
-- Earlier migrations are not edited: the original functions move to «private» with their rules
-- untouched, and the public ones only add the key.
-- =============================================================================
create table private.operation_keys (
  key uuid primary key,
  actor uuid not null,
  operation text not null,
  -- A digest: what was typed is not stored twice.
  fingerprint text not null,
  result text,
  created_at timestamptz not null default now()
);
create index operation_keys_created_idx on private.operation_keys (created_at);
revoke all on private.operation_keys from public, anon, authenticated, service_role;

-- Null: the first time. Otherwise, the result it already gave. A second request with the same key
-- waits here until the first one ends; if that one fails, nothing of it remains and this one runs.
create function private.claim_operation(p_key uuid, p_operation text, p_data jsonb) returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_staff();
  k private.operation_keys;
  v_print text := md5(p_data::text);
begin
  insert into private.operation_keys (key, actor, operation, fingerprint)
  values (p_key, v_uid, p_operation, v_print) on conflict (key) do nothing;
  if found then
    return null;
  end if;
  select * into k from private.operation_keys where key = p_key;
  if (k.actor, k.operation, k.fingerprint) is distinct from (v_uid, p_operation, v_print) then
    perform private.conflict('key_reused');
  end if;
  return k.result;
end
$$;
create function private.settle_operation(p_key uuid, p_result text) returns void
language sql security definer
set search_path = ''
as $$ update private.operation_keys set result = p_result where key = p_key $$;

alter function public.record_activity(uuid, public.activity_kind, text, boolean, timestamptz) set schema private;
alter function public.add_lead_note(uuid, text) set schema private;
alter function public.record_offer(uuid, public.offer_side, numeric, text, date, text, uuid) set schema private;
alter function public.confirm_sale(uuid, numeric, text, date, text, boolean, uuid) set schema private;
alter function public.record_owner_sale(uuid, numeric, text, date, text, uuid) set schema private;
alter function public.record_commission(
  uuid, public.commission_status, public.commission_method, integer, numeric, numeric, text, text, text) set schema private;
alter function public.record_commission_payment(uuid, numeric, date, text, uuid) set schema private;

create function public.record_activity(
  p_opportunity_id uuid, p_kind public.activity_kind, p_body text, p_reached boolean default false,
  p_occurred_at timestamptz default null, p_idempotency_key uuid default null
) returns bigint
language plpgsql security definer
set search_path = ''
as $$
declare
  v_id text;
begin
  perform private.require_staff();
  if p_idempotency_key is not null then
    v_id := private.claim_operation(p_idempotency_key, 'activity',
      jsonb_build_array(p_opportunity_id, p_kind, p_body, p_reached, p_occurred_at));
  end if;
  if v_id is null then
    v_id := private.record_activity(p_opportunity_id, p_kind, p_body, p_reached, p_occurred_at)::text;
    perform private.settle_operation(p_idempotency_key, v_id);
  end if;
  return v_id::bigint;
end
$$;

create function public.add_lead_note(p_lead_id uuid, p_note text, p_idempotency_key uuid default null) returns bigint
language plpgsql security definer
set search_path = ''
as $$
declare
  v_id text;
begin
  perform private.require_staff();
  if p_idempotency_key is not null then
    v_id := private.claim_operation(p_idempotency_key, 'lead_note', jsonb_build_array(p_lead_id, p_note));
  end if;
  if v_id is null then
    v_id := private.add_lead_note(p_lead_id, p_note)::text;
    perform private.settle_operation(p_idempotency_key, v_id);
  end if;
  return v_id::bigint;
end
$$;

create function public.record_offer(
  p_opportunity_id uuid, p_side public.offer_side, p_amount numeric, p_currency text, p_offered_on date,
  p_note text, p_idempotency_key uuid
) returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_id text;
begin
  perform private.require_staff();
  if p_idempotency_key is null then
    raise exception 'idempotency key required' using errcode = 'TLV01';
  end if;
  v_id := private.claim_operation(p_idempotency_key, 'offer',
    jsonb_build_array(p_opportunity_id, p_side, p_amount, p_currency, p_offered_on, p_note));
  if v_id is null then
    v_id := private.record_offer(p_opportunity_id, p_side, p_amount, p_currency, p_offered_on, p_note, p_idempotency_key);
    perform private.settle_operation(p_idempotency_key, v_id);
  end if;
  return v_id::uuid;
end
$$;

create function public.confirm_sale(
  p_opportunity_id uuid, p_final_price numeric, p_currency text, p_closed_on date, p_notes text,
  p_withdraw_listing boolean, p_idempotency_key uuid
) returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_id text;
begin
  perform private.require_staff();
  if p_idempotency_key is null then
    raise exception 'idempotency key required' using errcode = 'TLV01';
  end if;
  v_id := private.claim_operation(p_idempotency_key, 'sale',
    jsonb_build_array(p_opportunity_id, p_final_price, p_currency, p_closed_on, p_notes, p_withdraw_listing));
  if v_id is null then
    v_id := private.confirm_sale(p_opportunity_id, p_final_price, p_currency, p_closed_on, p_notes, p_withdraw_listing,
      p_idempotency_key);
    perform private.settle_operation(p_idempotency_key, v_id);
  end if;
  return v_id::uuid;
end
$$;

create function public.record_owner_sale(
  p_asset_id uuid, p_final_price numeric, p_currency text, p_closed_on date, p_notes text, p_idempotency_key uuid
) returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_id text;
begin
  perform private.require_staff();
  if p_idempotency_key is null then
    raise exception 'idempotency key required' using errcode = 'TLV01';
  end if;
  v_id := private.claim_operation(p_idempotency_key, 'owner_sale',
    jsonb_build_array(p_asset_id, p_final_price, p_currency, p_closed_on, p_notes));
  if v_id is null then
    v_id := private.record_owner_sale(p_asset_id, p_final_price, p_currency, p_closed_on, p_notes, p_idempotency_key);
    perform private.settle_operation(p_idempotency_key, v_id);
  end if;
  return v_id::uuid;
end
$$;

create function public.record_commission(
  p_sale_id uuid, p_status public.commission_status, p_method public.commission_method,
  p_rate_bp integer, p_base_amount numeric, p_amount numeric, p_currency text, p_terms_source text, p_note text,
  p_idempotency_key uuid default null
) returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_id text;
begin
  perform private.require_staff();
  if p_idempotency_key is not null then
    v_id := private.claim_operation(p_idempotency_key, 'commission',
      jsonb_build_array(p_sale_id, p_status, p_method, p_rate_bp, p_base_amount, p_amount, p_currency, p_terms_source, p_note));
  end if;
  if v_id is null then
    v_id := private.record_commission(p_sale_id, p_status, p_method, p_rate_bp, p_base_amount, p_amount, p_currency,
      p_terms_source, p_note);
    perform private.settle_operation(p_idempotency_key, v_id);
  end if;
  return v_id::uuid;
end
$$;

create function public.record_commission_payment(
  p_commission_id uuid, p_amount numeric, p_paid_on date, p_reference text, p_idempotency_key uuid
) returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_id text;
begin
  perform private.require_staff();
  if p_idempotency_key is null then
    raise exception 'idempotency key required' using errcode = 'TLV01';
  end if;
  v_id := private.claim_operation(p_idempotency_key, 'commission_payment',
    jsonb_build_array(p_commission_id, p_amount, p_paid_on, p_reference));
  if v_id is null then
    v_id := private.record_commission_payment(p_commission_id, p_amount, p_paid_on, p_reference, p_idempotency_key);
    perform private.settle_operation(p_idempotency_key, v_id);
  end if;
  return v_id::uuid;
end
$$;

-- The originals are only reachable through the public ones.
revoke all on function
  private.claim_operation(uuid, text, jsonb), private.settle_operation(uuid, text),
  private.record_activity(uuid, public.activity_kind, text, boolean, timestamptz),
  private.add_lead_note(uuid, text),
  private.record_offer(uuid, public.offer_side, numeric, text, date, text, uuid),
  private.confirm_sale(uuid, numeric, text, date, text, boolean, uuid),
  private.record_owner_sale(uuid, numeric, text, date, text, uuid),
  private.record_commission(
    uuid, public.commission_status, public.commission_method, integer, numeric, numeric, text, text, text),
  private.record_commission_payment(uuid, numeric, date, text, uuid),
  public.record_activity(uuid, public.activity_kind, text, boolean, timestamptz, uuid),
  public.add_lead_note(uuid, text, uuid),
  public.record_offer(uuid, public.offer_side, numeric, text, date, text, uuid),
  public.confirm_sale(uuid, numeric, text, date, text, boolean, uuid),
  public.record_owner_sale(uuid, numeric, text, date, text, uuid),
  public.record_commission(
    uuid, public.commission_status, public.commission_method, integer, numeric, numeric, text, text, text, uuid),
  public.record_commission_payment(uuid, numeric, date, text, uuid)
from public, anon, authenticated, service_role;
grant execute on function
  public.record_activity(uuid, public.activity_kind, text, boolean, timestamptz, uuid),
  public.add_lead_note(uuid, text, uuid),
  public.record_offer(uuid, public.offer_side, numeric, text, date, text, uuid),
  public.confirm_sale(uuid, numeric, text, date, text, boolean, uuid),
  public.record_owner_sale(uuid, numeric, text, date, text, uuid),
  public.record_commission(
    uuid, public.commission_status, public.commission_method, integer, numeric, numeric, text, text, text, uuid),
  public.record_commission_payment(uuid, numeric, date, text, uuid)
to authenticated;
