# Decisiones de dependencias

**RFC:** RFC-002 · **Decisión:** D-TEC-07 · **Verificado el:** 2026-12-14 contra los metadatos del registro de npm, la documentación incluida en `node_modules/next/dist/docs/` y ejecución real (build, lint, tipos, pruebas).

Todas las versiones están **fijadas exactamente** en `package.json` (`save-exact=true`, `engine-strict=true` en `.npmrc`) y en `pnpm-lock.yaml`, que se versiona.

## 1. Entorno

| Herramienta | Versión | Motivo |
|---|---|---|
| Node.js | **22.23.5** (rango aceptado: `>=22.12.0 <23`) | LTS. Es el mínimo común: Vitest 5.1.2 exige `^22.12`, `@axe-core/playwright` exige `>=22.12`, Next.js exige `>=20.9`, ESLint 10 admite `^22.13`. |
| pnpm | **10.28.0** (`packageManager`) | Versión estable instalada y verificada. pnpm 12.x existe, pero no aporta nada necesario y la 10 es la que se probó. Netlify la recibe con `PNPM_VERSION`. |

## 2. Dependencias de ejecución

| Paquete | Versión | Alternativas descartadas | Verificación |
|---|---|---|---|
| `next` | **16.5.1** | 16.4.x (anterior); 16.6 canary (prelanzamiento) | Último parche estable de la 16.5 (publicado 2026-12-07). Build, `start` y E2E correctos. |
| `react`, `react-dom` | **19.3.1** | — | Dentro del rango de pares de Next 16.5.1 (`^19.0.0`). |
| `gsap` | **3.15.1** (RFC-002.1, Addendum 002) | Animación CSS pura (insuficiente para *scroll* con escenas fijadas y reversibles); Motion One | Autorizado por el Addendum 002. Licencia «Standard No Charge» de Webflow (uso comercial sin costo; no es código abierto). Importado solo desde `src/lib/motion/gsap.ts` y solo en `/preview/motion-lab`. 28 KB + ScrollTrigger 18 KB gzip. |
| `@gsap/react` | **2.1.2** | `useEffect` manual | Limpieza automática de contextos (`useGSAP`, `scope`). Pares `gsap ^3.12.5`, `react >=17`. |
| `lenis` | **1.3.30** | — | **Solo experimento** (`?suavizado=lenis`, import dinámico). MIT. Recomendación: no adoptarlo ([motion-architecture §3](../design/motion-architecture.md)). |
| `three` | **0.187.0** (RFC-002.2) | React Three Fiber; Babylon.js | MIT. Solo en las rutas experimentales `/preview/assembly-3d` y `/preview/cinematic-home`, importado con `import()` diferido; nunca en rutas operativas (prueba E2E). 155 KB transferidos con la escena. `@types/three` 0.187.0 como dependencia de desarrollo. |
| `@supabase/supabase-js` | **2.120.1** (RFC-003) | Cliente HTTP propio sobre PostgREST | SDK oficial; solo en el servidor (`src/lib/supabase/server.ts`, `server-only`). `pnpm check:bundle` verifica que no llegue al navegador. |
| `@supabase/ssr` | **0.12.7** (RFC-003) | `auth-helpers-nextjs` (obsoleto) | Enfoque SSR soportado por Supabase para Next.js (sesión en cookies, renovación en `proxy.ts`). |
| `sharp` | **0.35.6** (RFC-004) | Confiar en el MIME declarado; transformación de imágenes de Supabase (plan pago) | Decodifica y recodifica cada foto en el servidor: valida el contenido real, quita EXIF/GPS y genera las variantes públicas. Es la misma versión que Next.js ya traía en el *lockfile*: pasa a dependencia directa y no suma paquetes. Solo en `src/server/media/` (`server-only`). |
| `server-only` | **0.0.1** (RFC-003) | Convención sin verificación | Hace fallar el build si un módulo de servidor se importa desde un componente de cliente. |

No hay más dependencias de ejecución. **Zod no se instaló**: la validación de RFC-002 son funciones puras portadas de V5 y no hay fronteras de servidor todavía. En RFC-004 se evaluó y tampoco hizo falta: `src/domain/inventory/draft-form.ts` valida el formulario con funciones puras y probadas, y la base vuelve a validar.

## 3. Dependencias de desarrollo

| Paquete | Versión | Decisión y evidencia |
|---|---|---|
| `typescript` | **6.0.3** | El *tag* `latest` es 7.0.2 (compilador nativo), pero **no es compatible**: su paquete no expone la API clásica de TypeScript (`exports["."]` apunta a `lib/version.cjs`) y `eslint-config-next@16.5.1` y `typescript-eslint@8.76` declaran `typescript >=4.8.4 <6.1.0`. Next.js 16.5.1 instala por defecto `typescript@^6.0.0` (visto en `verify-typescript-setup.js`). Modo `strict` más `noUncheckedIndexedAccess`. |
| `tailwindcss` + `@tailwindcss/turbopack` | **4.3.5** | La guía oficial de Next 16 indica el *loader* de Turbopack (`turbopack.rules`) en lugar de PostCSS, que queda para builds con webpack. Se instaló primero `@tailwindcss/postcss` y se reemplazó tras leer la guía. |
| `eslint` | **10.17.0** | ESLint 9.39.5 está marcado como **no soportado** en npm. Con la 10, tres complementos que trae `eslint-config-next` (`eslint-plugin-react`, `-import`, `-jsx-a11y`) no declaran soporte (aviso de pares no satisfechos). Se verificó con un archivo de prueba que las reglas de React, hooks, Next y accesibilidad se ejecutan y reportan correctamente. **Riesgo aceptado y monitoreado**; si una regla falla, volver a 9.39.5. |
| `eslint-config-next` | **16.5.1** | Misma versión que Next. Configuración plana `core-web-vitals` + `typescript`. |
| `prettier` | **3.10.3** | Sin complementos. |
| `vitest` | **5.1.2** | Entorno `node`; solo pruebas de dominio, modelos y tokens. Sin `jsdom`. |
| `@playwright/test` | **1.65.2** | Se eligió en lugar de 1.66.0 (publicada hace 4 días) por estabilidad. Ventaja adicional: su Chromium es la rama 158/159 y el Chrome for Testing 158 instalado en el entorno sirve como sustituto local (`PLAYWRIGHT_CHROMIUM_EXECUTABLE`). |
| `@axe-core/playwright` | **4.14.1** | Auditoría WCAG automatizada en E2E. |
| `supabase` (CLI) | **3.6.0** (RFC-003) | CLI oficial para el stack local, migraciones, `test db` y generación de tipos. Desde la 3.x, `supabase init` escribe `supabase/config.jsonc` en lugar de `config.toml`: se adoptó el formato actual del CLI (equivalente). |
| `@types/node` | **22.20.8** | Coincide con la línea de Node 22 (no la 26). |
| `@types/react`, `@types/react-dom` | **19.3.4**, **19.3.0** | Alineados con React 19.3. |

## 4. Dependencias deliberadamente **no** instaladas

| Paquete | Motivo |
|---|---|
| Supabase (`@supabase/supabase-js`, `@supabase/ssr`) | *(Superado en RFC-003: instalado; ver §2.)* |
| GSAP | *(Superado en RFC-002.1: instalado para la exploración del Addendum 002; ver §2.)* El movimiento de los prototipos operativos sigue siendo CSS. |
| `@react-three/fiber` | Evaluado (RFC-002.1/002.2) y **no instalado**: three.js directo alcanza con un estado de un solo número ([assembly-3d-architecture](../design/assembly-3d-architecture.md)). `three` sí se instaló en RFC-002.2 (ver §2). |
| Zod | Ver §2. |
| Librerías de componentes, iconos o clases (`clsx`, etc.) | Innecesarias: `cx()` de 3 líneas, sin iconos. |
| `@netlify/plugin-nextjs` | **Netlify recomienda no fijarlo** y lo instala automáticamente en cada build. El build local *offline* usó la versión 5.16.10. Ver [netlify-readiness](../deployment/netlify-readiness.md). |
| `next/image` | No es una dependencia aparte, pero se evita a propósito en los prototipos: añade un atributo `style` en línea que la CSP estricta bloquearía (ver [csp-technical-spike](csp-technical-spike.md)). RFC-002.1 comprobó que `style-src-attr 'unsafe-hashes'` con dos hashes exactos lo vuelve compatible (0 violaciones); queda como ruta recomendada para RFC-005, sin aplicar ([homepage-redesign §4](../design/homepage-redesign.md)). |

## 5. Fuentes tipográficas

| Archivo | Origen | Licencia | Tamaño |
|---|---|---|---|
| Archivo variable (`wght` 400–800, `wdth` 62–100), subconjunto latino + español | `@fontsource-variable/archivo@5.3.1` → instanciado y subconjunto con fontTools | OFL 1.1, sin nombre reservado | 36 KB |
| IBM Plex Mono 400, latino | `@fontsource/ibm-plex-mono@5.3.2`, **sin modificar** (IBM Plex reserva el nombre «Plex» en su distribución original) | OFL 1.1 | 15 KB |

Los paquetes de fuentes se descargaron solo para extraer los archivos; no son dependencias del proyecto. Detalle en `app/fonts/licenses/README.md`.

## 6. Auditoría y actualización

- `pnpm audit` antes de cada RFC; Next.js y el adaptador de Netlify publican avisos de seguridad que hay que seguir.
- Actualizaciones de parche: mensuales, en una rama, con la batería completa (tipos, lint, unitarias, build, E2E).
- Cambios de versión mayor (TypeScript 7, ESLint 10 con complementos oficiales, Next 17): cada uno con su propia verificación y entrada en este documento.
