-- RFC-006 · 5/5 · Notices, commercial report and personal data tools.

-- ---------------------------------------------------------------------------
-- Notices: derived from the current state, not a copy of it. They disappear when somebody deals with
-- the matter, need no scheduler and cannot fall out of date. Only «who saw what» is stored.
-- An e-mail sender would read this same view (docs/architecture/commercial-pipeline.md §Avisos).
-- No names or phones here: kind, reference, title of the asset and where to go.
-- ---------------------------------------------------------------------------
create table public.notice_reads (
  user_id uuid not null references public.profiles (id) on delete cascade,
  notice_key text not null check (char_length(notice_key) <= 120),
  read_at timestamptz not null default now(),
  primary key (user_id, notice_key)
);
alter table public.notice_reads enable row level security;
create policy notice_reads_own on public.notice_reads for select to authenticated
  using (user_id = (select auth.uid()) and (select private.is_staff()));
revoke all on public.notice_reads from anon, authenticated, service_role;
grant select on public.notice_reads to authenticated;

create view public.team_notices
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
    case when u.due_on < private.today() then 'follow_up_overdue' else 'follow_up_today' end,
    u.opportunity_id, u.opportunity_reference, u.action, u.due_on::timestamp at time zone 'America/Bogota',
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

create function public.mark_notices_read(p_keys text[]) returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_staff();
  v_count integer;
begin
  if cardinality(p_keys) > 500 then
    raise exception 'too many' using errcode = 'TLV01';
  end if;
  delete from public.notice_reads where user_id = v_uid and read_at < now() - interval '180 days';
  -- Only notices that exist: nobody stores arbitrary text here.
  insert into public.notice_reads (user_id, notice_key)
  select v_uid, t.key from public.team_notices t where t.key = any (p_keys)
  on conflict do nothing;
  get diagnostics v_count = row_count;
  return v_count;
end
$$;

-- ---------------------------------------------------------------------------
-- Commercial report. One function, so every screen uses the same definitions
-- (docs/architecture/commercial-pipeline.md §Métricas). Dates are Colombian, both included.
--   «period» figures count what happened between the dates; «now» figures ignore them.
--   Conversions follow a cohort: what was received (or opened) in the period, whatever happened later.
--   Amounts are lists by currency and are never added together.
-- ---------------------------------------------------------------------------
create function public.commercial_report(p_from date, p_to date, p_kind public.asset_kind default null) returns jsonb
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
    sp as (select * from s where closed_on between p_from and p_to),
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

-- What needs attention right now, for the first screen.
create function public.commercial_today() returns jsonb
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
    'published', (select count(*) from public.public_listings where availability <> 'sold'));
end
$$;

-- ---------------------------------------------------------------------------
-- Personal data (docs/architecture/security-and-privacy.md). Database administrators only: no API
-- role can run them, nothing runs them automatically, and no retention period is set (D-LEG-14).
-- ---------------------------------------------------------------------------
create function private.export_person(p_phone text) returns jsonb
language sql stable
set search_path = ''
as $$
  select jsonb_build_object(
    'phone', p_phone,
    'inquiries', (select coalesce(jsonb_agg(to_jsonb(l) - 'idempotency_key' || jsonb_build_object(
        'notes', (select coalesce(jsonb_agg(n.note order by n.id), '[]') from public.lead_notes n where n.lead_id = l.id))), '[]')
      from public.leads l where l.phone_e164 = p_phone),
    'seller_requests', (select coalesce(jsonb_agg(to_jsonb(r) - 'idempotency_key'), '[]') from public.seller_requests r where r.phone_e164 = p_phone),
    'opportunities', (select coalesce(jsonb_agg(to_jsonb(o) || jsonb_build_object(
        'activity', (select coalesce(jsonb_agg(jsonb_build_object('at', a.occurred_at, 'kind', a.kind, 'detail', a.detail, 'body', a.body) order by a.id), '[]')
          from public.opportunity_activities a where a.opportunity_id = o.id),
        'offers', (select coalesce(jsonb_agg(jsonb_build_object('on', f.offered_on, 'amount', f.amount, 'currency', f.currency, 'note', f.note) order by f.created_at), '[]')
          from public.offers f where f.opportunity_id = o.id),
        'sales', (select coalesce(jsonb_agg(jsonb_build_object('reference', s.reference_code, 'on', s.closed_on, 'price', s.final_price, 'currency', s.currency, 'status', s.status)), '[]')
          from public.sales s where s.opportunity_id = o.id))), '[]')
      from public.opportunities o where o.buyer_phone_e164 = p_phone))
$$;

-- Removes who the person was and every free text about them; keeps states, dates and amounts, so the
-- figures of the business do not change. Irreversible. Refused while something is still open.
create function private.anonymize_person(p_phone text, p_reason text) returns integer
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
  update public.commissions set note = null
    where sale_id in (select id from public.sales where opportunity_id = any (v_ids));
  update public.sales set notes = null,
    annulment_reason = case when annulment_reason is not null then '[eliminado]' end where opportunity_id = any (v_ids);
  update public.opportunities set buyer_name = '[eliminado]', buyer_phone_e164 = '+10000000000', lost_note = null,
    contact_basis = case when contact_basis is not null then '[eliminado]' end where id = any (v_ids);
  get diagnostics v_count = row_count; v_total := v_total + v_count;
  perform set_config('tlv.allow_purge', '', true);
  -- The trail says that it happened, not to whom.
  perform private.write_audit('person.anonymized', 'person', gen_random_uuid(), null, null, v_total::text);
  return v_total;
end
$$;

revoke all on function
  public.mark_notices_read(text[]), public.commercial_report(date, date, public.asset_kind), public.commercial_today(),
  private.export_person(text), private.anonymize_person(text, text)
from public, anon, authenticated, service_role;
grant execute on function
  public.mark_notices_read(text[]), public.commercial_report(date, date, public.asset_kind), public.commercial_today()
to authenticated;
