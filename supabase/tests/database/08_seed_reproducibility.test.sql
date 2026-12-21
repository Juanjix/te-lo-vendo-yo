-- Scenario 12 (part 1): the seed produces exactly the documented state.
-- Part 2 (reset twice, compare fingerprints) is scripts/db/check-reset-reproducible.sh.
begin;
select plan(5);

select results_eq(
  $$ select a.reference_code, r.revision_number, r.status::text
     from public.assets a join public.asset_revisions r on r.asset_id = a.id
     order by 1, 2 $$,
  $$ values ('TLV-0001'::text, 1, 'approved'::text), ('TLV-0001', 2, 'draft'),
            ('TLV-0002', 1, 'approved'), ('VEH-0001', 1, 'submitted'), ('VEH-0002', 1, 'changes_requested') $$,
  'seeded assets and revisions match the documented scenario'
);
select is((select count(*)::int from public.public_listings), 1, 'one public listing after seeding');
select is((select count(*)::int from public.staff_members where active), 2, 'exactly two synthetic staff members (one without second factor)');
select is(
  (select count(*)::int from auth.users where email not like '%@tlv.test'),
  0, 'every seeded account uses the reserved synthetic domain'
);
select ok(
  (select bool_and(title like '[Sintético]%') from public.asset_revisions),
  'every seeded revision is labelled as synthetic'
);

select * from finish();
rollback;
