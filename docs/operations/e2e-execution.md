# Cómo correr las pruebas E2E sin el navegador exacto

Estado al 23/12/2026: Playwright 1.65.2 espera Chromium *build* 1255, y en este equipo solo hay en caché el 1243 (y WebKit 2388). Las pruebas **no se modifican** para esquivar errores: se cambia solo el navegador que las corre.

## Opción 1: Chromium en caché, en este equipo (sin descargas)

Cubre los proyectos `chromium` (1440 px) y `mobile-chromium` (390 px). La configuración ya acepta otro ejecutable con `PLAYWRIGHT_CHROMIUM_EXECUTABLE` (ver `playwright.config.ts`).

```bash
pnpm db:reset                      # base local principal con el seed de pruebas
export PLAYWRIGHT_CHROMIUM_EXECUTABLE="$HOME/Library/Caches/ms-playwright/chromium-1243/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing"
pnpm build
pnpm e2e --project=chromium --project=mobile-chromium
pnpm db:reset                      # pnpm db:test necesita el seed limpio después
```

**Límites:**

- Un navegador dos versiones más viejo puede diferir en detalles de renderizado. Un fallo que solo aparece acá se confirma en CI antes de tocar código.
- Necesita el stack local principal levantado. Con la memoria de este equipo, conviene correrlo solo, sin otros stacks de Supabase propios encendidos.

### Variante aislada (la que se usó el 29/12/2026)

**Cuidado con el puerto 54321.** En este equipo, al encender Docker arrancan solas las pilas de otros proyectos, y una de ellas ocupa 54321 a 54324. Con los valores por defecto, `TLV_E2E_SUPABASE=1` iniciaría sesión en el Supabase de **otro proyecto**. Además, `pnpm db:reset` borra la base principal de este proyecto. Por eso conviene una pila propia y descartable, con otro `project_id` y otros puertos:

```bash
W=$(mktemp -d)/e2e && mkdir -p "$W" && cp -R supabase "$W/" && rm -rf "$W/supabase/.temp" "$W/supabase/.branches"
perl -pi -e 's/"project_id": "telovendoyo"/"project_id": "tlv-e2e"/; s/\b543(\d\d)\b/575$1/g' "$W/supabase/config.jsonc"
supabase start --workdir "$W" -x realtime,postgres-meta,edge-runtime,studio,logflare,vector,imgproxy
# aplica las 26 migraciones y supabase/seed.sql (sintético)
export SUPABASE_URL=http://127.0.0.1:57521 TLV_E2E_MAILBOX=http://127.0.0.1:57524
export SUPABASE_PUBLISHABLE_KEY=<la publicable de `supabase status --workdir "$W"`>
export TLV_E2E_SUPABASE=1 CIRCLE_NODE_TOTAL=3 PLAYWRIGHT_CHROMIUM_EXECUTABLE=<como arriba>
pnpm e2e --project=chromium --workers=1
pnpm e2e --project=mobile-chromium --workers=1
supabase stop --workdir "$W" --no-backup   # descartable: se borra con sus volúmenes
```

No se cambia ninguna prueba ni ningún tiempo de espera; solo el destino y el navegador.

## Opción 2: CI (los tres motores)

`.github/workflows/ci.yml` instala el navegador exacto de cada proyecto (`playwright install --with-deps`). Es la fuente de verdad para Firefox y WebKit. Requiere publicar la rama: **solo con autorización** (está prohibido hacer *push* sin ella).

## Opción 3: descargar el navegador exacto

`pnpm exec playwright install chromium` baja el *build* 1255, unos 150 MB. Es una descarga de un binario externo, así que se hace **solo con autorización**. Con eso se puede quitar la variable `PLAYWRIGHT_CHROMIUM_EXECUTABLE`.

## Qué cubren las pruebas tocadas por los hitos visuales

| Cambio | Prueba E2E que lo cubre | Dependencia |
| --- | --- | --- |
| Portada con 3 + 3 activos | `inventory-marketplace.spec.ts`: la publicación nueva aparece en `featured` | La máquina recién publicada es la más reciente de su tipo |
| Panel del equipo | `commercial-operations.spec.ts`, `owner-listing-leads.spec.ts` | `pending-work`, `business` y `summary` conservan sus textos |
| Inventario con foto, precio y propietario | `inventory-marketplace.spec.ts` | `inventory-table` (≥ 1024 px), `inventory-cards`, `inventory-count` y el estado «Retirada» |
