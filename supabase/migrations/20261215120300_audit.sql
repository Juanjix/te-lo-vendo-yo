-- RFC-003 · 4/6 · Audit trail for sensitive business transitions.
--
-- Append-only for every API role: no INSERT/UPDATE/DELETE grants, and a trigger
-- rejects UPDATE/DELETE/TRUNCATE even for the table owner. A database
-- superuser can still disable triggers: this is NOT absolute immutability
-- (documented in authentication-and-authorization.md §Auditoría).
-- No personal data or free text is copied into the log: states and ids only.

create table public.audit_events (
  id bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  actor_id uuid,
  actor_kind text not null check (actor_kind in ('staff', 'owner', 'system')),
  action text not null check (action ~ '^[a-z_]+\.[a-z_]+$'),
  resource_type text not null,
  resource_id uuid not null,
  revision_id uuid,
  previous_state text,
  new_state text
);
create index audit_events_resource_idx on public.audit_events (resource_type, resource_id, occurred_at);

create function private.audit_actor_kind() returns text
language sql stable security definer
set search_path = ''
as $$
  select case
    when (select auth.uid()) is null then 'system'
    when (select private.is_staff()) then 'staff'
    else 'owner'
  end
$$;

create function private.write_audit(
  p_action text, p_resource_type text, p_resource_id uuid, p_revision_id uuid,
  p_previous text, p_new text
) returns void
language sql security definer
set search_path = ''
as $$
  insert into public.audit_events (actor_id, actor_kind, action, resource_type, resource_id, revision_id, previous_state, new_state)
  values ((select auth.uid()), private.audit_actor_kind(), p_action, p_resource_type, p_resource_id, p_revision_id, p_previous, p_new)
$$;

create function private.audit_revision() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform private.write_audit('revision.created', 'asset', new.asset_id, new.id, null, new.status::text);
  elsif new.status <> old.status then
    perform private.write_audit(
      case new.status
        when 'submitted' then case when old.status = 'changes_requested' then 'revision.resubmitted' else 'revision.submitted' end
        when 'approved' then 'revision.approved'
        when 'changes_requested' then 'revision.changes_requested'
        when 'rejected' then 'revision.rejected'
        else 'revision.updated'
      end,
      'asset', new.asset_id, new.id, old.status::text, new.status::text);
  end if;
  return null;
end
$$;

create function private.audit_listing() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform private.write_audit('listing.published', 'asset', new.asset_id, new.published_revision_id, null, new.status::text);
  elsif new.status <> old.status or new.published_revision_id <> old.published_revision_id then
    perform private.write_audit(
      case when new.status = 'published' then 'listing.published' else 'listing.' || new.status::text end,
      'asset', new.asset_id, new.published_revision_id,
      old.status::text || ':' || old.published_revision_id::text,
      new.status::text || ':' || new.published_revision_id::text);
  end if;
  return null;
end
$$;

create function private.audit_authorization() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform private.write_audit('authorization.recorded', 'asset', new.asset_id, null, null, new.status::text);
  elsif new.status <> old.status then
    perform private.write_audit('authorization.' || new.status::text, 'asset', new.asset_id, null, old.status::text, new.status::text);
  end if;
  return null;
end
$$;

create function private.audit_asset() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform private.write_audit('asset.created', 'asset', new.id, null, null, new.availability::text);
  elsif new.availability <> old.availability then
    perform private.write_audit('asset.availability_changed', 'asset', new.id, null, old.availability::text, new.availability::text);
  end if;
  return null;
end
$$;

create function private.audit_staff() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.active <> old.active then
    perform private.write_audit(
      case when new.active then 'staff.granted' else 'staff.revoked' end,
      'profile', new.user_id, null,
      case when tg_op = 'INSERT' then null else old.active::text end, new.active::text);
  end if;
  return null;
end
$$;

create trigger audit_revision after insert or update on public.asset_revisions
  for each row execute function private.audit_revision();
create trigger audit_listing after insert or update on public.listings
  for each row execute function private.audit_listing();
create trigger audit_authorization after insert or update on public.commercial_authorizations
  for each row execute function private.audit_authorization();
create trigger audit_asset after insert or update on public.assets
  for each row execute function private.audit_asset();
create trigger audit_staff after insert or update on public.staff_members
  for each row execute function private.audit_staff();

create function private.audit_events_append_only() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'audit events are append-only' using errcode = '42501';
end
$$;

create trigger audit_events_no_update before update or delete on public.audit_events
  for each row execute function private.audit_events_append_only();
create trigger audit_events_no_truncate before truncate on public.audit_events
  for each statement execute function private.audit_events_append_only();

revoke all on function
  private.audit_actor_kind(), private.write_audit(text, text, uuid, uuid, text, text),
  private.audit_revision(), private.audit_listing(), private.audit_authorization(),
  private.audit_asset(), private.audit_staff(), private.audit_events_append_only()
from public, anon, authenticated;

alter table public.audit_events enable row level security;
create policy audit_events_staff_read on public.audit_events
  for select to authenticated using ((select private.is_staff()));

revoke all on public.audit_events from anon, authenticated, service_role;
grant select on public.audit_events to authenticated, service_role;
