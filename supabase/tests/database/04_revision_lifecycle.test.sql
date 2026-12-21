-- Scenarios 4, 6, 7, 8 and 11: moderation vs publication vs commercial authorization,
-- revision invariants, cross-asset references and invalid/duplicate transitions.
begin;
select plan(32);

-- ---------------------------------------------------------------- scenario 4
select tests.authenticate_as('00000000-0000-4000-8000-0000000000b2');
select throws_ok($$ select public.approve_revision('20000000-0000-4000-8000-000000000021') $$,
  '42501', null, 'an owner cannot approve their own revision');
select throws_ok($$ select public.publish_revision('20000000-0000-4000-8000-000000000021') $$,
  '42501', null, 'an owner cannot publish');
select throws_ok($$ select public.record_commercial_authorization('10000000-0000-4000-8000-000000000002', 'X') $$,
  '42501', null, 'an owner cannot record their own commercial authorization');
select throws_ok($$ update public.asset_revisions set status = 'approved' where id = '20000000-0000-4000-8000-000000000041' $$,
  '42501', null, 'an owner cannot write the status column');
select throws_ok($$ update public.assets set availability = 'sold' $$,
  '42501', null, 'an owner cannot write availability');
select throws_ok(
  $$ insert into public.asset_revisions (asset_id, kind, title, status) values ('10000000-0000-4000-8000-000000000002', 'vehicle', 'x', 'approved') $$,
  '42501', null, 'an owner cannot insert a pre-approved revision');

-- ---------------------------------------------------------------- scenario 6
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
select throws_ok($$ select public.publish_revision('20000000-0000-4000-8000-000000000031') $$,
  'TLV04', null, 'publishing an approved revision WITHOUT commercial authorization is rejected');
select throws_ok($$ select public.publish_revision('20000000-0000-4000-8000-000000000021') $$,
  'TLV02', null, 'publishing a merely submitted revision is rejected');
select public.record_commercial_authorization('10000000-0000-4000-8000-000000000003', 'ACUERDO-PRUEBA');
select lives_ok($$ select public.publish_revision('20000000-0000-4000-8000-000000000031') $$,
  'with authorization, the approved revision can be published');
select public.revoke_commercial_authorization('10000000-0000-4000-8000-000000000003');
select is((select status::text from public.listings where asset_id = '10000000-0000-4000-8000-000000000003'), 'withdrawn',
  'revoking the authorization withdraws the listing in the same transaction');
select public.record_commercial_authorization('10000000-0000-4000-8000-000000000003', 'ACUERDO-VENCIDO');
-- Simulate an expired agreement (fixture adjustment as the table owner).
select tests.clear_authentication();
update public.commercial_authorizations set valid_from = current_date - 30, valid_until = current_date - 1
  where asset_id = '10000000-0000-4000-8000-000000000003' and status = 'active';
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
select throws_ok($$ select public.publish_revision('20000000-0000-4000-8000-000000000031') $$,
  'TLV04', null, 'an expired authorization does not allow publication');

-- ---------------------------------------------------------------- scenario 7
-- Owner A submits rev 2 (new price) of the published TLV-0001.
select tests.authenticate_as('00000000-0000-4000-8000-0000000000b1');
select tests.submit_without_photos((select id from public.asset_revisions where asset_id = '10000000-0000-4000-8000-000000000001' and revision_number = 2));
select tests.authenticate_as_anon();
select is((select price_cop from public.public_listings where slug = 'tlv-0001'), 385000000::bigint,
  'a submitted revision does not replace the published one');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
select public.approve_revision((select id from public.asset_revisions where asset_id = '10000000-0000-4000-8000-000000000001' and revision_number = 2));
select tests.authenticate_as_anon();
select is((select price_cop from public.public_listings where slug = 'tlv-0001'), 385000000::bigint,
  'approval alone does not publish: rev 1 stays public until rev 2 is published');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
select public.publish_revision((select id from public.asset_revisions where asset_id = '10000000-0000-4000-8000-000000000001' and revision_number = 2));
select tests.authenticate_as_anon();
select is((select price_cop from public.public_listings where slug = 'tlv-0001'), 359000000::bigint,
  'explicit publication switches the public pointer atomically to rev 2');

-- Rolling back = publishing an earlier approved revision again (staff, explicit).
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
select public.publish_revision('20000000-0000-4000-8000-000000000011');
select tests.authenticate_as_anon();
select is((select price_cop from public.public_listings where slug = 'tlv-0001'), 385000000::bigint,
  'staff can roll back publicly to a previously approved revision');

-- Non-approved revisions can never be referenced by a listing (any role).
select tests.clear_authentication();
select throws_ok(
  $$ insert into public.listings (asset_id, published_revision_id, status, slug)
     values ('10000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000041', 'published', 'veh-0002') $$,
  'TLV01', null, 'even the table owner cannot publish a revision that is not approved');

-- ---------------------------------------------------------------- scenario 8
select throws_ok(
  $$ insert into public.listings (asset_id, published_revision_id, status, slug)
     values ('10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000011', 'published', 'cruzado') $$,
  'TLV01', null, 'a listing cannot reference a revision of another asset (guard + composite FK)');
select throws_ok(
  $$ insert into public.asset_revisions (asset_id, kind, based_on_revision_id)
     values ('10000000-0000-4000-8000-000000000003', 'machinery', '20000000-0000-4000-8000-000000000021') $$,
  '23503', null, 'based_on_revision_id must belong to the same asset');
select throws_ok(
  $$ insert into public.asset_revisions (asset_id, kind) values ('10000000-0000-4000-8000-000000000003', 'vehicle') $$,
  '23503', null, 'a revision kind must match its asset kind');
select throws_ok(
  $$ insert into public.machinery_specs (revision_id, hours_used) values ('20000000-0000-4000-8000-000000000041', 1000) $$,
  '23503', null, 'machinery specs cannot attach to a vehicle revision');
insert into public.asset_media (id, asset_id, bucket_id, object_path, mime_type, byte_size)
values ('30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002', 'asset-drafts', 'x/y.jpg', 'image/jpeg', 10);
select throws_ok(
  $$ insert into public.revision_media (revision_id, media_id, asset_id)
     values ('20000000-0000-4000-8000-000000000041', '30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000004') $$,
  '23503', null, 'a revision cannot select media from another asset');

-- ---------------------------------------------------------------- scenario 11
select tests.authenticate_as('00000000-0000-4000-8000-0000000000b2');
select throws_ok($$ select public.submit_owner_listing('20000000-0000-4000-8000-000000000021', now(), 'declaracion-prueba') $$,
  'TLV02', null, 'duplicate submission is rejected safely');
select throws_ok(
  $$ insert into public.asset_revisions (asset_id, kind, title) values ('10000000-0000-4000-8000-000000000002', 'vehicle', 'Segundo borrador') $$,
  '23505', null, 'a second open revision for the same asset is rejected');
select throws_ok($$ select public.create_revision_from_latest('10000000-0000-4000-8000-000000000002') $$,
  'TLV02', null, 'cannot open a new revision while one is pending');
select is(
  tests.affected_rows($$ update public.asset_revisions set title = 'Cambio tras enviar' where id = '20000000-0000-4000-8000-000000000021' $$),
  0, 'a submitted revision is no longer editable by its owner');
select is(
  tests.affected_rows($$ delete from public.asset_revisions where id = '20000000-0000-4000-8000-000000000021' $$),
  0, 'a submitted revision cannot be deleted by its owner');

select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
select throws_ok($$ select public.approve_revision('20000000-0000-4000-8000-000000000011') $$,
  'TLV02', null, 'approving an already approved revision is rejected');
select throws_ok($$ select public.reject_revision('20000000-0000-4000-8000-000000000021', '') $$,
  'TLV03', null, 'rejecting without a message to the owner is rejected');

select tests.clear_authentication();
select throws_ok($$ update public.asset_revisions set title = 'Reescrito' where id = '20000000-0000-4000-8000-000000000011' $$,
  'TLV01', null, 'approved content is immutable, even for the table owner');
select throws_ok($$ update public.asset_revisions set status = 'draft' where id = '20000000-0000-4000-8000-000000000011' $$,
  'TLV01', null, 'an approved revision cannot go back to draft');
select throws_ok($$ delete from public.asset_revisions where id = '20000000-0000-4000-8000-000000000011' $$,
  'TLV01', null, 'decided revisions cannot be deleted');

-- Incomplete revisions cannot be submitted.
select tests.authenticate_as('00000000-0000-4000-8000-0000000000b1');
insert into public.assets (kind, category_code, owner_id)
values ('vehicle', 'carros', '00000000-0000-4000-8000-0000000000b1');
insert into public.asset_revisions (asset_id, kind, title)
select id, 'vehicle', 'Borrador incompleto' from public.assets
where owner_id = '00000000-0000-4000-8000-0000000000b1' and kind = 'vehicle';
select throws_ok($$ select public.submit_owner_listing(id, updated_at, 'declaracion-prueba') from public.asset_revisions where title = 'Borrador incompleto' $$,
  'TLV03', null, 'an incomplete revision cannot be submitted');

select * from finish();
rollback;
