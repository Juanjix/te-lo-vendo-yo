-- RFC-003 · Fix: restore the documented least privilege on hosted projects.
--
-- Found on 2026-12-20 while verifying the hosted project: Supabase's platform default
-- privileges grant ALL on every new table in `public` to service_role, and EXECUTE on
-- every new function. Migrations 1-6 revoked those defaults from anon/authenticated but
-- not from service_role, so a leaked service key could write staff_members directly and
-- change moderation or publication rows. Privilege changes only: no data is touched.

-- 1. Existing objects: service_role reads everything and writes only profiles.
revoke all on all tables in schema public from service_role;
revoke all on all sequences in schema public from service_role;
grant select on all tables in schema public to service_role;
grant all on public.profiles to service_role;

-- 2. Workflow functions are for signed-in callers only (each one checks auth.uid()).
revoke all on all functions in schema public from service_role;

-- 3. Ownership helpers kept PostgreSQL's implicit EXECUTE for PUBLIC: a per-schema
--    default-privilege REVOKE cannot remove a global default. Explicit grants to
--    authenticated and service_role are kept.
revoke all on function
  private.owns_asset(uuid),
  private.revision_is_editable_by_owner(uuid)
from public, anon;

-- 4. Future objects created by migrations start with no API privileges at all.
alter default privileges in schema public revoke all on tables from anon, authenticated, service_role;
alter default privileges in schema public revoke all on sequences from anon, authenticated, service_role;
alter default privileges in schema public revoke all on functions from anon, authenticated, service_role;
