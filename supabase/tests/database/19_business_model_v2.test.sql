-- Business model v2: attribution, owner's own sales, standard 4% and buyer qualification.
begin;
select no_plan();

create temp table g (k text primary key, v uuid);
grant all on g to authenticated, anon;
create function pg_temp.g(p text) returns uuid language sql as $$ select v from g where k = p $$;
create function pg_temp.std(p_status text default 'agreed', p_bp integer default 400, p_note text default null) returns uuid language sql as $$
  select public.record_commission(pg_temp.g('sale'), p_status::public.commission_status, 'percentage', p_bp, null, null, 'COP',
    'Modelo comercial v2', p_note) $$;

select tests.authenticate_as_anon();
select public.submit_listing_inquiry('tlv-0001', gen_random_uuid(), 'offer', 'Compradora Sintética', '+573000000001', '', 'consulta-1');
select public.submit_listing_inquiry('tlv-0001', gen_random_uuid(), 'offer', 'Comprador Sintético', '+573000000002', '', 'consulta-1');
select throws_ok($$ select * from public.commission_terms $$, '42501', null, 'visitors do not read the terms');
select throws_ok($$ select * from public.sale_attributions $$, '42501', null, 'nor the attributions');
select throws_ok($$ select public.record_owner_sale('10000000-0000-4000-8000-000000000001', null, null, current_date, null, gen_random_uuid()) $$, '42501', null, 'nor record sales');

select tests.authenticate_as('00000000-0000-4000-8000-0000000000b1');
select is((select count(*)::int from public.commission_terms), 0, 'an owner does not read the terms');
select throws_ok($$ select public.record_owner_sale('10000000-0000-4000-8000-000000000001', null, null, current_date, null, gen_random_uuid()) $$, '42501', null, 'nor records their own sale here');
select throws_ok($$ select public.set_sale_attribution(gen_random_uuid(), 'owner', 'Era mi comprador') $$, '42501', null, 'nor decides the attribution');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1', '{"aal": "aal1"}');
select throws_ok($$ select public.set_sale_attribution(gen_random_uuid(), 'tlv', 'Sin segundo factor') $$, '42501', null, 'staff needs the second factor');

select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
insert into g select 'opp' || right(phone_e164, 1), public.open_opportunity(id) from public.leads;

-- ------------------------------------------------ qualification
select throws_ok($$ select public.qualify_buyer(pg_temp.g('opp1'), 'qualified', 'now', 'Obra propia', null, null) $$, 'TLV09', null, 'nobody is qualified before talking');
select public.record_activity(pg_temp.g('opp1'), 'call', null, true);
select throws_ok($$ select public.qualify_buyer(pg_temp.g('opp1'), 'qualified', 'now', '', -5, 'COP') $$, 'TLV03', null, 'an impossible budget is refused');
select public.qualify_buyer(pg_temp.g('opp1'), 'qualified', 'this_month', 'Para una obra propia', 350000000, 'COP');
select results_eq($$ select qualification::text, purchase_timeframe::text, budget_max from public.opportunity_board where id = pg_temp.g('opp1') $$,
  $$ values ('qualified', 'this_month', 350000000.00::numeric(14,2)) $$, 'what the buyer said is stored');
select is((select count(*)::int from public.opportunity_activities where opportunity_id = pg_temp.g('opp1') and kind = 'qualification'), 1, 'and the history says so');
select ok((select bool_and(coalesce(body, '') !~ '350') from public.opportunity_activities where kind = 'qualification'), 'without repeating the budget');

-- ------------------------------------------------ presentation: evidence, not contact
select public.record_activity(pg_temp.g('opp2'), 'presentation', 'Se la presentamos al propietario');
select is((select stage::text from public.opportunities where id = pg_temp.g('opp2')), 'new', 'presenting is not talking with the buyer');
select is((select detail from public.opportunity_activities where opportunity_id = pg_temp.g('opp2') and kind = 'presentation'), 'to_owner', 'it stays in the history');
select throws_ok($$ select public.record_activity(pg_temp.g('opp1'), 'qualification', 'x') $$, 'TLV01', null, 'nobody types a qualification by hand');

-- ------------------------------------------------ sale through the team
insert into g select 'sale', public.confirm_sale(pg_temp.g('opp1'), 333333333, 'COP', private.today(), null, false, gen_random_uuid());
select is((select attribution::text from public.sales where id = pg_temp.g('sale')), 'pending', 'attribution always starts pending');
select throws_ok($$ select public.record_activity(pg_temp.g('opp1'), 'presentation', 'Después de vender') $$, 'TLV09', null, 'evidence is not added after the sale');
select throws_ok($$ select pg_temp.std() $$, 'TLV09', null, 'no agreed commission while it is pending');
select lives_ok($$ select pg_temp.std('estimated') $$, 'an estimate is possible');
select throws_ok($$ select public.set_sale_attribution(pg_temp.g('sale'), 'tlv', 'Vino por el sitio') $$, 'TLV09', null, 'attribution does not move under a standing commission');
select public.void_commission(id, 'Prueba sintética') from public.commissions where status = 'estimated';
select throws_ok($$ select public.set_sale_attribution(pg_temp.g('sale'), 'tlv', ' ') $$, 'TLV03', null, 'the decision needs a reason');
select throws_ok($$ select public.set_sale_attribution(pg_temp.g('sale'), 'pending', 'Sin cambios') $$, 'TLV03', null, 'and has to change something');
select throws_ok($$ update public.sales set attribution = 'tlv' $$, '42501', null, 'no direct change');
select public.set_sale_attribution(pg_temp.g('sale'), 'owner', 'El propietario ya lo conocía');
select throws_ok($$ select pg_temp.std('estimated') $$, 'TLV09', null, 'the owner''s own buyer: commission zero');
select public.set_sale_attribution(pg_temp.g('sale'), 'tlv', 'La consulta del sitio es anterior');
select is((select count(*)::int from public.sale_attributions where sale_id = pg_temp.g('sale')), 2, 'every decision stays');
select is((select count(*)::int from public.audit_events where action = 'sale.attributed'), 2, 'and is audited');

-- ------------------------------------------------ 4% of the real price
select throws_ok($$ select pg_temp.std('agreed', 350) $$, 'TLV03', null, 'another rate needs an explanation');
select throws_ok($$ select public.record_commission(pg_temp.g('sale'), 'agreed', 'fixed', null, null, 5000000, 'COP', 'Acuerdo', null) $$, 'TLV03', null, 'so does a fixed amount');
insert into g select 'c', pg_temp.std();
select results_eq($$ select amount, base_amount, rate_bp, terms_id is not null from public.commissions where id = pg_temp.g('c') $$,
  $$ values (13333333.00::numeric(14,2), 333333333.00::numeric(14,2), 400, true) $$, '4% of the closing price, not of the published one');
select is((select base_amount <> 385000000 from public.commissions where id = pg_temp.g('c')), true, 'the asking price is not the base');
select tests.clear_authentication();
select private.set_commission_terms(500, private.today(), 'Condición sintética nueva');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
select is((select rate_bp from public.commissions where id = pg_temp.g('c')), 400, 'new terms do not touch what was agreed');
select throws_ok($$ select private.set_commission_terms(100, current_date, 'Desde la API') $$, '42501', null, 'and the team cannot change them from the app');
select public.void_commission(pg_temp.g('c'), 'Prueba sintética');
insert into g select 'c5', pg_temp.std('agreed', 500);
select is((select rate_bp from public.commissions where id = pg_temp.g('c5')), 500, 'from that date the new terms are the standard');
select public.void_commission(id, 'Prueba sintética') from public.commissions where status <> 'void';

-- ------------------------------------------------ the owner sells alone
select public.annul_sale(pg_temp.g('sale'), 'Se cayó el trato');
select throws_ok($$ select public.set_asset_availability('10000000-0000-4000-8000-000000000001', 'sold') $$, 'TLV09', null, 'an asset is not marked as sold without a record');
select throws_ok($$ select public.record_owner_sale('10000000-0000-4000-8000-000000000001', null, null, private.today() + 1, null, gen_random_uuid()) $$, 'TLV03', null, 'not in the future');
insert into g select 'own', public.record_owner_sale('10000000-0000-4000-8000-000000000001', null, null, private.today(), null, 'dddddddd-0000-4000-8000-000000000001');
select is(public.record_owner_sale('10000000-0000-4000-8000-000000000001', null, null, private.today(), null, 'dddddddd-0000-4000-8000-000000000001'), pg_temp.g('own'), 'repeating it is the same sale');
select is((select attribution::text from public.sales where id = pg_temp.g('own')), 'pending', 'the team had attended buyers: somebody has to review it');
select is((select count(*)::int from public.opportunities where asset_id = '10000000-0000-4000-8000-000000000001' and stage not in ('won', 'lost')), 0, 'the opportunities close');
select throws_ok($$ select public.set_sale_attribution(pg_temp.g('own'), 'tlv', 'Creemos que era nuestro') $$, 'TLV09', null, 'attributing it to the team needs its opportunity');
select throws_ok($$ select public.record_owner_sale('10000000-0000-4000-8000-000000000001', null, null, private.today(), null, gen_random_uuid()) $$, 'TLV09', null, 'one sale per asset');
select public.set_sale_attribution(pg_temp.g('own'), 'owner', 'Era un vecino del propietario');
select results_eq($$ select (r -> 'sales' ->> 'total')::int, (r -> 'sales' ->> 'by_owner')::int, r -> 'sales' -> 'by_currency'
  from public.commercial_report(private.today(), private.today()) r $$, $$ values (0, 1, '[]'::jsonb) $$, 'it is counted apart and adds no amount');
select lives_ok($$ select public.correct_sale(pg_temp.g('own'), 300000000, 'COP', private.today(), null, 'El propietario lo contó') $$, 'the price can be added later');
select throws_ok($$ select public.record_commission(pg_temp.g('own'), 'agreed', 'percentage', 500, null, null, 'COP', 'Acuerdo', null) $$, 'TLV09', null, 'still without commission');
select lives_ok($$ select public.annul_sale(pg_temp.g('own'), 'No se concretó') $$, 'and it can be annulled');
select is((select count(*)::int from public.sale_ledger), 2, 'both sales stay in the ledger');

-- Nobody attended anyone: it is the owner's from the start.
insert into g select 'own2', public.record_owner_sale('10000000-0000-4000-8000-000000000003', 200000000, 'COP', private.today(), 'Lo contó por teléfono', gen_random_uuid());
select is((select attribution::text from public.sales where id = pg_temp.g('own2')), 'owner', 'no attended buyers, no doubt');

-- ------------------------------------------------ privacy
select public.close_opportunity(id, 'price') from public.opportunities where stage not in ('won', 'lost');
select tests.clear_authentication();
select private.anonymize_person('+573000000001', 'Pedido sintético');
select is((select count(*)::int from public.opportunities where declared_intent is not null or budget_max is not null), 0, 'erasing a person erases what they declared');

select * from finish();
rollback;
