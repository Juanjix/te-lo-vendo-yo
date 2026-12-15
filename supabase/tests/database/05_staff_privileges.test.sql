-- Scenario 5: staff authorization cannot be self-assigned; metadata is never trusted.
-- Plus positive staff access and loss of access on revocation.
begin;
select plan(16);

-- A user who stuffed "staff" into every metadata field and JWT claim they could control.
select tests.create_user(
  'escalada@tlv.test',
  '{"role": "staff", "is_staff": true, "display_name": "Intento de escalada"}'::jsonb,
  '{"role": "staff", "staff": true}'::jsonb
) as attacker \gset
select tests.authenticate_as(
  :'attacker',
  '{"user_metadata": {"role": "staff"}, "app_metadata": {"role": "staff", "staff": true}, "user_role": "staff"}'::jsonb
);

select is(private.is_staff(), false, 'metadata and custom claims do not make a user staff');
select throws_ok($$ insert into public.staff_members (user_id, granted_by) values (auth.uid(), 'yo mismo') $$,
  '42501', null, 'a user cannot insert themselves into staff_members');
select throws_ok($$ select private.grant_staff(auth.uid(), 'yo mismo') $$,
  '42501', null, 'a user cannot call the privileged grant function');
select throws_ok($$ select public.approve_revision('20000000-0000-4000-8000-000000000021') $$,
  '42501', null, 'a non-staff user cannot moderate');
select is((select count(*)::int from public.asset_revisions), 0, 'a non-staff user cannot browse revisions');
select is((select count(*)::int from public.profiles), 1, 'a user only sees their own profile');
select throws_ok($$ update public.profiles set id = '00000000-0000-4000-8000-0000000000a1' where id = auth.uid() $$,
  '42501', null, 'a user cannot rewrite their profile id');

-- An existing (revoked) membership cannot be reactivated by its holder.
select tests.clear_authentication();
select private.grant_staff(:'attacker', 'test');
select private.revoke_staff(:'attacker');
select tests.authenticate_as(:'attacker');
select throws_ok($$ update public.staff_members set active = true where user_id = auth.uid() $$,
  '42501', null, 'a revoked staff member cannot reactivate themselves');
select is(private.is_staff(), false, 'revoked membership grants nothing');

-- Positive path: real staff
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
select is(private.is_staff(), true, 'seeded staff member is recognised server-side');
select is((select count(*)::int from public.assets), 4, 'staff read every asset');
select is((select count(*)::int from public.moderation_notes), 2, 'staff read internal moderation notes');
select ok((select count(*) from public.audit_events) > 0, 'staff read the audit trail');
select ok((select count(*) from public.asset_private_details) = 2, 'staff read private details for verification');

-- Staff never moderate their own asset (separation of duties).
select tests.clear_authentication();
update public.assets set owner_id = '00000000-0000-4000-8000-0000000000a1'
  where id = '10000000-0000-4000-8000-000000000002';
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
select throws_ok($$ select public.approve_revision('20000000-0000-4000-8000-000000000021') $$,
  '42501', null, 'staff cannot approve a revision of an asset they own');

-- Revocation takes effect immediately.
select tests.clear_authentication();
select private.revoke_staff('00000000-0000-4000-8000-0000000000a1');
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
select throws_ok($$ select public.publish_revision('20000000-0000-4000-8000-000000000031') $$,
  '42501', null, 'revoked staff lose workflow access immediately');

select * from finish();
rollback;
