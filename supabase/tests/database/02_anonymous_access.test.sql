-- Scenarios 1 and 2: anonymous visitors see only approved + published data and
-- can never reach private information.
begin;
select plan(17);

select tests.authenticate_as_anon();

select results_eq(
  $$ select slug, title from public.public_listings order by slug $$,
  $$ values ('tlv-0001'::text, '[Sintético] Excavadora sobre orugas de ejemplo'::text) $$,
  'anon sees exactly the one published listing, with its approved revision content'
);

select is(
  (select count(*)::int from public.public_listings where title like '%precio nuevo%'),
  0,
  'the pending draft (rev 2) is not visible publicly'
);

select is(
  (select count(*)::int from public.public_listings where slug in ('tlv-0002', 'veh-0001', 'veh-0002')),
  0,
  'approved-but-unauthorized, submitted and changes-requested assets are not public'
);

select is(
  (select price_cop from public.public_listings where slug = 'tlv-0001'),
  385000000::bigint,
  'published price comes from the approved revision'
);

select is(
  (select array_agg(column_name::text order by column_name)::text
   from information_schema.columns
   where table_schema = 'public' and table_name = 'public_listings'
     and column_name in ('owner_id', 'asset_id', 'created_by', 'serial_or_vin', 'plate',
                         'private_address', 'asking_price_cop', 'decided_by', 'published_by')),
  null,
  'the public projection exposes no owner, private or internal columns'
);

select throws_ok($$ select * from public.assets $$, '42501', null, 'anon cannot read assets');
select throws_ok($$ select * from public.asset_revisions $$, '42501', null, 'anon cannot read revisions (drafts, unapproved)');
select throws_ok($$ select * from public.profiles $$, '42501', null, 'anon cannot read owner personal information');
select throws_ok($$ select * from public.asset_private_details $$, '42501', null, 'anon cannot read private details');
select throws_ok($$ select * from public.moderation_events $$, '42501', null, 'anon cannot read moderation events');
select throws_ok($$ select * from public.moderation_notes $$, '42501', null, 'anon cannot read moderation notes');
select throws_ok($$ select * from public.commercial_authorizations $$, '42501', null, 'anon cannot read commercial agreements');
select throws_ok($$ select * from public.audit_events $$, '42501', null, 'anon cannot read the audit trail');
select throws_ok($$ select * from public.asset_media $$, '42501', null, 'anon cannot read private media records');
select throws_ok(
  $$ select public.publish_revision('20000000-0000-4000-8000-000000000031') $$,
  '42501', null, 'anon cannot call workflow RPCs'
);
select throws_ok(
  $$ insert into public.asset_categories (code, kind, label) values ('falsa', 'vehicle', 'Falsa') $$,
  '42501', null, 'anon cannot write catalogues'
);

-- A price marked "on request" is never projected, even once published.
select tests.clear_authentication();
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
select public.record_commercial_authorization('10000000-0000-4000-8000-000000000003', 'ACUERDO-PRUEBA');
select public.publish_revision('20000000-0000-4000-8000-000000000031');
select tests.authenticate_as_anon();
select is(
  (select price_cop from public.public_listings where slug = 'tlv-0002'),
  null::bigint,
  'price_visibility = on_request hides the asking price from the public projection'
);

select * from finish();
rollback;
