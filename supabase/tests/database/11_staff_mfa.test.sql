-- RFC-005: the second factor is enforced by the database, not only by the panel.
begin;
select plan(22);

create function pg_temp.amr(p_age interval) returns jsonb language sql as $$
  select jsonb_build_object('aal', 'aal2', 'amr', jsonb_build_array(
    jsonb_build_object('method', 'password', 'timestamp', extract(epoch from now())::bigint),
    jsonb_build_object('method', 'totp', 'timestamp', extract(epoch from now() - p_age)::bigint)))
$$;

-- ------------------------------------------------ password only (aal1)
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1', '{"aal": "aal1"}');
select is(public.staff_session_state(), 'needs-second-factor', 'a member with password only is told to enter the second factor');
select is(private.is_staff(), false, 'a member without second factor is not staff for any policy');
select is((select count(*)::int from public.staff_members), 1, 'they still read their own membership (no lock-out)');
select is((select count(*)::int from public.assets), 0, 'without second factor: no assets');
select is((select count(*)::int from public.asset_revisions), 0, 'without second factor: no revisions');
select is((select count(*)::int from public.leads), 0, 'without second factor: no leads');
select is((select count(*)::int from public.audit_events), 0, 'without second factor: no audit trail');
select is((select count(*)::int from public.profiles), 1, 'without second factor: only their own profile');
select throws_ok($$ select public.approve_revision('20000000-0000-4000-8000-000000000021') $$, '42501', null,
  'without second factor: cannot approve');
select throws_ok($$ select public.publish_revision('20000000-0000-4000-8000-000000000011') $$, '42501', null,
  'without second factor: cannot publish');
select throws_ok($$ select public.record_commercial_authorization('10000000-0000-4000-8000-000000000003', 'X') $$, '42501', null,
  'without second factor: cannot authorize');
select throws_ok($$ select public.create_managed_asset('vehicle', 'carros', 'Intento sin MFA') $$, '42501', null,
  'without second factor: cannot create inventory');
select throws_ok($$ select * from public.owner_contact('10000000-0000-4000-8000-000000000001') $$, '42501', null,
  'without second factor: cannot read owner contacts');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('listing-media',
     '10000000-0000-4000-8000-000000000001/aaaaaaaa-0000-4000-8000-000000000001/480.webp') $$,
  '42501', null, 'without second factor: cannot write to the public bucket');

-- ------------------------------------------------ claims that look like a second factor
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1', '{"aal": "aal2"}');
select is(private.is_staff(), false, 'aal2 without a TOTP entry is not enough');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1', '{"aal": "aal2", "amr": "totp"}');
select is(private.is_staff(), false, 'malformed claims count as no second factor');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1', '{"aal": "aal1", "user_metadata": {"aal": "aal2", "staff": true}}');
select is(private.is_staff(), false, 'user metadata never raises the level');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1', pg_temp.amr('13 hours'));
select is(public.staff_session_state(), 'needs-second-factor', 'the code expires after 12 hours');

-- ------------------------------------------------ second factor in force
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1', pg_temp.amr('11 hours'));
select is(public.staff_session_state(), 'staff', 'a member with a recent code is staff');
select cmp_ok((select count(*)::int from public.assets), '>=', 4, 'and reads the inventory');

-- ------------------------------------------------ a second factor does not make anyone staff
select tests.authenticate_as('00000000-0000-4000-8000-0000000000b1', pg_temp.amr('1 minute'));
select is(public.staff_session_state(), 'none', 'an owner with a second factor is still not staff');
select throws_ok($$ select public.approve_revision('20000000-0000-4000-8000-000000000021') $$, '42501', null,
  'an owner with a second factor cannot approve');

select * from finish();
rollback;
