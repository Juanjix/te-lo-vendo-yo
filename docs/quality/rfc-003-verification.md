# Verificación de RFC-003

Fecha: 15 de diciembre de 2026. Máquina: Linux x86_64, Node 22.23.5, pnpm 10.28.0, Chrome local para Playwright. Los registros completos están en `evidence/rfc-003/logs/`.

## 1. Restricción del entorno (bloqueo exacto)

- **Docker:** el *daemon* (29.10.1) arranca, pero los registros de imágenes están bloqueados por la red de la sesión: `public.ecr.aws`, `ghcr.io` y `registry-1.docker.io` responden `403 Forbidden (agent proxy)`. **`supabase start` no puede descargar sus imágenes, así que el stack oficial no se ejecutó aquí.**
- **Binarios oficiales de Auth y PostgREST:** se pueden descargar desde GitHub, pero el control de seguridad de la sesión bloqueó su ejecución por ser binarios descargados. No se buscó otro camino. Tampoco se creó un proyecto remoto como alternativa.
- **Lo que sí se ejecutó:** PostgreSQL 16.15 + pgTAP 1.3 (paquetes de Ubuntu) con `scripts/db/supabase-shim.sql`, que recrea los roles `anon`, `authenticated`, `service_role` y `authenticator` y los esquemas `auth` y `storage` con las mismas definiciones de Supabase (`auth.uid()`, `auth.jwt()`, `storage.foldername()`, RLS sobre `storage.objects`, *grants* de plataforma). Las migraciones, el seed y las pruebas son **los mismos archivos** que usa `supabase db reset` y `supabase test db`.

## 2. Resultados

| Verificación | Comando | Resultado |
|---|---|---|
| Formato | `pnpm format:check` | ✅ |
| Lint | `pnpm lint` (0 advertencias permitidas) | ✅ |
| Tipos | `pnpm typecheck` | ✅ |
| Unitarias | `pnpm test` | ✅ 189/189 (12 archivos; 26 nuevas en `backend-foundations.test.ts`) |
| Build de producción | `pnpm build` | ✅ |
| Bundles del cliente | `pnpm check:bundle` | ✅ 30 archivos sin SDK de Supabase, claves ni nombres de variables del servidor |
| Migraciones + seed | `scripts/db/local-postgres.sh reset` | ✅ 7 migraciones + seed, sin errores |
| Pruebas de base de datos (pgTAP) | `scripts/db/local-postgres.sh test` | ✅ **131/131** en 9 archivos |
| Controles negativos | `scripts/db/negative-controls.sh` | ✅ 6/6 fallas de seguridad inyectadas detectadas |
| Reset reproducible | `scripts/db/check-reset-reproducible.sh` | ✅ huella idéntica en dos resets (`d5cef8fd…`) |
| Tipos generados | `scripts/db/local-postgres.sh types` | ✅ 18 relaciones, 10 funciones, 12 enums |
| E2E Chromium (escritorio + móvil) | `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/bin/google-chrome npx playwright test --project=chromium --project=mobile-chromium` | ✅ **179 pasan, 0 fallan**, 119 omitidas (de un solo formato, capturas opcionales y `staff-auth-supabase`) |
| Accesibilidad (axe, dentro de E2E) | `quality.spec.ts` | ✅ 0 violaciones graves |
| Desborde horizontal | E2E (320–1920 px) + medición con red lenta | ✅ 0 px |
| V5 | `diff -r` contra el ZIP original | ✅ idéntica |
| Remotos de Git | `git remote -v` | ✅ ninguno |

## 3. Escenarios de base de datos exigidos (§15)

| # | Escenario | Archivo | Estado |
|---|---|---|---|
| 1 | El anónimo ve solo lo aprobado y publicado | `02_anonymous_access` | ✅ ejecutado |
| 2 | El anónimo no accede a información privada | `02_anonymous_access` | ✅ |
| 3 | El propietario A no lee ni modifica borradores de B | `03_owner_isolation` | ✅ |
| 4 | Los propietarios no aprueban ni publican lo propio | `04_revision_lifecycle` | ✅ |
| 5 | La autorización de staff no se autoasigna | `05_staff_privileges` | ✅ |
| 6 | Publicar sin autorización comercial se rechaza | `04_revision_lifecycle` | ✅ |
| 7 | Una revisión no aprobada no reemplaza a la publicada | `04_revision_lifecycle` | ✅ |
| 8 | Se rechazan referencias cruzadas entre activos | `04_revision_lifecycle` | ✅ |
| 9 | Medios privados ilegibles para no autorizados | `06_storage` | ✅ en SQL · ⚠️ límites de la API de Storage sin verificar |
| 10 | Usuarios comunes no modifican la auditoría | `07_audit` | ✅ |
| 11 | Envíos duplicados y transiciones inválidas | `04_revision_lifecycle` | ✅ |
| 12 | Reset y reseed reproducibles | `08_seed_reproducibility` + script | ✅ |

## 4. Autenticación

| Caso | Dónde | Estado |
|---|---|---|
| Acceso anónimo a `/admin` → ingreso, sin datos, `no-store`, `noindex` | E2E `staff-auth` | ✅ ejecutado |
| Credenciales inválidas, mismo mensaje para cualquier correo (también sin JS) | E2E `staff-auth` | ✅ contra un *stub* que solo rechaza |
| Límite de intentos (429) | E2E `staff-auth` | ✅ *stub* |
| Cookie falsificada con «staff» en los metadatos | E2E `staff-auth` | ✅: la app consultó `/auth/v1/user` y denegó |
| Sesión vencida sin renovación posible | E2E `staff-auth` | ✅: la app intentó renovar y denegó |
| Redirección abierta después del ingreso | E2E + unitarias | ✅ |
| CSP estricta en el área interna | E2E `staff-auth` | ✅ |
| **Ingreso válido, persistencia de la sesión, cierre de sesión, propietaria sin acceso al equipo, token alterado tras un ingreso real** | E2E `staff-auth-supabase` | ⚠️ **SIN VERIFICAR aquí**: requiere el stack real (§6) |
| **Renovación real del token y vencimiento según `jwt_expiry`** | ídem | ⚠️ **SIN VERIFICAR** |

El *stub* (`tests/e2e/support/supabase-auth-stub.mjs`) responde como GoTrue **solo para rechazar**: nunca emite una sesión, así que no puede hacer pasar una prueba aceptando algo.

## 5. Portada integrada y CLS

Medición sintética: build de producción local, Chromium sin interfaz, **no** dispositivos reales. Datos en `evidence/rfc-003/perf/`.

| Condición (`/`) | LCP | CLS antes (`display: swap`) | CLS después (`display: optional`) |
|---|---|---|---|
| 1440×900, sin limitar | 244 ms | 0 | 0 |
| 390×844, sin limitar | 144 ms | 0 | 0 |
| 390×844, Slow 4G + CPU ×4 (3 corridas) | 884–1000 ms | 0,023 / 0,023 / 0,023 | **0 / 0 / 0** |
| 1440×900, Fast 4G + CPU ×4 | 548 ms | 0 | 0 |

- JS inicial: 194,8 KB, sin cambios. three.js: 0 descargas en `/`.
- Costo de `optional`: con Slow 4G, la **primera** visita muestra la fuente de respaldo durante esa página (la primera línea del titular mide 350 px en lugar de 294 px). La visita siguiente ya usa Archivo. Con la fuente de respaldo había un desborde de 21 px en 320 px, causado por la marca del encabezado; se corrigió (`max-[359px]:text-[1.3rem]`) y quedó en 0 px a 320, 360 y 390 px, con y sin red lenta.

## 6. Cómo completar la verificación en la Mac del product owner

```bash
pnpm install
pnpm db:start                 # Docker Desktop abierto
pnpm db:reset                 # migraciones + seed
pnpm db:test                  # mismas 131 pruebas pgTAP con el stack oficial
pnpm db:reproducible          # reset dos veces y compara la huella
pnpm db:types && git diff --stat src/lib/supabase/database.types.ts   # comparar con los tipos versionados
pnpm db:status                # copiar "Publishable key"
TLV_E2E_SUPABASE=1 SUPABASE_PUBLISHABLE_KEY=<publishable> pnpm e2e tests/e2e/staff-auth-supabase.spec.ts
```

Si se hace una prueba manual de Storage, conviene confirmar también que la API rechaza un archivo de más de 15 MiB y un `image/svg+xml` en `asset-drafts`.

> La sección 7 registra esa verificación, hecha el 20 de diciembre de 2026.

## 7. Verificación de integración (20 de diciembre de 2026)

Mac del product owner, Node 22.23.3. **RFC-003 queda verificado en integración.** Eso no equivale a estar listo para producción.

### 7.1 Dónde se verificó cada capacidad

| Capacidad | Proyecto alojado `bzggkesckrblfwgtwidt` | Stack oficial local (PostgreSQL 17.12, GoTrue 2.199, PostgREST 16.7, Storage 1.106) |
|---|---|---|
| Conexión y proyecto correcto | ✅ | ✅ |
| Historial de migraciones | ✅ 7/7 | ✅ 7/7 más la corrección de §7.2 |
| Tipos de TypeScript | ✅ idénticos a los versionados (0 diferencias) | — |
| Tablas, RLS, políticas, funciones, *buckets*, referencia | ✅ por inspección, en transacciones de solo lectura | ✅ pgTAP |
| Anónimo sin acceso a tablas privadas, RPC ni esquema `private` | ✅ ejecutado | ✅ ejecutado |
| Credenciales inválidas, token falsificado, sesión vencida, redirección abierta | ✅ ejecutado (API y app) | ✅ ejecutado |
| Ingreso válido, persistencia, renovación, cierre de sesión | ⚠️ sin ejecutar: requiere la contraseña de la cuenta real | ✅ E2E 10/10 y API |
| Usuario autenticado sin rol de staff | ⚠️ sin ejecutar | ✅ |
| Aislamiento entre propietarios, permisos de revisión y publicación | ⚠️ solo inspección | ✅ API y pgTAP |
| Storage: visibilidad, tamaño, MIME, propiedad, borrado | ⚠️ configuración inspeccionada | ✅ API |

Totales locales: pgTAP **133/133**, `tests/integration/backend-boundaries.mjs` **42/42**, E2E de ingreso real **10/10**. Línea base sin cambios: 189 unitarias, E2E 179 pasan y 0 fallan, build y control de *bundles* correctos.

No se escribió ningún dato en el proyecto alojado.

### 7.2 Hallazgos

1. **`service_role` tenía escritura en todas las tablas del proyecto alojado, incluida `staff_members`.** Contradice lo documentado en RFC-003. Los privilegios por defecto de Supabase lo conceden y las migraciones solo los revocaban para `anon` y `authenticated`. El simulador de PostgreSQL no lo mostraba. Riesgo real solo si se filtra la clave secreta, que la app no usa. Corrección: `20261220120000_service_role_least_privilege.sql`, **pendiente de aplicar en el remoto**.
2. **`06_storage` fallaba en el stack oficial**: la plataforma bloquea el `DELETE` por SQL en `storage`. Se corrigió la prueba; las políticas estaban bien.
3. **El registro de usuarios está abierto** en el proyecto alojado (con confirmación por correo). Una cuenta nueva no obtiene acceso de staff, pero conviene desactivarlo hasta que exista el ingreso de propietarios.
4. **El despliegue de Vercel no tiene las variables de Supabase**: `/admin/ingresar` informa que el backend no está disponible.
