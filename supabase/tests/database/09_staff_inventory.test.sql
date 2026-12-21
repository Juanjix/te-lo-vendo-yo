-- RFC-004: staff-managed inventory, photos and promotion. Every rule has a negative case.
begin;
select no_plan();
select set_config('storage.allow_delete_query', 'true', true);

create temp table t (k text primary key, v text);
grant all on t to anon, authenticated;
create function pg_temp.g(p text) returns text language sql as $$ select v from t where k = p $$;

-- ------------------------------------------------------------------ who may create and edit
select tests.authenticate_as_anon();
select throws_ok($$ select public.create_managed_asset('vehicle', 'carros', 'Intruso') $$, '42501', null, 'anonymous cannot create assets');
select throws_ok($$ select * from public.staff_inventory $$, '42501', null, 'anonymous cannot read the inventory list');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000b1');
select throws_ok($$ select public.create_managed_asset('vehicle', 'carros', 'Intruso') $$, '42501', null, 'an owner cannot create managed assets');
select is((select count(*)::int from public.staff_inventory where asset_id not in (select id from public.assets where owner_id = auth.uid())),
  0, 'an owner only sees their own assets in the inventory view');

select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
select throws_ok($$ select public.create_managed_asset('vehicle', 'excavadoras-orugas', 'Mal') $$, 'TLV01', null, 'the category must match the kind');
insert into t select 'asset', public.create_managed_asset('machinery', 'excavadoras-orugas', 'Excavadora de prueba')::text;
insert into t select 'rev', latest_revision_id::text from public.staff_inventory where asset_id = pg_temp.g('asset')::uuid;
insert into t select 'ver', updated_at::text from public.asset_revisions where id = pg_temp.g('rev')::uuid;
select is((select owner_id from public.assets where id = pg_temp.g('asset')::uuid), null, 'a managed asset has no owner account');

select throws_ok(format($$ select public.save_managed_draft(%L, now() - interval '1 day', '{}') $$, pg_temp.g('rev')),
  'TLV06', null, 'a stale form does not overwrite newer changes');
select throws_ok($$ select public.save_managed_draft('20000000-0000-4000-8000-000000000041', now(), '{}') $$,
  'P0002', null, 'staff cannot edit the draft of an owner');
select throws_ok(format($$ select public.save_managed_draft(%L, %L, '{"title":"Excavadora","year":"1800"}') $$, pg_temp.g('rev'), pg_temp.g('ver')),
  '23514', null, 'column constraints reject an impossible year');
select throws_ok(format($$ select public.submit_revision(%L) $$, pg_temp.g('rev')), 'TLV03', null, 'an incomplete draft cannot be submitted');
select lives_ok(format($$ select public.save_managed_draft(%L, %L, '{"title":"Excavadora de prueba","brand":"Marca","model":"M1","year":"2018",
  "condition":"good","location_department":"Antioquia","location_city":"Medellín","asking_price_cop":"385000000","price_visibility":"on_request",
  "hours_used":"8450","known_defects":"Fisura reparada","attachments":"Martillo","serial_or_vin":"SERIE-SECRETA"}') $$, pg_temp.g('rev'), pg_temp.g('ver')),
  'staff saves a complete draft');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000b1');
select throws_ok(format($$ select public.save_managed_draft(%L, now(), '{}') $$, pg_temp.g('rev')), '42501', null, 'an owner cannot edit managed drafts');
select throws_ok(format($$ select public.submit_revision(%L) $$, pg_temp.g('rev')), 'P0002', null, 'an owner cannot submit managed drafts');
select throws_ok(format($$ select public.create_revision_from_latest(%L) $$, pg_temp.g('asset')), 'P0002', null, 'an owner cannot version managed assets');

-- ------------------------------------------------------------------ private photos
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
insert into t select 'path1', format('staff/%s/%s/photos/aaaaaaaa-0000-4000-8000-000000000001.webp', pg_temp.g('asset'), pg_temp.g('rev'));
insert into t select 'path2', format('staff/%s/%s/photos/aaaaaaaa-0000-4000-8000-000000000002.webp', pg_temp.g('asset'), pg_temp.g('rev'));
select throws_ok(format($$ select public.attach_managed_media(%L, %L, 100, 800, 600) $$, pg_temp.g('rev'), pg_temp.g('path1')),
  'TLV01', null, 'a photo row needs a real file');
insert into storage.objects (bucket_id, name) values ('asset-drafts', pg_temp.g('path1')), ('asset-drafts', pg_temp.g('path2'));
select throws_ok(format($$ insert into storage.objects (bucket_id, name) values ('asset-drafts', 'staff/10000000-0000-4000-8000-000000000004/20000000-0000-4000-8000-000000000041/photos/aaaaaaaa-0000-4000-8000-000000000003.webp') $$),
  '42501', null, 'staff cannot add files to the draft of an owner');
insert into t select 'm1', public.attach_managed_media(pg_temp.g('rev')::uuid, pg_temp.g('path1'), 100, 800, 600)::text;
insert into t select 'm2', public.attach_managed_media(pg_temp.g('rev')::uuid, pg_temp.g('path2'), 100, 800, 600, 'machinery.id-plate')::text;
select throws_ok(format($$ select public.arrange_managed_media(%L, array[%L]::uuid[], array['']) $$, pg_temp.g('rev'), pg_temp.g('m1')),
  'TLV06', null, 'an arrangement must list every photo');
select lives_ok(format($$ select public.arrange_managed_media(%L, array[%L, %L]::uuid[], array['machinery.id-plate', '']) $$, pg_temp.g('rev'), pg_temp.g('m2'), pg_temp.g('m1')), 'photos can be reordered');
select is((select position::int from public.revision_media where media_id = pg_temp.g('m1')::uuid), 1, 'the new order is stored');
select is(tests.affected_rows(format('delete from storage.objects where name = %L', pg_temp.g('path1'))), 0, 'a photo in use cannot be deleted from storage');

insert into t select 'pub1', format('%s/%s/1600.webp', pg_temp.g('asset'), pg_temp.g('m1'));
insert into t select 'pub2', format('%s/%s/1600.webp', pg_temp.g('asset'), pg_temp.g('m2'));
select throws_ok(format($$ insert into storage.objects (bucket_id, name) values ('listing-media', %L) $$, pg_temp.g('pub1')), '42501', null, 'a draft photo cannot be made public');

-- ------------------------------------------------------------------ approve → authorize → promote → publish
select public.submit_revision(pg_temp.g('rev')::uuid);
select throws_ok(format($$ select public.detach_managed_media(%L, %L) $$, pg_temp.g('rev'), pg_temp.g('m1')), 'TLV02', null, 'photos are locked after submission');
select public.approve_revision(pg_temp.g('rev')::uuid);
select is((select status::text from public.asset_media where id = pg_temp.g('m1')::uuid), 'approved', 'approving a revision approves its photos');
select throws_ok(format($$ insert into storage.objects (bucket_id, name) values ('listing-media', %L) $$, pg_temp.g('pub1')), '42501', null, 'an approved photo is not public without commercial authorization');
select throws_ok(format($$ select public.publish_revision(%L) $$, pg_temp.g('rev')), 'TLV04', null, 'approval alone does not publish');
select public.record_commercial_authorization(pg_temp.g('asset')::uuid, 'ACUERDO-PRUEBA');
select throws_ok(format($$ select public.publish_revision(%L) $$, pg_temp.g('rev')), 'TLV05', null, 'photos must be promoted before publishing');
select throws_ok(format($$ select public.mark_media_promoted(%L) $$, pg_temp.g('m1')), 'TLV05', null, 'promotion needs the public files');
select throws_ok(format($$ insert into storage.objects (bucket_id, name) values ('listing-media', %L) $$, pg_temp.g('pub2')), '42501', null, 'a verification-only photo is never public');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('listing-media', 'otra/cosa/1600.webp') $$, '42501', null, 'free paths in the public bucket are rejected');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000b1');
select throws_ok(format($$ insert into storage.objects (bucket_id, name) values ('listing-media', %L) $$, pg_temp.g('pub1')), '42501', null, 'an owner cannot promote photos');
select throws_ok(format($$ select public.mark_media_promoted(%L) $$, pg_temp.g('m1')), '42501', null, 'an owner cannot mark photos as public');

select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
insert into storage.objects (bucket_id, name)
  select 'listing-media', format('%s/%s/%s.webp', pg_temp.g('asset'), pg_temp.g('m1'), w) from unnest(array[480, 960, 1600]) w;
select lives_ok(format($$ select public.mark_media_promoted(%L) $$, pg_temp.g('m1')), 'staff promotes an approved photo');
select lives_ok(format($$ select public.mark_media_promoted(%L) $$, pg_temp.g('m1')), 'promotion can be retried');
insert into t select 'slug', public.publish_revision(pg_temp.g('rev')::uuid);

select tests.authenticate_as_anon();
select is((select known_defects from public.public_listings where slug = pg_temp.g('slug')), 'Fisura reparada', 'the published listing is visible');
select is((select price_cop from public.public_listings where slug = pg_temp.g('slug')), null, 'a price on request is not exposed');
select is((select count(*)::int from public.public_listing_media where slug = pg_temp.g('slug')), 1, 'only the public photo is exposed');
select is((select count(*)::int from public.public_listings where to_jsonb(public_listings)::text like '%SERIE-SECRETA%'), 0, 'the serial number is never exposed');
select isnt_empty($$ select 1 from public.public_listings where search_text like '%medellin%' $$, 'search ignores accents');

-- ------------------------------------------------------------------ edit after publishing, withdraw, clean up
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
insert into t select 'rev2', public.create_revision_from_latest(pg_temp.g('asset')::uuid)::text;
insert into t select 'ver2', updated_at::text from public.asset_revisions where id = pg_temp.g('rev2')::uuid;
select is((select known_defects || '/' || (select attachments from public.machinery_specs s where s.revision_id = r.id) from public.asset_revisions r where id = pg_temp.g('rev2')::uuid),
  'Fisura reparada/Martillo', 'a new version copies every field');
select lives_ok(format($$ select public.save_managed_draft(%L, %L, '{"title":"Título nuevo sin aprobar"}') $$, pg_temp.g('rev2'), pg_temp.g('ver2')), 'the new version is editable');
select is((select title from public.public_listings where slug = pg_temp.g('slug')), 'Excavadora de prueba', 'the published version does not change meanwhile');
select throws_ok(format($$ select public.publish_revision(%L) $$, pg_temp.g('rev2')), 'TLV02', null, 'an unapproved version cannot replace the published one');
select is(tests.affected_rows(format('delete from storage.objects where name = %L', pg_temp.g('pub1'))), 0, 'a live public photo cannot be deleted');
select throws_ok(format($$ select public.clear_media_promotion(%L) $$, pg_temp.g('m1')), 'TLV02', null, 'a live photo stays promoted');
select public.withdraw_listing(pg_temp.g('asset')::uuid);
select is((select count(*)::int from public.stale_public_media(pg_temp.g('asset')::uuid)), 1, 'after withdrawal the public files are stale');
select is(tests.affected_rows(format('delete from storage.objects where bucket_id = ''listing-media'' and name like %L', pg_temp.g('asset') || '/%')), 3, 'and can be deleted');
select lives_ok(format($$ select public.clear_media_promotion(%L) $$, pg_temp.g('m1')), 'the promotion is cleared');
select tests.authenticate_as_anon();
select is((select count(*)::int from public.public_listings where slug = pg_temp.g('slug')), 0, 'a withdrawn listing is not public');

select * from finish();
rollback;
