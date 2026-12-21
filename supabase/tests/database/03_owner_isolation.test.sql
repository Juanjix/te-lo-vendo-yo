-- Scenario 3: Owner A cannot read or modify Owner B's data (and vice versa).
-- Seed: owner A = …b1 (assets TLV-0001, TLV-0002), owner B = …b2 (VEH-0001, VEH-0002).
begin;
select plan(19);

-- Owner B looks at owner A's material
select tests.authenticate_as('00000000-0000-4000-8000-0000000000b2');

select is((select count(*)::int from public.assets where owner_id = '00000000-0000-4000-8000-0000000000b1'), 0,
  'owner B cannot see owner A assets');
select is((select count(*)::int from public.asset_revisions where asset_id = '10000000-0000-4000-8000-000000000001'), 0,
  'owner B cannot read owner A revisions, including the open draft');
select is((select count(*)::int from public.machinery_specs), 0, 'owner B cannot read owner A specifications');
select is((select count(*)::int from public.asset_private_details where asset_id = '10000000-0000-4000-8000-000000000001'), 0,
  'owner B cannot read owner A private details');
select is((select count(*)::int from public.profiles where id = '00000000-0000-4000-8000-0000000000b1'), 0,
  'owner B cannot read owner A profile');
select is((select count(*)::int from public.commercial_authorizations), 0,
  'owner B cannot read owner A commercial authorization');
select is((select count(*)::int from public.moderation_events where asset_id = '10000000-0000-4000-8000-000000000001'), 0,
  'owner B cannot read moderation history of owner A');

select is(
  tests.affected_rows($$ update public.asset_revisions set title = 'Tomado por B' where asset_id = '10000000-0000-4000-8000-000000000001' $$),
  0, 'owner B cannot update owner A draft (RLS filters the row)');
select is(
  tests.affected_rows($$ delete from public.asset_revisions where asset_id = '10000000-0000-4000-8000-000000000001' $$),
  0, 'owner B cannot delete owner A draft');
select is(
  tests.affected_rows($$ update public.asset_private_details set private_address = 'x' where asset_id = '10000000-0000-4000-8000-000000000001' $$),
  0, 'owner B cannot update owner A private details');
select throws_ok(
  $$ insert into public.asset_revisions (asset_id, kind, title) values ('10000000-0000-4000-8000-000000000001', 'machinery', 'Intruso') $$,
  '42501', null, 'owner B cannot add a revision to owner A asset');
select throws_ok(
  $$ insert into public.assets (kind, category_code, owner_id) values ('vehicle', 'carros', '00000000-0000-4000-8000-0000000000b1') $$,
  '42501', null, 'owner B cannot create an asset in the name of owner A');
select throws_ok(
  $$ select public.submit_owner_listing('20000000-0000-4000-8000-000000000031', now(), 'declaracion-prueba') $$,
  'P0002', null, 'owner B cannot submit owner A revision (not found for the caller)');
select throws_ok(
  $$ select public.create_revision_from_latest('10000000-0000-4000-8000-000000000001') $$,
  'P0002', null, 'owner B cannot open a revision on owner A asset');

-- Owner B sees their own material, including the message to the owner, but not internal notes
select is((select count(*)::int from public.assets), 2, 'owner B sees exactly their two assets');
select is(
  (select message_to_owner from public.moderation_events where revision_id = '20000000-0000-4000-8000-000000000041' and action = 'changes_requested'),
  'Falta la foto del tablero con el kilometraje visible.',
  'owner B reads the message addressed to them');
select is((select count(*)::int from public.moderation_notes), 0, 'owner B cannot read internal moderation notes');

-- Owner A cannot see owner B either (symmetry) and a user without assets sees nothing
select tests.authenticate_as('00000000-0000-4000-8000-0000000000b1');
select is((select count(*)::int from public.asset_revisions where asset_id = '10000000-0000-4000-8000-000000000002'), 0,
  'owner A cannot read owner B revisions');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000c1');
select is(
  (select count(*)::int from public.assets) + (select count(*)::int from public.asset_revisions)
    + (select count(*)::int from public.listings) + (select count(*)::int from public.asset_media),
  0, 'an authenticated user without assets reads no private rows');

select * from finish();
rollback;
