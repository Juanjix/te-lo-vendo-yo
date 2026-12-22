-- Owner acquisition (RFC-006.1 · 1): access, switches, conversion from a request, quick entry, duplicates,
-- contacts, «do not contact», one agenda, history, losing and reopening, privacy.
begin;
select no_plan();

create temp table g (k text primary key, v uuid default gen_random_uuid());
grant all on g to authenticated, anon;
create function pg_temp.g(p text) returns uuid language sql as $$ select v from g where k = p $$;
insert into g (k) values ('k-manual'), ('k-call'), ('k-contact');
create function pg_temp.request(p_what text, p_phone text) returns text language sql as $$
  select public.submit_seller_request(gen_random_uuid(), 'machinery', p_what, 'Propietaria Sintética', p_phone, 'Medellín', 'asesoria-1') $$;
create function pg_temp.manual(p_phone text, p_key uuid, p_types text default 'Una camioneta') returns uuid language sql as $$
  select public.create_prospect('company', 'Constructora Sintética', p_phone, 'referral', 'Lo recomendó un cliente', p_key,
    p_contact_name => 'Persona Sintética', p_location => 'Cali', p_machine_count => 2, p_machine_types => p_types) $$;

-- Two requests of the same person, one of somebody else (anonymous visitors, as on the site).
select tests.authenticate_as_anon();
select pg_temp.request('Retroexcavadora sintética', '+573000000101');
select pg_temp.request('Volqueta sintética', '+573000000101');
select pg_temp.request('Camioneta sintética', '+573000000102');
select throws_ok($$ select public.convert_seller_request(gen_random_uuid()) $$, '42501', null, 'visitors convert nothing');
select throws_ok($$ select count(*) from public.owner_prospects $$, '42501', null, 'nor read prospects');
select throws_ok($$ select count(*) from public.prospect_board $$, '42501', null, 'nor their board');
select throws_ok($$ select count(*) from public.prospect_contacts $$, '42501', null, 'nor their contacts');

select tests.authenticate_as('00000000-0000-4000-8000-0000000000b1');
select is((select count(*)::int from public.owner_prospects), 0, 'owners see no prospect');
select throws_ok($$ select pg_temp.manual('+573000000109', gen_random_uuid()) $$, '42501', null, 'nor write one down');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1', '{"aal": "aal1"}');
select throws_ok($$ select public.convert_seller_request(gen_random_uuid()) $$, '42501', null, 'staff needs the second factor');

select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
insert into g select 'r1', id from public.seller_requests where description = 'Retroexcavadora sintética';
insert into g select 'r2', id from public.seller_requests where description = 'Volqueta sintética';
insert into g select 'r3', id from public.seller_requests where description = 'Camioneta sintética';
select throws_ok($$ insert into public.owner_prospects (source, name, phone_e164) values ('web', 'X Sintética', '+573000000199') $$,
  '42501', null, 'nobody writes the table directly');
select throws_ok($$ select private.set_prospect_stage(gen_random_uuid(), 'contracted') $$, '42501', null, 'nor reaches the internal functions');

-- ------------------------------------------------ switches
select tests.clear_authentication();
select private.set_feature('owner_acquisition', false, 'prueba sintética');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
select throws_ok($$ select public.convert_seller_request(pg_temp.g('r1')) $$, 'TLV08', null, 'closed module: no conversion');
select throws_ok($$ select pg_temp.manual('+573000000109', gen_random_uuid()) $$, 'TLV08', null, 'nor prospects by hand');
select tests.clear_authentication();
select private.set_feature('owner_acquisition', true, 'prueba sintética');
select private.set_feature('manual_contacts', false, 'prueba sintética');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
select throws_ok($$ select pg_temp.manual('+573000000109', gen_random_uuid()) $$, 'TLV08', null,
  'writing somebody down by hand also needs «manual_contacts»');
select lives_ok($$ select public.convert_seller_request(pg_temp.g('r3')) $$, 'but a request of the site carries its own consent');
select tests.clear_authentication();
select private.set_feature('manual_contacts', true, 'prueba sintética');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');

-- ------------------------------------------------ from a request, without typing it again
insert into g select 'p', public.convert_seller_request(pg_temp.g('r1'));
select is((select row(source, from_request, name, phone_e164, location, machine_types, notes, source_reference ~ '^ASE-', contact_basis, stage)::text
  from public.owner_prospects where id = pg_temp.g('p')),
  row('web', true, 'Propietaria Sintética', '+573000000101', 'Medellín', 'Maquinaria', 'Retroexcavadora sintética', true, null, 'new')::text,
  'the prospect keeps the channel, the data and the reference of the request');
select is(public.convert_seller_request(pg_temp.g('r1')), pg_temp.g('p'), 'converting twice gives the same prospect');
select is(public.convert_seller_request(pg_temp.g('r2')), pg_temp.g('p'), 'a second request of the same person joins it');
select is((select count(*)::int from public.owner_prospects where phone_e164 = '+573000000101'), 1, 'one prospect for both');
select is((select array_agg(detail order by id)::text from public.prospect_activities where prospect_id = pg_temp.g('p') and kind = 'request'),
  '{created,joined}', 'its history says where each request went');
select is((select requests from public.prospect_board where id = pg_temp.g('p')), 2, 'and the board counts them');

-- ------------------------------------------------ quick entry by hand
select throws_ok($$ select public.create_prospect('person', 'Otro Sintético', '3000000109', 'whatsapp', 'Escribió por WhatsApp', gen_random_uuid()) $$,
  'TLV03', null, 'a phone in international format');
select throws_ok($$ select public.create_prospect('person', 'Otro Sintético', '+573000000109', 'whatsapp', '', gen_random_uuid()) $$,
  'TLV03', null, 'how the person agreed to be contacted');
select throws_ok($$ select public.create_prospect('person', 'Otro Sintético', '+573000000109', 'whatsapp', 'Escribió', null) $$,
  'TLV01', null, 'and a key against duplicates');
select throws_ok($$ select public.create_prospect('person', 'Otro Sintético', '+573000000109', 'whatsapp', 'Escribió', gen_random_uuid(), p_email => 'no-es-correo') $$,
  'TLV03', null, 'an e-mail, when there is one, has to look like one');
select lives_ok($$ select public.create_prospect('person', 'Rápido Sintético', '+573000000108', 'facebook_marketplace', 'Respondió el aviso', gen_random_uuid()) $$,
  'name, phone, channel and consent are enough');
insert into g select 'm', pg_temp.manual('+573000000109', pg_temp.g('k-manual'));
select is(pg_temp.manual('+573000000109', pg_temp.g('k-manual')), pg_temp.g('m'), 'sending it again gives the same prospect');
select throws_ok($$ select pg_temp.manual('+573000000109', pg_temp.g('k-manual'), 'Dos camionetas') $$, 'TLV09', null, 'the same key with other data is refused');
select throws_ok($$ select pg_temp.manual('+573000000109', gen_random_uuid()) $$, 'TLV09', null, 'and a second live record of the same phone too');
select is((select count(*)::int from public.owner_prospects where phone_e164 = '+573000000109'), 1, 'still one');

-- ------------------------------------------------ the rest of the data, later; the channel never changes
select throws_ok($$ select public.update_prospect(pg_temp.g('m'), 'company', 'Constructora Sintética', null, '+573000000101', null, null, null, null, null, null, null, false) $$,
  'TLV09', null, 'a phone that belongs to another live record is refused');
select public.update_prospect(pg_temp.g('m'), 'company', 'Constructora Sintética SAS', 'Gerente Sintética', '+573000000109',
  'compras@sintetica.test', 'Cali, Valle', 'Recomendado por Cliente Sintético', 3, 'Volquetas', 'Quiere vender antes de marzo', 'Solo por WhatsApp', false);
select is((select row(name, email, machine_count, contact_restriction, source)::text from public.owner_prospects where id = pg_temp.g('m')),
  row('Constructora Sintética SAS', 'compras@sintetica.test', 3, 'Solo por WhatsApp', 'referral')::text, 'the details are completed; the channel stays');
select is((select body from public.prospect_activities where prospect_id = pg_temp.g('m') and kind = 'update'), null,
  'the history says that it changed, not the old data');

-- ------------------------------------------------ contacts of a company
select throws_ok($$ select public.add_prospect_contact(pg_temp.g('m'), 'Sin Datos', null, null, null, gen_random_uuid()) $$, 'TLV03', null,
  'a contact needs a phone or an e-mail');
insert into g select 'c', public.add_prospect_contact(pg_temp.g('m'), 'Jefa de Equipos Sintética', 'Jefa de equipos', '+573000000110', null, pg_temp.g('k-contact'));
select is(public.add_prospect_contact(pg_temp.g('m'), 'Jefa de Equipos Sintética', 'Jefa de equipos', '+573000000110', null, pg_temp.g('k-contact')),
  pg_temp.g('c'), 'a repeated contact is one');
select public.archive_prospect_contact(pg_temp.g('c'));
select ok((select archived_at is not null from public.prospect_contacts where id = pg_temp.g('c')), 'contacts are archived, not deleted');

-- ------------------------------------------------ conversations and stages
select ok(public.record_prospect_activity(pg_temp.g('p'), 'call', 'No contestó', false) > 0, 'an unanswered call is recorded');
select is((select stage::text from public.owner_prospects where id = pg_temp.g('p')), 'new', 'and does not count as contact');
select throws_ok($$ select public.move_prospect(pg_temp.g('p'), 'interested') $$, 'TLV09', null, 'nobody is interested before talking');
select throws_ok($$ select public.record_prospect_activity(pg_temp.g('p'), 'stage_change', 'x') $$, 'TLV01', null, 'the system kinds are not typed');
select is(public.record_prospect_activity(pg_temp.g('p'), 'call', 'Quiere vender en enero', true, null, pg_temp.g('k-call')),
  public.record_prospect_activity(pg_temp.g('p'), 'call', 'Quiere vender en enero', true, null, pg_temp.g('k-call')), 'a repeated call answers the same');
select is((select count(*)::int from public.prospect_activities where prospect_id = pg_temp.g('p') and detail = 'reached'), 1, 'and is stored once');
select is((select stage::text from public.owner_prospects where id = pg_temp.g('p')), 'contacted', 'an answered call moves it to contacted');
select is((select array_agg(distinct status)::text from public.seller_requests where prospect_id = pg_temp.g('p')), '{contacted}',
  'and its requests are contacted too');
select public.move_prospect(pg_temp.g('p'), 'interested');
select is((select stage::text from public.owner_prospects where id = pg_temp.g('p')), 'interested', 'then interested, by hand');
select throws_ok($$ select public.move_prospect(pg_temp.g('p'), 'contracted') $$, 'TLV02', null, 'moving a card never makes a client');
select throws_ok($$ select public.move_prospect(pg_temp.g('p'), 'proposal_sent') $$, 'TLV02', null, 'nor a proposal');
select throws_ok($$ update public.prospect_activities set body = 'x' $$, '42501', null, 'the history is not edited');

-- ------------------------------------------------ one agenda
insert into g select 'f', public.schedule_prospect_follow_up(pg_temp.g('p'), 'call', 'Llevar la propuesta', private.today() + 1);
select is(public.schedule_prospect_follow_up(pg_temp.g('p'), 'call', 'Llevar la propuesta', private.today() + 1), pg_temp.g('f'), 'a double tap is one follow-up');
select is((select row(prospect_reference is not null, prospect_name, opportunity_id)::text from public.follow_up_agenda where id = pg_temp.g('f')),
  row(true, 'Propietaria Sintética', null::uuid)::text, 'it shows on the same agenda as the buyers');
select throws_ok($$ select public.schedule_prospect_follow_up(pg_temp.g('p'), 'call', 'Ayer', private.today() - 1) $$, 'TLV03', null, 'not in the past');
select lives_ok($$ select public.reschedule_follow_up(pg_temp.g('f'), private.today() + 2) $$, 'rescheduling works for prospects');
select public.complete_follow_up(pg_temp.g('f'), 'Le interesa el paquete', true);
select is((select status::text from public.follow_ups where id = pg_temp.g('f')), 'done', 'and completing it');
select is((select array_agg(detail order by id)::text from public.prospect_activities where prospect_id = pg_temp.g('p') and kind in ('follow_up', 'call')),
  '{no_answer,reached,scheduled,rescheduled,completed,reached}', 'everything stays in its history');
insert into g select 'ft', public.schedule_prospect_follow_up(pg_temp.g('p'), 'whatsapp', 'Mandar las fotos', private.today());
select is((select row(kind, target_id)::text from public.team_notices where key like 'follow-up:' || pg_temp.g('ft') || '%'),
  row('prospect_follow_up_today', pg_temp.g('p'))::text, 'its notice leads to the prospect, not to an opportunity');
select public.cancel_follow_up(pg_temp.g('ft'));
select is((select count(*)::int from public.team_notices where key like 'follow-up:' || pg_temp.g('ft') || '%'), 0, 'and goes away when it is cancelled');
select throws_ok($$ insert into public.follow_ups (kind, action, due_on) values ('call', 'Sin dueño', current_date) $$, '42501', null,
  'staff cannot write follow-ups directly');
select tests.clear_authentication();
select throws_ok($$ insert into public.follow_ups (kind, action, due_on) values ('call', 'Sin dueño', current_date) $$, '23514', null,
  'and a follow-up belongs to an opportunity or to a prospect');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');

-- ------------------------------------------------ «do not contact»
select public.update_prospect(pg_temp.g('m'), 'company', 'Constructora Sintética SAS', 'Gerente Sintética', '+573000000109',
  'compras@sintetica.test', 'Cali, Valle', null, 3, 'Volquetas', null, 'Pidió que no lo llamen', true);
select throws_ok($$ select public.record_prospect_activity(pg_temp.g('m'), 'call', 'x', true) $$, 'TLV09', null, 'no new contacts after «do not contact»');
select throws_ok($$ select public.schedule_prospect_follow_up(pg_temp.g('m'), 'call', 'Llamar', private.today()) $$, 'TLV09', null, 'nor calls on the agenda');
select lives_ok($$ select public.record_prospect_activity(pg_temp.g('m'), 'note', 'Lo pidió por WhatsApp') $$, 'notes are still possible');
select is((select detail from public.prospect_activities where prospect_id = pg_temp.g('m') and kind = 'update' order by id desc limit 1),
  'do_not_contact', 'and the history says when it was asked');

-- ------------------------------------------------ assignment, losing and reopening
select throws_ok($$ select public.assign_prospect(pg_temp.g('p'), '00000000-0000-4000-8000-0000000000b1') $$, 'TLV01', null, 'only to a member of the team');
select public.assign_prospect(pg_temp.g('p'), '00000000-0000-4000-8000-0000000000a2');
insert into g select 'f2', public.schedule_prospect_follow_up(pg_temp.g('p'), 'visit', 'Ver la máquina', private.today() + 3);
select is((select assigned_to from public.follow_up_agenda where id = pg_temp.g('f2')), '00000000-0000-4000-8000-0000000000a2'::uuid,
  'the agenda shows who is in charge');
select throws_ok($$ select public.close_prospect(pg_temp.g('p'), 'other', '') $$, 'TLV03', null, '«other» needs a note');
select public.close_prospect(pg_temp.g('p'), 'sells_alone', 'Prefiere publicar por su cuenta');
select is((select row(stage, lost_reason)::text from public.owner_prospects where id = pg_temp.g('p')), row('lost', 'sells_alone')::text, 'lost, with its reason');
select is((select status::text from public.follow_ups where id = pg_temp.g('f2')), 'cancelled', 'its pending follow-ups are cancelled');
select lives_ok($$ select public.close_prospect(pg_temp.g('p'), 'price', null) $$, 'closing again changes nothing');
select is((select lost_reason::text from public.owner_prospects where id = pg_temp.g('p')), 'sells_alone', 'the first reason stays');
select throws_ok($$ select public.record_prospect_activity(pg_temp.g('p'), 'call', 'x', true) $$, 'TLV09', null, 'no new conversations on a lost prospect');
select throws_ok($$ select public.schedule_prospect_follow_up(pg_temp.g('p'), 'call', 'Volver a llamar', private.today()) $$, 'TLV09', null, 'nor follow-ups');
select throws_ok($$ select public.reopen_prospect(pg_temp.g('p'), 'x') $$, 'TLV03', null, 'reopening needs a reason');
select public.reopen_prospect(pg_temp.g('p'), 'Volvió a escribir');
select is((select row(stage, lost_reason, closed_at)::text from public.owner_prospects where id = pg_temp.g('p')), row('contacted', null, null)::text,
  'reopened where it was, without the old reason');

select tests.clear_authentication();
select is((select array_agg(action order by occurred_at, id)::text from public.audit_events where resource_type = 'owner_prospect' and resource_id = pg_temp.g('p')),
  '{owner_prospect.created,owner_prospect.contacted,owner_prospect.interested,owner_prospect.lost,owner_prospect.contacted}',
  'every stage is audited');
select throws_ok($$ select public.commercial_today() $$, '42501', null, 'the summary needs staff');

-- ------------------------------------------------ privacy
select throws_ok($$ select private.anonymize_person('+573000000101', 'Pedido de borrado sintético') $$, 'TLV09', null, 'a live prospect is closed first');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
select ok((public.commercial_today() ->> 'prospects_to_contact')::int >= 1, 'the summary counts who is still to call');
select public.close_prospect(pg_temp.g('p'), 'not_interested', null);
select tests.clear_authentication();
select ok(private.anonymize_person('+573000000101', 'Pedido de borrado sintético') > 0, 'then the person is erased');
select is((select row(name, phone_e164, notes, location, machine_types)::text from public.owner_prospects where id = pg_temp.g('p')),
  row('[eliminado]', '+10000000000', null, null, null)::text, 'from the prospect');
select is((select count(*)::int from public.prospect_activities where prospect_id = pg_temp.g('p') and body is not null), 0, 'and from its history');
select is((select count(*)::int from public.follow_ups where prospect_id = pg_temp.g('p') and action <> '[eliminado]'), 0, 'and from its follow-ups');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
select throws_ok($$ select public.convert_seller_request(gen_random_uuid()) $$, 'P0002', null, 'unknown requests are refused');

select * from finish();
rollback;
