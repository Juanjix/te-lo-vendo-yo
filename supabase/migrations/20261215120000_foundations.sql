-- RFC-003 · 1/6 · Foundations: schemas, profiles, staff membership, authorization helpers.
--
-- Conventions (docs/architecture/database-model.md):
--  * Nothing is reachable by the API roles without an explicit GRANT.
--  * Every exposed table has RLS enabled.
--  * Authorization never reads user-editable metadata (raw_user_meta_data / JWT user_metadata).
--  * SECURITY DEFINER functions set `search_path = ''` and qualify every object.

-- Private helpers live outside the API-exposed schemas.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated, service_role;

-- Default deny: functions created from now on are not executable by PUBLIC.
alter default privileges in schema public revoke execute on functions from public;
alter default privileges in schema private revoke execute on functions from public;

-- ---------------------------------------------------------------------------
-- Profiles: one per auth user. No authorization data here.
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default ''
    check (char_length(display_name) <= 80),
  phone_e164 text
    check (phone_e164 is null or phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.profiles is
  'Account profile (owner or staff). Personal data: never projected publicly.';

-- ---------------------------------------------------------------------------
-- Staff membership: granted only by a database administrator / privileged
-- server operation. There is no API path that writes this table.
-- The role hierarchy (admin vs staff) is pending founder confirmation (D-OPS-05).
-- ---------------------------------------------------------------------------
create table public.staff_members (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  active boolean not null default true,
  granted_at timestamptz not null default now(),
  granted_by text not null,
  revoked_at timestamptz,
  check (active or revoked_at is not null)
);
comment on table public.staff_members is
  'Internal staff. Written only by private.grant_staff()/revoke_staff() (database administrators).';

-- ---------------------------------------------------------------------------
-- Generic helpers
-- ---------------------------------------------------------------------------
create function private.touch_updated_at() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end
$$;

create trigger profiles_touch before update on public.profiles
  for each row execute function private.touch_updated_at();

-- Server-authoritative staff check. SECURITY DEFINER so policies can call it
-- without granting read access to staff_members (and without RLS recursion).
create function private.is_staff() returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.staff_members s
    where s.user_id = (select auth.uid()) and s.active
  )
$$;

-- Profile created automatically for every new auth user. Only the display name
-- is copied from user metadata, sanitised; nothing in metadata grants access.
create function private.handle_new_user() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    left(regexp_replace(coalesce(new.raw_user_meta_data ->> 'display_name', ''), '[[:cntrl:]]', '', 'g'), 80)
  );
  return new;
end
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- Privileged operations (database administrators only; never granted to API roles).
create function private.grant_staff(p_user_id uuid, p_granted_by text) returns void
language plpgsql
set search_path = ''
as $$
begin
  insert into public.staff_members (user_id, granted_by)
  values (p_user_id, p_granted_by)
  on conflict (user_id) do update
    set active = true, revoked_at = null, granted_at = now(), granted_by = excluded.granted_by;
end
$$;

create function private.revoke_staff(p_user_id uuid) returns void
language plpgsql
set search_path = ''
as $$
begin
  update public.staff_members set active = false, revoked_at = now() where user_id = p_user_id;
end
$$;

revoke all on function private.grant_staff(uuid, text), private.revoke_staff(uuid)
  from public, anon, authenticated, service_role;
revoke all on function private.handle_new_user(), private.touch_updated_at() from public, anon, authenticated;
grant execute on function private.is_staff() to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.staff_members enable row level security;

create policy profiles_select_self_or_staff on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select private.is_staff()));

create policy profiles_update_self on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- A user may see whether they are staff; staff see the roster. No write policies.
create policy staff_members_select on public.staff_members
  for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_staff()));

revoke all on public.profiles, public.staff_members from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name, phone_e164) on public.profiles to authenticated;
grant select on public.staff_members to authenticated;
grant all on public.profiles to service_role;
-- Even the server's service role cannot grant staff: membership changes are DBA-only.
grant select on public.staff_members to service_role;
