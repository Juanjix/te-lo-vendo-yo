#!/usr/bin/env bash
# Fallback runner for environments WITHOUT Docker (used to verify RFC-003 in CI-like sandboxes).
# The official workflow is the Supabase CLI (see README §Base de datos local):
#   pnpm db:start | db:reset | db:test | db:types
#
# This script runs the SAME migrations, seed and pgTAP tests against a plain
# PostgreSQL 16 server plus scripts/db/supabase-shim.sql (roles, auth and storage
# schemas). It does not run GoTrue, PostgREST or the Storage API.
#
# Usage: scripts/db/local-postgres.sh <reset|test|types|psql>
# Env:   PGHOST (127.0.0.1) PGPORT (54322) PGUSER (postgres) PGDATABASE (postgres)
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
export PGOPTIONS="${PGOPTIONS:-} -c client_min_messages=warning"
export PGHOST="${PGHOST:-127.0.0.1}" PGPORT="${PGPORT:-54322}" PGUSER="${PGUSER:-postgres}"
DB="${PGDATABASE:-postgres}"
PSQL=(psql -X -q -v ON_ERROR_STOP=1 --no-psqlrc)

reset() {
  "${PSQL[@]}" -d template1 -c "drop database if exists \"$DB\" with (force)" -c "create database \"$DB\""
  "${PSQL[@]}" -d "$DB" -f "$ROOT/scripts/db/supabase-shim.sql"
  for f in "$ROOT"/supabase/migrations/*.sql; do
    echo "migration: $(basename "$f")"
    "${PSQL[@]}" -d "$DB" -1 -f "$f"
  done
  echo "seed: supabase/seed.sql"
  "${PSQL[@]}" -d "$DB" -1 -f "$ROOT/supabase/seed.sql"
  "${PSQL[@]}" -d "$DB" -c "create extension if not exists pgtap with schema extensions"
}

case "${1:-}" in
  reset) reset ;;
  test)
    "${PSQL[@]}" -d "$DB" -c "create extension if not exists pgtap with schema extensions"
    PGOPTIONS="$PGOPTIONS -c search_path=public,extensions" pg_prove -d "$DB" --ext .sql -f "$ROOT"/supabase/tests/database/*.test.sql
    ;;
  types) DATABASE_URL="postgresql://$PGUSER@$PGHOST:$PGPORT/$DB" node "$ROOT/scripts/db/gen-types.mjs" ;;
  psql) shift; "${PSQL[@]}" -d "$DB" "$@" ;;
  *) echo "usage: $0 <reset|test|types|psql>" >&2; exit 64 ;;
esac
