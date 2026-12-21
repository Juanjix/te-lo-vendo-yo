#!/usr/bin/env bash
# Local demo database, from zero. It erases the LOCAL database of this project, nothing else.
#   scripts/demo/reset.sh [folder that contains supabase/]
set -euo pipefail
cd "$(dirname "$0")/../.."
workdir="${1:-.}"
supabase db reset --no-seed --workdir "$workdir"
supabase db query --workdir "$workdir" --file "$PWD/supabase/demo/accounts.sql"
echo 'Base de demo lista: una cuenta propietaria y una del equipo. Falta cargar el vehículo: pnpm demo prepare'
