# TE LO VENDO YO

Plataforma de intermediación comercial de maquinaria pesada, equipos de construcción, carros y camionetas de terceros en Colombia.

**Estado:** RFC-006.1 (captación de propietarios y servicio profesional), sobre RFC-006 (operación comercial). Los propietarios cargan sus activos en `/cuenta`; el equipo los revisa y publica en `/admin` con segundo factor; los compradores consultan desde la ficha, y el equipo lleva cada interesado hasta la venta y su comisión. Además capta propietarios, les prepara propuestas del servicio profesional y registra su contratación, su cobro y la vigencia de cada máquina. Verificado con el stack oficial de Supabase en local. **No está listo para producción**: ver «Limitaciones conocidas». Instrucciones para agentes de código: [`AGENTS.md`](AGENTS.md).

## Requisitos

| Herramienta    | Versión                                                                                                                                    |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Node.js        | **22.23.5** (acepta `>=22.12.0 <23`)                                                                                                       |
| pnpm           | **10.28.0** (`corepack enable` lo toma de `packageManager`)                                                                                |
| Docker Desktop | Solo para el Supabase local; no hace falta para desarrollar el sitio ni para el build (el CLI `supabase` 3.6.0 viene en `devDependencies`) |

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

> **Ambientes separados.** `.env.local` apunta siempre al Supabase local. Los valores del proyecto alojado van solo en Vercel ([runbook](docs/operations/rfc-004-deployment-runbook.md)). Las pruebas de integración y E2E se niegan a correr contra otro host.

Sin Supabase, la portada funciona, los catálogos muestran un aviso con reintento y `/admin` informa que el backend no está disponible.

| URL local                                        | Qué es                                                        |
| ------------------------------------------------ | ------------------------------------------------------------- |
| `http://localhost:3000/`                         | Portada (secuencia cinematográfica, sin three.js)             |
| `http://localhost:3000/maquinaria`, `/vehiculos` | Catálogos públicos; cada ficha en `/maquinaria/tlv-0001`      |
| `http://localhost:3000/vender`                   | Las dos formas de vender; lleva al portal real                |
| `http://localhost:3000/vender/asesoria`          | Pedido de ayuda para vender (cerrado por defecto)             |
| `http://localhost:3000/cuenta`                   | Portal de propietarios y carga guiada                         |
| `http://localhost:3000/admin/ingresar`           | Ingreso del equipo interno, con segundo factor                |
| `http://localhost:3000/admin`                    | Panel, consultas, oportunidades, agenda, ventas e inventario  |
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

| Correo                    | Rol                                                                                           |
| ------------------------- | --------------------------------------------------------------------------------------------- |
| `personal.demo@tlv.test`  | Staff (entra a `/admin`)                                                                      |
| `propietaria.a@tlv.test`  | Propietaria: TLV-0001 (publicado, con borrador nuevo) y TLV-0002 (aprobado, sin autorización) |
| `propietario.b@tlv.test`  | Propietario: VEH-0001 (en revisión) y VEH-0002 (con cambios pedidos)                          |
| `personal.nuevo@tlv.test` | Staff sin segundo factor: sirve para probar la activación                                     |
| `sin.permisos@tlv.test`   | Cuenta sin activos ni acceso al equipo                                                        |

El código de `personal.demo@tlv.test` sale de la clave TOTP sintética de `supabase/seed.sql`; cargala en una app de autenticación. Los correos de registro llegan a Mailpit.

Para dar acceso de staff a otra cuenta local: `select private.grant_staff('<uuid>', 'motivo');` en el editor SQL de Studio. No existe otro camino, a propósito.

## Demo

`pnpm demo:reset` deja una base local limpia con una cuenta propietaria y una del equipo, y `pnpm demo prepare` publica un vehículo. Pasos, fotos y videos: [guía de la demo](docs/operations/demo-guide.md). `demo:reset` **borra la base local**.

## Comandos de calidad

```bash
pnpm typecheck      # TypeScript estricto
pnpm lint           # ESLint, 0 advertencias
pnpm format:check   # Prettier
pnpm test           # Vitest
pnpm test:integration  # API reales del Supabase local, con fallos inyectados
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
TLV_E2E_SUPABASE=1 SUPABASE_PUBLISHABLE_KEY=<publishable> \
  pnpm e2e tests/e2e/staff-auth-supabase.spec.ts tests/e2e/inventory-marketplace.spec.ts \
  tests/e2e/owner-listing-leads.spec.ts tests/e2e/rfc-005-security.spec.ts \
  tests/e2e/commercial-operations.spec.ts \
  --project=chromium --project=mobile-chromium --workers=1
pnpm db:reset   # esas pruebas dejan datos sintéticos, y pnpm db:test espera el seed limpio
```

Si no se pueden descargar los navegadores: `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/bin/google-chrome` (solo proyectos Chromium). WebKit no equivale a Safari en un iPhone.

## Estructura

```text
app/                 rutas: (site) público · (lab) interno · admin (equipo, protegido)
proxy.ts             CSP con nonce + renovación de sesión en /admin y /cuenta
supabase/            config.jsonc · migrations/ · seed.sql · tests/database (pgTAP)
src/domain/          lógica pura (validadores, acceso del staff, errores del flujo)
src/lib/supabase/    clientes de servidor tipados + tipos generados
src/server/          autorización del lado servidor (server-only)
src/features/        componentes por funcionalidad
scripts/db/          runner sin Docker, generador de tipos, controles negativos
tests/               unit (Vitest) · e2e (Playwright)
docs/                RFC y documentación · evidence/ resultados de verificación
```

## Documentación

- Negocio: [modelo v2](docs/product/business-model-v2.md), [reglas comerciales](docs/product/commercial-rules.md), [decisiones pendientes](docs/product/pending-decisions.md), [impacto del cambio](docs/product/business-model-v2-impact.md)
- [RFC-006 — Operación comercial](docs/rfcs/RFC-006-commercial-operations.md): [oportunidades](docs/architecture/commercial-pipeline.md), [ventas](docs/architecture/sales-management.md), [comisiones](docs/architecture/commission-management.md)
- [Verificación](docs/quality/rfc-006-verification.md) y [runbook](docs/operations/rfc-006-deployment-runbook.md) de RFC-006
- [RFC-006.1 — Captación y servicio profesional](docs/rfcs/RFC-006.1-owner-acquisition.md): [captación](docs/architecture/owner-acquisition.md), [servicio](docs/architecture/service-management.md), [cobros](docs/architecture/service-payments.md)
- [Verificación](docs/quality/rfc-006.1-verification.md) y [runbook](docs/operations/rfc-006.1-deployment-runbook.md) de RFC-006.1
- Lo que sigue: [hoja de ruta](docs/roadmap/implementation-roadmap.md)
- [RFC-005 — Smart Listing, portal y consultas](docs/rfcs/RFC-005-smart-listing-lead-management.md)
- Arquitectura: [portal y segundo factor](docs/architecture/owner-portal.md), [Smart Listing](docs/architecture/smart-listing.md), [consultas](docs/architecture/lead-management.md)
- [Verificación](docs/quality/rfc-005-verification.md) y [runbook](docs/operations/rfc-005-deployment-runbook.md) de RFC-005
- [RFC-004 — Inventario y catálogo](docs/rfcs/RFC-004-inventory-marketplace.md): alcance, rutas, migraciones remotas
- [Ciclo de vida del inventario y las fotos](docs/architecture/inventory-media-lifecycle.md)
- [Verificación de RFC-004](docs/quality/rfc-004-verification.md) y [aceptación](docs/quality/rfc-004-acceptance.md)
- [Runbook de despliegue](docs/operations/rfc-004-deployment-runbook.md)

- [RFC-003 — Fundaciones de backend](docs/rfcs/RFC-003-backend-foundations.md)
- [Modelo de base de datos](docs/architecture/database-model.md): diagrama ER, estados, invariantes, migraciones, seed
- [Autenticación y autorización](docs/architecture/authentication-and-authorization.md): matriz, MFA, propietarios
- [Storage y ciclo de vida de medios](docs/architecture/storage-and-media-lifecycle.md)
- [Verificación](docs/quality/rfc-003-verification.md): comandos, resultados y lo que falta verificar
- [Registro de decisiones abiertas](docs/discovery/stakeholder-questions.md#0-registro-de-decisiones)

## Limitaciones conocidas

- Las dos migraciones de RFC-006.1, las ocho de RFC-006 y las cinco de RFC-005 están **sin aplicar** en el proyecto alojado. Aplicarlas exige activar **antes** el segundo factor del equipo y pasar primero por [Staging](docs/operations/staging-setup.md), que todavía no existe: seguí el [runbook](docs/operations/rfc-005-deployment-runbook.md).
- El portal, las consultas, las asesorías, las comisiones y los contactos cargados a mano están apagados en la base hasta aprobar los textos y condiciones que necesita cada uno.
- No hay avisos por correo: las correcciones y las consultas se ven solo dentro de la plataforma.
- La asesoría de `/vender` se guarda en la plataforma solo con su interruptor abierto; si no, abre WhatsApp cuando hay un número configurado.
- Sin número de WhatsApp confirmado, no aparece ese botón. La plataforma registra comisiones, pero no cobra ni factura. La contratación del servicio profesional se registra a mano: no hay cobro en línea, contrato ni firma, y la agenda de producción es de RFC-006.2.

## Despliegue y material excluido

Hay un despliegue en Vercel (<https://te-lo-vendo-yo.vercel.app/>); su configuración actual no se verificó desde este repositorio. `netlify.toml` quedó preparado, sin uso. La entrega V5 original **no** forma parte de este repositorio. `noindex` y `robots.txt` no son control de acceso.
