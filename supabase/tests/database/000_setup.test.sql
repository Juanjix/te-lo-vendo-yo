-- Test helpers (pattern recommended by Supabase: a setup file that runs first).
-- Creates schema `tests`, used only by pgTAP files; never part of migrations.
create extension if not exists pgtap with schema extensions;

begin;
select plan(1);

create schema if not exists tests;
grant usage on schema tests to anon, authenticated, service_role;

create or replace function tests.is_staff_member(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.staff_members where user_id = p_user and active)
$$;

-- Sends an owner's draft with the content rules only: for suites about moderation and publication
-- that do not need image files. The real path (photos, declaration) is covered in 12_owner_portal.
create or replace function tests.submit_without_photos(p_revision uuid) returns void
language sql security definer set search_path = '' as $$
  select private.mark_submitted(r, private.missing_content(r)) from public.asset_revisions r
  where r.id = p_revision and r.status in ('draft', 'changes_requested')
$$;

-- Act as an authenticated user: same claims PostgREST sets from a verified JWT.
-- Active staff get a session WITH second factor, unless the test passes its own «aal»
-- (11_staff_mfa covers sessions without it).
create or replace function tests.authenticate_as(p_user uuid, p_extra jsonb default '{}'::jsonb)
returns void language plpgsql as $$
declare
  v_mfa jsonb := '{}';
begin
  if not p_extra ? 'aal' and tests.is_staff_member(p_user) then
    v_mfa := jsonb_build_object('aal', 'aal2', 'amr', jsonb_build_array(
      jsonb_build_object('method', 'totp', 'timestamp', extract(epoch from now())::bigint)));
  end if;
  perform set_config('role', 'authenticated', true);
  perform set_config(
    'request.jwt.claims',
    (jsonb_build_object('sub', p_user, 'role', 'authenticated', 'aud', 'authenticated') || v_mfa || p_extra)::text,
    true
  );
end
$$;

create or replace function tests.authenticate_as_anon() returns void language plpgsql as $$
begin
  perform set_config('role', 'anon', true);
  perform set_config('request.jwt.claims', '{"role": "anon"}', true);
end
$$;

create or replace function tests.clear_authentication() returns void language plpgsql as $$
begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '', true);
end
$$;

-- Creates a throwaway auth user (profile created by the platform trigger).
create or replace function tests.create_user(
  p_email text, p_user_meta jsonb default '{}'::jsonb, p_app_meta jsonb default '{}'::jsonb
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid := gen_random_uuid();
begin
  insert into auth.users (id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
  values (v_id, 'authenticated', 'authenticated', p_email, p_user_meta, p_app_meta, now(), now());
  return v_id;
end
$$;

-- Number of rows affected by a statement, executed with the CURRENT role
-- (RLS silently filters UPDATE/DELETE, so "0 rows" is the expected denial).
create or replace function tests.affected_rows(p_sql text) returns integer language plpgsql as $$
declare
  v_count integer;
begin
  execute p_sql;
  get diagnostics v_count = row_count;
  return v_count;
end
$$;

grant execute on all functions in schema tests to anon, authenticated, service_role;

select pass('test helpers installed');
select * from finish();
commit;
