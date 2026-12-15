#!/usr/bin/env bash
# Negative controls for the pgTAP suite: inject a deliberate security hole, confirm the
# suite FAILS, reset. If a mutation is not detected, this script exits non-zero.
# Uses the no-Docker runner (scripts/db/local-postgres.sh). Leaves the database reset.
set -uo pipefail
S="$(cd "$(dirname "$0")" && pwd)/local-postgres.sh"
fail=0

check() {
  local name="$1" sql="$2"
  "$S" reset >/dev/null 2>&1
  "$S" psql -c "$sql" >/dev/null
  if "$S" test >/tmp/tlv-negative.log 2>&1; then
    echo "NOT DETECTED: $name"; fail=1
  else
    echo "detected: $name → $(grep -E '^/.*\(Wstat' /tmp/tlv-negative.log | sed -E 's#.*/##; s/ +\(Wstat.*Failed: ([0-9]+)\)/ (\1 failed)/' | paste -sd, -)"
  fi
}

check "anon can read assets" \
  "grant select on public.assets to anon; create policy leak on public.assets for select to anon using (true);"
check "any authenticated user reads every revision" \
  "drop policy asset_revisions_read on public.asset_revisions; create policy asset_revisions_read on public.asset_revisions for select to authenticated using (true);"
check "is_staff trusts JWT app_metadata" \
  "create or replace function private.is_staff() returns boolean language sql stable security definer set search_path='' as \$\$ select coalesce((auth.jwt()->'app_metadata'->>'role')='staff',false) or exists(select 1 from public.staff_members s where s.user_id=auth.uid() and s.active) \$\$;"
check "publication without commercial authorization" \
  "create or replace function public.publish_revision(p_revision_id uuid) returns text language plpgsql security definer set search_path='' as \$\$ declare r public.asset_revisions; a public.assets; begin perform private.require_staff(); select * into r from public.asset_revisions where id=p_revision_id; select * into a from public.assets where id=r.asset_id; if r.status<>'approved' then raise exception 'x' using errcode='TLV02'; end if; insert into public.listings(asset_id,published_revision_id,status,slug) values(a.id,r.id,'published',lower(a.reference_code)) on conflict(asset_id) do update set published_revision_id=excluded.published_revision_id,status='published'; return lower(a.reference_code); end \$\$;"
check "owner can delete other owners' draft media" \
  "create policy leak_delete on storage.objects for delete to authenticated using (bucket_id = 'asset-drafts');"
check "audit events become editable by owners" \
  "grant update on public.audit_events to authenticated; drop trigger audit_events_no_update on public.audit_events; create policy leak on public.audit_events for all to authenticated using (true);"

"$S" reset >/dev/null 2>&1
exit $fail
