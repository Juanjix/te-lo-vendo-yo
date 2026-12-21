-- RFC-004 closure: what happens when a publication fails, is interrupted or competes with another.
begin;
select no_plan();
select set_config('storage.allow_delete_query', 'true', true);

create temp table t (k text primary key, v text);
grant all on t to anon, authenticated;
create function pg_temp.g(p text) returns text language sql as $$ select v from t where k = p $$;
create function pg_temp.upload(p_widths int[]) returns void language sql as $$
  insert into storage.objects (bucket_id, name)
  select 'listing-media', format('%s/%s/%s.webp', pg_temp.g('asset'), pg_temp.g('m'), w) from unnest(p_widths) w $$;
create function pg_temp.remove_public() returns int language sql as $$
  select tests.affected_rows(format('delete from storage.objects where bucket_id = ''listing-media'' and name like %L', pg_temp.g('asset') || '/%')) $$;
create function pg_temp.approve(p_rev uuid) returns void language plpgsql as $$
begin
  perform public.save_managed_draft(p_rev, (select updated_at from public.asset_revisions where id = p_rev),
    '{"title":"Camioneta de prueba","brand":"Marca","model":"M1","year":"2018","condition":"good","location_department":"Antioquia",
      "location_city":"Medellín","mileage_km":"10","transmission":"manual","fuel":"diesel"}');
  perform public.submit_revision(p_rev);
  perform public.approve_revision(p_rev);
end $$;

select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
insert into t select 'asset', public.create_managed_asset('vehicle', 'camionetas', 'Camioneta de prueba')::text;
insert into t select 'rev', id::text from public.asset_revisions where asset_id = pg_temp.g('asset')::uuid;
insert into t select 'path', format('staff/%s/%s/photos/aaaaaaaa-0000-4000-8000-000000000001.webp', pg_temp.g('asset'), pg_temp.g('rev'));
insert into storage.objects (bucket_id, name) values ('asset-drafts', pg_temp.g('path'));
insert into t select 'm', public.attach_managed_media(pg_temp.g('rev')::uuid, pg_temp.g('path'), 100, 800, 600)::text;
select pg_temp.approve(pg_temp.g('rev')::uuid);
select public.record_commercial_authorization(pg_temp.g('asset')::uuid, 'ACUERDO-PRUEBA');

-- ------------------------------------------------------------------ interrupted upload
select pg_temp.upload(array[480]);
select is((select count(*)::int from public.stale_public_files(pg_temp.g('asset')::uuid)), 1, 'an unrecorded public file is found');
select is((select count(*)::int from public.stale_public_files(null, interval '10 minutes') where media_id = pg_temp.g('m')::uuid), 0,
  'the general sweep leaves a publication in progress alone');
select throws_ok(format($$ select public.mark_media_promoted(%L) $$, pg_temp.g('m')), 'TLV05', null, 'an incomplete photo is not marked');
select throws_ok(format($$ select public.publish_revision(%L) $$, pg_temp.g('rev')), 'TLV05', null, 'and does not get published');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000b1');
select throws_ok($$ select * from public.stale_public_files() $$, '42501', null, 'an owner cannot list public files');
select is(pg_temp.remove_public(), 0, 'an owner cannot delete them');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
select is(pg_temp.remove_public(), 1, 'staff can delete an unrecorded file');

-- ------------------------------------------------------------------ prepared but not published
select pg_temp.upload(array[480, 960, 1600]);
select public.mark_media_promoted(pg_temp.g('m')::uuid);
select is((select count(*)::int from public.stale_public_files(pg_temp.g('asset')::uuid)), 3, 'photos of a failed publication are stale');
select is(pg_temp.remove_public(), 0, 'files of a prepared photo cannot be deleted without claiming it first');
select lives_ok(format($$ select public.clear_media_promotion(%L) $$, pg_temp.g('m')), 'the clean-up claims the photo');
select throws_ok(format($$ select public.publish_revision(%L) $$, pg_temp.g('rev')), 'TLV05', null, 'a claimed photo blocks the publication');
select is(pg_temp.remove_public(), 3, 'then its files can be deleted');
select is((select count(*)::int from public.stale_public_files(pg_temp.g('asset')::uuid)), 0, 'cleaning again finds nothing');

-- ------------------------------------------------------------------ marked, but the files are gone
select pg_temp.upload(array[480, 960, 1600]);
select public.mark_media_promoted(pg_temp.g('m')::uuid);
select tests.clear_authentication();
delete from storage.objects where bucket_id = 'listing-media' and name like pg_temp.g('asset') || '/%';
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
select throws_ok(format($$ select public.publish_revision(%L) $$, pg_temp.g('rev')), 'TLV05', null, 'a listing is never published with missing photos');
select is((select count(*)::int from public.stale_public_files(pg_temp.g('asset')::uuid)), 1, 'the wrong mark is found');
select public.clear_media_promotion(pg_temp.g('m')::uuid);

-- ------------------------------------------------------------------ published
select pg_temp.upload(array[480, 960, 1600]);
select public.mark_media_promoted(pg_temp.g('m')::uuid);
select lives_ok(format($$ select public.publish_revision(%L) $$, pg_temp.g('rev')), 'the retry publishes');
select lives_ok(format($$ select public.publish_revision(%L) $$, pg_temp.g('rev')), 'publishing the same version twice is harmless');
select is((select count(*)::int from public.stale_public_files(pg_temp.g('asset')::uuid)), 0, 'live photos are never stale');
select throws_ok(format($$ select public.clear_media_promotion(%L) $$, pg_temp.g('m')), 'TLV02', null, 'live photos cannot be claimed');
select is(pg_temp.remove_public(), 0, 'live photos cannot be deleted');

insert into t select 'rev2', public.create_revision_from_latest(pg_temp.g('asset')::uuid)::text;
select pg_temp.approve(pg_temp.g('rev2')::uuid);
select lives_ok(format($$ select public.publish_revision(%L) $$, pg_temp.g('rev2')), 'a newer version replaces it');
select is((select count(*)::int from public.stale_public_files(pg_temp.g('asset')::uuid)), 0, 'and keeps the photos both versions share');

-- ------------------------------------------------------------------ expired authorization
select tests.clear_authentication();
update public.commercial_authorizations set valid_from = current_date - 9, valid_until = current_date where asset_id = pg_temp.g('asset')::uuid;
select tests.authenticate_as_anon();
select is((select count(*)::int from public.public_listings where title = 'Camioneta de prueba'), 1, 'visible on its last day');
select tests.clear_authentication();
update public.commercial_authorizations set valid_until = current_date - 1 where asset_id = pg_temp.g('asset')::uuid;
select tests.authenticate_as_anon();
select is((select count(*)::int from public.public_listings where title = 'Camioneta de prueba'), 0, 'hidden once the authorization expires');
select is((select count(*)::int from public.public_listing_media where public_object_path like pg_temp.g('asset') || '/%'), 0, 'and so are its photos');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
select is((select count(*)::int from public.stale_public_files(pg_temp.g('asset')::uuid)), 3, 'its public files have to be cleaned');
select throws_ok(format($$ insert into storage.objects (bucket_id, name) values ('listing-media', '%s/%s/2.webp') $$, pg_temp.g('asset'), pg_temp.g('m')), '42501', null, 'nothing new can be made public');

-- ------------------------------------------------------------------ service_role
select tests.clear_authentication();
set local role service_role;
select throws_ok($$ delete from public.profiles where true $$, '42501', null, 'service_role cannot delete profiles (and staff by cascade)');
select throws_ok($$ insert into public.profiles (id) values (gen_random_uuid()) $$, '42501', null, 'service_role cannot create profiles');
select lives_ok($$ select count(*) from public.profiles $$, 'service_role can still read');
reset role;

select * from finish();
rollback;
