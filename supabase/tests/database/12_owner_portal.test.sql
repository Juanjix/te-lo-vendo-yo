-- RFC-005: owner portal and Smart Listing.
begin;
select set_config('storage.allow_delete_query', 'true', true);
select plan(58);

create temp table g (k text primary key, v text);
grant all on g to authenticated, anon;
create function pg_temp.g(p text) returns text language sql as $$ select v from g where k = p $$;
create function pg_temp.set(p text, q text) returns void language sql as $$
  insert into g values (p, q) on conflict (k) do update set v = excluded.v $$;
create function pg_temp.ver() returns timestamptz language sql as $$
  select updated_at from public.asset_revisions where id = pg_temp.g('rev')::uuid $$;
-- Uploads (as the current user) and attaches a photo to a slot; returns the media id.
create function pg_temp.photo(p_slot text, p_file uuid, p_replace uuid default null, p_flags text[] default '{}')
returns uuid language plpgsql as $$
declare
  v_path text := (select auth.uid()) || '/' || pg_temp.g('asset') || '/' || pg_temp.g('rev') || '/' || p_slot || '/' || p_file || '.webp';
begin
  if not exists (select 1 from storage.objects where bucket_id = 'asset-drafts' and name = v_path) then
    insert into storage.objects (bucket_id, name, owner_id) values ('asset-drafts', v_path, auth.uid()::text);
  end if;
  return public.attach_owner_media(pg_temp.g('rev')::uuid, p_slot, v_path, 1000, 1200, 800, '00ff00ff00ff00ff', p_flags, p_replace);
end
$$;

-- ------------------------------------------------ registration
select tests.clear_authentication();
select pg_temp.set('nuevo', tests.create_user('nuevo.propietario@tlv.test',
  '{"display_name": "Nueva", "surname": "Propietaria", "phone": "+573001234567", "privacy_version": "borrador-1", "staff": true, "role": "admin"}',
  '{}')::text);
select results_eq(
  $$ select display_name, surname, phone_e164, privacy_version, privacy_accepted_at is not null from public.profiles where id = pg_temp.g('nuevo')::uuid $$,
  $$ values ('Nueva'::text, 'Propietaria'::text, '+573001234567'::text, 'borrador-1'::text, true) $$,
  'sign-up creates the profile with the accepted text version');
select is((select count(*)::int from public.staff_members where user_id = pg_temp.g('nuevo')::uuid), 0,
  'sign-up never grants staff, whatever the metadata says');
select tests.authenticate_as(pg_temp.g('nuevo')::uuid);
select lives_ok($$ update public.profiles set surname = 'Nueva', location_department = 'Antioquia', location_city = 'Medellín'
  where id = auth.uid() $$, 'an owner edits their commercial location');
select throws_ok($$ update public.profiles set privacy_accepted_at = now() where id = auth.uid() $$, '42501', null,
  'an owner cannot rewrite their consent record');
select is(tests.affected_rows($$ update public.profiles set surname = 'X' where id = '00000000-0000-4000-8000-0000000000b1' $$), 0,
  'an owner cannot edit another profile');

-- ------------------------------------------------ start (idempotent)
select pg_temp.set('asset', public.start_owner_listing('cccccccc-0000-4000-8000-000000000001', 'machinery', 'excavadoras-orugas')::text);
select is(public.start_owner_listing('cccccccc-0000-4000-8000-000000000001', 'machinery', 'excavadoras-orugas')::text, pg_temp.g('asset'),
  'repeating the same creation request returns the same listing');
select is((select count(*)::int from public.my_listings), 1, 'and creates only one');
select pg_temp.set('rev', (select revision_id::text from public.my_listings));
select throws_ok($$ select public.start_owner_listing(gen_random_uuid(), 'machinery', 'carros') $$, 'TLV01', null,
  'the category must belong to the kind');
select tests.authenticate_as_anon();
select throws_ok($$ select public.start_owner_listing(gen_random_uuid(), 'vehicle', 'carros') $$, '42501', null,
  'anonymous visitors cannot create listings');

-- ------------------------------------------------ autosave
select tests.authenticate_as(pg_temp.g('nuevo')::uuid);
select pg_temp.set('v0', pg_temp.ver()::text);
select lives_ok($$ select public.save_owner_draft(pg_temp.g('rev')::uuid, pg_temp.ver(), '{"brand": "Marca de ejemplo", "year": 2018}') $$,
  'a partial save stores only the fields sent');
update public.asset_revisions set model = 'Modelo demo' where id = pg_temp.g('rev')::uuid;
select lives_ok($$ select public.save_owner_draft(pg_temp.g('rev')::uuid, pg_temp.ver(), '{"hours_used": 8450}') $$, 'specs are saved the same way');
select results_eq(
  $$ select r.brand, r.model, r.year::int, s.hours_used from public.asset_revisions r join public.machinery_specs s on s.revision_id = r.id
     where r.id = pg_temp.g('rev')::uuid $$,
  $$ values ('Marca de ejemplo'::text, 'Modelo demo'::text, 2018, 8450) $$, 'and never erase the rest');
-- now() is constant inside a transaction, so an old version is simulated explicitly.
select throws_ok($$ select public.save_owner_draft(pg_temp.g('rev')::uuid, '2020-01-01', '{"brand": "Otra"}') $$, 'TLV06', null,
  'a save based on an old version is rejected');
select lives_ok($$ select public.save_owner_draft(pg_temp.g('rev')::uuid, '2020-01-01', '{"brand": "Marca de ejemplo"}') $$,
  'repeating a save that was already stored is harmless');
select lives_ok($$ select public.save_owner_draft(pg_temp.g('rev')::uuid, pg_temp.ver(),
  '{"status": "approved", "owner_id": null, "asset_id": "x", "declaration_version": "x"}') $$, 'unknown keys are ignored');
select is((select status::text from public.asset_revisions where id = pg_temp.g('rev')::uuid), 'draft', 'and cannot change the state');
select throws_ok($$ select public.save_owner_draft(pg_temp.g('rev')::uuid, pg_temp.ver(), '{"year": 1200}') $$, '23514', null,
  'out of range values are rejected by the constraints');
select lives_ok($$ select public.save_owner_draft(pg_temp.g('rev')::uuid, pg_temp.ver(), '{"category_code": "miniexcavadoras"}') $$,
  'the category can change before the first approval');
select throws_ok($$ select public.save_owner_draft(pg_temp.g('rev')::uuid, pg_temp.ver(), '{"category_code": "carros"}') $$, 'TLV01', null,
  'but not to another kind');

-- ------------------------------------------------ isolation
select tests.authenticate_as('00000000-0000-4000-8000-0000000000b1');
select throws_ok($$ select public.save_owner_draft(pg_temp.g('rev')::uuid, now(), '{"brand": "Intruso"}') $$, 'P0002', null,
  'another owner cannot save my draft');
select throws_ok($$ select public.discard_owner_draft(pg_temp.g('rev')::uuid) $$, 'P0002', null, 'nor discard it');
select throws_ok($$ select public.owner_listing_missing(pg_temp.g('rev')::uuid) $$, 'P0002', null, 'nor ask what is missing');
select throws_ok($$ select public.submit_owner_listing(pg_temp.g('rev')::uuid, now(), 'declaracion') $$, 'P0002', null, 'nor submit it');
select throws_ok($$ select pg_temp.photo('machinery.side', 'dddddddd-0000-4000-8000-000000000099') $$, '42501', null,
  'nor upload photos into it');
select is((select count(*)::int from public.my_listings where asset_id = pg_temp.g('asset')::uuid), 0, 'nor see it in their list');
select is((select count(*)::int from public.moderation_queue), 0, 'an owner sees no moderation queue');
select throws_ok($$ select * from public.owner_contact(pg_temp.g('asset')::uuid) $$, '42501', null, 'an owner cannot read contacts');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
select throws_ok($$ select public.save_owner_draft(pg_temp.g('rev')::uuid, now(), '{"brand": "Equipo"}') $$, 'P0002', null,
  'staff cannot silently edit the content of an owner');
select throws_ok($$ select public.save_managed_draft(pg_temp.g('rev')::uuid, now(), '{"brand": "Equipo"}') $$, 'P0002', null,
  'not even with the staff editor');

-- ------------------------------------------------ photos
select tests.authenticate_as(pg_temp.g('nuevo')::uuid);
select pg_temp.set('side', pg_temp.photo('machinery.side', 'dddddddd-0000-4000-8000-000000000001', null, '{dark}')::text);
select is(pg_temp.photo('machinery.side', 'dddddddd-0000-4000-8000-000000000001')::text, pg_temp.g('side'),
  'repeating an upload returns the same photo');
select throws_ok($$ select pg_temp.photo('machinery.side', 'dddddddd-0000-4000-8000-000000000002') $$, 'TLV02', null,
  'a slot takes one photo unless it is a replacement');
select pg_temp.set('side2', pg_temp.photo('machinery.side', 'dddddddd-0000-4000-8000-000000000002', pg_temp.g('side')::uuid)::text);
select is((select count(*)::int from public.asset_media where id = pg_temp.g('side')::uuid), 0, 'the replaced photo is gone');
select pg_temp.photo('machinery.overall-34', 'dddddddd-0000-4000-8000-000000000003');
select is((select rm.slot_id from public.revision_media rm where rm.revision_id = pg_temp.g('rev')::uuid order by position limit 1),
  'machinery.overall-34', 'the general view is always the cover');
select throws_ok($$ select public.attach_owner_media(pg_temp.g('rev')::uuid, 'machinery.rear',
  auth.uid() || '/' || pg_temp.g('asset') || '/' || pg_temp.g('rev') || '/machinery.rear/dddddddd-0000-4000-8000-000000000098.webp',
  1, 1200, 800, null, '{}') $$, 'TLV01', null, 'a photo needs its file in storage');
select throws_ok($$ select pg_temp.photo('vehicle.left', 'dddddddd-0000-4000-8000-000000000097') $$, '42501', null,
  'a photo slot of another kind is rejected');
select is(tests.affected_rows(format($$ delete from storage.objects where bucket_id = 'asset-drafts' and name like %L $$,
  '%/machinery.overall-34/%')), 0, 'a file in use cannot be deleted');
select is(tests.affected_rows(format($$ delete from storage.objects where bucket_id = 'asset-drafts' and name like %L $$,
  '%/dddddddd-0000-4000-8000-000000000001.webp')), 1, 'a replaced file can');

-- ------------------------------------------------ submission
select throws_ok($$ select public.submit_owner_listing(pg_temp.g('rev')::uuid, pg_temp.ver(), 'declaracion-1') $$, 'TLV03', null,
  'an incomplete listing cannot be sent');
select ok(public.owner_listing_missing(pg_temp.g('rev')::uuid) @> array['title', 'condition', 'operating_state', 'known_defects', 'photo:machinery.cab'],
  'the owner is told exactly what is missing, photos included');
select throws_ok($$ select public.submit_revision(pg_temp.g('rev')::uuid) $$, '42501', null,
  'the staff submission is not a way around the owner rules');
select public.save_owner_draft(pg_temp.g('rev')::uuid, pg_temp.ver(),
  '{"title": "[Sintético] Miniexcavadora", "condition": "good", "operating_state": "working", "no_known_defects": true,
    "location_department": "Antioquia", "location_city": "Medellín", "hours_used": null, "usage_unknown": true,
    "owner_note": "Nota solo para el equipo", "maintenance": "partial"}');
select pg_temp.photo('machinery.rear', 'dddddddd-0000-4000-8000-000000000004');
select pg_temp.photo('machinery.cab', 'dddddddd-0000-4000-8000-000000000005');
select pg_temp.photo('machinery.hour-meter', 'dddddddd-0000-4000-8000-000000000006');
select pg_temp.photo('machinery.undercarriage', 'dddddddd-0000-4000-8000-000000000007');
select pg_temp.photo('machinery.id-plate', 'dddddddd-0000-4000-8000-000000000008');
select is(public.owner_listing_missing(pg_temp.g('rev')::uuid), '{}'::text[], 'unknown hours are an accepted, honest answer');
select throws_ok($$ select public.submit_owner_listing(pg_temp.g('rev')::uuid, pg_temp.ver(), '') $$, 'TLV03', null,
  'the declaration is required');
select throws_ok($$ select public.submit_owner_listing(pg_temp.g('rev')::uuid, '2020-01-01', 'declaracion-1') $$, 'TLV06', null,
  'what is sent is what was reviewed');
select is(public.submit_owner_listing(pg_temp.g('rev')::uuid, pg_temp.ver(), 'declaracion-1')::text, 'submitted', 'a complete listing is sent');
select throws_ok($$ select public.submit_owner_listing(pg_temp.g('rev')::uuid, pg_temp.ver(), 'declaracion-1') $$, 'TLV02', null, 'only once');
select throws_ok($$ select public.approve_revision(pg_temp.g('rev')::uuid) $$, '42501', null, 'the owner cannot approve it');
select throws_ok($$ select public.publish_revision(pg_temp.g('rev')::uuid) $$, '42501', null, 'nor publish it');

-- ------------------------------------------------ corrections
select throws_ok($$ select public.request_listing_corrections(pg_temp.g('rev')::uuid, '[{"kind":"general","message":"Hola"}]') $$, '42501', null,
  'only staff ask for corrections');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
select is((select photo_count from public.moderation_queue where asset_id = pg_temp.g('asset')::uuid), 7, 'staff see it in the queue');
select throws_ok($$ select public.request_listing_corrections(pg_temp.g('rev')::uuid, '[{"kind":"photo","target":"vehicle.left","message":"No es de este tipo"}]') $$,
  'TLV01', null, 'a correction must point to a photo of this kind');
select public.request_listing_corrections(pg_temp.g('rev')::uuid,
  '[{"kind":"field","target":"model","message":"Falta la referencia completa."},
    {"kind":"photo","target":"machinery.cab","message":"No se ve el tablero."},
    {"kind":"general","message":"Contanos si está trabajando."}]', '', 'nota interna');
select tests.authenticate_as(pg_temp.g('nuevo')::uuid);
select is((select count(*)::int from public.revision_corrections), 3, 'the owner reads each correction');
select is((select count(*)::int from public.moderation_notes), 0, 'but not the internal note');
select throws_ok($$ select public.submit_owner_listing(pg_temp.g('rev')::uuid, pg_temp.ver(), 'declaracion-1') $$, 'TLV03', null,
  'it cannot be sent again with pending corrections');
select public.save_owner_draft(pg_temp.g('rev')::uuid, pg_temp.ver(), '{"model": "Modelo demo 35"}');
select pg_temp.photo('machinery.cab', 'dddddddd-0000-4000-8000-000000000009',
  (select media_id from public.revision_media where slot_id = 'machinery.cab' and revision_id = pg_temp.g('rev')::uuid));
select is((select string_agg(target_kind, ',') from public.revision_corrections where resolved_at is null), 'general',
  'changing the field or the photo resolves its correction');
select public.set_correction_resolved((select id from public.revision_corrections where resolved_at is null), true);
select throws_ok($$ update public.revision_corrections set message = 'x' $$, '42501', null, 'an owner cannot rewrite a correction');
select is(public.submit_owner_listing(pg_temp.g('rev')::uuid, pg_temp.ver(), 'declaracion-1')::text, 'submitted', 'and the listing goes back to review');

-- ------------------------------------------------ quota and discard
select tests.clear_authentication();
select pg_temp.set('otra', tests.create_user('cupo@tlv.test')::text);
select tests.authenticate_as(pg_temp.g('otra')::uuid);
select public.start_owner_listing(gen_random_uuid(), 'vehicle', 'carros') from generate_series(1, 15);
select throws_ok($$ select public.start_owner_listing(gen_random_uuid(), 'vehicle', 'carros') $$, 'TLV07', null,
  'unfinished listings per owner are limited');
select public.discard_owner_draft((select revision_id from public.my_listings limit 1));
select is((select count(*)::int from public.my_listings), 14, 'discarding an unsent listing removes it');

select * from finish();
rollback;
