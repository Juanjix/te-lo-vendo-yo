-- Structural security checks: RLS everywhere, explicit grants, safe functions.
begin;
select plan(15);

select is(
  (select array_agg(c.relname order by c.relname)::text
   from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
  null,
  'every table in public has RLS enabled'
);

select is(
  (select array_agg(table_name::text order by table_name)::text
   from information_schema.role_table_grants
   where grantee = 'anon' and table_schema = 'public'
     and table_name not in ('asset_categories', 'photo_slots', 'public_listings', 'public_listing_media')),
  null,
  'anon holds no privileges on private base tables (only catalogues and public views)'
);

select is(
  (select array_agg(distinct privilege_type::text)::text
   from information_schema.role_table_grants
   where grantee = 'anon' and table_schema = 'public'),
  '{SELECT}',
  'anon can only SELECT (never write)'
);

select is(
  (select array_agg(table_name::text order by table_name)::text
   from information_schema.role_column_grants
   where grantee = 'anon' and table_schema = 'public'
     and table_name not in ('asset_categories', 'photo_slots', 'public_listings', 'public_listing_media')),
  null,
  'anon holds no column privileges on private base tables'
);

select is(
  (select array_agg(p.proname::text order by p.proname)::text
   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'private') and p.prosecdef
     and not exists (select 1 from unnest(p.proconfig) cfg where cfg like 'search_path=%')),
  null,
  'every SECURITY DEFINER function pins its search_path'
);

select is(
  (select array_agg(p.proname::text order by p.proname)::text
   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'EXECUTE')),
  '{open_features,record_public_signal,submit_listing_inquiry,submit_seller_request}',
  'anon can execute only the two public forms, the intent signal and the list of open features'
);

select ok(
  not has_function_privilege('authenticated', 'private.grant_staff(uuid, text)', 'EXECUTE')
  and not has_function_privilege('service_role', 'private.grant_staff(uuid, text)', 'EXECUTE')
  and not has_function_privilege('anon', 'private.grant_staff(uuid, text)', 'EXECUTE'),
  'private.grant_staff is not executable by any API role'
);

select ok(
  not has_table_privilege('service_role', 'public.staff_members', 'INSERT')
  and not has_table_privilege('service_role', 'public.staff_members', 'UPDATE'),
  'even the server service role cannot write staff membership'
);

select ok(
  not has_column_privilege('authenticated', 'public.asset_revisions', 'status', 'UPDATE')
  and not has_column_privilege('authenticated', 'public.asset_revisions', 'decided_by', 'UPDATE')
  and not has_column_privilege('authenticated', 'public.asset_revisions', 'status', 'INSERT'),
  'authenticated users cannot write moderation fields directly'
);

select ok(
  not has_table_privilege('authenticated', 'public.listings', 'INSERT')
  and not has_table_privilege('authenticated', 'public.listings', 'UPDATE')
  and not has_table_privilege('authenticated', 'public.commercial_authorizations', 'INSERT')
  and not has_table_privilege('authenticated', 'public.commercial_authorizations', 'UPDATE')
  and not has_column_privilege('authenticated', 'public.assets', 'availability', 'UPDATE'),
  'publication, authorization and availability are not directly writable'
);

select ok(
  not has_table_privilege('authenticated', 'public.audit_events', 'INSERT')
  and not has_table_privilege('authenticated', 'public.audit_events', 'UPDATE')
  and not has_table_privilege('authenticated', 'public.audit_events', 'DELETE'),
  'audit events are read-only for authenticated users'
);

select is(
  (select array_agg(c.relname::text order by c.relname)::text
   from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'v'),
  '{follow_up_agenda,lead_inbox,moderation_queue,my_listings,opportunity_board,prospect_board,public_listing_media,public_listings,sale_ledger,service_item_board,service_order_board,staff_inventory,team_notices}',
  'only the reviewed views exist'
);

-- Hosted projects grant ALL to service_role by default (found 2026-12-20): writes stay limited to
-- the platform's own schemas. There are no exceptions in public, profiles included.
select is(
  (select array_agg(c.relname::text order by c.relname)::text
   from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r'
     and (has_table_privilege('service_role', c.oid, 'INSERT')
       or has_table_privilege('service_role', c.oid, 'UPDATE')
       or has_table_privilege('service_role', c.oid, 'DELETE')
       or has_table_privilege('service_role', c.oid, 'TRUNCATE'))),
  null,
  'service_role cannot write business tables directly'
);
select ok(
  not has_function_privilege('anon', 'private.owns_asset(uuid)', 'EXECUTE')
  and not has_function_privilege('anon', 'private.revision_is_editable_by_owner(uuid)', 'EXECUTE')
  and has_function_privilege('authenticated', 'private.owns_asset(uuid)', 'EXECUTE'),
  'ownership helpers are for signed-in callers only'
);

select ok(
  (select c.reloptions::text like '%security_invoker=true%' from pg_class c where c.oid = 'public.staff_inventory'::regclass)
  and not has_table_privilege('anon', 'public.staff_inventory', 'SELECT'),
  'staff_inventory runs under the RLS of its caller and is closed to anon'
);

select * from finish();
rollback;
