# Spike técnico de CSP

**RFC:** RFC-002 · **Fecha:** 2026-12-14 · **Entorno:** build de producción local (`next build` + `next start`), Next.js 16.5.1, Chrome 158 headless. **Ninguna verificación de esta página ocurrió en infraestructura de Netlify.**

## 1. Objetivo

Elegir una estrategia de CSP para producción que mantenga `script-src` **sin `'unsafe-inline'` ni `'unsafe-eval'`**, como en V5, y documentar su efecto sobre el renderizado estático, la caché, Netlify y el desarrollo.

## 2. Hecho de partida

El App Router de Next.js emite **scripts en línea** en cada página (arranque del runtime y carga de RSC con `self.__next_f.push(...)`). Medido en el build: 18 scripts en línea (36,7 KB) en la portada estática y 13 (21,4 KB) en `/vender`. Una CSP `script-src 'self'` sin más los bloquea a todos.

## 3. Variantes probadas

Herramienta: `evidence/rfc-002/csp-spike/csp-probe.spec.ts.txt` (cuenta violaciones de CSP en consola, scripts en línea, cabecera `Cache-Control`, interactividad real: galería que avanza, formulario que valida). Resultados crudos: `evidence/rfc-002/csp-spike/probe-results.txt`.

| Variante | Cómo | Violaciones | Interactivo | Caché del HTML | Resultado |
|---|---|---|---|---|---|
| **A. Nonce + `'strict-dynamic'`** (render dinámico) | `proxy.ts` genera un nonce por solicitud; Next lo aplica a sus scripts; el layout raíz llama a `connection()` | **0** en `/`, `/vender`, `/preview/ficha-activo` | **Sí** | `private, no-cache, no-store` | ✅ Funciona |
| **B. SRI experimental + `script-src 'self'`** (estático) | `experimental.sri`, sin nonce, páginas estáticas | 18 / 3 / 26 | **No** (no hidrata) | `s-maxage=31536000` | ❌ La documentación sugiere que SRI permite CSP estricta con páginas estáticas, pero SRI solo cubre scripts externos: los scripts en línea del App Router se bloquean y la página no se vuelve interactiva |
| **C. Hashes por ruta** (estático, dos pasadas) | Tras el build se calculan SHA-256 de los scripts en línea de cada HTML y `proxy.ts` envía la CSP con esos *hashes* | **0** en las rutas estáticas | **Sí** | `s-maxage=31536000` | ⚠️ Funciona, pero es frágil (ver §4) |
| **D. Desarrollo** (`next dev`) | Variante A + `'unsafe-eval'` y estilos `'unsafe-inline'` solo en desarrollo | **0** | **Sí** | `no-store` | ✅ Requerido por las herramientas de desarrollo de React |

### Por qué C es frágil

1. Los *hashes* cambian con cada build porque el ID de build va dentro de los scripts. Hay que fijar `generateBuildId` y **compilar tres veces** hasta que el manifiesto se estabiliza (verificado: build 2 = build 3 solo con ID fijo).
2. Cualquier regeneración (ISR o revalidación bajo demanda, previstas para el catálogo en RFC-005) cambia el contenido en línea → los *hashes* dejan de coincidir → la página deja de funcionar.
3. Las rutas dinámicas (fichas con parámetros, formularios con Server Actions) igual necesitan nonce.
4. `proxy.ts` necesita leer un manifiesto por ruta; en Netlify, el *proxy* corre como Edge Function, donde el acceso al sistema de archivos está restringido.
5. La cabecera crece con el número de scripts (≈ 1 KB por página medida).

## 4. Rendimiento medido (local, no representativo de producción)

200 solicitudes secuenciales a `/` en `localhost`:

| Variante | p50 | p95 |
|---|---|---|
| C. Estática con *hashes* | 3,5 ms | 6,7 ms |
| A. Nonce, dinámica | 8,4 ms | 16,7 ms |

El render dinámico cuesta unos milisegundos de servidor por página en esta máquina. En producción el costo relevante es otro: **el HTML no se cachea en la CDN** y cada visita ejecuta una función de servidor (latencia de arranque en frío y consumo del plan). Lighthouse móvil simulado con la variante A: rendimiento 93–97, LCP 0,8–0,9 s, CLS 0 (detalle en [rfc-002-verification](../quality/rfc-002-verification.md)).

## 5. Estrategia de producción propuesta

**Variante A: nonce por solicitud + `'strict-dynamic'`, con render dinámico.**

Política de producción (generada por `src/security/csp.ts`, probada en `tests/unit/security.test.ts` y en E2E):

```text
default-src 'self';
script-src 'self' 'nonce-{aleatorio}' 'strict-dynamic';
style-src 'self' 'nonce-{aleatorio}';
img-src 'self' data: blob:;
media-src 'self';
font-src 'self';
connect-src 'self';
object-src 'none';
base-uri 'self';
form-action 'self';
frame-ancestors 'none';
manifest-src 'self';
worker-src 'self';
upgrade-insecure-requests
```

Más, en todas las rutas (`next.config.ts`): `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` restrictiva, `X-Frame-Options: DENY`, `Cross-Origin-Opener-Policy: same-origin`, `Strict-Transport-Security: max-age=31536000` (solo en builds de producción; sin `includeSubDomains` ni `preload` hasta controlar todo el dominio) y `X-Robots-Tag: noindex, nofollow` mientras no se apruebe la indexación.

### Por qué A

- Es la estrategia documentada por Next.js 16 y la única que funcionó sin fragilidad en todas las rutas.
- El sitio es de bajo tráfico al inicio; el costo de render dinámico es aceptable frente a la seguridad.
- Encaja con lo que viene: formularios con Server Actions (RFC-004) y administración (RFC-003), que son dinámicos de todos modos.

### Restricciones de arquitectura que impone (explícitas)

| Restricción | Consecuencia | Mitigación |
|---|---|---|
| Todas las páginas se renderizan por solicitud | Sin caché de HTML en CDN; sin ISR ni *Partial Prerendering* para el HTML | Cachear **datos** (consultas a Supabase) en el servidor; medir; si el tráfico lo exige, reevaluar la variante C solo para páginas de marketing que no se revaliden. |
| Ningún atributo `style` en línea | `next/image` agrega `style="color:transparent"` y sería bloqueado | Componente propio `Picture` (`<img>` con ancho, alto, `loading` y `decoding`). Para fotografías reales (RFC-005) evaluar un CDN de imágenes que entregue `srcset` sin estilos en línea. |
| Scripts de terceros (analítica futura) | Deben cargarse con el nonce (`<Script nonce>`) y su origen agregado a la CSP | `buildContentSecurityPolicy({ extra })` agrega orígenes **solo** cuando el proveedor está activo (principio de V5). |
| El nonce viaja en la cabecera de la solicitud | `proxy.ts` debe ejecutarse en todas las rutas HTML | `matcher` excluye solo estáticos, imágenes y *prefetch*. |
| Desarrollo ≠ producción | Desarrollo agrega `'unsafe-eval'` (React) y estilos `'unsafe-inline'` (overlay de errores) | Las pruebas unitarias garantizan que esas relajaciones nunca aparecen en producción. |

## 6. Netlify

- **Verificado localmente con `netlify build --offline`** (CLI 27.29.0, `@netlify/build` 37.11.0, adaptador «Next.js Runtime v5.16.10»): el build de Next terminó y el servidor se empaquetó como función (`___netlify-server-handler`); `proxy.ts` se convirtió en la Edge Function `___netlify-edge-handler-node-middleware`. **El empaquetado de esa Edge Function falló** porque necesita descargar herramientas que la red de este entorno bloquea (`fetch failed`). Log: `evidence/rfc-002/csp-spike/netlify-build-offline.log`.
- **No verificado**: que la cabecera CSP con nonce llegue intacta al navegador desde Netlify, que el nonce de la cabecera y el del HTML coincidan detrás de su CDN y que las respuestas no se cacheen indebidamente. Queda pendiente hasta que se autorice una previsualización (D-TEC-02). Checklist en [netlify-readiness](../deployment/netlify-readiness.md#6-verificación-pendiente-en-netlify).
- `proxy.ts` usa solo Web Crypto y `NextResponse`, sin sistema de archivos ni APIs de Node: es compatible con la ejecución en el borde en principio.

## 7. Decisión solicitada

Aprobar la variante A como estrategia de producción, con revisión obligatoria tras la primera previsualización en Netlify.
