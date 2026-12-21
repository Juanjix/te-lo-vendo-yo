-- RFC-006 · 4/5 · Requests for help to sell (the «Lo hacemos por vos» option of /vender).
--
-- An opportunity to get inventory, not a buyer: it never enters public.leads nor the pipeline.
-- Same protections as an inquiry: one anonymous function, a receipt only when the row exists, limits
-- by address, phone and total, consent version, and a switch closed by default («seller_requests»).

create sequence public.seller_request_code_seq;

create table public.seller_requests (
  id uuid primary key default gen_random_uuid(),
  reference_code text not null unique default 'ASE-' || lpad(nextval('public.seller_request_code_seq')::text, 5, '0'),
  kind public.asset_kind not null,
  description text not null check (char_length(btrim(description)) between 3 and 300),
  name text not null check (char_length(btrim(name)) between 2 and 80),
  phone_e164 text not null check (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  city text check (city is null or char_length(city) between 2 and 80),
  source_channel text not null default 'sell_page' check (source_channel in ('sell_page')),
  status public.lead_status not null default 'new',
  -- Last word of the team about it: short, replaceable, never seen outside.
  team_note text check (team_note is null or char_length(team_note) <= 500),
  consent_version text not null check (char_length(consent_version) between 3 and 60),
  consented_at timestamptz not null default now(),
  idempotency_key uuid not null unique,
  contacted_at timestamptz,
  contacted_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'contacted' or contacted_at is not null)
);
create index seller_requests_status_idx on public.seller_requests (status, created_at desc);
create index seller_requests_phone_idx on public.seller_requests (phone_e164, created_at desc);
comment on table public.seller_requests is 'People who want help to sell. Personal data: staff only.';

create trigger seller_requests_touch before update on public.seller_requests
  for each row execute function private.touch_updated_at();
create trigger audit_seller_request after insert or update on public.seller_requests
  for each row execute function private.audit_commercial('seller_request', 'status');

alter table public.seller_requests enable row level security;
create policy seller_requests_staff_read on public.seller_requests
  for select to authenticated using ((select private.is_staff()));
revoke all on public.seller_requests from anon, authenticated, service_role;
revoke all on sequence public.seller_request_code_seq from anon, authenticated, service_role;
grant select on public.seller_requests to authenticated;

create function public.submit_seller_request(
  p_idempotency_key uuid, p_kind public.asset_kind, p_description text, p_name text, p_phone text,
  p_city text, p_consent_version text, p_client text default null
) returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  v_reference text;
  v_description text := btrim(regexp_replace(coalesce(p_description, ''), '[[:cntrl:]]', ' ', 'g'));
begin
  perform private.require_feature('seller_requests');
  if p_idempotency_key is null then
    raise exception 'idempotency key required' using errcode = 'TLV01';
  end if;
  select reference_code into v_reference from public.seller_requests
  where idempotency_key = p_idempotency_key and phone_e164 = p_phone;
  if v_reference is not null then
    return v_reference;
  end if;
  if btrim(coalesce(p_consent_version, '')) = '' then
    raise exception 'consent is required' using errcode = 'TLV03', detail = 'consent';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(coalesce(p_phone, ''), 13));
  select reference_code into v_reference from public.seller_requests
  where phone_e164 = p_phone and status = 'new' and description = v_description and created_at > now() - interval '1 day';
  if v_reference is not null then
    return v_reference;
  end if;
  if (p_client is not null and not private.within_rate('advice', p_client, 4, '10 minutes'))
     or not private.within_rate('advice-phone', p_phone, 4, '1 day')
     or not private.within_rate('advice-all', '', 100, '1 hour') then
    raise exception 'too many requests' using errcode = 'TLV07';
  end if;
  insert into public.seller_requests (kind, description, name, phone_e164, city, consent_version, idempotency_key)
  values (p_kind, v_description, btrim(regexp_replace(coalesce(p_name, ''), '[[:cntrl:]]', ' ', 'g')), p_phone,
          nullif(btrim(p_city), ''), btrim(p_consent_version), p_idempotency_key)
  on conflict (idempotency_key) do nothing
  returning reference_code into v_reference;
  if v_reference is null then
    raise exception 'request already used' using errcode = 'TLV01';
  end if;
  return v_reference;
end
$$;

create function public.update_seller_request(p_id uuid, p_status public.lead_status, p_team_note text) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_staff();
  r public.seller_requests;
begin
  select * into r from public.seller_requests where id = p_id for update;
  if r.id is null then
    raise exception 'request not found' using errcode = 'P0002';
  end if;
  if p_status <> r.status and not ((r.status = 'new' and p_status in ('contacted', 'archived'))
       or (r.status = 'contacted' and p_status = 'archived')
       or (r.status = 'archived' and p_status = 'new')) then
    raise exception 'invalid transition % -> %', r.status, p_status using errcode = 'TLV02';
  end if;
  update public.seller_requests set status = p_status, team_note = nullif(btrim(p_team_note), ''),
    contacted_at = case when p_status = 'contacted' then coalesce(contacted_at, now()) else contacted_at end,
    contacted_by = case when p_status = 'contacted' then coalesce(contacted_by, v_uid) else contacted_by end
  where id = r.id;
end
$$;

-- Visitors learn only about what they can use; the switches of the team are for the team.
create or replace function public.open_features() returns text[]
language sql stable security definer
set search_path = ''
as $$
  select coalesce(array_agg(feature order by feature), '{}') from private.feature_switches
  where enabled and (feature in ('owner_portal', 'buyer_inquiries', 'seller_requests') or (select private.is_staff()))
$$;

revoke all on function
  public.submit_seller_request(uuid, public.asset_kind, text, text, text, text, text, text),
  public.update_seller_request(uuid, public.lead_status, text)
from public, anon, authenticated, service_role;
grant execute on function public.submit_seller_request(uuid, public.asset_kind, text, text, text, text, text, text)
to anon, authenticated;
grant execute on function public.update_seller_request(uuid, public.lead_status, text) to authenticated;
