# TE LO VENDO YO

Plataforma de intermediación comercial de maquinaria pesada, equipos de construcción, carros y camionetas de terceros en Colombia.

**Estado:** RFC-002 (fundaciones de ingeniería y diseño). Prototipos no operativos con datos de ejemplo: sin base de datos, sin autenticación, sin despliegues. Instrucciones para agentes de código: [`AGENTS.md`](AGENTS.md).

## Requisitos

| Herramienta | Versión                                                     |
| ----------- | ----------------------------------------------------------- |
| Node.js     | **22.23.5** (acepta `>=22.12.0 <23`)                        |
| pnpm        | **10.28.0** (`corepack enable` lo toma de `packageManager`) |

## Puesta en marcha

```bash
pnpm install --frozen-lockfile
cp .env.example .env.local      # opcional; los valores por defecto sirven para desarrollo
pnpm dev                        # http://localhost:3000
```

| Ruta                                                       | Qué es                                                   |
| ---------------------------------------------------------- | -------------------------------------------------------- |
| `/`                                                        | Prototipo 1 · portada                                    |
| `/preview/ficha-activo` (`?tipo=vehiculo`, `?caso=escape`) | Prototipo 2 · ficha de activo                            |
| `/vender`                                                  | Prototipo 3 · captación de propietarios (envío simulado) |
| `/design-lab`                                              | Tokens, componentes y estados                            |

`/design-lab` y `/preview/*` están siempre activos en desarrollo y **apagados en builds de producción** salvo `TLV_ENABLE_DESIGN_LAB=true` / `TLV_ENABLE_PROTOTYPES=true`. `/admin` responde 404 hasta RFC-003.

## Comandos

```bash
pnpm typecheck      # TypeScript estricto
pnpm lint           # ESLint, 0 advertencias
pnpm format:check   # Prettier
pnpm test           # Vitest (dominio, modelos, tokens, seguridad)
pnpm build          # build de producción
pnpm start          # sirve el build (puerto 3000)
pnpm check          # todo lo anterior salvo start
```

### Pruebas E2E (Playwright)

```bash
pnpm exec playwright install --with-deps   # descarga Chromium, Firefox y WebKit
pnpm e2e                                   # compila, levanta en :3400 y prueba los 5 proyectos
pnpm e2e --project=chromium --project=mobile-chromium
```

Si los navegadores de Playwright no se pueden descargar, se puede usar un Chrome instalado **solo para los proyectos Chromium**:

```bash
PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/bin/google-chrome pnpm e2e --project=chromium --project=mobile-chromium
```

Capturas para revisión de diseño (390, 768 y 1440 px → `evidence/rfc-002/screenshots/`):

```bash
CAPTURE_SCREENSHOTS=1 pnpm e2e --project=chromium tests/e2e/screenshots.spec.ts
```

WebKit no equivale a Safari en un iPhone: la validación en dispositivos reales es un paso aparte.

## Estructura

```text
app/            rutas: (site) público · (lab) interno · admin privado (404)
proxy.ts        CSP con nonce por solicitud
src/domain/     lógica de negocio pura (validadores portados de V5)
src/security/   CSP y cabeceras
src/ui/         sistema de diseño
src/features/   componentes por funcionalidad
tests/          unit (Vitest) · e2e (Playwright)
docs/           RFC y documentación
evidence/       capturas y resultados de verificación
```

Detalle en [`docs/architecture/engineering-foundations.md`](docs/architecture/engineering-foundations.md).

## Despliegue

`netlify.toml` está preparado pero **no hay ningún sitio conectado**. Ver [`docs/deployment/netlify-readiness.md`](docs/deployment/netlify-readiness.md). `noindex` y `robots.txt` no son control de acceso.

## Documentación

- [RFC-001 — Descubrimiento](docs/rfcs/RFC-001-discovery-product-foundations.md) (aprobado con enmiendas)
- [RFC-002 — Fundaciones](docs/rfcs/RFC-002-engineering-design-foundations.md)
- [Registro de decisiones](docs/discovery/stakeholder-questions.md#0-registro-de-decisiones)

## Material excluido

La entrega V5 original (código, ZIP y configuración con datos personales) **no** forma parte de este repositorio y no debe agregarse.
