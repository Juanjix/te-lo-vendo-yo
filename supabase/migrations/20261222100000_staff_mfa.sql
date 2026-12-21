-- RFC-005 · 1/4 · Mandatory second factor for staff (D-AUTH-01).
--
-- private.is_staff() is the single authority: RLS policies, workflow functions and Storage policies
-- all call it. Requiring the second factor HERE covers panel, PostgREST, RPC and Storage at once: a
-- stolen password alone reads and changes nothing, whatever the client.
--
-- A session counts as staff when all of these hold:
--   1. active membership (granted only by private.grant_staff, a database administrator);
--   2. JWT assurance level aal2, issued by the Auth server after a TOTP code;
--   3. that code was entered in the last 12 hours (re-authentication; the claim does not move when
--      the session is refreshed).
--
-- No lock-out during the transition: at aal1 a member still reads their OWN membership row and can
-- enrol a factor through the Auth API. The first enrolment is protected only by the password, so the
-- runbook asks every member to enrol right after this migration. Once a factor is verified, the Auth
-- server requires aal2 to add or remove factors.

create function private.is_staff_member() returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.staff_members s
    where s.user_id = (select auth.uid()) and s.active
  )
$$;

-- Reads only claims signed by the Auth server; malformed claims count as "no second factor".
create function private.has_recent_second_factor() returns boolean
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_claims jsonb := (select auth.jwt());
begin
  return coalesce(v_claims ->> 'aal', '') = 'aal2' and exists (
    select 1
    from jsonb_array_elements(
      case when jsonb_typeof(v_claims -> 'amr') = 'array' then v_claims -> 'amr' else '[]'::jsonb end
    ) m
    where m ->> 'method' = 'totp'
      and (m ->> 'timestamp')::numeric > extract(epoch from now()) - 12 * 3600
  );
exception when others then
  return false;
end
$$;

create or replace function private.is_staff() returns boolean
language sql stable security definer
set search_path = ''
as $$
  select private.is_staff_member() and private.has_recent_second_factor()
$$;

revoke all on function private.is_staff_member(), private.has_recent_second_factor()
from public, anon, authenticated, service_role;

-- What the application asks to decide where to send the visitor. It grants nothing.
create function public.staff_session_state() returns text
language sql stable security definer
set search_path = ''
as $$
  select case
    when not private.is_staff_member() then 'none'
    when private.is_staff() then 'staff'
    else 'needs-second-factor'
  end
$$;
revoke all on function public.staff_session_state() from public, anon, authenticated, service_role;
grant execute on function public.staff_session_state() to authenticated;
