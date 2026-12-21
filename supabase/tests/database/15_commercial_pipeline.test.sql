-- RFC-006: opportunities, activity and follow-ups.
begin;
select plan(59);

create temp table g (k text primary key, v uuid);
grant all on g to authenticated, anon;
create function pg_temp.g(p text) returns uuid language sql as $$ select v from g where k = p $$;
create function pg_temp.ask(p_phone text, p_message text default 'Hola') returns void language sql as $$
  select public.submit_listing_inquiry('tlv-0001', gen_random_uuid(), 'visit', 'Compradora Sintética', p_phone, p_message, 'consulta-1') $$;
create function pg_temp.stage(p text) returns text language sql as $$ select stage::text from public.opportunities where id = pg_temp.g(p) $$;

select tests.authenticate_as_anon();
select pg_temp.ask('+573000000001');
select pg_temp.ask('+573000000001', 'Otra pregunta');
select pg_temp.ask('+573000000002');
select pg_temp.ask('+573000000003');

-- ------------------------------------------------ nobody else
select throws_ok($$ select * from public.opportunities $$, '42501', null, 'visitors cannot read opportunities');
select throws_ok($$ select * from public.opportunity_board $$, '42501', null, 'nor the board');
select throws_ok($$ select * from public.follow_up_agenda $$, '42501', null, 'nor the agenda');
select throws_ok($$ select public.open_opportunity(gen_random_uuid()) $$, '42501', null, 'nor open one');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000b1');
select throws_ok($$ select public.open_opportunity(gen_random_uuid()) $$, '42501', null, 'an owner cannot open one');
select throws_ok($$ select public.record_activity(gen_random_uuid(), 'note', 'x') $$, '42501', null, 'nor write in the history');
select throws_ok($$ select public.schedule_follow_up(gen_random_uuid(), 'call', 'Llamar', current_date) $$, '42501', null, 'nor schedule');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1', '{"aal": "aal1"}');
select throws_ok($$ select public.open_opportunity(gen_random_uuid()) $$, '42501', null, 'staff without the second factor cannot operate');

-- ------------------------------------------------ from the inquiry
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
insert into g select 'lead' || row_number() over (order by phone_e164, message), id from public.leads;
select throws_ok($$ select public.open_opportunity(gen_random_uuid()) $$, 'P0002', null, 'unknown inquiry');
insert into g select 'opp1', public.open_opportunity(pg_temp.g('lead1'));
select is(pg_temp.stage('opp1'), 'new', 'an untouched inquiry starts as new');
select is(public.open_opportunity(pg_temp.g('lead1')), pg_temp.g('opp1'), 'repeating it returns the same opportunity');
select is(public.open_opportunity(pg_temp.g('lead2')), pg_temp.g('opp1'), 'a second inquiry of the same person feeds the same one');
select is((select count(distinct message)::int from public.leads where opportunity_id = pg_temp.g('opp1')), 2, 'and both inquiries keep what was written');
insert into g select 'opp2', public.open_opportunity(pg_temp.g('lead3'));
select isnt(pg_temp.g('opp2'), pg_temp.g('opp1'), 'two buyers of one asset have two opportunities');
select throws_ok($$ select public.set_lead_status(pg_temp.g('lead1'), 'archived') $$, 'TLV09', null, 'an inquiry in progress is not archived on its own');
select public.set_lead_status(pg_temp.g('lead4'), 'archived');
select throws_ok($$ select public.open_opportunity(pg_temp.g('lead4')) $$, 'TLV02', null, 'an archived inquiry has to be reopened first');
select is((select count(*)::int from public.lead_inbox where pending), 0, 'nothing is left pending in the inbox');
select throws_ok($$ insert into public.opportunities (asset_id) values (gen_random_uuid()) $$, '42501', null, 'no direct insert');
select throws_ok($$ update public.opportunities set stage = 'won' $$, '42501', null, 'no direct stage change');

-- ------------------------------------------------ contact and history
select throws_ok($$ select public.move_opportunity(pg_temp.g('opp1'), 'contacted') $$, 'TLV02', null, 'contacted needs a recorded conversation');
select public.record_activity(pg_temp.g('opp1'), 'call', 'No atendió', false);
select is(pg_temp.stage('opp1'), 'new', 'an unanswered call is not a contact');
select is((select status::text from public.leads where id = pg_temp.g('lead1')), 'new', 'nor for the inquiry');
select public.record_activity(pg_temp.g('opp1'), 'whatsapp', 'Quiere verla', true);
select is(pg_temp.stage('opp1'), 'contacted', 'a conversation is');
select is((select count(*)::int from public.leads where opportunity_id = pg_temp.g('opp1') and status = 'contacted' and contacted_at >= created_at), 2,
  'and it marks both inquiries');
select is((select origin from public.opportunity_activities where opportunity_id = pg_temp.g('opp1') and kind = 'whatsapp'), 'manual',
  'it is stored as said by a person');
select throws_ok($$ select public.record_activity(pg_temp.g('opp1'), 'sale', 'x') $$, 'TLV01', null, 'nobody types system entries');
select throws_ok($$ select public.record_activity(pg_temp.g('opp1'), 'note', '  ') $$, 'TLV03', null, 'an empty note is refused');
select throws_ok($$ select public.record_activity(pg_temp.g('opp1'), 'call', 'x', true, now() + interval '1 day') $$, 'TLV01', null, 'nothing happens in the future');
select throws_ok(format('select public.move_opportunity(pg_temp.g(''opp1''), %L)', t), 'TLV02', null, 'cannot be moved by hand to ' || t)
from unnest(array['new', 'reserved', 'won', 'lost']::public.opportunity_stage[]) t;
select public.move_opportunity(pg_temp.g('opp1'), 'negotiating');
select is(pg_temp.stage('opp1'), 'negotiating', 'contacted → negotiating');
select tests.clear_authentication();
select throws_ok($$ update public.opportunity_activities set body = 'x' $$, '42501', null, 'the history is not edited, not even by the table owner');
select throws_ok($$ delete from public.opportunity_activities $$, '42501', null, 'nor deleted');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');

-- ------------------------------------------------ follow-ups
insert into g select 'f1', public.schedule_follow_up(pg_temp.g('opp1'), 'call', 'Confirmar la visita', private.today() + 1, '10:30');
select is(public.schedule_follow_up(pg_temp.g('opp1'), 'call', 'Confirmar la visita', private.today() + 1, '10:30'), pg_temp.g('f1'), 'a double tap schedules once');
select throws_ok($$ select public.schedule_follow_up(pg_temp.g('opp1'), 'call', 'Llamar', private.today() - 1) $$, 'TLV03', null, 'not in the past');
select results_eq($$ select next_action, next_due_on from public.opportunity_board where id = pg_temp.g('opp1') $$,
  $$ values ('Confirmar la visita'::text, private.today() + 1) $$, 'the board shows the next step');
select public.reschedule_follow_up(pg_temp.g('f1'), private.today() + 3);
select is((select due_on from public.follow_ups where id = pg_temp.g('f1')), private.today() + 3, 'rescheduled');
select matches((select body from public.opportunity_activities where opportunity_id = pg_temp.g('opp1') and detail = 'rescheduled'), '→', 'the history keeps both dates');
select public.complete_follow_up(pg_temp.g('f1'), 'Confirmó', true);
select is((select status::text from public.follow_ups where id = pg_temp.g('f1')), 'done', 'completed');
select throws_ok($$ select public.complete_follow_up(pg_temp.g('f1')) $$, 'TLV09', null, 'only once');
select throws_ok($$ select public.reschedule_follow_up(pg_temp.g('f1'), private.today() + 5) $$, 'TLV09', null, 'nor rescheduled afterwards');
insert into g select 'f2', public.schedule_follow_up(pg_temp.g('opp2'), 'visit', 'Mostrar la máquina', private.today());
select public.complete_follow_up(pg_temp.g('f2'), 'No vino', false);
select is(pg_temp.stage('opp2'), 'new', 'a visit nobody attended is not a contact');

-- ------------------------------------------------ team
select throws_ok($$ select public.assign_opportunity(pg_temp.g('opp1'), '00000000-0000-4000-8000-0000000000b1') $$, 'TLV01', null, 'only the team can be responsible');
select lives_ok($$ select public.assign_opportunity(pg_temp.g('opp1'), '00000000-0000-4000-8000-0000000000a2') $$, 'another member can');

-- ------------------------------------------------ lost and reopened
select throws_ok($$ select public.close_opportunity(pg_temp.g('opp2'), 'other') $$, 'TLV03', null, '«other» needs an explanation');
select throws_ok($$ select public.close_opportunity(pg_temp.g('opp2'), 'asset_sold') $$, 'TLV03', null, '«asset sold» is only set by the sale');
insert into g select 'f3', public.schedule_follow_up(pg_temp.g('opp2'), 'call', 'Volver a llamar', private.today() + 2);
select public.close_opportunity(pg_temp.g('opp2'), 'price', 'Buscaba algo más barato');
select results_eq($$ select stage::text, lost_reason::text from public.opportunities where id = pg_temp.g('opp2') $$, $$ values ('lost', 'price') $$, 'lost with its reason');
select is((select status::text from public.follow_ups where id = pg_temp.g('f3')), 'cancelled', 'its pending follow-ups are cancelled');
select throws_ok($$ select public.record_activity(pg_temp.g('opp2'), 'call', 'x', true) $$, 'TLV09', null, 'a closed opportunity takes no more contacts');
select lives_ok($$ select public.record_activity(pg_temp.g('opp2'), 'note', 'Volvió a escribir') $$, 'but it does take notes');
select throws_ok($$ select public.reopen_opportunity(pg_temp.g('opp2'), '') $$, 'TLV03', null, 'reopening needs a reason');
select public.reopen_opportunity(pg_temp.g('opp2'), 'Cambió de idea');
select is(pg_temp.stage('opp2'), 'new', 'reopened where the conversation was');

-- ------------------------------------------------ asset withdrawn by the team
select public.set_asset_availability('10000000-0000-4000-8000-000000000001', 'withdrawn');
select is((select string_agg(distinct lost_reason::text, ',') from public.opportunities), 'asset_withdrawn', 'withdrawing the asset closes them with the reason');
select throws_ok($$ select public.reopen_opportunity(pg_temp.g('opp1'), 'Insiste') $$, 'TLV09', null, 'and they cannot be reopened');

-- ------------------------------------------------ contacts that did not come from the form
insert into g select 'opp3', public.create_manual_opportunity('10000000-0000-4000-8000-000000000003', 'phone', 'Comprador Sintético', '+573000000009', 'Llamó y pidió que lo contactemos');
select is(pg_temp.stage('opp3'), 'contacted', 'a manual contact was already spoken to');
select throws_ok($$ select public.create_manual_opportunity('10000000-0000-4000-8000-000000000003', 'phone', 'Otra', '+573000000009', 'Llamó otra vez') $$,
  'TLV09', null, 'the same person and asset only once');
select tests.clear_authentication();
select private.set_feature('manual_contacts', false, 'prueba sintética');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
select throws_ok($$ select public.create_manual_opportunity('10000000-0000-4000-8000-000000000003', 'phone', 'Otra', '+573000000010', 'Llamó') $$,
  'TLV08', null, 'closed switch: no manual contacts, not even through the API');

select * from finish();
rollback;
