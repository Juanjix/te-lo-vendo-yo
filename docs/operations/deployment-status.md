# Estado de los despliegues (Vercel)

Auditoría de lectura del 22 de diciembre de 2026 (RFC-006.2A, addendum 01). **No hay CLI de Vercel ni sesión en esta máquina**: lo que sigue sale de los *statuses* que la integración de Vercel deja en GitHub y de pedidos `GET` al sitio público. Lo que solo se ve en el *dashboard* está en §5 para que lo verifique Juanjo.

## 1. Qué hay desplegado

| Entorno | Rama | Commit | Fecha (UTC) | Estado del build | Fuente |
|---|---|---|---|---|---|
| **Producción** (`te-lo-vendo-yo.vercel.app`) | `main` (rama por defecto) | `dcc816f` — «docs(rfc-004): deployment runbook, acceptance and evidence» | 21/12/2026 03:35 | `success` | *Status* «Vercel» del commit, en GitHub |
| **Preview** | `rfc-006.1-owner-acquisition` | `7025e99` — «RFC-006 WIP» | 22/12/2026 13:08 | `success` | *Status* «Vercel» y «Vercel Preview Comments» |

Que producción sirve `main` en `dcc816f` es una **inferencia fuerte, no una certeza**: el sitio se comporta exactamente como RFC-004 (§2), pero el SHA de la versión activa solo se ve en el *dashboard*.

**Proyecto de Vercel:** el enlace del *status* apunta a un proyecto llamado `te-lo-vendo-yo`, en un equipo personal de Vercel (D-TEC-03: la titularidad de las cuentas sigue pendiente).

## 2. Prueba de humo del sitio público

Solo lectura: navegación `GET`, sin enviar formularios ni crear nada. Chrome sin interfaz, 390 y 1440 px.

| Ruta | Resultado | Lectura |
|---|---|---|
| `/` | 200 · 1,1 s | Portada de RFC-002.3; aviso «Sitio en preparación» |
| `/maquinaria`, `/vehiculos` | 200 | **0 publicaciones**: «Todavía no hay maquinaria publicada». Filtros visibles |
| Fichas | — | No hay ninguna para abrir |
| `/vender` | 200 | Página de RFC-004 |
| `/vender/asesoria` | 404 | Existe desde RFC-006: no está desplegado |
| `/cuenta`, `/cuenta/ingresar`, `/cuenta/registro` | 404 | Portal (RFC-005): no está desplegado |
| `/admin` | 307 → `/admin/ingresar?siguiente=%2Fadmin` | Protegido |
| `/admin/inventario` | 307 → ingreso | Protegido |
| `/admin/captacion`, `/admin/servicios` | 404 | RFC-006.1: no está desplegado |
| `/design-lab`, `/preview/publicar` | 404 | Laboratorio cerrado en producción, como corresponde |
| `/robots.txt`, `/sitemap.xml` | 200 | — |

| Control | Resultado |
|---|---|
| Errores de consola | 0 en las 10 cargas |
| Pedidos fallidos o con respuesta 4xx/5xx | 0 |
| Imágenes rotas | 0 |
| Desborde horizontal | No, ni a 390 ni a 1440 px |
| Marcas «Demo», «[Sintético]» o «Ejemplo» en público | Ninguna |
| `Content-Security-Policy` | `script-src 'self' 'nonce-…' 'strict-dynamic'`: sin `unsafe-inline` ni `unsafe-eval` |
| Proyecto Supabase en la CSP | `bzggkesckrblfwgtwidt` (producción) |
| `X-Robots-Tag` | `noindex, nofollow` (no es control de acceso) |
| `Strict-Transport-Security`, `X-Frame-Options` | `max-age=31536000` · `DENY` |

**Conclusión:** producción corre **RFC-004** contra la base de producción, con el catálogo vacío. Nada de RFC-005, 006 ni 006.1 está disponible para el público.

## 3. Variables de entorno que lee el código

Comparación de nombres entre `main` (desplegado) y la rama local. Los valores no se consultaron.

| Variable | `main` | Rama local | Obligatoria | Development | Preview | Production |
|---|---|---|---|---|---|---|
| `SUPABASE_URL` | ✓ | ✓ | Sí | Local | **Staging** (hoy: producción, ver §4) | Producción |
| `SUPABASE_PUBLISHABLE_KEY` | ✓ | ✓ | Sí | Local | Staging | Producción |
| `SUPABASE_TIMEOUT_MS` | — | ✓ (opcional) | No | — | — | — |
| `NEXT_PUBLIC_SITE_URL` | ✓ | ✓ | Sí | `http://localhost:3000` | URL de la *preview* | Dominio |
| `TLV_INDEXING` | ✓ | ✓ | No | — | `disallow` | `disallow` hasta abrir |
| `TLV_CONTACT_WHATSAPP` | ✓ | ✓ | No | — | vacía | vacía (D-OPS-01) |
| `TLV_ENABLE_DESIGN_LAB`, `TLV_ENABLE_PROTOTYPES` | ✓ | ✓ | No | `true` | no definir | **no definir** |
| `TLV_ENABLE_OWNER_PORTAL` | — | ✓ | No | `true` | `true` | **no definir** |
| `TLV_ENABLE_INQUIRIES` | — | ✓ | No | `true` | `true` | **no definir** |
| `TLV_ENABLE_SELLER_REQUESTS` | — | ✓ | No | `true` | `true` | **no definir** |
| `TLV_ALLOW_LOCAL_SUPABASE` | ✓ | ✓ | Solo local | `true` | **nunca** | **nunca** |

No hay claves `secret` ni `service_role` en la aplicación. Las variables `TLV_DEMO_*` son de los scripts de demostración, no de Vercel.

## 4. Riesgo detectado: la *preview* de la rama

[staging-setup.md](staging-setup.md) dice que hoy las *previews* de Vercel **usan la base de producción**, y no existe un proyecto de Staging (ver [infrastructure-audit.md](infrastructure-audit.md)). El 22/12 se generó la *preview* de `7025e99`, que tiene el código de RFC-005 a 006.1 y necesita **15 migraciones** que producción no tiene.

- Si esa *preview* usa la base de producción, sus pantallas nuevas fallan (las tablas y funciones no existen); no puede escribir nada nuevo en la base.
- Si además tuviera las banderas `TLV_ENABLE_*` encendidas en *Preview*, mostraría formularios que fallan.
- Está protegida solo si *Vercel Authentication* sigue encendida para *Preview*.

**Mientras no se arregle, cualquier *push* a cualquier rama crea otra *preview* igual.** Ver el orden seguro en [infrastructure-sync-runbook.md](infrastructure-sync-runbook.md).

## 5. Para verificar en el *dashboard* de Vercel (Juanjo)

| Qué | Dónde | Esperado |
|---|---|---|
| Repositorio conectado | *Settings → Git* | `Juanjix/te-lo-vendo-yo` |
| Rama de producción | *Settings → Git → Production Branch* | `main` |
| SHA de la versión activa | *Deployments*, filtro *Production*, la marcada *Current* | `dcc816f` |
| *Preview* de `7025e99` | *Deployments* | Abrí sus *Runtime Logs*: errores de funciones o tablas inexistentes confirman que apunta a producción |
| Variables por ámbito | *Settings → Environment Variables* | La tabla del §3. **En especial:** `SUPABASE_URL` de *Preview* no debe ser la de producción |
| Protección | *Settings → Deployment Protection* | *Vercel Authentication* en *Standard Protection* |
| Rama ignorada | *Settings → Git → Ignored Build Step* | Si querés que un *push* de ramas no despliegue hasta tener Staging (runbook, paso 0) |
| Plan | *Settings → Billing* | Hobby solo admite uso no comercial (staging-setup §2) |

## 6. Qué puede disparar un despliegue automático

| Acción | Efecto |
|---|---|
| `git push` a `main` (o *merge* de un PR a `main`) | **Despliegue de producción** |
| `git push` a cualquier otra rama | *Preview* de esa rama |
| Abrir o actualizar un PR | *Preview* (y comentario de Vercel) |
| Cambiar variables en Vercel | Nada hasta el próximo despliegue |
| *Redeploy* desde el *dashboard* | Lo que se elija |
| Migraciones de Supabase | **Nada** en Vercel: no están conectados |
