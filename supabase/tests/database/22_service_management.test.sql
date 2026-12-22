-- The professional service (RFC-006.1 · 2): catalog, proposals, orders per machine, payments, validity,
-- renewals and income. Scenarios A–F of the RFC that a single connection can check.
begin;
select no_plan();

create temp table g (k text primary key, v uuid default gen_random_uuid());
grant all on g to authenticated, anon;
create function pg_temp.g(p text) returns uuid language sql as $$ select v from g where k = p $$;
insert into g (k) values ('k-prop'), ('k-accept'), ('k-pay1'), ('k-pay2'), ('k-rev');
create function pg_temp.client(p_phone text) returns uuid language plpgsql as $$
declare v uuid;
begin
  v := public.create_prospect('person', 'Propietario Sintético ' || right(p_phone, 3), p_phone, 'facebook_marketplace',
    'Respondió el aviso y pidió la llamada', gen_random_uuid());
  perform public.record_prospect_activity(v, 'call', 'Hablamos', true);
  return v;
end $$;
create function pg_temp.machines(n integer) returns jsonb language sql as $$
  select jsonb_agg(jsonb_build_object('description', 'Máquina sintética ' || i)) from generate_series(1, n) i $$;
create function pg_temp.proposal(p_client uuid, n integer, p_key uuid default gen_random_uuid()) returns uuid language sql as $$
  select public.create_proposal(p_client, n, true, null, null, 0, null, 0, null,
    'Producción audiovisual, promoción, captación y calificación de compradores, negociación y acompañamiento.', null,
    pg_temp.machines(n), p_key) $$;
create function pg_temp.contract(p_proposal uuid) returns uuid language plpgsql as $$
begin
  perform public.send_proposal(p_proposal);
  return public.accept_proposal(p_proposal, private.today(), gen_random_uuid());
end $$;

-- ------------------------------------------------ D · who gets in
select tests.authenticate_as_anon();
select throws_ok($$ select public.create_proposal(gen_random_uuid(), 1, true, null, null, 0, null, 0, null, 'Alcance de prueba', null, '[]', gen_random_uuid()) $$,
  '42501', null, 'visitors create no proposal');
select throws_ok($$ select count(*) from public.service_orders $$, '42501', null, 'nor read orders');
select throws_ok($$ select count(*) from public.service_payments $$, '42501', null, 'nor payments');
select throws_ok($$ select public.acquisition_report(current_date, current_date) $$, '42501', null, 'nor the report');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000b1');
select is((select count(*)::int from public.service_packages), 0, 'owners see no prices of the team');
select throws_ok($$ select public.record_service_payment(gen_random_uuid(), 1, current_date, 'Efectivo', null, null, gen_random_uuid()) $$,
  '42501', null, 'nor record payments');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1', '{"aal": "aal1"}');
select throws_ok($$ select public.accept_proposal(gen_random_uuid(), current_date, gen_random_uuid()) $$, '42501', null, 'staff needs the second factor');

select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
select throws_ok($$ update public.service_packages set price = 1 $$, '42501', null, 'staff does not change prices');
select throws_ok($$ select private.set_service_package(1, 1, 180, current_date, 'x') $$, '42501', null, 'not even through the function of the DBA');
select throws_ok($$ insert into public.service_payments (order_id, amount, currency, paid_on, method, idempotency_key) values (gen_random_uuid(), 1, 'COP', current_date, 'x', gen_random_uuid()) $$,
  '42501', null, 'nor writes payments directly');

-- ------------------------------------------------ catalog
select results_eq($$ select machine_count::int, price from public.service_packages where active order by machine_count $$,
  $$ values (1, 1000000::numeric), (2, 1800000::numeric), (3, 2500000::numeric), (5, 4000000::numeric) $$, 'the confirmed packages');
select is((select count(*)::int from public.service_packages where machine_count = 4), 0, 'no invented price for 4 machines');

-- ------------------------------------------------ A · one machine
insert into g select 'a', pg_temp.client('+573000000201');
select throws_ok($$ select public.send_proposal(public.create_proposal(public.create_prospect('person', 'Sin Hablar', '+573000000299', 'tiktok', 'Escribió por TikTok', gen_random_uuid()),
  1, true, null, null, 0, null, 0, null, 'Alcance suficiente para la prueba', null, pg_temp.machines(1), gen_random_uuid())) $$,
  'TLV09', null, 'a proposal is sent to somebody the team talked to');
insert into g select 'pa', pg_temp.proposal(pg_temp.g('a'), 1, pg_temp.g('k-prop'));
select is(pg_temp.proposal(pg_temp.g('a'), 1, pg_temp.g('k-prop')), pg_temp.g('pa'), 'a repeated proposal is one');
select is((select row(base_price, final_price, currency, duration_days)::text from public.service_proposals where id = pg_temp.g('pa')),
  row(1000000, 1000000, 'COP', 180)::text, 'COP 1.000.000 for 180 days');
select throws_ok($$ select public.accept_proposal(pg_temp.g('pa'), private.today(), gen_random_uuid()) $$, 'TLV09', null, 'a draft is not accepted');
select public.send_proposal(pg_temp.g('pa'));
select is((select stage::text from public.owner_prospects where id = pg_temp.g('a')), 'proposal_sent', 'sending it moves the prospect');
select throws_ok($$ select public.update_proposal(pg_temp.g('pa'), 1, true, null, null, -100000, 'Descuento', 0, null, 'Alcance suficiente para la prueba', null, pg_temp.machines(1)) $$,
  'TLV09', null, 'a sent proposal is not edited in place');
select throws_ok($$ select public.accept_proposal(pg_temp.g('pa'), private.today() + 1, gen_random_uuid()) $$, 'TLV03', null, 'not contracted in the future');
insert into g select 'oa', public.accept_proposal(pg_temp.g('pa'), private.today(), pg_temp.g('k-accept'));
select is(public.accept_proposal(pg_temp.g('pa'), private.today(), pg_temp.g('k-accept')), pg_temp.g('oa'), 'accepting twice with the same key is one order');
select is(public.accept_proposal(pg_temp.g('pa'), private.today(), gen_random_uuid()), pg_temp.g('oa'), 'and with another key too');
select is((select count(*)::int from public.service_orders where proposal_id = pg_temp.g('pa')), 1, 'one order');
select is((select row(o.amount, o.machine_count, o.terms ->> 'final_price', p.stage)::text from public.service_orders o join public.owner_prospects p on p.id = o.prospect_id where o.id = pg_temp.g('oa')),
  row(1000000, 1, '1000000', 'contracted')::text, 'the order keeps the agreed terms and the owner is a client');
insert into g select 'ia', id from public.service_order_items where order_id = pg_temp.g('oa');
select is((select row(payment_status, collected, balance, ready_for_planning)::text from public.service_order_board where id = pg_temp.g('oa')),
  row('unpaid', 0, 1000000, false)::text, 'contracting is not collecting');
select throws_ok($$ select public.start_service_item(pg_temp.g('ia'), private.today()) $$, 'TLV09', null, 'no service without the advance payment');

-- ------------------------------------------------ E · payments
create function pg_temp.pay(p_amount numeric, p_key uuid, p_reference text default null) returns uuid language sql as $$
  select public.record_service_payment(pg_temp.g('oa'), p_amount, private.today(), 'Transferencia', p_reference, null, p_key) $$;
select throws_ok($$ select pg_temp.pay(-5, gen_random_uuid()) $$, 'TLV03', null, 'no negative amounts');
select throws_ok($$ select pg_temp.pay(10.5, gen_random_uuid()) $$, 'TLV03', null, 'whole pesos');
select throws_ok($$ select public.record_service_payment(pg_temp.g('oa'), 1000, private.today() + 1, 'Transferencia', null, null, gen_random_uuid()) $$,
  'TLV03', null, 'not in the future');
insert into g select 'pay1', pg_temp.pay(400000, pg_temp.g('k-pay1'), 'TRF-1');
select is(pg_temp.pay(400000, pg_temp.g('k-pay1'), 'TRF-1'), pg_temp.g('pay1'), 'a double tap is one payment');
select throws_ok($$ select pg_temp.pay(500000, pg_temp.g('k-pay1'), 'TRF-1') $$, 'TLV09', null, 'the same key with another amount is refused');
select throws_ok($$ select pg_temp.pay(400000, gen_random_uuid(), 'TRF-1') $$, 'TLV09', null, 'the same receipt twice is refused');
select is((select payment_status from public.service_order_board where id = pg_temp.g('oa')), 'partial', 'a partial payment');
select throws_ok($$ select public.start_service_item(pg_temp.g('ia'), private.today()) $$, 'TLV09', null, 'does not enable the service');
select throws_ok($$ select pg_temp.pay(600001, gen_random_uuid()) $$, 'TLV09', null, 'no overpayment');
select throws_ok($$ select public.reverse_service_payment(pg_temp.g('pay1'), 'x', gen_random_uuid()) $$, 'TLV03', null, 'a reversal needs a reason');
insert into g select 'rev', public.reverse_service_payment(pg_temp.g('pay1'), 'Se cargó en la orden equivocada', pg_temp.g('k-rev'));
select is(public.reverse_service_payment(pg_temp.g('pay1'), 'Se cargó en la orden equivocada', pg_temp.g('k-rev')), pg_temp.g('rev'), 'a repeated reversal is one');
select throws_ok($$ select public.reverse_service_payment(pg_temp.g('pay1'), 'Otra vez la misma', gen_random_uuid()) $$, 'TLV09', null, 'and it is reversed once');
select is((select collected from public.service_order_board where id = pg_temp.g('oa')), 0::numeric, 'the reversal is an opposite entry');
select is((select count(*)::int from public.service_payments where order_id = pg_temp.g('oa')), 2, 'nothing is erased');
select throws_ok($$ delete from public.service_payments $$, '42501', null, 'nor deleted');
select lives_ok($$ select pg_temp.pay(1000000, pg_temp.g('k-pay2'), 'TRF-1') $$, 'the corrected payment, even with the receipt of the reversed one');
select is((select row(payment_status, balance, ready_for_planning)::text from public.service_order_board where id = pg_temp.g('oa')),
  row('paid', 0, true)::text, 'paid: ready to plan production');
select is(public.operation_result(pg_temp.g('k-pay2')), (select id::text from public.service_payments where idempotency_key = pg_temp.g('k-pay2')),
  'after a lost answer, its key tells what happened');
select is(public.operation_result(gen_random_uuid()), null, 'an unknown key: it did not happen');

-- ------------------------------------------------ G · start and 180 days
select throws_ok($$ select public.start_service_item(pg_temp.g('ia'), private.today() - 1) $$, 'TLV03', null, 'not before the contract');
select public.start_service_item(pg_temp.g('ia'), private.today());
select is((select row(status, expires_on - starts_on, days_left, validity)::text from public.service_item_board where id = pg_temp.g('ia')),
  row('active', 180, 180, 'in_force')::text, 'the start is written; 180 days from it');
select throws_ok($$ select public.start_service_item(pg_temp.g('ia'), private.today() + 1) $$, 'TLV03', null, 'correcting the start needs a reason');
select lives_ok($$ select public.start_service_item(pg_temp.g('ia'), private.today() + 1, 'Se acordó empezar mañana') $$, 'and with it, it is corrected');
select is((select validity from public.service_order_board o, public.service_item_board i where i.id = pg_temp.g('ia') and o.id = i.order_id limit 1), 'in_force',
  'the board reads the same');

-- ------------------------------------------------ B · a package of five
insert into g select 'b', pg_temp.client('+573000000202');
select throws_ok($$ select pg_temp.proposal(pg_temp.g('b'), 4) $$, 'TLV09', null, 'four machines have no package');
select throws_ok($$ select public.create_proposal(pg_temp.g('b'), 4, false, 3300000, '', 0, null, 0, null, 'Alcance suficiente para la prueba', null, pg_temp.machines(4), gen_random_uuid()) $$,
  'TLV03', null, 'a custom price needs its reason');
select lives_ok($$ select public.create_proposal(pg_temp.g('b'), 4, false, 3300000, 'Presupuesto a medida para cuatro máquinas', 0, null, 150000, 'Traslado fuera de la zona habitual', 'Alcance suficiente para la prueba', null, pg_temp.machines(4), gen_random_uuid()) $$,
  'with it, a custom proposal and an extra cost written by hand');
insert into g select 'pb', pg_temp.proposal(pg_temp.g('b'), 5);
select is((select final_price from public.service_proposals where id = pg_temp.g('pb')), 4000000::numeric, 'five machines: COP 4.000.000');
insert into g select 'ob', pg_temp.contract(pg_temp.g('pb'));
select results_eq($$ select count(*)::int, sum(allocated_amount) from public.service_order_items where order_id = pg_temp.g('ob') $$,
  $$ values (5, 4000000::numeric) $$, 'five machines whose shares add up to the price');
select public.record_service_payment(pg_temp.g('ob'), 4000000, private.today(), 'Transferencia', null, null, gen_random_uuid());
select public.start_service_item(id, private.today()) from public.service_order_items where order_id = pg_temp.g('ob');
insert into g select 'b1', id from public.service_order_items where order_id = pg_temp.g('ob') and position = 1;
insert into g select 'b2', id from public.service_order_items where order_id = pg_temp.g('ob') and position = 2;
insert into g select 'b3', id from public.service_order_items where order_id = pg_temp.g('ob') and position = 3;
select public.set_service_item(pg_temp.g('b1'), 'Excavadora sintética', '10000000-0000-4000-8000-000000000001');
select public.set_service_item(pg_temp.g('b2'), 'Retroexcavadora sintética', '10000000-0000-4000-8000-000000000003');
select throws_ok($$ select public.set_service_item(pg_temp.g('b3'), 'Otra', '10000000-0000-4000-8000-000000000001') $$, 'TLV09', null,
  'one live service per asset');

-- Remainders: 2.500.000 among three, in whole pesos and without losing one.
insert into g select 'c', pg_temp.client('+573000000203');
insert into g select 'oc', pg_temp.contract(pg_temp.proposal(pg_temp.g('c'), 3));
select is((select array_agg(allocated_amount order by position)::text from public.service_order_items where order_id = pg_temp.g('oc')),
  '{833334,833333,833333}', 'the largest remainder goes to the first machines');

-- ------------------------------------------------ F · sales of RFC-006 close one machine each
select tests.authenticate_as_anon();
select public.submit_listing_inquiry('tlv-0001', gen_random_uuid(), 'offer', 'Compradora Sintética', '+573000000210', '', 'consulta-1');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
insert into g select 'opp', public.open_opportunity(id) from public.leads where phone_e164 = '+573000000210';
select public.record_activity(pg_temp.g('opp'), 'call', null, true);
insert into g select 'sale', public.confirm_sale(pg_temp.g('opp'), 300000000, 'COP', private.today(), null, false, gen_random_uuid());
select throws_ok($$ select public.end_service_item(pg_temp.g('b1'), 'sold_tlv', pg_temp.g('sale'), null) $$, 'TLV09', null, 'a sale still to attribute closes nothing');
select is((select pending_sale_id from public.service_item_board where id = pg_temp.g('b1')), pg_temp.g('sale'), 'but the board shows it is waiting');
select public.set_sale_attribution(pg_temp.g('sale'), 'tlv', 'Escribió desde la publicación');
select throws_ok($$ select public.end_service_item(pg_temp.g('b1'), 'sold_owner', pg_temp.g('sale'), null) $$, 'TLV09', null, 'the reason follows the attribution');
select throws_ok($$ select public.end_service_item(pg_temp.g('b3'), 'sold_tlv', pg_temp.g('sale'), null) $$, 'TLV09', null, 'and the sale of another asset is refused');
select public.end_service_item(pg_temp.g('b1'), 'sold_tlv', pg_temp.g('sale'), null);
select is((select array_agg(status order by position)::text from public.service_order_items where order_id = pg_temp.g('ob')),
  '{ended,active,active,active,active}', 'one machine sold, the other four continue');
select is((select status::text from public.service_orders where id = pg_temp.g('ob')), 'active', 'and so does the order');
insert into g select 'own', public.record_owner_sale('10000000-0000-4000-8000-000000000003', 200000000, 'COP', private.today(), 'Lo vendió a un conocido', gen_random_uuid());
select public.end_service_item(pg_temp.g('b2'), 'sold_owner', pg_temp.g('own'), null);
select is((select count(*)::int from public.commissions where sale_id = pg_temp.g('own')), 0, 'the owner''s own buyer: no commission');
select is((select count(*)::int from public.sales where asset_id in ('10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003')), 2,
  'and no sale was created twice');

-- ------------------------------------------------ C · validity (the dates are moved by hand: a test cannot wait 180 days)
select tests.clear_authentication();
update public.service_order_items set starts_on = private.today() - 179 where id = pg_temp.g('b3');
select is((select row(days_left, validity)::text from public.service_item_board where id = pg_temp.g('b3')), row(1, 'expiring')::text,
  'the last day: still in force, about to expire');
select is((select kind from public.team_notices where key like 'service:' || pg_temp.g('b3') || ':%'), null::text, 'notices are for the team only');
update public.service_order_items set starts_on = private.today() - 170 where id = pg_temp.g('b3');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
select is((select kind from public.team_notices where key like 'service:' || pg_temp.g('b3') || ':%'), 'service_expiring', 'ten days before: a notice');
select throws_ok($$ select public.end_service_item(pg_temp.g('b3'), 'expired', null, null) $$, 'TLV09', null, 'it cannot be closed as expired yet');
select tests.clear_authentication();
update public.service_order_items set starts_on = private.today() - 180 where id = pg_temp.g('b3');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
select is((select row(days_left, validity)::text from public.service_item_board where id = pg_temp.g('b3')), row(0, 'expired')::text,
  'on expires_on it is no longer presented as in force');
select is((select kind from public.team_notices where key like 'service:' || pg_temp.g('b3') || ':%'), 'service_expired', 'and the notice says so');
select public.end_service_item(pg_temp.g('b3'), 'expired', null, 'Venció sin venta');
select is((select row(status, ended_on = expires_on)::text from public.service_order_items where id = pg_temp.g('b3')), row('ended', true)::text,
  'closed by a person, on its date');
select is((select collected from public.service_order_board where id = pg_temp.g('ob')), 4000000::numeric, 'nothing is refunded by itself');

-- Renewal: a new proposal linked to the machine, never automatic.
select throws_ok($$ select public.create_renewal_proposal(pg_temp.g('b1'), gen_random_uuid()) $$, 'TLV09', null, 'a sold machine is not renewed');
insert into g select 'ren', public.create_renewal_proposal(pg_temp.g('b3'), gen_random_uuid());
select is((select row(r.status, r.machine_count, m.renews_item_id)::text from public.service_proposals r join public.service_proposal_machines m on m.proposal_id = r.id where r.id = pg_temp.g('ren')),
  row('draft', 1, pg_temp.g('b3'))::text, 'a draft proposal for that machine');
select throws_ok($$ select public.create_renewal_proposal(pg_temp.g('b3'), gen_random_uuid()) $$, 'TLV09', null, 'only one renewal at a time');
insert into g select 'oren', pg_temp.contract(pg_temp.g('ren'));
select is((select renews_item_id from public.service_order_items where order_id = pg_temp.g('oren')), pg_temp.g('b3'), 'the new service continues the old one');

-- ------------------------------------------------ prices change; contracts do not
select tests.clear_authentication();
select private.set_service_package(1, 1200000, 180, private.today(), 'Prueba sintética de cambio de precio');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
select is((select amount from public.service_orders where id = pg_temp.g('oa')), 1000000::numeric, 'the order keeps its price');
select is((select final_price from public.service_proposals where id = pg_temp.g('pa')), 1000000::numeric, 'and so does its proposal');
insert into g select 'd', pg_temp.client('+573000000204');
insert into g select 'pnew', pg_temp.proposal(pg_temp.g('d'), 1);
select is((select final_price from public.service_proposals where id = pg_temp.g('pnew')), 1200000::numeric, 'new proposals use the new price');

-- ------------------------------------------------ revising and closing proposals
insert into g select 'pd', pg_temp.proposal(pg_temp.g('d'), 2);
select public.send_proposal(pg_temp.g('pd'));
insert into g select 'pd2', public.revise_proposal(pg_temp.g('pd'), gen_random_uuid());
select is((select row(o.status, n.status, n.replaces_id = o.id)::text from public.service_proposals o, public.service_proposals n where o.id = pg_temp.g('pd') and n.id = pg_temp.g('pd2')),
  row('cancelled', 'draft', true)::text, 'a revision replaces it and keeps the history');
select public.send_proposal(pg_temp.g('pd2'));
select public.close_proposal(pg_temp.g('pd2'), 'rejected', 'Le pareció caro');
select is((select stage::text from public.owner_prospects where id = pg_temp.g('d')), 'interested', 'without proposals on the table, back to interested');
select throws_ok($$ select public.close_proposal(pg_temp.g('pd2'), 'accepted', null) $$, 'TLV09', null, 'accepting is its own operation');

-- ------------------------------------------------ income: per order, never per machine, never the machines
select is((public.acquisition_report(private.today(), private.today()) -> 'income' ->> 'contracted')::numeric, 1000000 + 4000000 + 2500000 + 1000000::numeric,
  'contracted: the orders, once each');
select is((public.acquisition_report(private.today(), private.today()) -> 'income' ->> 'collected')::numeric, 1000000 + 4000000::numeric,
  'collected: net of the reversal');
select is((public.acquisition_report(private.today(), private.today()) -> 'services' ->> 'machines')::int, 1 + 5 + 3 + 1, 'machines contracted');
select is((public.acquisition_report(private.today(), private.today()) -> 'target' ->> 'monthly_machines')::int, 40, 'the target is a goal, stored apart');
select ok((public.acquisition_report(private.today(), private.today()) -> 'income' ->> 'contracted')::numeric < 300000000, 'the price of the sold machine is not income');

-- ------------------------------------------------ the switch and the key of somebody else
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a2');
select is(public.operation_result(pg_temp.g('k-pay2')), null, 'a key answers only to whoever sent it');
select tests.clear_authentication();
select private.set_feature('owner_acquisition', false, 'prueba sintética');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
select throws_ok($$ select public.record_service_payment(pg_temp.g('oc'), 1, private.today(), 'Efectivo', null, null, gen_random_uuid()) $$, 'TLV08', null,
  'a closed module records no payment');
select throws_ok($$ select pg_temp.proposal(pg_temp.g('d'), 1) $$, 'TLV08', null, 'nor proposals');
select tests.clear_authentication();
select is((select count(*)::int from public.audit_events where resource_type = 'service_order'), 4, 'every order is audited');
select is((select count(*)::int from public.service_events where kind = 'payment.reversed'), 1, 'and its history keeps the reversal');

select * from finish();
rollback;
