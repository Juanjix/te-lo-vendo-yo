# Verificación de RFC-004

> Foto del cierre de la implementación. La auditoría posterior, sus correcciones y los resultados vigentes están en [rfc-004-acceptance](rfc-004-acceptance.md).

20 de diciembre de 2026 · Mac del product owner, Node 22.23.3, Chrome instalado. Base de datos: stack oficial de Supabase **local y aislado** (PostgreSQL 17.12, GoTrue 2.199, PostgREST 16.7, Storage 1.106), con datos sintéticos.

## 1. Resultados

| Control | Resultado |
|---|---|
| Tipos, ESLint, Prettier, build, control de *bundles* | ✅ |
| Unitarias | ✅ 210/210 (189 antes) |
| pgTAP | ✅ 182/182 (133 antes) |
| Límites de la API (`tests/integration/backend-boundaries.mjs`) | ✅ 42/42 |
| E2E sin Supabase, escritorio y móvil | ✅ 215 pasan, 0 fallan (179 antes) · 131 omitidas (solo corren con el stack real o en el otro tamaño) |
| E2E inventario → catálogo, con Supabase real | ✅ 12/12 (6 escritorio, 6 móvil) |
| E2E de ingreso, con Supabase real | ✅ 10/10 |

El flujo probado de punta a punta: crear → fotos → enviar → aprobar → autorizar → publicar → verlo como visitante anónimo → versión nueva con rechazo y corrección → reservar → vender → retirar, con borrado de las fotos públicas.

## 2. Seguridad comprobada

- Sin sesión: redirección en todas las pantallas y 401 en fotos y cargas. Con sesión de propietaria: `42501` en las cuatro RPC administrativas probadas y cero filas internas.
- Carga: rechaza otro origen (403), un SVG disfrazado y fotos chicas (422), más de 4 MB (413) y versiones cerradas (409).
- La foto pública no lleva EXIF. El número de serie, la referencia del acuerdo y las rutas privadas no aparecen en el HTML.
- La CSP solo suma el prefijo público de Storage en `img-src`; `script-src` no cambió. Sin violaciones en ninguna ruta de la prueba.
- axe: sin problemas graves ni críticos en catálogo, ficha y pantallas del equipo.

## 3. Rendimiento

Build local, 390 × 844, CPU ×4, 1,6 Mbps y 150 ms; mediana de 3 ([datos](../../evidence/rfc-004/perf/public-pages.json)). No son dispositivos reales.

| Página | LCP | CLS | JS |
|---|---|---|---|
| `/` | 784 ms | 0 | 194 KB (sin cambios; sin three.js) |
| `/maquinaria` | 1460 ms | 0 | 143 KB |
| Ficha | 1384 ms | 0 | 143 KB |

Capturas de escritorio y móvil, con datos sintéticos: [`evidence/rfc-004/screenshots`](../../evidence/rfc-004/screenshots).

## 4. Fallos encontrados durante la verificación

- La prueba de CSP recorría todas las rutas en un solo caso y superó los 30 s al sumar dos. Se dividió en una prueba por ruta, sin subir el límite.
- La prueba de ingreso buscaba un evento puntual del seed, que quedaba fuera de la lista con otros datos cargados. Ahora comprueba que haya actividad.

## 5. Sin verificar

- **Nada de RFC-004 se ejecutó contra el proyecto alojado:** sus migraciones no están aplicadas ahí.
- Safari, iPhone, Firefox y cámara de un teléfono real.
- Límites de tiempo y memoria de Vercel al publicar con muchas fotos.
- Apertura de WhatsApp con el número definitivo (sin confirmar).
