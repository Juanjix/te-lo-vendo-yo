# TE LO VENDO YO

Plataforma de intermediación comercial de maquinaria pesada, equipos de construcción, carros y camionetas de terceros en Colombia.

**Estado:** RFC-003. La portada cinematográfica aprobada ya está en `/`. Hay backend local con Supabase (migraciones, RLS, storage, auditoría, datos sintéticos) e ingreso del equipo interno. No hay despliegues ni proyectos remotos. Instrucciones para agentes de código: [`AGENTS.md`](AGENTS.md).

## Requisitos

| Herramienta    | Versión                                                                     |
| -------------- | --------------------------------------------------------------------------- |
| Node.js        | **22.23.5** (acepta `>=22.12.0 <23`)                                        |
| pnpm           | **10.28.0** (`corepack enable` lo toma de `packageManager`)                 |
| Docker Desktop | Para el Supabase local (el CLI `supabase` 3.6.0 viene en `devDependencies`) |

## Puesta en marcha (checkout limpio)

```bash
pnpm install --frozen-lockfile
cp .env.example .env.local
pnpm db:start            # levanta Supabase local (Docker). La primera vez descarga las imágenes
pnpm db:status           # copiá "Publishable key" a SUPABASE_PUBLISHABLE_KEY en .env.local
                         # y descomentá SUPABASE_URL=http://127.0.0.1:54321
pnpm db:reset            # aplica las migraciones y el seed sintético
pnpm dev                 # http://localhost:3000
```

Sin Supabase, el sitio público funciona igual y `/admin` avisa que el backend no está disponible.

| URL local                                        | Qué es                                                        |
| ------------------------------------------------ | ------------------------------------------------------------- |
| `http://localhost:3000/`                         | Portada (secuencia cinematográfica, sin three.js)             |
| `http://localhost:3000/vender`                   | Captación de propietarios (prototipo, envío simulado)         |
| `http://localhost:3000/admin/ingresar`           | Ingreso del equipo interno                                    |
| `http://localhost:3000/admin`                    | Área protegida mínima (lecturas bajo RLS)                     |
| `http://localhost:3000/preview/publicaciones`    | Verificación: proyección pública leída como visitante anónimo |
| `http://localhost:3000/preview/portada-anterior` | Portada anterior (RFC-002.1), referencia interna              |
| `http://localhost:3000/preview/*`, `/design-lab` | Prototipos y laboratorio (apagados en producción por defecto) |
| `http://127.0.0.1:54323`                         | Supabase Studio local                                         |
| `http://127.0.0.1:54324`                         | Bandeja de correo local (Mailpit)                             |

## Base de datos local

| Acción                         | Comando                                                |
| ------------------------------ | ------------------------------------------------------ |
| Iniciar Supabase               | `pnpm db:start`                                        |
| Detener Supabase               | `pnpm db:stop`                                         |
| Ver URL y claves locales       | `pnpm db:status`                                       |
| Resetear (migraciones + seed)  | `pnpm db:reset`                                        |
| Aplicar migraciones pendientes | `pnpm db:migrate`                                      |
| Generar tipos TypeScript       | `pnpm db:types` → `src/lib/supabase/database.types.ts` |
| Pruebas de base de datos       | `pnpm db:test` (pgTAP, `supabase/tests/database`)      |
| Reset reproducible             | `pnpm db:reproducible`                                 |
| Nueva migración                | `pnpm exec supabase migration new <nombre>`            |

Sin Docker existe un _runner_ de respaldo sobre PostgreSQL 16 + pgTAP (con los mismos archivos): `pnpm db:local reset|test|types`, `scripts/db/check-reset-reproducible.sh` y `scripts/db/negative-controls.sh`. Ver [`docs/quality/rfc-003-verification.md`](docs/quality/rfc-003-verification.md).

### Cuentas sintéticas (solo local)

Las crea `supabase/seed.sql`. Contraseña de todas: `TlvLocal-2026-Demo`. **Nunca deben existir fuera de la base local.**

| Correo                   | Rol                                                                                           |
| ------------------------ | --------------------------------------------------------------------------------------------- |
| `personal.demo@tlv.test` | Staff (entra a `/admin`)                                                                      |
| `propietaria.a@tlv.test` | Propietaria: TLV-0001 (publicado, con borrador nuevo) y TLV-0002 (aprobado, sin autorización) |
| `propietario.b@tlv.test` | Propietario: VEH-0001 (en revisión) y VEH-0002 (con cambios pedidos)                          |
| `sin.permisos@tlv.test`  | Cuenta sin activos ni acceso al equipo                                                        |

Para dar acceso de staff a otra cuenta local: `select private.grant_staff('<uuid>', 'motivo');` en el editor SQL de Studio. No existe otro camino, a propósito.

## Comandos de calidad

```bash
pnpm typecheck      # TypeScript estricto
pnpm lint           # ESLint, 0 advertencias
pnpm format:check   # Prettier
pnpm test           # Vitest
pnpm build          # build de producción
pnpm check:bundle   # el bundle del navegador no contiene Supabase ni claves (después de build)
pnpm check          # todo lo anterior
```

### Pruebas E2E (Playwright)

```bash
pnpm exec playwright install --with-deps
pnpm e2e --project=chromium --project=mobile-chromium
```

Playwright levanta el build en `:3400` y un _stub_ que solo rechaza, como el servidor de Auth (`:54399`), para probar los caminos negativos del ingreso. Con el Supabase real:

```bash
TLV_E2E_SUPABASE=1 SUPABASE_PUBLISHABLE_KEY=<publishable> pnpm e2e tests/e2e/staff-auth-supabase.spec.ts
```

Si no se pueden descargar los navegadores: `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/bin/google-chrome` (solo proyectos Chromium). WebKit no equivale a Safari en un iPhone.

## Estructura

```text
app/                 rutas: (site) público · (lab) interno · admin (equipo, protegido)
proxy.ts             CSP con nonce + renovación de sesión en /admin
supabase/            config.jsonc · migrations/ · seed.sql · tests/database (pgTAP)
src/domain/          lógica pura (validadores, acceso del staff, errores del flujo)
src/lib/supabase/    clientes de servidor tipados + tipos generados
src/server/          autorización del lado servidor (server-only)
src/features/        componentes por funcionalidad
scripts/db/          runner sin Docker, generador de tipos, controles negativos
tests/               unit (Vitest) · e2e (Playwright)
docs/                RFC y documentación · evidence/ resultados de verificación
```

## Documentación de RFC-003

- [RFC-003 — Fundaciones de backend](docs/rfcs/RFC-003-backend-foundations.md)
- [Modelo de base de datos](docs/architecture/database-model.md): diagrama ER, estados, invariantes, migraciones, seed
- [Autenticación y autorización](docs/architecture/authentication-and-authorization.md): matriz, MFA, propietarios
- [Storage y ciclo de vida de medios](docs/architecture/storage-and-media-lifecycle.md)
- [Verificación](docs/quality/rfc-003-verification.md): comandos, resultados y lo que falta verificar
- [Registro de decisiones abiertas](docs/discovery/stakeholder-questions.md#0-registro-de-decisiones)

## Limitaciones conocidas

- El stack oficial de Supabase (Auth, PostgREST, Storage API) no se ejecutó en el entorno de esta entrega. Los pasos pendientes están en el documento de verificación.
- El ingreso con contraseña no es la configuración de producción: falta exigir MFA al staff.
- No hay interfaz de moderación, carga de medios, catálogo con datos reales, CRM ni comisiones.

## Despliegue y material excluido

`netlify.toml` está preparado, pero **no hay ningún sitio conectado** ni proyecto Supabase remoto. La entrega V5 original **no** forma parte de este repositorio. `noindex` y `robots.txt` no son control de acceso.
