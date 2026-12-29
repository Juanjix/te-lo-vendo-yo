-- Product Experience V1: optional technical fields. Every rule has a negative case.
begin;
select no_plan();

create temp table t (k text primary key, v text);
grant all on t to anon, authenticated;
create function pg_temp.g(p text) returns text language sql as $$ select v from t where k = p $$;
create function pg_temp.ver(p text) returns timestamptz language sql as $$
  select updated_at from public.asset_revisions where id = pg_temp.g(p)::uuid $$;

-- ------------------------------------------------------------------ staff: vehicle
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
insert into t select 'veh', public.create_managed_asset('vehicle', 'camionetas', 'Camioneta de prueba')::text;
insert into t select 'vrev', latest_revision_id::text from public.staff_inventory where asset_id = pg_temp.g('veh')::uuid;

select is((select drivetrain::text from public.vehicle_specs where revision_id = pg_temp.g('vrev')::uuid), null,
  'a new vehicle starts with no drivetrain: unknown stays empty');
select throws_ok(format($$ select public.save_managed_draft(%L, %L, '{"drivetrain":"6x6"}') $$, pg_temp.g('vrev'), pg_temp.ver('vrev')),
  '22P02', null, 'an unknown drivetrain is rejected');
select throws_ok(format($$ select public.save_managed_draft(%L, %L, '{"engine_cc":"10"}') $$, pg_temp.g('vrev'), pg_temp.ver('vrev')),
  '23514', null, 'an impossible displacement is rejected');
select throws_ok(format($$ select public.save_managed_draft(%L, %L, %L) $$, pg_temp.g('vrev'), pg_temp.ver('vrev'), jsonb_build_object('color', repeat('x', 41))),
  '23514', null, 'a colour longer than 40 characters is rejected');
select lives_ok(format($$ select public.save_managed_draft(%L, %L, '{"title":"Camioneta de prueba","brand":"Marca","model":"M1","year":"2019",
  "condition":"good","location_department":"Antioquia","location_city":"Medellín","asking_price_cop":"152000000","price_visibility":"shown",
  "mileage_km":"98000","transmission":"manual","fuel":"diesel","known_defects":"Rayones",
  "drivetrain":"4x4","engine_cc":"2393","color":" Plata "}') $$, pg_temp.g('vrev'), pg_temp.ver('vrev')),
  'staff saves the new vehicle fields');
select results_eq(
  format($$ select drivetrain::text, engine_cc, color from public.vehicle_specs where revision_id = %L $$, pg_temp.g('vrev')),
  $$ values ('4x4'::text, 2393, 'Plata'::text) $$,
  'the vehicle fields are stored, the colour trimmed');
select lives_ok(format($$ select public.save_managed_draft(%L, %L, '{"color":""}') $$, pg_temp.g('vrev'), pg_temp.ver('vrev')),
  'clearing the colour is allowed');
select is((select color from public.vehicle_specs where revision_id = pg_temp.g('vrev')::uuid), null,
  'an empty colour is stored as unknown, never as an invented value');
select lives_ok(format($$ select public.save_managed_draft(%L, %L, '{"color":"Plata"}') $$, pg_temp.g('vrev'), pg_temp.ver('vrev')),
  'the colour can be set again');

-- ------------------------------------------------------------------ staff: machinery
insert into t select 'mach', public.create_managed_asset('machinery', 'excavadoras-orugas', 'Excavadora de prueba')::text;
insert into t select 'mrev', latest_revision_id::text from public.staff_inventory where asset_id = pg_temp.g('mach')::uuid;
select throws_ok(format($$ select public.save_managed_draft(%L, %L, '{"net_power_kw":"0"}') $$, pg_temp.g('mrev'), pg_temp.ver('mrev')),
  '23514', null, 'a net power of zero is rejected');
select throws_ok(format($$ select public.save_managed_draft(%L, %L, %L) $$, pg_temp.g('mrev'), pg_temp.ver('mrev'), jsonb_build_object('engine_model', repeat('x', 61))),
  '23514', null, 'an engine model longer than 60 characters is rejected');
select lives_ok(format($$ select public.save_managed_draft(%L, %L, '{"engine_model":"Cat C4.4","net_power_kw":"109"}') $$, pg_temp.g('mrev'), pg_temp.ver('mrev')),
  'staff saves the new machinery fields');
select results_eq(
  format($$ select engine_model, net_power_kw from public.machinery_specs where revision_id = %L $$, pg_temp.g('mrev')),
  $$ values ('Cat C4.4'::text, 109) $$, 'the machinery fields are stored');

-- ------------------------------------------------------------------ versioning: fields travel with the revision
select public.submit_revision(pg_temp.g('vrev')::uuid);
select throws_ok(format($$ select public.save_managed_draft(%L, %L, '{"color":"Rojo"}') $$, pg_temp.g('vrev'), pg_temp.ver('vrev')),
  null, null, 'a submitted revision cannot change its technical fields');
select public.approve_revision(pg_temp.g('vrev')::uuid);
select is(tests.affected_rows(format($$ update public.vehicle_specs set color = 'Rojo' where revision_id = %L $$, pg_temp.g('vrev'))), 0,
  'an approved revision cannot be edited directly');
insert into t select 'vrev2', public.create_revision_from_latest(pg_temp.g('veh')::uuid)::text;
select results_eq(
  format($$ select drivetrain::text, engine_cc, color from public.vehicle_specs where revision_id = %L $$, pg_temp.g('vrev2')),
  $$ values ('4x4'::text, 2393, 'Plata'::text) $$,
  'a new revision starts from the approved technical fields');
select lives_ok(format($$ select public.save_managed_draft(%L, %L, '{"color":"Rojo"}') $$, pg_temp.g('vrev2'), pg_temp.ver('vrev2')),
  'the new revision can change them');
select is((select color from public.vehicle_specs where revision_id = pg_temp.g('vrev')::uuid), 'Plata',
  'the approved revision keeps its own values');

-- ------------------------------------------------------------------ owners
select tests.authenticate_as('00000000-0000-4000-8000-0000000000b1');
select throws_ok(format($$ select public.save_managed_draft(%L, now(), '{"color":"Verde"}') $$, pg_temp.g('vrev2')),
  '42501', null, 'an owner cannot edit the technical fields of a managed asset');
select is(tests.affected_rows(format($$ update public.vehicle_specs set color = 'Verde' where revision_id = %L $$, pg_temp.g('vrev2'))), 0,
  'nor write them directly');
insert into t select 'own', public.start_owner_listing('cccccccc-0000-4000-8000-0000000000e1', 'vehicle', 'camionetas')::text;
insert into t select 'orev', (select revision_id::text from public.my_listings where asset_id = pg_temp.g('own')::uuid);
select lives_ok(format($$ select public.save_owner_draft(%L, %L, '{"drivetrain":"awd","engine_cc":1998}') $$, pg_temp.g('orev'), pg_temp.ver('orev')),
  'an owner fills the new fields of their own draft');
select results_eq(
  format($$ select drivetrain::text, engine_cc from public.vehicle_specs where revision_id = %L $$, pg_temp.g('orev')),
  $$ values ('awd'::text, 1998) $$, 'the owner values are stored');
select throws_ok(format($$ select public.save_owner_draft(%L, %L, '{"engine_cc":99999}') $$, pg_temp.g('orev'), pg_temp.ver('orev')),
  '23514', null, 'the same limits apply to owners');

-- ------------------------------------------------------------------ public projection
select tests.authenticate_as_anon();
select is(
  (select array_agg(column_name::text order by column_name)::text from information_schema.columns
   where table_schema = 'public' and table_name = 'public_listings'
     and column_name in ('drivetrain', 'engine_cc', 'color', 'engine_model', 'net_power_kw')),
  '{color,drivetrain,engine_cc,engine_model,net_power_kw}', 'the public projection exposes the new fields');
select is((select count(*)::int from public.public_listings where color = 'Plata' or engine_model = 'Cat C4.4'), 0,
  'an approved but unpublished revision is not projected');
select throws_ok($$ select color from public.vehicle_specs $$, '42501', null, 'anonymous cannot read the spec tables directly');

select * from finish();
rollback;
