-- RFC-006: commissions. No default terms, exact amounts, no mixed currencies.
begin;
select plan(44);

create temp table g (k text primary key, v uuid);
grant all on g to authenticated, anon;
create function pg_temp.g(p text) returns uuid language sql as $$ select v from g where k = p $$;
create function pg_temp.pct(p_bp integer, p_status text default 'agreed', p_base numeric default null) returns uuid language sql as $$
  select public.record_commission(pg_temp.g('sale'), p_status::public.commission_status, 'percentage', p_bp, p_base, null,
    (select currency from public.sales where id = pg_temp.g('sale')), 'Acuerdo sintético', 'Excepción sintética') $$;
create function pg_temp.pay(p_amount numeric, p_key uuid default gen_random_uuid()) returns uuid language sql as $$
  select public.record_commission_payment(pg_temp.g('c'), p_amount, private.today(), 'Transferencia sintética', p_key) $$;

select tests.authenticate_as_anon();
select public.submit_listing_inquiry('tlv-0001', gen_random_uuid(), 'offer', 'Compradora Sintética', '+573000000001', '', 'consulta-1');
select throws_ok($$ select * from public.commissions $$, '42501', null, 'visitors cannot read commissions');
select throws_ok($$ select * from public.commission_payments $$, '42501', null, 'nor payments');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
insert into g select 'opp', public.open_opportunity(id) from public.leads;
select public.record_activity(pg_temp.g('opp'), 'call', null, true);
insert into g select 'sale', public.confirm_sale(pg_temp.g('opp'), 333333333, 'COP', private.today(), null, true, gen_random_uuid());
select public.set_sale_attribution(pg_temp.g('sale'), 'tlv', 'Consulta original del sitio');
select is((select status::text from public.listings where asset_id = '10000000-0000-4000-8000-000000000001'), 'withdrawn', 'the sale can withdraw the listing');

-- ------------------------------------------------ no terms of its own
select is((select string_agg(column_name, ',') from information_schema.columns where table_schema = 'public' and table_name = 'commissions'
  and column_name in ('rate_bp', 'base_amount', 'amount') and column_default is not null), null, 'no default rate, base or amount');
select is((select count(*)::int from public.commissions), 0, 'a sale creates no commission');
select throws_ok($$ select pg_temp.pct(null) $$, 'TLV03', null, 'the percentage has to be given');
select throws_ok($$ select pg_temp.pct(10001) $$, 'TLV03', null, 'and be possible');
select throws_ok($$ select public.record_commission(pg_temp.g('sale'), 'agreed', 'fixed', null, null, 5000000, 'COP', '', null) $$, 'TLV03', null, 'the source of the condition is required');
select throws_ok($$ select public.record_commission(pg_temp.g('sale'), 'confirmed', 'fixed', null, null, 5000000, 'COP', 'Acuerdo', null) $$, 'TLV02', null, 'it does not start as confirmed');
select throws_ok($$ select public.record_commission(pg_temp.g('sale'), 'agreed', 'percentage', 300, null, null, 'USD', 'Acuerdo', null) $$, 'TLV03', null, 'a percentage is not converted to another currency');

-- ------------------------------------------------ exact amounts
select tests.clear_authentication();
select is(private.percentage_of(333333333, 375, 'COP'), 12500000::numeric, '3,75% of 333.333.333 = 12.499.999,99 → half up to the peso');
select is(private.percentage_of(50, 100, 'COP'), 1::numeric, 'exactly half goes up');
select is(private.percentage_of(88000.55, 333, 'USD'), 2930.42::numeric, 'cents in dollars');
select is(private.percentage_of(99999999999, 9999, 'COP'), 99989999999::numeric, 'large amounts stay exact');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');

-- ------------------------------------------------ states
insert into g select 'c0', pg_temp.pct(300, 'estimated');
insert into g select 'c', pg_temp.pct(375);
select results_eq($$ select status::text, void_reason from public.commissions where id = pg_temp.g('c0') $$, $$ values ('void', 'replaced') $$, 'an agreed amount replaces the estimate, which stays');
select results_eq($$ select amount, base_amount, base_label, rate_bp from public.commissions where id = pg_temp.g('c') $$,
  $$ values (12500000.00::numeric(14,2), 333333333.00::numeric(14,2), 'final_price'::text, 375) $$, 'the conditions are stored with the amount');
select throws_ok($$ select pg_temp.pct(200) $$, 'TLV09', null, 'an agreed commission is not replaced silently');
select throws_ok($$ select pg_temp.pay(1000) $$, 'TLV09', null, 'nothing is collected before somebody confirms it is due');
select public.confirm_commission(pg_temp.g('c'));
select throws_ok($$ select public.confirm_commission(pg_temp.g('c')) $$, 'TLV02', null, 'confirmed once');

-- ------------------------------------------------ collections
insert into g select 'p1', pg_temp.pay(5000000, 'cccccccc-0000-4000-8000-000000000001');
select is(pg_temp.pay(5000000, 'cccccccc-0000-4000-8000-000000000001'), pg_temp.g('p1'), 'the same request is one payment');
select throws_ok($$ select pg_temp.pay(7500001) $$, 'TLV09', null, 'never more than what is due');
select throws_ok($$ select pg_temp.pay(-1) $$, 'TLV03', null, 'nor negative');
select is((select commission_collected from public.sale_ledger where id = pg_temp.g('sale')), 5000000.00::numeric(14,2), 'the ledger shows what was collected');
select throws_ok($$ select public.void_commission(pg_temp.g('c'), 'Prueba de anulación') $$, 'TLV09', null, 'a commission with money cannot be voided');
select throws_ok($$ select public.annul_sale(pg_temp.g('sale'), 'Prueba de anulación') $$, 'TLV09', null, 'nor its sale annulled');
select throws_ok($$ select public.reverse_commission_payment(pg_temp.g('p1'), '') $$, 'TLV03', null, 'reversing needs a reason');
insert into g select 'p2', public.reverse_commission_payment(pg_temp.g('p1'), 'Era de otra venta');
select is((select sum(amount) from public.commission_payments where commission_id = pg_temp.g('c')), 0.00, 'the opposite entry cancels it');
select is((select count(*)::int from public.commission_payments), 2, 'and both stay');
select throws_ok(format('select public.reverse_commission_payment(pg_temp.g(%L), ''Otra vez no'')', k), 'TLV09', null, 'reversed only once: ' || k) from unnest(array['p1', 'p2']) k;
select lives_ok($$ select pg_temp.pay(12500000) $$, 'now it can be collected in full');

-- ------------------------------------------------ the snapshot does not move
select public.correct_sale(pg_temp.g('sale'), 300000000, 'COP', private.today(), null, 'Precio mal cargado');
select is((select amount from public.commissions where id = pg_temp.g('c')), 12500000.00::numeric(14,2), 'correcting the sale does not recalculate the commission');
select throws_ok($$ update public.commissions set amount = 1 $$, '42501', null, 'no direct change');
select throws_ok($$ insert into public.commission_payments (commission_id) values (gen_random_uuid()) $$, '42501', null, 'nor direct payments');

-- ------------------------------------------------ nobody else, and the switch
select tests.authenticate_as('00000000-0000-4000-8000-0000000000b1');
select is((select count(*)::int from public.commissions) + (select count(*)::int from public.commission_payments), 0, 'the owner does not read commissions');
select throws_ok($$ select pg_temp.pct(100) $$, '42501', null, 'nor record them');
select throws_ok($$ select public.confirm_commission(gen_random_uuid()) $$, '42501', null, 'nor confirm them');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1', '{"aal": "aal1"}');
select throws_ok($$ select pg_temp.pay(1) $$, '42501', null, 'staff without the second factor cannot either');
select tests.clear_authentication();
select private.set_feature('commissions', false, 'prueba sintética');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
select throws_ok($$ select pg_temp.pct(100) $$, 'TLV08', null, 'closed: no new commissions');
select throws_ok($$ select pg_temp.pay(1) $$, 'TLV08', null, 'closed: no payments');
select throws_ok($$ select public.void_commission(pg_temp.g('c'), 'Prueba de cierre') $$, 'TLV08', null, 'closed: no voiding');
select throws_ok($$ select public.reverse_commission_payment(pg_temp.g('p1'), 'Prueba de cierre') $$, 'TLV08', null, 'closed: no reversals');
select is((select count(*)::int from public.commissions), 2, 'what was recorded can still be read');
select ok((select bool_and(new_state is null or new_state !~ '[0-9]{4,}') from public.audit_events where resource_type = 'commission'), 'the audit trail keeps states, not amounts');

select * from finish();
rollback;
