-- Product Experience V1: the optional 2400 px public variant.
begin;
select no_plan();
select set_config('storage.allow_delete_query', 'true', true);

create temp table t (k text primary key, v text);
grant all on t to anon, authenticated;
create function pg_temp.g(p text) returns text language sql as $$ select v from t where k = p $$;
create function pg_temp.upload(p_media text, p_widths int[]) returns void language sql as $$
  insert into storage.objects (bucket_id, name)
  select 'listing-media', format('%s/%s/%s.webp', pg_temp.g('asset'), pg_temp.g(p_media), w) from unnest(p_widths) w $$;
create function pg_temp.attach(p_key text, p_n int) returns void language plpgsql as $$
declare v_path text := format('staff/%s/%s/photos/aaaaaaaa-0000-4000-8000-00000000000%s.webp', pg_temp.g('asset'), pg_temp.g('rev'), p_n);
begin
  insert into storage.objects (bucket_id, name) values ('asset-drafts', v_path);
  insert into t select p_key, public.attach_managed_media(pg_temp.g('rev')::uuid, v_path, 100, 2400, 1600)::text;
end $$;

select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
insert into t select 'asset', public.create_managed_asset('vehicle', 'camionetas', 'Camioneta 2400')::text;
insert into t select 'rev', id::text from public.asset_revisions where asset_id = pg_temp.g('asset')::uuid;
select pg_temp.attach('wide', 1);
select pg_temp.attach('base', 2);
select public.save_managed_draft(pg_temp.g('rev')::uuid, (select updated_at from public.asset_revisions where id = pg_temp.g('rev')::uuid),
  '{"title":"Camioneta 2400","brand":"Marca","model":"M1","year":"2018","condition":"good","location_department":"Antioquia",
    "location_city":"Medellín","mileage_km":"10","transmission":"manual","fuel":"diesel"}');
select public.submit_revision(pg_temp.g('rev')::uuid);
select public.approve_revision(pg_temp.g('rev')::uuid);
select public.record_commercial_authorization(pg_temp.g('asset')::uuid, 'ACUERDO-PRUEBA');

-- ------------------------------------------------------------------ storage paths
select lives_ok($$ select pg_temp.upload('wide', array[2400]) $$, 'staff can upload the 2400 variant of an approved photo');
select throws_ok($$ select pg_temp.upload('wide', array[3200]) $$, '42501', null, 'any other width is still refused');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000b1');
select throws_ok($$ select pg_temp.upload('base', array[2400]) $$, '42501', null, 'an owner cannot upload a public variant');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');

-- ------------------------------------------------------------------ the three base variants stay mandatory
select throws_ok(format($$ select public.mark_media_promoted(%L) $$, pg_temp.g('wide')), 'TLV05', null,
  '2400 alone does not make a photo public');
select pg_temp.upload('wide', array[480, 960, 1600]);
select pg_temp.upload('base', array[480, 960, 1600]);
select public.mark_media_promoted(pg_temp.g('wide')::uuid);
select public.mark_media_promoted(pg_temp.g('base')::uuid);
select is((select public_max_width::int from public.asset_media where id = pg_temp.g('wide')::uuid), 2400, 'the 2400 variant is recorded');
select is((select public_max_width::int from public.asset_media where id = pg_temp.g('base')::uuid), 1600, 'without it, 1600 is the widest');
select is((select public_object_path from public.asset_media where id = pg_temp.g('wide')::uuid),
  format('%s/%s/1600.webp', pg_temp.g('asset'), pg_temp.g('wide')), 'the main public path does not change');
select throws_ok($$ update public.asset_media set public_max_width = 2400 where true $$, '42501', null,
  'nobody writes the mark directly');

-- ------------------------------------------------------------------ public projection
select lives_ok(format($$ select public.publish_revision(%L) $$, pg_temp.g('rev')), 'a photo with 2400 publishes as before');
select tests.authenticate_as_anon();
select is((select array_agg(public_max_width::int order by position) from public.public_listing_media
           where public_object_path like pg_temp.g('asset') || '/%'), array[2400, 1600], 'the public view says which photos have 2400');

-- ------------------------------------------------------------------ clean-up
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
select public.withdraw_listing(pg_temp.g('asset')::uuid);
select is((select count(*)::int from public.stale_public_files(pg_temp.g('asset')::uuid) where object_name like '%/2400.webp'), 1,
  'a withdrawn 2400 variant is found for clean-up');
select public.clear_media_promotion(pg_temp.g('wide')::uuid);
select is((select public_max_width from public.asset_media where id = pg_temp.g('wide')::uuid), null, 'releasing a photo forgets the mark');
select is(tests.affected_rows(format('delete from storage.objects where bucket_id = ''listing-media'' and name = %L',
  format('%s/%s/2400.webp', pg_temp.g('asset'), pg_temp.g('wide')))), 1, 'and its 2400 file can be deleted');

select * from finish();
rollback;
