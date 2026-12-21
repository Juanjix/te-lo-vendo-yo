# Fundaciones de ingeniería

**RFC:** RFC-002 · Complementa a [proposed-architecture](proposed-architecture.md) (RFC-001) con lo que realmente se implementó.

## 1. Estructura del repositorio

```text
telovendoyo/
├── app/                         # Rutas (Next.js App Router)
│   ├── layout.tsx               # Raíz: fuentes, metadatos, render dinámico (nonce)
│   ├── globals.css              # Tokens del sistema de diseño (Tailwind 4 @theme)
│   ├── fonts/                   # Fuentes autoalojadas + licencias
│   ├── (site)/                  # FRONTERA PÚBLICA: /, /vender, /privacidad
│   ├── (lab)/                   # FRONTERA INTERNA: /preview/*, /design-lab (con bandera)
│   ├── admin/                   # FRONTERA PRIVADA: hoy responde 404 (RFC-003+)
│   ├── robots.ts, not-found.tsx, icon.svg
├── proxy.ts                     # CSP con nonce por solicitud (antes «middleware»)
├── src/
│   ├── domain/                  # TypeScript puro, sin React ni Next
│   │   ├── validation/          # Validadores portados de V5
│   │   ├── assets/catalog.ts    # Vocabularios controlados
│   │   └── reference/           # Referencia V5 del 4% (NO es regla vigente)
│   ├── security/                # CSP y cabeceras (funciones puras, probadas)
│   ├── config/flags.ts          # Banderas de rutas internas e indexación
│   ├── ui/                      # Primitivas del sistema de diseño
│   └── features/                # Componentes por funcionalidad
│       ├── site-chrome/         # Cabecera, menú móvil, pie, aviso de prototipo
│       ├── assets/              # Tarjeta, estado, ficha técnica, galería, barra de contacto
│       ├── seller-intake/       # Prototipo; retirado en RFC-005.1 (lo reemplaza owner-listing/)
│       ├── buyer-inquiry/       # Modelo + consulta del comprador (prototipo)
│       └── prototype/           # Controles de simulación y resumen de errores
├── public/prototype-media/      # Ilustraciones provisionales propias
├── scripts/                     # Generador de ilustraciones
├── tests/unit/                  # Vitest
├── tests/e2e/                   # Playwright
├── evidence/rfc-002/            # Capturas, logs, resultados (sin datos sensibles)
└── docs/                        # RFC y documentación
```

## 2. Por qué existe cada frontera

| Frontera | Motivo | Cómo se hace cumplir |
|---|---|---|
| `src/domain` sin framework | La misma lógica la usarán formularios, Server Actions, administración y el futuro portal del propietario (Smart Listing). Debe poder probarse sin navegador. | Regla ESLint `no-restricted-imports` (React, Next, `@/ui`, `@/features`). |
| `src/domain/reference` aislado | Es la calculadora de V5, que ya no coincide con el modelo v2. La regla vigente está en la base (`commission_terms`). | ESLint prohíbe importarlo desde `app/`, `src/ui/`, `src/features/` y `proxy.ts`. |
| `src/ui` vs `src/features` | `ui` no conoce el negocio (botón, campo, contenedor); `features` sí (activo, vendedor). Evita una «librería de componentes» genérica anticipada. | Convención + revisión. |
| `app/(site)` vs `app/(lab)` vs `app/admin` | Público, interno y privado tienen reglas de acceso, indexación y despliegue distintas. Los grupos de rutas no cambian las URL. | `(lab)`: bandera por página → 404 en producción salvo activación. `admin`: `notFound()` en el layout. |
| `src/security` | La CSP es crítica: se construye en una función pura con pruebas que fallan si aparece `unsafe-inline` o `unsafe-eval` en producción. | `tests/unit/security.test.ts`. |
| `src/config/flags.ts` | Una sola forma de decidir qué está activo por entorno. | Pruebas unitarias. |

## 3. Principios aplicados

| Principio | Aplicación concreta |
|---|---|
| Server Components por defecto | Solo 5 componentes cliente: `MobileNav`, `ImageGallery`, `SellerIntakeForm`, `BuyerInquiryForm`, `SimulationControls` (+ `ErrorSummary` que los acompaña). |
| Sin estado global | `useState` local en cada formulario; nada más. |
| HTML semántico | `header`/`nav`/`main`/`aside`/`footer`, `fieldset`/`legend`, `dl` para fichas técnicas, `figure`/`figcaption` en galería, encabezados en orden. |
| Móvil primero | Clases base para 320–639 px; `sm`, `md`, `lg`, `xl` agregan. |
| Sin abstracciones innecesarias | Un helper `cx()` en vez de una dependencia; sin capas de repositorio ni servicios todavía. |
| Sin dependencias de ejecución extra | Solo `next`, `react`, `react-dom`. |

## 4. Entorno reproducible

1. Node 22.23.5 y pnpm 10.28.0 (`corepack enable` o instalación directa).
2. `pnpm install --frozen-lockfile`.
3. `cp .env.example .env.local` (opcional: los valores por defecto sirven para desarrollo).
4. `pnpm dev` → http://localhost:3000.

Detalle de comandos en el `README.md`.

## 5. Variables de entorno

| Variable | Pública | Valor por defecto | Uso |
|---|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Sí | `http://localhost:3000` | `metadataBase` |
| `TLV_INDEXING` | No | (vacía) → no indexar | Solo `allow` habilita la indexación |
| `TLV_ENABLE_DESIGN_LAB` | No | En desarrollo siempre activo; en build de producción, apagado | `/design-lab` |
| `TLV_ENABLE_PROTOTYPES` | No | Ídem | `/preview/*` |
| `TLV_ENABLE_OWNER_PORTAL` | No | Apagado | `/cuenta`. Segunda llave en la base |
| `TLV_ENABLE_INQUIRIES` | No | Apagado | Formulario de la ficha. Segunda llave en la base |
| `TLV_ENABLE_SELLER_REQUESTS` | No | Apagado | `/vender/asesoria`. Segunda llave en la base |

Nombres reservados para RFC-003 (no usados): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` (solo servidor). Una regla ESLint rechaza leer variables `NEXT_PUBLIC_*SECRET|SERVICE_ROLE|PRIVATE|TOKEN|PASSWORD`.

## 6. Repositorio Git

- Repositorio **local** en `telovendoyo/`, rama `main`. Sin remoto (D-TEC-05).
- Excluidos por `.gitignore`: dependencias, builds, `.env*` salvo el ejemplo, ZIP y cualquier carpeta de la entrega V5.
- La entrega V5 y la evidencia cruda de RFC-001 quedan fuera del repositorio, preservadas sin cambios.

## 7. Implicación detectada para el futuro portal del propietario

Ver [smart-listing-architecture-implications](smart-listing-architecture-implications.md). El único conflicto con la implementación actual es la cabecera `Permissions-Policy: camera=()`, que bloquearía la captura con `getUserMedia` y que, en principio, no debería afectar a `<input type="file" capture>` (abre la cámara del sistema operativo); esto último debe verificarse en iOS Safari y Android Chrome reales. Se mantiene hasta que una decisión del RFC de Smart Listing pida captura en el navegador.
