-- Scenario 9: storage authorization (bucket configuration + storage.objects RLS).
-- Size/MIME limits are enforced by the Storage API from the bucket row; here we
-- verify the row values and the path/extension policies (defence in depth).
begin;
-- The platform blocks direct SQL deletes on storage tables (storage.protect_delete). The Storage API
-- sets this flag for its own deletes; setting it here lets the RLS delete policies be tested.
select set_config('storage.allow_delete_query', 'true', true);
select plan(18);

select results_eq(
  $$ select id, public, file_size_limit from storage.buckets where id like 'asset-%' or id = 'listing-media' order by id $$,
  $$ values ('asset-documents'::text, false, 10485760::bigint),
            ('asset-drafts'::text, false, 15728640::bigint),
            ('listing-media'::text, true, 5242880::bigint) $$,
  'private draft/document buckets, public bucket only for promoted media, with size limits'
);
select ok(
  (select allowed_mime_types = array['application/pdf', 'image/jpeg', 'image/png'] from storage.buckets where id = 'asset-documents')
  and not (select 'image/svg+xml' = any(allowed_mime_types) from storage.buckets where id = 'asset-drafts'),
  'MIME allow-lists are explicit (no SVG/HTML in any bucket)'
);

-- Owner B (…b2) uploads into an open revision of their own asset VEH-0002 (changes_requested).
select tests.authenticate_as('00000000-0000-4000-8000-0000000000b2');
select lives_ok(
  $$ insert into storage.objects (bucket_id, name, owner_id) values ('asset-drafts',
     '00000000-0000-4000-8000-0000000000b2/10000000-0000-4000-8000-000000000004/20000000-0000-4000-8000-000000000041/vehicle.dashboard/aaaaaaaa-0000-4000-8000-000000000001.jpg',
     auth.uid()::text) $$,
  'owner uploads to their own asset / revision / slot path'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('asset-drafts',
     '00000000-0000-4000-8000-0000000000b1/10000000-0000-4000-8000-000000000001/20000000-0000-4000-8000-000000000012/machinery.cab/aaaaaaaa-0000-4000-8000-000000000002.jpg') $$,
  '42501', null, 'owner cannot upload into another owner folder'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('asset-drafts',
     '00000000-0000-4000-8000-0000000000b2/10000000-0000-4000-8000-000000000002/20000000-0000-4000-8000-000000000021/vehicle.left/aaaaaaaa-0000-4000-8000-000000000003.jpg') $$,
  '42501', null, 'owner cannot upload into a submitted (locked) revision'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('asset-drafts',
     '00000000-0000-4000-8000-0000000000b2/10000000-0000-4000-8000-000000000004/20000000-0000-4000-8000-000000000041/machinery.cab/aaaaaaaa-0000-4000-8000-000000000004.jpg') $$,
  '42501', null, 'photo slot must belong to the asset kind'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('asset-drafts',
     '00000000-0000-4000-8000-0000000000b2/10000000-0000-4000-8000-000000000004/20000000-0000-4000-8000-000000000041/vehicle.left/aaaaaaaa-0000-4000-8000-000000000005.svg') $$,
  '42501', null, 'disallowed extensions are rejected'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('asset-drafts',
     '00000000-0000-4000-8000-0000000000b2/../10000000-0000-4000-8000-000000000004/x.jpg') $$,
  '42501', null, 'malformed / traversal-like paths are rejected'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('listing-media', '10000000-0000-4000-8000-000000000004/x.webp') $$,
  '42501', null, 'users can never write to the public listing-media bucket'
);
select lives_ok(
  $$ insert into storage.objects (bucket_id, name) values ('asset-documents',
     '00000000-0000-4000-8000-0000000000b2/10000000-0000-4000-8000-000000000004/bbbbbbbb-0000-4000-8000-000000000001.pdf') $$,
  'owner uploads a verification document for their own asset'
);
select is(
  tests.affected_rows($$ update storage.objects set name = name || '.bak' where bucket_id = 'asset-drafts' $$),
  0, 'objects cannot be overwritten in place (no UPDATE policy)'
);

-- Owner A cannot read owner B private media; anon cannot list anything private.
select tests.authenticate_as('00000000-0000-4000-8000-0000000000b1');
select is((select count(*)::int from storage.objects where bucket_id in ('asset-drafts', 'asset-documents')), 0,
  'another owner cannot read private drafts or documents');
select is(
  tests.affected_rows($$ delete from storage.objects where bucket_id = 'asset-drafts' $$),
  0, 'another owner cannot delete private drafts');
select tests.authenticate_as_anon();
select is((select count(*)::int from storage.objects), 0, 'anonymous visitors cannot list or read private objects');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('asset-drafts', 'x/y/z/w/aaaaaaaa-0000-4000-8000-000000000009.jpg') $$,
  '42501', null, 'anonymous visitors cannot upload');

-- Owner B reads their own objects; staff read for moderation.
select tests.authenticate_as('00000000-0000-4000-8000-0000000000b2');
select is((select count(*)::int from storage.objects), 2, 'owner reads their own draft and document');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
select is((select count(*)::int from storage.objects where bucket_id in ('asset-drafts', 'asset-documents')), 2,
  'staff read private material for moderation');

-- Once the revision is submitted, its media can no longer be deleted by the owner.
select tests.authenticate_as('00000000-0000-4000-8000-0000000000b2');
select tests.submit_without_photos('20000000-0000-4000-8000-000000000041');
select is(
  tests.affected_rows($$ delete from storage.objects where bucket_id = 'asset-drafts' $$),
  0, 'media of a submitted revision cannot be deleted by the owner');

select * from finish();
rollback;
