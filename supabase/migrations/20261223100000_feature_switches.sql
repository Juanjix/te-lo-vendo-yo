-- RFC-005.1 · Feature switches enforced by the database.
--
-- The TLV_ENABLE_* variables only hide screens: PostgREST and Storage stay reachable with the
-- publishable key. These switches close the operations themselves, whatever the client.
--
--   owner_portal      everything an owner writes: listings, drafts, photos, documents, profile
--   buyer_inquiries   new inquiries from buyers
--
-- Both are CLOSED by default. Only a database administrator changes them, with private.set_feature();
-- no API role can. Reading one's own data and the work of the team are never blocked.
-- Creating accounts is a separate control of the Auth server («Allow new users to sign up»): with the
-- portal closed, an account can sign in but cannot store anything.

create table private.feature_switches (
  feature text primary key check (feature in ('owner_portal', 'buyer_inquiries')),
  enabled boolean not null default false,
  reason text,
  changed_at timestamptz not null default now()
);
insert into private.feature_switches (feature) values ('owner_portal'), ('buyer_inquiries');
revoke all on private.feature_switches from public, anon, authenticated, service_role;

-- Missing row = closed.
create function private.feature_enabled(p_feature text) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce((select enabled from private.feature_switches where feature = p_feature), false)
$$;

create function private.set_feature(p_feature text, p_enabled boolean, p_reason text) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_before boolean;
begin
  if char_length(btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'a reason is required' using errcode = 'TLV01';
  end if;
  select enabled into v_before from private.feature_switches where feature = p_feature for update;
  if v_before is null then
    raise exception 'unknown feature %', p_feature using errcode = 'P0002';
  end if;
  update private.feature_switches
  set enabled = p_enabled, reason = btrim(p_reason), changed_at = now() where feature = p_feature;
  if v_before <> p_enabled then
    perform private.write_audit(
      'feature.' || case when p_enabled then 'opened' else 'closed' end, 'feature:' || p_feature, md5('feature:' || p_feature)::uuid, null,
      case when v_before then 'open' else 'closed' end, case when p_enabled then 'open' else 'closed' end);
  end if;
end
$$;

-- What the site asks, to avoid offering something that is closed.
create function public.open_features() returns text[]
language sql stable security definer
set search_path = ''
as $$
  select coalesce(array_agg(feature order by feature), '{}') from private.feature_switches where enabled
$$;

-- ---------------------------------------------------------------------------
-- Owner portal: one gate on every table an owner can write, directly or through a function
-- (triggers also run inside SECURITY DEFINER functions).
-- ---------------------------------------------------------------------------
create function private.require_owner_portal() returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_row jsonb := to_jsonb(coalesce(new, old));
  v_owner uuid;
begin
  if v_uid is null or private.feature_enabled('owner_portal') then
    return coalesce(new, old);
  end if;
  if tg_table_name = 'assets' then
    v_owner := (v_row ->> 'owner_id')::uuid;
  elsif tg_table_name = 'profiles' then
    -- Members of the team keep their profile up to date with the portal closed.
    v_owner := case when private.is_staff_member() then null else (v_row ->> 'id')::uuid end;
  else
    select a.owner_id into v_owner from public.assets a
    where a.id = coalesce(
      (v_row ->> 'asset_id')::uuid,
      (select r.asset_id from public.asset_revisions r where r.id = (v_row ->> 'revision_id')::uuid));
  end if;
  if v_owner = v_uid then
    raise exception 'the owner portal is closed' using errcode = 'TLV08', detail = 'owner_portal';
  end if;
  return coalesce(new, old);
end
$$;

do $$
declare
  t text;
begin
  foreach t in array array['assets', 'asset_private_details', 'asset_revisions', 'machinery_specs',
    'vehicle_specs', 'asset_media', 'revision_media', 'revision_corrections'] loop
    execute format('create trigger a_owner_portal_open before insert or update or delete on public.%I
      for each row execute function private.require_owner_portal()', t);
  end loop;
end
$$;
create trigger a_owner_portal_open before update on public.profiles
  for each row execute function private.require_owner_portal();

alter policy tlv_drafts_owner_insert on storage.objects
  with check (bucket_id = 'asset-drafts' and (select private.feature_enabled('owner_portal'))
    and (select private.storage_draft_path_ok(name)));
alter policy tlv_drafts_owner_delete on storage.objects
  using (bucket_id = 'asset-drafts' and (select private.feature_enabled('owner_portal'))
    and (select private.storage_draft_deletable(name)));
alter policy tlv_documents_owner_insert on storage.objects
  with check (bucket_id = 'asset-documents' and (select private.feature_enabled('owner_portal'))
    and (select private.storage_document_path_ok(name)));

-- ---------------------------------------------------------------------------
-- Inquiries
-- ---------------------------------------------------------------------------
create function private.require_inquiries() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if not private.feature_enabled('buyer_inquiries') then
    raise exception 'inquiries are closed' using errcode = 'TLV08', detail = 'buyer_inquiries';
  end if;
  return new;
end
$$;
create trigger a_inquiries_open before insert on public.leads
  for each row execute function private.require_inquiries();

-- Events of a closed portal are dropped: they would only be noise written from outside the site.
create function private.drop_closed_events() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.name in ('owner_registration_started', 'listing_step_completed')
     and not private.feature_enabled('owner_portal') then
    return null;
  end if;
  return new;
end
$$;
create trigger a_drop_closed_events before insert on public.product_events
  for each row execute function private.drop_closed_events();

revoke all on function
  private.feature_enabled(text), private.set_feature(text, boolean, text), private.require_owner_portal(),
  private.require_inquiries(), private.drop_closed_events(), public.open_features()
from public, anon, authenticated, service_role;
-- Storage policies are evaluated as the caller.
grant execute on function private.feature_enabled(text) to authenticated;
grant execute on function public.open_features() to anon, authenticated;
