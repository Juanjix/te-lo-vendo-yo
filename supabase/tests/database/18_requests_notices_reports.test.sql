-- RFC-006: requests for help to sell, notices, report and personal data tools.
begin;
select plan(48);

create temp table g (k text primary key, v uuid);
grant all on g to authenticated, anon;
create function pg_temp.g(p text) returns uuid language sql as $$ select v from g where k = p $$;
create function pg_temp.help(p_key uuid, p_phone text default '+573000000001', p_what text default 'Retroexcavadora 2015', p_consent text default 'asesoria-1',
  p_client text default null) returns text language sql as $$
  select public.submit_seller_request(p_key, 'machinery', p_what, 'Persona Sintética', p_phone, 'Medellín', p_consent, p_client) $$;

-- ------------------------------------------------ requests
select tests.authenticate_as_anon();
select matches(pg_temp.help('dddddddd-0000-4000-8000-000000000001'), '^ASE-[0-9]{5,}$', 'a visitor asks for help and gets a receipt');
select is(pg_temp.help('dddddddd-0000-4000-8000-000000000001'), pg_temp.help('dddddddd-0000-4000-8000-000000000001'), 'the same request gives the same receipt');
select is(pg_temp.help(gen_random_uuid()), pg_temp.help('dddddddd-0000-4000-8000-000000000001'), 'the same words the same day are one request');
select throws_ok($$ select pg_temp.help('dddddddd-0000-4000-8000-000000000001', '+573000000002', 'Otra cosa') $$, 'TLV01', null, 'somebody else''s key reveals nothing');
select throws_ok($$ select pg_temp.help(gen_random_uuid(), '3000000001') $$, '23514', null, 'the phone format is enforced');
select throws_ok($$ select pg_temp.help(gen_random_uuid(), '+573000000003', '') $$, '23514', null, 'and something to sell');
select throws_ok($$ select pg_temp.help(gen_random_uuid(), '+573000000003', 'Camión', '') $$, 'TLV03', null, 'and the authorization');
select throws_ok($$ select pg_temp.help(gen_random_uuid(), '+57300000100' || i, 'Camión ' || i, 'asesoria-1', '203.0.113.9') from generate_series(1, 5) i $$, 'TLV07', null, 'one address cannot send without limit');
select throws_ok($$ select * from public.seller_requests $$, '42501', null, 'visitors cannot read them');
select throws_ok($$ select public.update_seller_request(gen_random_uuid(), 'contacted', null) $$, '42501', null, 'nor change them');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000b1');
select is((select count(*)::int from public.seller_requests), 0, 'nor can owners read them');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
insert into g select 'help', id from public.seller_requests;
select is((select count(*)::int from g), 1, 'the team sees one request');
select is((select count(*)::int from public.leads where phone_e164 = '+573000000001'), 0, 'it is not a buyer inquiry');
select public.update_seller_request(pg_temp.g('help'), 'contacted', 'Visita el jueves');
select results_eq($$ select status::text, team_note, contacted_at is not null from public.seller_requests $$, $$ values ('contacted', 'Visita el jueves', true) $$, 'contacted with a note');
select throws_ok($$ select public.update_seller_request(pg_temp.g('help'), 'new', null) $$, 'TLV02', null, 'contacted → new is not allowed');
select tests.clear_authentication();
select private.set_feature('seller_requests', false, 'prueba sintética');
select tests.authenticate_as_anon();
select throws_ok($$ select pg_temp.help(gen_random_uuid(), '+573000000004', 'Volqueta') $$, 'TLV08', null, 'closed switch: nothing is stored');

-- ------------------------------------------------ notices
select public.submit_listing_inquiry('tlv-0001', gen_random_uuid(), 'offer', 'Compradora Uno', '+573000000021', 'Dato privado', 'consulta-1');
select public.submit_listing_inquiry('tlv-0001', gen_random_uuid(), 'offer', 'Compradora Dos', '+573000000022', '', 'consulta-1');
select throws_ok($$ select * from public.team_notices $$, '42501', null, 'visitors have no notices');
select throws_ok($$ select public.mark_notices_read('{x}') $$, '42501', null, 'nor mark them');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000b2');
select is((select count(*)::int from public.team_notices), 0, 'an owner with a version in review gets none');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
select is((select count(*)::int from public.team_notices where kind = 'lead_received'), 2, 'one notice per new inquiry');
select is((select count(*)::int from public.team_notices where kind = 'listing_submitted'), 1, 'and per version sent by an owner');
select ok(not exists (select 1 from public.team_notices t where to_jsonb(t)::text ~ 'Compradora|300000002|Dato privado'), 'without personal data');
select is(public.mark_notices_read((select array_agg(key) from public.team_notices where kind = 'lead_received') || '{inventada}'::text[]), 2, 'only real notices can be marked');
select is((select count(*)::int from public.team_notices where kind = 'lead_received' and unread), 0, 'read for this person');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a2');
select is((select count(*)::int from public.team_notices where kind = 'lead_received' and unread), 2, 'still unread for another');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
insert into g select 'o' || right(phone_e164, 1), public.open_opportunity(id) from public.leads;
select is((select count(*)::int from public.team_notices where kind = 'lead_received'), 0, 'the notice goes away once somebody takes the inquiry');
select public.record_activity(pg_temp.g('o1'), 'call', 'Habla rápido', true);
insert into g select 'f', public.schedule_follow_up(pg_temp.g('o1'), 'call', 'Llamar de nuevo', private.today());
select is((select kind from public.team_notices where target_id = pg_temp.g('o1')), 'follow_up_today', 'a follow-up for today');
select tests.clear_authentication();
update public.follow_ups set due_on = private.today() - 2 where id = pg_temp.g('f');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
select results_eq($$ select kind, urgent, unread from public.team_notices where target_id = pg_temp.g('o1') $$, $$ values ('follow_up_overdue', true, true) $$, 'overdue is a new, urgent notice');
insert into g select 'r', public.reserve_asset(pg_temp.g('o1'), null, private.today() + 2);
select is((select count(*)::int from public.team_notices where kind = 'reservation_expiring'), 1, 'a reservation about to expire');

-- ------------------------------------------------ report
insert into g select 'sale', public.confirm_sale(pg_temp.g('o1'), 90000.5, 'USD', private.today(), null, false, gen_random_uuid());
select public.set_sale_attribution(pg_temp.g('sale'), 'tlv', 'Consulta original del sitio');
insert into g select 'c', public.record_commission(pg_temp.g('sale'), 'estimated', 'fixed', null, null, 5000000, 'COP', 'Charla', 'Importe fijo');
create temp table rep as select public.commercial_report(private.today(), private.today()) as j;
select is((select j -> 'commissions' from rep), '{"agreed": [], "collected": [], "confirmed": [], "pending_now": []}'::jsonb, 'an estimate is not counted as anything');
select public.record_commission(pg_temp.g('sale'), 'agreed', 'fixed', null, null, 5000000, 'COP', 'Acuerdo', 'Importe fijo');
update g set v = (select commission_id from public.sale_ledger) where k = 'c';
select public.confirm_commission(pg_temp.g('c'));
select public.record_commission_payment(pg_temp.g('c'), 2000000, private.today(), 'Efectivo', gen_random_uuid());
truncate rep; insert into rep select public.commercial_report(private.today(), private.today());
select is((select j #> '{sales,by_currency}' from rep), '[{"count": 1, "amount": 90000.50, "currency": "USD"}]'::jsonb, 'sales in their currency');
select is((select j #> '{commissions,pending_now}' from rep), '[{"count": 1, "amount": 3000000.00, "currency": "COP"}]'::jsonb, 'pending = confirmed − collected, in another currency');
select is((select j #> '{commissions,collected}' from rep), '[{"amount": 2000000.00, "currency": "COP"}]'::jsonb, 'collected apart');
select is((select j -> 'inquiries' ->> 'total' || '/' || (j -> 'inquiries' ->> 'with_opportunity') || '/' || (j -> 'opportunities' ->> 'opened_won') from rep), '2/2/1', 'conversions of the period');
select is((select j #> '{opportunities,lost_reasons}' from rep), '[{"count": 1, "reason": "asset_sold"}]'::jsonb, 'why the others were lost');
select is(public.commercial_report(private.today(), private.today(), 'vehicle') #>> '{sales,total}', '0', 'by type of asset');
select is(public.commercial_report(private.today() - 30, private.today() - 1) #>> '{inquiries,total}', '0', 'and only within the dates');
select throws_ok($$ select public.commercial_report(private.today(), private.today() - 1) $$, 'TLV01', null, 'the period has to make sense');
select is((select count(*)::int from public.team_notices where kind in ('sale_registered', 'commission_pending')), 2, 'notices for the sale and what is left to collect');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000b1');
select throws_ok($$ select public.commercial_report(current_date, current_date) $$, '42501', null, 'owners get no report');
select throws_ok($$ select public.commercial_today() $$, '42501', null, 'nor today''s summary');

-- ------------------------------------------------ personal data
select ok(not has_function_privilege(r, 'private.export_person(text)', 'EXECUTE') and not has_function_privilege(r, 'private.anonymize_person(text, text)', 'EXECUTE'),
  r || ' cannot export nor erase people') from unnest(array['anon', 'authenticated', 'service_role']) r;
select tests.clear_authentication();
select is(jsonb_array_length(private.export_person('+573000000021') -> 'opportunities'), 1, 'what is stored about a person can be handed over');
select private.anonymize_person('+573000000021', 'Pedido sintético');
select ok(not exists (select 1 from public.leads where to_jsonb(leads)::text ~ 'Compradora Uno|Dato privado')
  and not exists (select 1 from public.opportunities where buyer_name = 'Compradora Uno')
  and not exists (select 1 from public.opportunity_activities where body = 'Habla rápido'), 'names, messages and notes are gone');
select is((select final_price from public.sales), 90000.50::numeric(14,2), 'the figures of the business stay');
select throws_ok($$ delete from public.opportunity_activities $$, '42501', null, 'and the history is locked again');

select * from finish();
rollback;
