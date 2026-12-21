-- RFC-005: buyer inquiries and product events.
begin;
select plan(39);

create function pg_temp.ask(p_key uuid, p_phone text default '+573001234567', p_slug text default 'tlv-0001',
  p_message text default 'Hola', p_consent text default 'consulta-1', p_client text default null)
returns text language sql as $$
  select public.submit_listing_inquiry(p_slug, p_key, 'information', 'Persona de prueba', p_phone, p_message, p_consent, p_client)
$$;

-- ------------------------------------------------ anonymous
select tests.authenticate_as_anon();
select matches(pg_temp.ask('eeeeeeee-0000-4000-8000-000000000001'), '^CON-[0-9]{5,}$', 'an anonymous visitor sends an inquiry and gets a receipt');
select is(pg_temp.ask('eeeeeeee-0000-4000-8000-000000000001'), pg_temp.ask('eeeeeeee-0000-4000-8000-000000000001'), 'the same request gives the same receipt');
select is(pg_temp.ask('eeeeeeee-0000-4000-8000-000000000002'), pg_temp.ask('eeeeeeee-0000-4000-8000-000000000001'),
  'the same question from the same person the same day is one inquiry');
select throws_ok($$ select pg_temp.ask('eeeeeeee-0000-4000-8000-000000000001', '+573009999999') $$, 'TLV01', null,
  'somebody else''s key reveals nothing');
select throws_ok($$ select pg_temp.ask(gen_random_uuid(), '+573001234567', 'veh-0001') $$, 'P0002', null, 'no inquiries on an unpublished asset');
select throws_ok($$ select pg_temp.ask(gen_random_uuid(), '+573001234567', 'no-existe') $$, 'P0002', null, 'nor on one that does not exist');
select throws_ok($$ select pg_temp.ask(gen_random_uuid(), '3001234567') $$, '23514', null, 'the phone format is enforced');
select throws_ok($$ select pg_temp.ask(gen_random_uuid(), '+573001234567', 'tlv-0001', repeat('x', 601)) $$, '23514', null, 'the message length is enforced');
select throws_ok($$ select pg_temp.ask(gen_random_uuid(), '+573001234567', 'tlv-0001', 'Otra', '') $$, 'TLV03', null, 'consent is required');
select throws_ok($$ select * from public.leads $$, '42501', null, 'an anonymous visitor cannot read inquiries');
select throws_ok($$ select * from public.lead_inbox $$, '42501', null, 'nor the inbox');
select throws_ok($$ insert into public.leads (asset_id) values (gen_random_uuid()) $$, '42501', null, 'nor write them directly');
select throws_ok($$ select * from public.product_events $$, '42501', null, 'nor read product events');
select throws_ok($$ select public.set_lead_status(gen_random_uuid(), 'archived') $$, '42501', null, 'nor change their state');

-- limits
select throws_ok($$ select pg_temp.ask(gen_random_uuid(), '+5730011111' || lpad(i::text, 2, '0'), 'tlv-0001', 'm', 'consulta-1', '203.0.113.7')
  from generate_series(1, 7) i $$, 'TLV07', null, 'one address cannot send inquiries without limit');
select lives_ok($$ select pg_temp.ask(gen_random_uuid(), '+5730011111' || lpad(i::text, 2, '0'), 'tlv-0001', 'm', 'consulta-1', '203.0.113.8')
  from generate_series(1, 6) i $$, 'the limit leaves room for normal use');
select throws_ok($$ select pg_temp.ask(gen_random_uuid(), '+573002222222', 'tlv-0001', 'distinto ' || i) from generate_series(1, 9) i $$,
  'TLV07', null, 'nor one phone, even when the address is unknown');
select tests.clear_authentication();
select is((select count(*)::int from private.rate_hits where client like '%203.0.113%'), 0, 'addresses are never stored');

-- ------------------------------------------------ owners
select tests.authenticate_as('00000000-0000-4000-8000-0000000000b1');
select is((select count(*)::int from public.leads), 0, 'the owner of the asset does not read inquiries');
select is((select count(*)::int from public.lead_inbox), 0, 'nor the inbox');
select is((select count(*)::int from public.lead_notes), 0, 'nor the notes');
select throws_ok($$ select public.add_lead_note((select gen_random_uuid()), 'x') $$, '42501', null, 'nor write notes');
select is((select count(*)::int from public.product_events), 0, 'nor product events');
select throws_ok($$ insert into public.product_events (name) values ('listing_published') $$, '42501', null, 'nobody writes events directly');

-- ------------------------------------------------ staff
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
create temp table l as select id from public.leads where phone_e164 = '+573001234567';
select is((select count(*)::int from l), 1, 'staff see one inquiry, not one per retry');
select results_eq($$ select asset_reference, status::text, source_channel, consent_version from public.lead_inbox where id = (select id from l) $$,
  $$ values ('TLV-0001'::text, 'new'::text, 'listing_form'::text, 'consulta-1'::text) $$, 'with asset, state, channel and consent version');
select lives_ok($$ select public.add_lead_note((select id from l), 'Nota sintética') $$, 'staff add an internal note');
select lives_ok($$ select public.set_lead_status((select id from l), 'contacted') $$, 'new → contacted');
select ok((select contacted_at is not null and contacted_by = '00000000-0000-4000-8000-0000000000a1' from public.leads where id = (select id from l)),
  'who and when are recorded');
select throws_ok($$ select public.set_lead_status((select id from l), 'new') $$, 'TLV02', null, 'contacted → new is not allowed');
select lives_ok($$ select public.set_lead_status((select id from l), 'archived') $$, 'contacted → archived');
select throws_ok($$ update public.leads set status = 'new' $$, '42501', null, 'the state only changes through the function');
select is((select string_agg(action, ',' order by id) from public.audit_events where resource_id = (select id from l)),
  'lead.received,lead.contacted,lead.archived', 'every step is in the audit trail');

-- ------------------------------------------------ events
select is((select count(*)::int from public.product_events e where e.name = 'lead_received'), (select count(*)::int from public.leads),
  'one lead_received per inquiry');
select tests.authenticate_as_anon();
select throws_ok($$ select public.record_public_signal('lead_received', 'tlv-0001') $$, 'TLV01', null, 'visitors cannot forge a lead event');
select throws_ok($$ select public.record_public_signal('listing_published', 'tlv-0001') $$, 'TLV01', null, 'nor a publication');
select public.record_public_signal('whatsapp_clicked', 'tlv-0001');
select public.record_public_signal('whatsapp_clicked', 'veh-0001');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
select is((select count(*)::int from public.product_events where name = 'whatsapp_clicked'), 1, 'a click on a public listing is recorded as a click');
select is((select count(*)::int from public.leads where created_at >= now()), (select count(*)::int from public.product_events where name = 'lead_received' and occurred_at >= now()),
  'and creates no inquiry');
select is(
  (select array_agg(column_name::text order by column_name)::text from information_schema.columns
   where table_schema = 'public' and table_name = 'product_events'),
  '{asset_id,dedupe_key,detail,id,kind,name,occurred_at}', 'events have no place for personal data');

select * from finish();
rollback;
