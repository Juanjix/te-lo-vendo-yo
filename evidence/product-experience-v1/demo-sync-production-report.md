# Sincronización del catálogo DEMO con producción: auditoría y estrategia

Fecha: 30/12/2026. Rama `rfc-006.1-owner-acquisition`, sin push.

Este informe cubre las fases 1 (auditoría) y 2 (preparación). Todo lo que hice fue de solo lectura: no escribí en producción ni apliqué migraciones remotas, no cambié variables de Vercel y no usé claves privadas. Las únicas consultas a producción fueron `GET` anónimos al sitio público.

## Resumen

Los 20 productos no aparecen en Vercel porque **viven solo en la base Supabase local de demostración** (`tlv-demo`, puerto 57622). La base de producción está vacía (0 filas en `assets`, `listings`, `asset_media` y sus vistas públicas), y eso coincide con tu diagnóstico. No es un fallo de RLS, de consultas ni del despliegue: el sitio lee bien una base que no tiene datos.

Cargarlos en producción **no se puede hacer hoy sin romper reglas vigentes del proyecto**, y además faltan piezas técnicas:

1. `AGENTS.md`: «La demo (`supabase/demo`, `scripts/demo`) es solo para la base local o Staging. **Nunca producción.**»
2. Instrucción anterior del Hito 2: «No utilizar la base de producción como sustitución de staging».
3. A producción le faltan **17 de las 28 migraciones**. Las funciones que usa la carga (`create_managed_asset`, `save_managed_draft`, `record_commercial_authorization`, etc.) todavía no existen allí.
4. El código desplegado en Vercel es anterior a esas migraciones. Aun con los datos cargados, la ficha técnica y las fotos de 2400 px no se verían hasta desplegar la rama.
5. **43 de las 62 fotos** tienen licencia CC BY o CC BY-SA, que exige mostrar el crédito junto a la foto. El sitio público no lo muestra en ningún lugar; los créditos están solo en `evidence/rfc-006.2A/demo-dataset/media-sources.md`. En un sitio público eso es un incumplimiento de licencia.
6. El riesgo R-1 sigue abierto: no está confirmado que las vistas previas de Vercel no apunten a la base de producción.

**Recomendación:** crear un proyecto Staging y una vista previa de Vercel que apunte a él. Ahí se cumplen tus criterios de aceptación (catálogo y admin en línea, con datos de la base, sin mocks) sin tocar producción. La sección 4 describe la alternativa en producción, que exige una excepción escrita a `AGENTS.md`.

## Fase 1. Auditoría

### 1.1 Origen de los productos

| Pregunta | Respuesta |
|---|---|
| ¿De dónde salen? | De la base Supabase local `tlv-demo` (`.demo-media/stack`, puertos 576xx). La app local en `:3510` la lee con la clave publicable, igual que en producción. |
| ¿Hay datos falsos en el código? | No. El catálogo público y el admin leen `public_listings`, `public_listing_media` y `staff_inventory`. No hay mocks ni arrays en el frontend. Los únicos datos de prototipo están en `app/(lab)`, deshabilitado en producción. |
| ¿Cómo se cargaron? | Con `scripts/demo/seed-showcase.mjs`: 329 operaciones a través de la API y de las funciones de la base, como lo haría el equipo. No usa la clave `service_role`. Las fotos se suben por la pantalla real `/admin/inventario/{id}/fotos` con Playwright. |
| Datos de origen | `scripts/demo/dataset/{vehicles,machinery,owners,commercial}.json` y `media-manifest.json` (62 fotos). |
| Fotos | Las descarga de Wikimedia Commons `scripts/demo/showcase/fetch-media.mjs` y las guarda en `.demo-media/` (ignorada por Git). La app las procesa (480/960/1600/2400 px, WebP, sin metadatos) y las promueve al bucket público `listing-media`. |
| Marcas de demostración | Títulos «Demo · …», cuentas `@tlv.test`, teléfonos `+57 601 000 01NN` y seriales `DEMO-`. |

### 1.2 Scripts disponibles

| Script | Qué hace | ¿Escribe? |
|---|---|---|
| `scripts/demo/showcase/fetch-media.mjs` | Descarga y prepara las fotos (recorte, difuminado de placas). | Solo en disco local |
| `scripts/demo/seed-showcase.mjs` | Carga el dataset completo. Es idempotente: si algo ya existe, no lo repite. | Sí, en la base destino |
| `scripts/demo/verify-showcase.mjs` | Hace 22 comprobaciones de lo publicado. | No |
| `scripts/demo/cleanup-showcase.mjs` | Retira los registros DEMO. Sin `--yes` solo los lista. | Sí, con `--yes` |
| `scripts/demo/reset.sh` | Reinicia la base **local** de demostración. | Solo local |

Cada script que escribe pasa por `guardTarget()` (`scripts/demo/showcase/lib.mjs`), que bloquea producción con tres comprobaciones independientes:

1. La política CSP de la app no puede nombrar `bzggkesckrblfwgtwidt`.
2. `SUPABASE_URL` tiene que ser la misma base que la de la app, y nunca la de producción.
3. Fuera de este computador, el destino tiene que nombrarse dos veces: `TLV_DEMO_STAGING_PROJECT=<ref>` y `TLV_SHOWCASE_CONFIRM=cargar-demo-en-<ref>`.

Este bloqueo es intencional y no lo modifiqué.

### 1.3 Configuración local frente a la remota

| | Local (`tlv-demo`) | Producción (Vercel + `bzggkesckrblfwgtwidt`) |
|---|---|---|
| Migraciones | 28 de 28 | 11 de 28; la última es `20261221120000_publication_recovery` (auditoría del 29/12) |
| Productos publicados | 20 (10 vehículos, 10 máquinas) | 0 |
| Fotos públicas | 62, todas con variante de 2400 px | 0 |
| Cuentas | Equipo con segundo factor y propietarios `@tlv.test` | Sin verificar; no hay cuenta de equipo conocida con segundo factor |
| Interruptores | Portal, consultas y asesorías encendidos (solo local) | Apagados, con las dos llaves |
| Variables de la app | `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` y las banderas `TLV_ENABLE_*` | `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `TLV_ENABLE_DESIGN_LAB`, `TLV_ENABLE_PROTOTYPES`, `TLV_INDEXING` |
| Indexación | `disallow` | `noindex, nofollow`, y `robots.txt` con `Disallow: /` (verificado hoy) |

Comprobé hoy, solo con lectura, que `/maquinaria` y `/vehiculos` en producción responden 200 y muestran el estado vacío («Todavía no hay maquinaria publicada»), y que `/admin` redirige al ingreso (307). La CSP nombra `bzggkesckrblfwgtwidt`, así que la app de producción lee la base de producción, como corresponde.

Las variables de Vercel están bien para lo que hay desplegado. Falta lo que necesita la versión nueva. No hace falta ninguna clave privada en el frontend, y no hay que agregarla.

#### Migraciones que faltan en producción (17)

```
20261222100000_staff_mfa
20261222100100_owner_portal
20261222100200_leads
20261222100300_product_events
20261223100000_feature_switches
20261224100000_commercial_pipeline
20261224100100_offers_reservations_sales
20261224100200_commissions
20261224100300_seller_requests
20261224100400_notices_reports_privacy
20261226100000_business_model_v2_types
20261226100100_business_model_v2
20261227100000_operation_keys
20261228100000_owner_prospects
20261228100100_service_management
20261229100000_technical_specs
20261229110000_public_photo_2400
```

Según la auditoría del 29/12, la última aplicada es `20261221120000_publication_recovery`. Hay que confirmarlo con `supabase migration list` antes de cualquier acción.

### 1.4 Relaciones necesarias para que un producto sea visible

Un producto aparece en el catálogo público solo si existe toda esta cadena. No hay atajos, y saltarse un paso sería debilitar las reglas:

1. **Propietario:** una cuenta de Auth, su `profiles` y el prospecto o cliente (`owner_prospects`, RFC-006.1).
2. **Activo:** `assets`, con `vehicle_specs` o `machinery_specs`.
3. **Revisión:** `asset_revisions`, que pasa de borrador a enviada y a aprobada.
4. **Fotos:** `asset_media` y `revision_media`, con los espacios de foto obligatorios, procesadas por la app.
5. **Autorización comercial vigente:** `commercial_authorizations`. Sin ella no se publica.
6. **Publicación:** `publish_revision` crea `listings`. Solo la ejecuta el equipo con segundo factor (`aal2`).
7. **Promoción de fotos:** `mark_media_promoted` copia las variantes al bucket público `listing-media`.
8. **Vistas públicas:** `public_listings` y `public_listing_media` proyectan solo lo publicado.

El admin (`/admin/inventario`) lee `staff_inventory` de la misma base. Por eso, cuando los datos estén en la base que usa Vercel, el admin muestra los mismos 20 productos y no hace falta ninguna sincronización aparte.

### 1.5 Dónde se guardan las imágenes

- Los originales y borradores privados están en los buckets `asset-drafts` y `asset-documents`, con RLS por dueño.
- Las variantes públicas están en `listing-media` (público). Las escribe solo la promoción de la app.
- En el código fuente y en Git no hay fotos: `.demo-media/` está ignorada.
- **Créditos:** los créditos de las 62 fotos están en `evidence/rfc-006.2A/demo-dataset/media-sources.md`. La interfaz pública no los muestra.

| Licencia | Fotos | ¿Exige crédito visible? |
|---|---|---|
| CC0 | 19 | No |
| CC BY 3.0 / 4.0 | 15 | Sí |
| CC BY-SA 3.0 / 4.0 | 28 | Sí, y además con la misma licencia |

## Fase 2. Estrategia de preparación

### 2.1 Opción recomendada: Staging

Cumple tus criterios de aceptación sin tocar producción y respeta `AGENTS.md`.

1. **Crear el proyecto Supabase Staging.** Lo hacés vos en el panel: es una acción prohibida para mí sin autorización. Anotás el `project ref` en `docs/operations/infrastructure-audit.md`, sin claves.
2. Verificar el destino con `supabase link --project-ref <staging-ref>` y confirmar que no es `bzggkesckrblfwgtwidt`.
3. Aplicar las 28 migraciones con `supabase db push`, **sin** `--include-seed` ni `--include-all`. Después, `supabase migration list` tiene que mostrar 28 de 28.
4. **Crear el entorno de Vercel para Staging.** Por ejemplo, una vista previa de la rama con sus propias variables `SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY` de Staging. Esto cierra también R-1: hay que comprobar que ninguna vista previa use las variables de producción.
5. **Crear la cuenta de equipo con segundo factor en Staging.** `private.grant_staff()` la ejecuta un DBA, y la contraseña y el TOTP los ponés vos en tu terminal, nunca en el chat.
6. Cargar desde tu terminal:

   ```bash
   TLV_DEMO_URL=https://<vista-previa-staging> \
   TLV_DEMO_STAGING_PROJECT=<staging-ref> \
   TLV_SHOWCASE_CONFIRM=cargar-demo-en-<staging-ref> \
   node scripts/demo/seed-showcase.mjs
   node scripts/demo/verify-showcase.mjs
   ```

   La carga es idempotente: si se corta, se vuelve a correr y continúa.
7. Para retirarla: `node scripts/demo/cleanup-showcase.mjs` (simulación) y después con `--yes`. No borra nada: retira las publicaciones y archiva los activos. Para empezar de cero, se crea una rama o un proyecto Staging nuevo.

Resultado: catálogo y admin en línea con los 20 productos, leídos de la base, en una URL que podés compartir. Sigue fuera de los buscadores (`noindex`) y producción queda intacta.

### 2.2 Alternativa en producción: requiere una excepción escrita

Si el objetivo es que se vean en el dominio de producción, estos son los pasos mínimos. No ejecuté ninguno.

1. **Excepción documentada a `AGENTS.md`**, decidida por vos: qué se permite, hasta cuándo y cómo se retira. Sin ella, las barreras del seed seguirían bloqueando producción, y no voy a desactivarlas.
2. **Aplicar las 17 migraciones** a `bzggkesckrblfwgtwidt`. Es irreversible en la práctica: crea tablas y funciones nuevas. Antes conviene un respaldo, que se guarda fuera del repositorio.
3. **Desplegar la rama** en Vercel Production. Hoy está prohibido sin autorización, y el push tampoco está autorizado.
4. Crear una cuenta de equipo con segundo factor en producción.
5. **Solo el catálogo, sin la operación comercial.** El seed completo también registra prospectos, órdenes, cobros, ofertas, reservas, ventas y comisiones. En producción esos historiales **solo crecen**: la limpieza no los puede borrar, y quedarían ventas y cobros sintéticos para siempre en los informes reales. Por eso, en producción haría falta un modo nuevo `--catalog-only` que cargue solo propietarios, activos, revisiones, fotos, autorizaciones y publicaciones. Eso es código nuevo, que se revisa antes de usarlo.
6. **Créditos de las fotos visibles** en la ficha (autor y licencia) antes de publicar 43 fotos CC BY o CC BY-SA en un sitio público. También es código nuevo.
7. **Marcado DEMO visible** en el catálogo público, por ejemplo con un aviso «Ejemplo» en cada tarjeta (regla 1 de `AGENTS.md`). El prefijo «Demo ·» del título ayuda, pero un visitante podría tomarlo por inventario real.
8. Retiro: `cleanup-showcase.mjs --yes`, que retira las publicaciones y archiva los activos. Aun así quedan las cuentas `@tlv.test`, los registros archivados y las fotos en el bucket. Producción no vuelve a quedar vacía.

### 2.3 Lo que no hice ni propongo

- Modificar RLS, las barreras del seed o la CSP.
- Poner `service_role` en el frontend o en Vercel.
- Mostrar datos locales con mocks o con exportaciones estáticas.
- Copiar filas directamente de la base local a producción con `pg_dump` y restaurarlas. Saltaría la cadena de revisión y aprobación, y llevaría identificadores de Auth de otra base.

## Estado

| Punto | Estado |
|---|---|
| Fase 1: auditoría | Hecha (solo lectura) |
| Fase 2: estrategia | Escrita; nada ejecutado |
| Datos en producción | Sin cambios (0 filas) |
| Staging | No existe |
| Modo `--catalog-only` y créditos visibles | No implementados (solo hacen falta para la opción 2.2) |
