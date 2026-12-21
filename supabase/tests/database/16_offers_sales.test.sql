-- RFC-006: offers, reservations and sales. Two buyers, one asset.
begin;
select plan(58);

create temp table g (k text primary key, v uuid);
grant all on g to authenticated, anon;
create function pg_temp.g(p text) returns uuid language sql as $$ select v from g where k = p $$;
create function pg_temp.stage(p text) returns text language sql as $$ select stage::text from public.opportunities where id = pg_temp.g(p) $$;
create function pg_temp.availability() returns text language sql as $$
  select availability::text from public.assets where id = '10000000-0000-4000-8000-000000000001' $$;
create function pg_temp.sell(p text, p_key uuid default gen_random_uuid(), p_price numeric default 350000000, p_currency text default 'COP',
  p_on date default private.today()) returns uuid language sql as $$
  select public.confirm_sale(pg_temp.g(p), p_price, p_currency, p_on, null, false, p_key) $$;

select tests.authenticate_as_anon();
select public.submit_listing_inquiry('tlv-0001', gen_random_uuid(), 'offer', 'Compradora ' || i, '+57300000000' || i, '', 'consulta-1') from generate_series(1, 3) i;
select throws_ok($$ select public.record_offer(gen_random_uuid(), 'buyer', 1, 'COP', current_date, null, gen_random_uuid()) $$, '42501', null, 'visitors cannot record offers');
select throws_ok(format('select * from public.%I', t), '42501', null, 'visitors cannot read ' || t)
from unnest(array['offers', 'reservations', 'sales', 'sale_corrections', 'sale_ledger']) t;
select tests.authenticate_as('00000000-0000-4000-8000-0000000000b1');
select throws_ok($$ select public.confirm_sale(gen_random_uuid(), 1, 'COP', current_date, null, false, gen_random_uuid()) $$, '42501', null, 'nor can owners confirm sales');

select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
insert into g select 'o' || right(phone_e164, 1), public.open_opportunity(id) from public.leads;

-- ------------------------------------------------ offers
select throws_ok(format('select public.record_offer(pg_temp.g(''o1''), ''buyer'', %s, %L, private.today(), null, gen_random_uuid())', a, c), 'TLV03', null, 'refused amount: ' || a || ' ' || c)
from (values ('0', 'COP'), ('-5', 'COP'), ('1000.50', 'COP'), ('10.999', 'USD'), ('100', 'EUR'), ('100000000000', 'COP')) x(a, c);
select throws_ok($$ select public.record_offer(pg_temp.g('o1'), 'buyer', 100, 'USD', private.today() + 1, null, gen_random_uuid()) $$, 'TLV03', null, 'an offer is not dated in the future');
insert into g select 'f1', public.record_offer(pg_temp.g('o1'), 'buyer', 340000000, 'COP', private.today(), 'De contado', 'aaaaaaaa-0000-4000-8000-000000000001');
select is(public.record_offer(pg_temp.g('o1'), 'buyer', 340000000, 'COP', private.today(), 'De contado', 'aaaaaaaa-0000-4000-8000-000000000001'), pg_temp.g('f1'), 'the same request is one offer');
select is(pg_temp.stage('o1'), 'negotiating', 'an offer starts the negotiation');
insert into g select 'f2', public.record_offer(pg_temp.g('o1'), 'owner', 355000000, 'COP', private.today(), null, gen_random_uuid());
insert into g select 'f3', public.record_offer(pg_temp.g('o2'), 'buyer', 88000.55, 'USD', private.today(), null, gen_random_uuid());
select public.set_offer_status(pg_temp.g('f1'), 'under_review');
select throws_ok($$ select public.set_offer_status(pg_temp.g('f1'), 'received') $$, 'TLV02', null, 'an offer does not go back');
select public.set_offer_status(pg_temp.g('f1'), 'accepted');
select throws_ok($$ select public.set_offer_status(pg_temp.g('f2'), 'accepted') $$, 'TLV09', null, 'one accepted offer per opportunity');
select is((select count(*)::int from public.offers where opportunity_id = pg_temp.g('o1')), 2, 'offers and counter-offers stay');
select is(pg_temp.availability(), 'available', 'accepting an offer does not touch the asset');
select is((select count(*)::int from public.sales), 0, 'nor create a sale');

-- ------------------------------------------------ reservations
select throws_ok($$ select public.reserve_asset(pg_temp.g('o3')) $$, 'TLV09', null, 'nobody reserves for a person who was never contacted');
select throws_ok($$ select public.reserve_asset(pg_temp.g('o1'), pg_temp.g('f2')) $$, 'TLV09', null, 'only an accepted offer backs a reservation');
insert into g select 'r1', public.reserve_asset(pg_temp.g('o1'), pg_temp.g('f1'), private.today() + 5);
select is(pg_temp.availability() || '/' || pg_temp.stage('o1'), 'reserved/reserved', 'asset and opportunity change together');
select is(public.reserve_asset(pg_temp.g('o1')), pg_temp.g('r1'), 'repeating it returns the same reservation');
select throws_ok($$ select public.reserve_asset(pg_temp.g('o2')) $$, 'TLV09', null, 'no second reservation of the same asset');
select throws_ok($$ select pg_temp.sell('o2') $$, 'TLV09', null, 'nor a sale to somebody else while it is held');
select throws_ok($$ select public.set_asset_availability('10000000-0000-4000-8000-000000000001', 'available') $$, 'TLV09', null, 'the inventory panel cannot contradict it');
select throws_ok($$ select public.close_opportunity(pg_temp.g('o1'), 'price') $$, 'TLV09', null, 'nor can the opportunity be closed over it');
select throws_ok($$ select public.set_offer_status(pg_temp.g('f1'), 'withdrawn') $$, 'TLV09', null, 'nor its offer withdrawn');
select throws_ok($$ select public.end_reservation(pg_temp.g('r1'), '') $$, 'TLV03', null, 'ending it needs a reason');
select public.extend_reservation(pg_temp.g('r1'), private.today() + 9);
select is(public.end_reservation(pg_temp.g('r1'), 'No consiguió el crédito')::text, 'cancelled', 'ended before its date: cancelled');
select is(pg_temp.availability() || '/' || pg_temp.stage('o1'), 'available/negotiating', 'the asset is free and the negotiation goes on');
select throws_ok($$ select public.end_reservation(pg_temp.g('r1'), 'otra vez') $$, 'TLV09', null, 'only once');
insert into g select 'r2', public.reserve_asset(pg_temp.g('o2'), null, private.today());
select tests.clear_authentication();
update public.reservations set expires_on = private.today() - 1 where id = pg_temp.g('r2');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
select is(pg_temp.availability(), 'reserved', 'an expired date frees nothing on its own');
select is(public.end_reservation(pg_temp.g('r2'), 'Se venció')::text, 'expired', 'ended after its date: expired');

-- ------------------------------------------------ sale
select throws_ok($$ select pg_temp.sell('o3') $$, 'TLV09', null, 'no sale without a conversation');
select throws_ok($$ select pg_temp.sell('o1', gen_random_uuid(), 350000000, 'COP', private.today() + 1) $$, 'TLV03', null, 'nor in the future');
select throws_ok($$ select pg_temp.sell('o1', gen_random_uuid(), 350000000.5) $$, 'TLV03', null, 'nor with half a peso');
insert into g select 's1', pg_temp.sell('o1', 'bbbbbbbb-0000-4000-8000-000000000001');
select is(pg_temp.sell('o1', 'bbbbbbbb-0000-4000-8000-000000000001'), pg_temp.g('s1'), 'the same confirmation is one sale');
select is(pg_temp.availability() || '/' || pg_temp.stage('o1'), 'sold/won', 'asset sold, opportunity won');
select results_eq($$ select owner_id, final_price, currency, status::text from public.sales $$,
  $$ values ('00000000-0000-4000-8000-0000000000b1'::uuid, 350000000.00::numeric(14,2), 'COP'::text, 'confirmed'::text) $$, 'with owner, price and currency');
select results_eq($$ select stage::text, lost_reason::text from public.opportunities where id = pg_temp.g('o2') $$, $$ values ('lost', 'asset_sold') $$, 'the other buyer closes as «asset sold»');
select is((select count(*)::int from public.offers where opportunity_id = pg_temp.g('o2')), 1, 'and keeps its history');
select throws_ok($$ select pg_temp.sell('o2') $$, 'TLV09', null, 'no second sale');
select throws_ok($$ select public.reopen_opportunity(pg_temp.g('o2'), 'Insiste') $$, 'TLV09', null, 'nor can it be reopened');
select tests.clear_authentication();
select throws_ok($$ insert into public.sales (opportunity_id, asset_id, authorization_id, final_price, currency, closed_on, idempotency_key)
  select opportunity_id, asset_id, authorization_id, 1, 'COP', current_date, gen_random_uuid() from public.sales $$, '23505', null, 'the index refuses it even for the table owner');
select tests.authenticate_as_anon();
select is((select count(*)::int from public.public_listings where to_jsonb(public_listings)::text like '%350000000%'), 0, 'the final price is not public');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000b1');
select is((select count(*)::int from public.sales) + (select count(*)::int from public.sale_ledger) + (select count(*)::int from public.offers), 0, 'the owner of the asset does not read sales nor offers');

-- ------------------------------------------------ corrections and annulment
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
select throws_ok($$ update public.sales set final_price = 1 $$, '42501', null, 'no direct change');
select throws_ok($$ select public.correct_sale(pg_temp.g('s1'), 350000000, 'COP', private.today(), null, 'Sin cambios') $$, 'TLV03', null, 'a correction has to change something');
select public.correct_sale(pg_temp.g('s1'), 345000000, 'COP', private.today(), null, 'Error de tipeo');
select results_eq($$ select previous_price, reason from public.sale_corrections $$, $$ values (350000000.00::numeric(14,2), 'Error de tipeo'::text) $$, 'the previous price is kept');
select throws_ok($$ select public.annul_sale(pg_temp.g('s1'), '') $$, 'TLV03', null, 'annulling needs a reason');
select public.annul_sale(pg_temp.g('s1'), 'El comprador desistió');
select is(pg_temp.availability() || '/' || pg_temp.stage('o1') || '/' || (select status::text from public.listings where asset_id = '10000000-0000-4000-8000-000000000001'),
  'available/negotiating/withdrawn', 'free again, but not published');
select is(pg_temp.stage('o2'), 'lost', 'the others stay closed until somebody reopens them');
select is((select string_agg(action, ',' order by id) from public.audit_events where resource_id = pg_temp.g('s1')), 'sale.created,sale.corrected,sale.annulled', 'all of it in the audit trail');

-- ------------------------------------------------ authorization
select public.revoke_commercial_authorization('10000000-0000-4000-8000-000000000001');
select throws_ok($$ select pg_temp.sell('o1') $$, 'TLV09', null, 'no sale without a commercial authorization in force');
select throws_ok($$ select public.reserve_asset(pg_temp.g('o1')) $$, 'TLV09', null, 'nor a reservation');

select * from finish();
rollback;
