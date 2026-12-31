# Informe de despliegue a producción y catálogo de demostración

RFC «Production Deployment & Demo Catalog Migration». Fecha: 31/12/2026. URL oficial: https://te-lo-vendo-yo.vercel.app

> **Estado: terminado.** La URL oficial muestra 20 publicaciones de ejemplo (10 máquinas, 10 vehículos) con 62 fotos y fichas técnicas, buscador y filtros, en escritorio y celular. Se puede compartir. Verificación final: 39/39 comprobaciones sobre la URL oficial (§10).

## 1. Estado inicial

| Qué                       | Antes                                                                                                                                                                                                                             |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rama de producción (`main`) | `dcc816f`. La versión validada en Staging (`e8dee24`, rama `rfc-006.1-owner-acquisition`) le llevaba 77 commits y `main` no tenía nada propio: avance rápido posible.                                                                |
| Vercel                    | Proyecto `te-lo-vendo-yo`, conectado a GitHub, rama de producción `main`, Node 26.x, `iad1`. Despliegue activo `dpl_29rSnFynui4JMRZaLYHFZdLRuwyc`; anterior `dpl_3CUD91Legt8GvXqjWwtDYdcXuUbX`.                                      |
| Variables de Production   | `SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY` (de producción), `TLV_ENABLE_DESIGN_LAB`, `TLV_ENABLE_PROTOTYPES`, `TLV_INDEXING`. Ninguna `TLV_ENABLE_*` de portal, consultas o asesorías. Las de Staging están solo en Preview. |
| Supabase producción       | `bzggkesckrblfwgtwidt`, Postgres 17. 11 de 28 migraciones aplicadas (última `20261221120000`), 17 pendientes, ninguna solo remota.                                                                                                 |
| Datos de producción       | 1 cuenta **real** del equipo (dominio de la empresa, sin segundo factor), su perfil y su membresía; 2 eventos de auditoría (`staff.granted`); catálogos de referencia (12 categorías, 19 espacios de foto). Sin activos ni fotos. |
| Sitio                     | Respondía 200 con CSP con _nonce_ y `strict-dynamic` que nombraba solo producción; `noindex, nofollow`; `robots.txt` con `Disallow: /`; catálogos vacíos.                                                                         |

## 2. Backups

- Ubicación: `~/tlv-backups/production-2026-12-31-pre-deploy/`, fuera del repositorio, carpeta 700 y archivos 600.
- Contenido: `schema.sql` (esquema), `data.sql` (datos con `COPY`, incluidos auth y storage), `roles.sql`, `migration-history.json` (11 filas), `MANIFEST.md` (método y recuperación) y `SHA256SUMS`.
- Método: `pg_dump` 18.6 local con el rol temporal de la CLI de Supabase (`supabase db dump --dry-run` genera el guion). Docker no estaba corriendo y no se encendió. No se guardó ninguna contraseña; el guion temporal se borró.
- Verificación: los conteos de cada `COPY` coinciden con la base en vivo. Advertencia esperada de `pg_dump` por la clave circular de `asset_revisions` (vacía).
- Vercel no necesita respaldo: los despliegues anteriores siguen disponibles para volver atrás (§13).

## 3. Migraciones

- Revisión previa de las 17: solo agregan (tablas, funciones, columnas con valor por defecto, políticas, valores de enumeración). Los `update`/`delete` están dentro de cuerpos de funciones; los únicos de nivel superior fijan `photo_slots.max_photos` (2 filas de referencia). Una restricción de `feature_switches` se rehace con más valores y `follow_ups.opportunity_id` deja de ser obligatoria. Ninguna toca usuarios, perfiles ni membresías.
- _Dry run_: `supabase db push --dry-run` contra `bzggkesckrblfwgtwidt` (destino confirmado en la salida): 17 migraciones, **sin seeds y sin roles**.
- Aplicación: `supabase db push --yes`, sin `--include-seed`, `--include-all` ni `--include-roles`. Las 17 se aplicaron sin errores.
- Verificación posterior (consultas de solo lectura): 28/28 migraciones; 0 tablas públicas sin RLS; 0 funciones `SECURITY DEFINER` sin `search_path`; la cuenta real, su perfil y su membresía siguen; los 6 interruptores (`owner_portal`, `buyer_inquiries`, `manual_contacts`, `seller_requests`, `commissions`, `owner_acquisition`) **apagados**. Las migraciones crearon 4 paquetes de servicio y 1 término de comisión (datos de referencia del esquema, no operaciones).

## 4. Registros por tabla

Carga con `seed-showcase.mjs --production-catalog --only assets`, en la sesión que la persona del equipo abrió a mano (§15). _Dry run_ previo: 20 publicaciones a crear, 62 fotos presentes, 0 activos ajenos a la demo. La primera corrida se cortó porque se cerró la ventana del navegador después del primer activo (creado, aprobado y autorizado, sin publicar); la segunda lo completó sin duplicar y cargó los otros 19: **115 operaciones nuevas, 0 errores**.

Tablas de `public` con filas después de la carga (consulta de solo lectura; todas las demás en 0):

| Tabla                       | Filas | Origen                                                   |
| --------------------------- | ----: | -------------------------------------------------------- |
| assets                      |    20 | catálogo de demostración                                 |
| asset_revisions             |    20 | catálogo                                                 |
| asset_private_details       |    20 | catálogo (datos internos ficticios, sin proyección pública) |
| machinery_specs / vehicle_specs | 10 / 10 | fichas técnicas                                  |
| asset_media / revision_media |  62 / 62 | fotos                                                |
| listings                    |    20 | publicadas                                               |
| commercial_authorizations   |    20 | `DEMO-AUT-<clave> (sin valor comercial)`, exigida para publicar |
| moderation_events / moderation_notes | 40 / 20 | envío y aprobación                          |
| product_events              |    20 | eventos de publicación emitidos por el servidor          |
| audit_events                |   122 | auditoría de las operaciones (2 previas)                 |
| profiles / staff_members    | 1 / 1 | previas, sin cambios                                     |
| asset_categories / photo_slots | 12 / 19 | referencia, previas                               |
| service_packages / service_settings / commission_terms | 4 / 1 / 1 | referencia, de las migraciones |

En 0: `leads`, `lead_notes`, `opportunities`, `offers`, `reservations`, `sales`, `commissions`, `owner_prospects`, `service_proposals`, `service_orders`, `seller_requests` y el resto de las tablas comerciales y de personas. `auth.users`: 1 (la cuenta real, sin cambios). Vista pública: 20 publicaciones (10 `machinery`, 10 `vehicle`), 20 títulos distintos, 0 sin el prefijo `Demo · `, 62 fotos.

## 5. Fotos

- 62 fotos de Wikimedia Commons (19 CC0, 15 CC BY, 28 CC BY-SA), de la misma unidad en cada galería, sin placas, caras ni números de serie legibles (revisión del Hito 2). Fuente: `scripts/demo/dataset/media-manifest.json`. Archivos locales en `.demo-media/showcase/` (fuera de Git).
- Se suben por la pantalla del equipo, que las convierte y, al publicar, las copia al bucket público `listing-media` de **producción**. Sin enlaces a Commons ni a Staging.
- Crédito (exigido por CC BY y CC BY-SA): autor y licencia en cada ficha de ejemplo, y el detalle completo en `/creditos` (enlace en el pie). Antes no había créditos visibles; se agregaron en este despliegue.
- Verificado: 62 fotos públicas en la vista (`public_listing_media`) y 248 objetos en `listing-media` de producción (4 tamaños por foto). En el navegador, todas las imágenes de los catálogos y fichas cargan desde el almacenamiento de producción; ninguna solicitud a Staging ni a Wikimedia.

## 6. Excluidos

No se migró nada de Staging salvo el catálogo: ni ventas, cobros, comisiones, reservas, ofertas, prospectos, propuestas, órdenes, consultas, historiales comerciales, activos históricos (vendidos), datos personales de prueba, usuarios, contraseñas, sesiones, tokens ni factores de Staging. El catálogo se crea con las funciones de la app, no copiando filas, y nunca se escribe sobre vistas.

## 7. Commit

- `91b20a7` `feat(demo): mark demo listings, credit their photos, production catalog-only load`, sobre `e8dee24` (versión validada en Staging).
- `main` avanzó `dcc816f..91b20a7` por avance rápido (sin _force push_).
- Después, un commit con el ingreso manual del loader (`--manual-sign-in`), la verificación sobre la URL oficial y este informe; no cambia la app desplegada.
- No incluye los experimentos del Hito 3 y 3.1 (commits locales `91e8148`, `7fe01a3`, `06ddf5e`, sin publicar). La portada es la de `e8dee24`.

Cambios funcionales del commit:

- Las publicaciones con título `Demo · ` muestran «Ficha de ejemplo» en la tarjeta y en la ficha.
- Su ficha no ofrece contacto: sin formulario, sin WhatsApp, sin barra de contacto en el celular. Muestra «Ficha de ejemplo: no está a la venta» y los créditos de sus fotos. Sin datos estructurados de producto y con `noindex`.
- Página `/creditos` (sin indexar).
- Modo de carga en producción solo del catálogo, con doble confirmación (§16 y `docs/operations/production-demo-catalog.md`). Excepción escrita a la regla de AGENTS.md, anotada ahí.

## 8. Deployment ID

`dpl_5SxmMFR3XGXWBeVNtVd2rECPzTFb` (te-lo-vendo-aoxbokbgt), Production, construido por la integración de Git al recibir `main` = `91b20a7`. Estado: Ready.

## 9. URL

https://te-lo-vendo-yo.vercel.app — lista para compartir.

- Maquinaria: https://te-lo-vendo-yo.vercel.app/maquinaria (10 fichas, `tlv-0001` a `tlv-0010`).
- Carros y camionetas: https://te-lo-vendo-yo.vercel.app/vehiculos (10 fichas, `veh-0001` a `veh-0010`).
- Créditos de las fotos: https://te-lo-vendo-yo.vercel.app/creditos.

## 10. Tests

| Prueba                        | Resultado                                                                                                                                                                                          |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm typecheck`              | OK                                                                                                                                                                                                 |
| `pnpm lint`                   | OK                                                                                                                                                                                                 |
| `pnpm format:check`           | OK                                                                                                                                                                                                 |
| `pnpm test`                   | 18 archivos, 403 pruebas OK (incluye `demo-listing.test.ts`: 20 publicaciones marcadas, 62 créditos completos)                                                                                     |
| `pnpm build`                  | OK                                                                                                                                                                                                 |
| Integración (pgTAP)           | No se corrió: necesita el Supabase local (Docker apagado, no se encendió). El commit no cambia SQL; el esquema es el de `e8dee24`, ya validado en Staging.                                        |
| Prueba de la app nueva contra Staging (local, solo lectura) | 20 tarjetas con «Ficha de ejemplo»; ficha con el aviso y créditos, sin WhatsApp, sin barra móvil, sin JSON-LD, con `noindex`; `/creditos` 200. Capturas de escritorio y celular revisadas. |
| E2E sobre la URL oficial (`scripts/demo/showcase/verify-production.mjs`, como visitante) | **39/39 OK**: portada; 10 fichas con «Ficha de ejemplo» en cada catálogo e imágenes de producción cargadas; búsqueda «Komatsu» (2), marca Toyota (2), año desde 2022 (6); las 20 fichas con título `Demo · `, aviso de ejemplo, sin WhatsApp, sin JSON-LD, `noindex` y 10 a 13 datos técnicos; 62 fotos en total; `/creditos` con 62 créditos; `/admin` pide ingreso; celular sin desborde horizontal y sin barra de contacto; sin errores de red ni de consola. |
| CI en `main` (`91b20a7`, corrida 53018242369) | quality, chromium, mobile-chromium y webkit OK. Fallan las 3 pruebas conocidas y anteriores: Firefox `assembly-3d.spec.ts:38` y `:132` (sin WebGL) y mobile-webkit `asset-detail.spec.ts:72`. |

## 11. Seguridad

- CSP de producción sin cambios: _nonce_ y `strict-dynamic`, sin `unsafe-inline` ni `unsafe-eval`; `img-src` nombra solo el almacenamiento de producción.
- RLS y `search_path` verificados (§3). Segundo factor obligatorio para el equipo (`staff_mfa`). Interruptores apagados; portal, consultas y asesorías cerrados (dos llaves).
- Sin secretos versionados: búsqueda de claves, JWT, claves privadas y `.env` en todo lo que llegó a `main`; solo `.env.example` y documentación. Ninguna clave `secret`/`service_role` usada.
- Indexación apagada: `x-robots-tag: noindex, nofollow`, `robots.txt` con `Disallow: /`, sitemap vacío.
- Buckets privados siguen privados. Variables de Staging sin tocar.

## 12. Evidencia visual desktop y mobile

Capturas sobre la URL oficial, en `capturas/`:

- Escritorio (1440 px): `desktop-portada.webp` (portada aprobada de `e8dee24`), `desktop-maquinaria.webp`, `desktop-vehiculos.webp`, `desktop-filtro.webp`, `desktop-ficha-maquina.webp`, `desktop-ficha-vehiculo.webp`, `desktop-aviso-ejemplo.webp`.
- Celular (390 px): `mobile-portada.webp`, `mobile-maquinaria.webp`, `mobile-vehiculos.webp`, `mobile-ficha.webp`.

## 13. Rollback

- **Código:** `vercel rollback dpl_29rSnFynui4JMRZaLYHFZdLRuwyc` (o «Promote» del despliegue anterior en el panel) vuelve al sitio previo en segundos. Ese despliegue espera el esquema de 11 migraciones, que es compatible hacia atrás porque las nuevas solo agregan. En Git, un `git revert` del commit en `main` (nunca _force push_).
- **Catálogo:** `node scripts/demo/cleanup-showcase.mjs --production-catalog --yes` retira las publicaciones y archiva los activos (§16).
- **Esquema:** no se deshace editando el historial. Si hiciera falta, una migración nueva que revierta; las filas previas se recuperan de `data.sql` (§2).

## 14. Riesgos

- El `supabase/.temp` del repositorio apunta a producción: no correr `db push` desde la raíz. Se usó un directorio aparte (`.demo-media/production`).
- La marca de ejemplo depende del prefijo `Demo · ` del título; el equipo revisa los títulos antes de aprobar.
- Las fotos retiradas siguen en el bucket público hasta que se borren (§16).
- CI en `main` arrastra 3 fallos conocidos (Firefox sin WebGL y uno de mobile-webkit), anteriores a este despliegue.

## 15. Acceso admin

- La cuenta real del equipo registró su autenticador e ingresó al panel de producción (confirmado por la persona).
- Para la carga, el script abrió un navegador visible en `/admin/ingresar` y la persona escribió ahí su correo, contraseña y código. El script usó esa sesión solo en memoria (cookie de la app, verificada con `aal2`): no recibió ni guardó contraseña ni clave TOTP, y la sesión terminó al cerrar el navegador.
- No se copiaron cuentas de Staging, no se crearon cuentas nuevas y no se pidieron contraseñas por chat. La clave pública (_publishable_) de producción se leyó a un archivo temporal privado y se borró al terminar.
- Las 20 publicaciones aparecen en el inventario del equipo (`staff_inventory`, consultado por el script como equipo) y en el catálogo público.

## 16. Retirar DEMO

```bash
export TLV_DEMO_URL=https://te-lo-vendo-yo.vercel.app
export TLV_SHOWCASE_PRODUCTION=solo-catalogo-demo-en-bzggkesckrblfwgtwidt
# + SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY de producción y la cuenta del equipo
node scripts/demo/cleanup-showcase.mjs --production-catalog         # lista
node scripts/demo/cleanup-showcase.mjs --production-catalog --yes   # retira
```

También se puede hacer a mano desde el panel: «Retirar» en cada publicación `Demo · `. Después, si se quiere, revertir el commit de la marca de ejemplo y volver a habilitar la indexación (decisión aparte).
