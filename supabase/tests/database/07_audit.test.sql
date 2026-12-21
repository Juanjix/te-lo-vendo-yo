-- Scenario 10: audit events record sensitive transitions and cannot be rewritten
-- or deleted by ordinary users. (A superuser can still disable triggers: the
-- trail is append-only for the application, not absolutely immutable.)
begin;
select plan(11);

select results_eq(
  $$ select action, actor_kind from public.audit_events
     where resource_id = '10000000-0000-4000-8000-000000000001'
       and action in ('revision.submitted', 'revision.approved', 'authorization.recorded', 'listing.published')
     order by id $$,
  $$ values ('revision.submitted'::text, 'owner'::text), ('revision.approved', 'staff'),
            ('authorization.recorded', 'staff'), ('listing.published', 'staff') $$,
  'the seeded workflow left an ordered trail with the right actor kinds'
);
select is(
  (select actor_id from public.audit_events where action = 'revision.approved'
     and revision_id = '20000000-0000-4000-8000-000000000011'),
  '00000000-0000-4000-8000-0000000000a1'::uuid,
  'approval records the acting staff member'
);
select is(
  (select previous_state || '>' || new_state from public.audit_events
     where action = 'revision.changes_requested' and revision_id = '20000000-0000-4000-8000-000000000041'),
  'submitted>changes_requested',
  'previous and new state are recorded'
);
select is(
  (select array_agg(column_name::text order by column_name)::text from information_schema.columns
   where table_schema = 'public' and table_name = 'audit_events'
     and column_name in ('email', 'phone', 'note', 'message', 'payload', 'details')),
  null,
  'the audit table has no free-text or personal-data columns'
);

-- Resubmission and publication switch are traced too.
select tests.authenticate_as('00000000-0000-4000-8000-0000000000b2');
update public.vehicle_specs set mileage_km = 72001 where revision_id = '20000000-0000-4000-8000-000000000041';
select tests.submit_without_photos('20000000-0000-4000-8000-000000000041');
select tests.clear_authentication();
select is(
  (select count(*)::int from public.audit_events where action = 'revision.resubmitted'
     and revision_id = '20000000-0000-4000-8000-000000000041'),
  1, 'a resubmission after a correction request is recorded as such');

-- Ordinary users: no read, no write.
select tests.authenticate_as('00000000-0000-4000-8000-0000000000b1');
select is((select count(*)::int from public.audit_events), 0, 'owners cannot read the internal audit trail');
select throws_ok($$ update public.audit_events set actor_id = null $$, '42501', null, 'owners cannot rewrite audit events');
select throws_ok($$ delete from public.audit_events $$, '42501', null, 'owners cannot delete audit events');
select throws_ok(
  $$ insert into public.audit_events (actor_kind, action, resource_type, resource_id) values ('staff', 'listing.published', 'asset', gen_random_uuid()) $$,
  '42501', null, 'owners cannot forge audit events');

-- Staff can read but not change it either; even the table owner hits the append-only trigger.
select tests.authenticate_as('00000000-0000-4000-8000-0000000000a1');
select throws_ok($$ delete from public.audit_events where action = 'revision.approved' $$, '42501', null,
  'staff cannot delete moderation records');
select tests.clear_authentication();
select throws_ok($$ update public.audit_events set new_state = 'x' $$, '42501', null,
  'the append-only trigger also stops the table owner');

select * from finish();
rollback;
