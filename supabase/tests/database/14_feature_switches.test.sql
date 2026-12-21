-- RFC-005.1: the switches close the operations in the database, not only the screens.
begin;
select set_config('storage.allow_delete_query', 'true', true);
select plan(32);

create temp table g (k text primary key, v text);
grant all on g to authenticated, anon;
create function pg_temp.g(p text) returns text language sql as $$ select v from g where k = p $$;
create function pg_temp.ask(p_phone text) returns text language sql as $$
  select public.submit_listing_inquiry('tlv-0001', gen_random_uuid(), 'information', 'Compradora Sintética',
    p_phone, 'Consulta sintética', 'consulta-1', null) $$;

-- ------------------------------------------------ default and control
select is((select column_default from information_schema.columns
  where table_schema = 'private' and table_name = 'feature_switches' and column_name = 'enabled'), 'false', 'closed by default');
delete from private.feature_switches where feature = 'buyer_inquiries';
select is(private.feature_enabled('buyer_inquiries'), false, 'a missing switch counts as closed');
insert into private.feature_switches (feature) values ('buyer_inquiries');
select is(private.feature_enabled('buyer_inquiries'), false, 'a new switch starts closed');
select throws_ok($$ select private.set_feature('buyer_inquiries', true, '') $$, 'TLV01', null, 'opening needs a reason');
select throws_ok($$ select private.set_feature('todo', true, 'prueba') $$, 'P0002', null, 'unknown features are rejected');
select private.set_feature('buyer_inquiries', true, 'prueba sintética');
select is((select new_state from public.audit_events where action = 'feature.opened' and resource_type = 'feature:buyer_inquiries' order by id desc limit 1),
  'open', 'every change is in the audit trail');
select ok(not has_function_privilege(r, 'private.set_feature(text, boolean, text)', 'EXECUTE')
  and not has_table_privilege(r, 'private.feature_switches', 'SELECT, INSERT, UPDATE, DELETE'), r || ' cannot read or change the switches')
from unnest(array['anon', 'authenticated', 'service_role']) r;

-- ------------------------------------------------ a draft made while open
select tests.authenticate_as('00000000-0000-4000-8000-0000000000b1');
insert into g values ('asset', public.start_owner_listing(gen_random_uuid(), 'vehicle', 'carros')::text);
insert into g select 'rev', id from public.asset_revisions where asset_id = pg_temp.g('asset')::uuid;
insert into g values ('path', '00000000-0000-4000-8000-0000000000b1/' || pg_temp.g('asset') || '/' || pg_temp.g('rev') || '/vehicle.left/' || gen_random_uuid() || '.webp');
select lives_ok($$ insert into storage.objects (bucket_id, name, owner_id) values ('asset-drafts', pg_temp.g('path'), auth.uid()::text) $$,
  'open: the owner uploads a photo');

-- ------------------------------------------------ portal closed
select tests.clear_authentication();
select private.set_feature('owner_portal', false, 'prueba sintética');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000b1');
select throws_ok($$ select public.start_owner_listing(gen_random_uuid(), 'vehicle', 'carros') $$, 'TLV08', null, 'closed: no new listing through the function');
select throws_ok($$ insert into public.assets (kind, category_code, owner_id) values ('vehicle', 'carros', auth.uid()) $$, 'TLV08', null, 'nor writing the table directly');
select throws_ok($$ select public.save_owner_draft(pg_temp.g('rev')::uuid, (select updated_at from public.asset_revisions where id = pg_temp.g('rev')::uuid), '{"brand": "X"}') $$,
  'TLV08', null, 'nor autosave');
select throws_ok($$ update public.asset_revisions set brand = 'X' where id = pg_temp.g('rev')::uuid $$, 'TLV08', null, 'nor a direct update');
select throws_ok($$ update public.vehicle_specs set mileage_km = 1 where revision_id = pg_temp.g('rev')::uuid $$, 'TLV08', null, 'nor the specifications');
select throws_ok($$ insert into public.asset_private_details (asset_id, plate) values (pg_temp.g('asset')::uuid, 'AAA000') $$, 'TLV08', null, 'nor private details');
select throws_ok($$ select public.attach_owner_media(pg_temp.g('rev')::uuid, 'vehicle.left', pg_temp.g('path'), 1000, 1200, 800, '00ff00ff00ff00ff', '{}', null) $$,
  'TLV08', null, 'nor attaching a photo');
select throws_ok($$ select public.discard_owner_draft(pg_temp.g('rev')::uuid) $$, 'TLV08', null, 'nor discarding');
select throws_ok($$ update public.profiles set surname = 'X' where id = auth.uid() $$, 'TLV08', null, 'nor the profile');
select throws_ok($$ insert into storage.objects (bucket_id, name, owner_id)
  values ('asset-drafts', replace(pg_temp.g('path'), '.webp', '.jpg'), auth.uid()::text) $$, '42501', null, 'Storage rejects new photos');
select throws_ok($$ insert into storage.objects (bucket_id, name, owner_id)
  values ('asset-documents', auth.uid() || '/' || pg_temp.g('asset') || '/' || gen_random_uuid() || '.pdf', auth.uid()::text) $$, '42501', null, 'and new documents');
delete from storage.objects where name = pg_temp.g('path');
select is((select count(*)::int from storage.objects where name = pg_temp.g('path')), 1, 'and deleting');
select is((select count(*)::int from public.my_listings where asset_id = pg_temp.g('asset')::uuid), 1, 'their own data stays readable');
select lives_ok($$ select public.complete_listing_step(pg_temp.g('rev')::uuid, 'datos') $$, 'a late step event does not fail');

select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
select is((select count(*)::int from public.product_events where name = 'listing_step_completed' and asset_id = pg_temp.g('asset')::uuid), 0, 'but is not recorded');
select lives_ok($$ select public.create_managed_asset('machinery', (select code from public.asset_categories where kind = 'machinery' and active limit 1), 'Activo sintético') $$,
  'the team keeps working with the portal closed');
select lives_ok($$ select public.request_revision_changes((select id from public.asset_revisions where status = 'submitted' limit 1), 'Mensaje sintético', null) $$,
  'and moderates what was already sent');
select lives_ok($$ update public.profiles set display_name = display_name where id = auth.uid() $$, 'and edits their own profile');

-- ------------------------------------------------ inquiries
select tests.authenticate_as_anon();
select matches(pg_temp.ask('+573001110001'), '^CON-', 'open: the inquiry is stored although the portal is closed');
select is(public.open_features(), array['buyer_inquiries', 'seller_requests'], 'visitors can only see what is open');
select tests.clear_authentication();
select private.set_feature('buyer_inquiries', false, 'prueba sintética');
select tests.authenticate_as_anon();
select throws_ok($$ select pg_temp.ask('+573001110002') $$, 'TLV08', null, 'closed: a direct call is rejected');
select tests.clear_authentication();
select is((select count(*)::int from public.leads where phone_e164 = '+573001110002'), 0, 'and stores nothing');

select * from finish();
rollback;
