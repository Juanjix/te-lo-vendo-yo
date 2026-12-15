#!/usr/bin/env bash
# Scenario 12 (part 2): reset + reseed twice and compare a deterministic fingerprint
# of the resulting data (timestamps and generated ids excluded).
# Works with either runner:
#   DB_RUNNER=supabase  → supabase db reset   (official, needs Docker)
#   DB_RUNNER=local     → scripts/db/local-postgres.sh reset (default)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
RUNNER="${DB_RUNNER:-local}"
DB_URL="${DATABASE_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"

reset() {
  if [ "$RUNNER" = supabase ]; then (cd "$ROOT" && pnpm exec supabase db reset >/dev/null)
  else "$ROOT/scripts/db/local-postgres.sh" reset >/dev/null; fi
}

fingerprint() {
  psql -X -q -At "$DB_URL" <<'SQL' | md5sum | cut -d' ' -f1
select string_agg(line, E'\n' order by line) from (
  select 'asset|' || reference_code || '|' || kind || '|' || category_code || '|' || availability || '|' || coalesce(owner_id::text, '-') as line from public.assets
  union all
  select 'revision|' || a.reference_code || '|' || r.revision_number || '|' || r.status || '|' || r.title || '|' || coalesce(r.asking_price_cop::text, '-')
  from public.asset_revisions r join public.assets a on a.id = r.asset_id
  union all
  select 'listing|' || slug || '|' || status || '|' || published_revision_id from public.listings
  union all
  select 'authorization|' || asset_id || '|' || status || '|' || agreement_reference from public.commercial_authorizations
  union all
  select 'audit|' || lpad(id::text, 4, '0') || '|' || action || '|' || actor_kind || '|' || coalesce(previous_state, '-') || '|' || coalesce(new_state, '-') from public.audit_events
  union all
  select 'bucket|' || id || '|' || public || '|' || file_size_limit from storage.buckets
  union all
  select 'user|' || email || '|' || coalesce((select 'staff' from public.staff_members s where s.user_id = u.id and s.active), 'user') from auth.users u
) t;
SQL
}

reset; first="$(fingerprint)"
reset; second="$(fingerprint)"
echo "fingerprint 1: $first"
echo "fingerprint 2: $second"
if [ "$first" = "$second" ]; then echo "reset reproducible: OK"; else echo "reset reproducible: FAIL" >&2; exit 1; fi
