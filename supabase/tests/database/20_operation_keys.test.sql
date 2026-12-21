-- One operation, one record: retries after a lost answer, reused keys and access.
begin;
select no_plan();

create temp table g (k text primary key, v uuid default gen_random_uuid());
grant all on g to authenticated, anon;
create function pg_temp.g(p text) returns uuid language sql as $$ select v from g where k = p $$;
insert into g (k) values ('k-note'), ('k-lead'), ('k-offer'), ('k-sale'), ('k-owner'), ('k-commission'), ('k-pay'), ('k-fail');

select tests.authenticate_as_anon();
select public.submit_listing_inquiry('tlv-0001', gen_random_uuid(), 'offer', 'Compradora Sintética', '+573000000001', '', 'consulta-1');
select throws_ok($$ select public.record_activity(gen_random_uuid(), 'note', 'x', false, null, gen_random_uuid()) $$, '42501', null, 'visitors do not record anything');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000b1');
select throws_ok($$ select public.record_activity(gen_random_uuid(), 'note', 'x', false, null, gen_random_uuid()) $$, '42501', null, 'nor owners');
select throws_ok($$ select public.add_lead_note(gen_random_uuid(), 'x', gen_random_uuid()) $$, '42501', null, 'nor owners on inquiries');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1', '{"aal": "aal1"}');
select throws_ok($$ select public.record_activity(gen_random_uuid(), 'note', 'x', false, null, gen_random_uuid()) $$, '42501', null, 'staff needs the second factor');

select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
insert into g select 'lead', id from public.leads;
insert into g select 'opp', public.open_opportunity(pg_temp.g('lead'));
select throws_ok($$ select * from private.operation_keys $$, '42501', null, 'nobody reads the keys');
select throws_ok($$ select private.claim_operation(gen_random_uuid(), 'sale', '[]') $$, '42501', null, 'nor claims one by hand');
select throws_ok($$ select private.confirm_sale(pg_temp.g('opp'), 1000000, 'COP', private.today(), null, false, gen_random_uuid()) $$, '42501', null, 'the original functions are not reachable');

-- ------------------------------------------------ contacts and notes
select is(public.record_activity(pg_temp.g('opp'), 'call', 'Habló con el equipo', true, null, pg_temp.g('k-note')),
  public.record_activity(pg_temp.g('opp'), 'call', 'Habló con el equipo', true, null, pg_temp.g('k-note')), 'a repeated contact answers the same');
select is((select count(*)::int from public.opportunity_activities where opportunity_id = pg_temp.g('opp') and kind = 'call'), 1, 'and is stored once');
select throws_ok($$ select public.record_activity(pg_temp.g('opp'), 'call', 'Otro texto', true, null, pg_temp.g('k-note')) $$, 'TLV09', null, 'the same key with other data is refused, not ignored');
select lives_ok($$ select public.record_activity(pg_temp.g('opp'), 'call', 'Habló con el equipo', true) $$, 'without a key, or with another one, it is another contact');
select is((select count(*)::int from public.opportunity_activities where opportunity_id = pg_temp.g('opp') and kind = 'call'), 2, 'so two equal calls are possible');
select is(public.add_lead_note(pg_temp.g('lead'), 'Nota sintética', pg_temp.g('k-lead')),
  public.add_lead_note(pg_temp.g('lead'), 'Nota sintética', pg_temp.g('k-lead')), 'a repeated note answers the same');
select is((select count(*)::int from public.lead_notes where note = 'Nota sintética'), 1, 'and is stored once');
select throws_ok($$ select public.add_lead_note(pg_temp.g('lead'), 'Nota sintética', pg_temp.g('k-note')) $$, 'TLV09', null, 'a key belongs to one operation');

-- ------------------------------------------------ offers
select is(public.record_offer(pg_temp.g('opp'), 'buyer', 300000000, 'COP', private.today(), null, pg_temp.g('k-offer')),
  public.record_offer(pg_temp.g('opp'), 'buyer', 300000000, 'COP', private.today(), null, pg_temp.g('k-offer')), 'a repeated offer answers the same');
select is((select count(*)::int from public.offers where opportunity_id = pg_temp.g('opp')), 1, 'and is stored once');
select throws_ok($$ select public.record_offer(pg_temp.g('opp'), 'buyer', 310000000, 'COP', private.today(), null, pg_temp.g('k-offer')) $$, 'TLV09', null, 'a corrected amount is not lost in silence');
select throws_ok($$ select public.record_offer(pg_temp.g('opp'), 'buyer', 310000000, 'COP', private.today(), null, null) $$, 'TLV01', null, 'the key is required where it already was');

-- ------------------------------------------------ a refused operation leaves nothing, not even its key
select throws_ok($$ select public.confirm_sale(pg_temp.g('opp'), -1, 'COP', private.today(), null, false, pg_temp.g('k-sale')) $$, 'TLV03', null, 'an impossible price is refused');
insert into g select 'sale', public.confirm_sale(pg_temp.g('opp'), 333000000, 'COP', private.today(), null, false, pg_temp.g('k-sale'));
select ok(pg_temp.g('sale') is not null, 'and the corrected form works with the same key');
select is(public.confirm_sale(pg_temp.g('opp'), 333000000, 'COP', private.today(), null, false, pg_temp.g('k-sale')), pg_temp.g('sale'), 'a repeated sale answers the same');
select throws_ok($$ select public.confirm_sale(pg_temp.g('opp'), 334000000, 'COP', private.today(), null, false, pg_temp.g('k-sale')) $$, 'TLV09', null, 'with another price it is refused');
select is((select count(*)::int from public.sales), 1, 'one sale');

-- ------------------------------------------------ commissions and payments
select public.set_sale_attribution(pg_temp.g('sale'), 'tlv', 'Consulta del sitio');
create function pg_temp.commission(p_note text) returns uuid language sql as $$
  select public.record_commission(pg_temp.g('sale'), 'estimated', 'fixed', null, null, 5000000, 'COP', 'Charla', p_note, pg_temp.g('k-commission')) $$;
insert into g select 'c', pg_temp.commission('Importe fijo');
select is(pg_temp.commission('Importe fijo'), pg_temp.g('c'), 'a repeated estimate answers the same');
select is((select count(*)::int from public.commissions), 1, 'without voiding the first one and creating another');
select throws_ok($$ select pg_temp.commission('Otra nota') $$, 'TLV09', null, 'other data is refused');
select public.void_commission(pg_temp.g('c'), 'Prueba sintética');
insert into g select 'c2', public.record_commission(pg_temp.g('sale'), 'agreed', 'percentage', 400, null, null, 'COP', 'Modelo comercial v2', null, gen_random_uuid());
select public.confirm_commission(pg_temp.g('c2'));
select is(public.record_commission_payment(pg_temp.g('c2'), 1000000, private.today(), 'Transferencia', pg_temp.g('k-pay')),
  public.record_commission_payment(pg_temp.g('c2'), 1000000, private.today(), 'Transferencia', pg_temp.g('k-pay')), 'a repeated payment answers the same');
select is((select count(*)::int from public.commission_payments), 1, 'and is stored once');
select throws_ok($$ select public.record_commission_payment(pg_temp.g('c2'), 2000000, private.today(), 'Transferencia', pg_temp.g('k-pay')) $$, 'TLV09', null, 'another amount is refused');

-- ------------------------------------------------ the key of somebody else
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a2');
select throws_ok($$ select public.record_offer(pg_temp.g('opp'), 'buyer', 300000000, 'COP', private.today(), null, pg_temp.g('k-offer')) $$, 'TLV09', null, 'a key never gives the result of another person');

select tests.clear_authentication();
select is((select count(*)::int from private.operation_keys where result is null), 0, 'every key has its result');
select is((select count(*)::int from private.operation_keys where key = pg_temp.g('k-sale')), 1, 'one per operation');
select ok((select bool_and(fingerprint ~ '^[0-9a-f]{32}$') from private.operation_keys), 'and only a digest of what was sent');

select * from finish();
rollback;
