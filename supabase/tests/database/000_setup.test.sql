-- Test helpers (pattern recommended by Supabase: a setup file that runs first).
-- Creates schema `tests`, used only by pgTAP files; never part of migrations.
create extension if not exists pgtap with schema extensions;

begin;
select plan(1);

create schema if not exists tests;
grant usage on schema tests to anon, authenticated, service_role;

-- Act as an authenticated user: same claims PostgREST sets from a verified JWT.
create or replace function tests.authenticate_as(p_user uuid, p_extra jsonb default '{}'::jsonb)
returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config(
    'request.jwt.claims',
    (jsonb_build_object('sub', p_user, 'role', 'authenticated', 'aud', 'authenticated') || p_extra)::text,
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
