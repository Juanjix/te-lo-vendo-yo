# Estado de las migraciones

Auditoría de **solo lectura** del 22 de diciembre de 2026 (RFC-006.2A, addendum 01), con Supabase CLI 3.6.0. Antes de cada comando remoto se comprobó el destino: `supabase/.temp/project-ref` = `bzggkesckrblfwgtwidt` (`te-lo-vendo-yo`, producción). No se aplicó nada, no se reparó el historial y no se exportaron datos.

## 1. Entornos

| Entorno | Proyecto | Migraciones aplicadas |
|---|---|---|
| Local (stack aislado de verificación) | — | 26 de 26 |
| **Producción** | `bzggkesckrblfwgtwidt`, `us-east-2`, Postgres 17.12, `ACTIVE_HEALTHY` | **11 de 26** |
| Staging | **No existe.** La cuenta tiene 4 proyectos: producción, dos inactivos de otros usos y uno activo ajeno a este repositorio | — |

## 2. Migración por migración

| # | Migración | RFC | Producción |
|---|---|---|---|
| 1 | `20261215120000_foundations` | RFC-003 | ✅ Aplicada |
| 2 | `20261215120100_assets_and_revisions` | RFC-003 | ✅ Aplicada |
| 3 | `20261215120200_workflow_functions` | RFC-003 | ✅ Aplicada |
| 4 | `20261215120300_audit` | RFC-003 | ✅ Aplicada |
| 5 | `20261215120400_storage` | RFC-003 | ✅ Aplicada |
| 6 | `20261215120500_public_projection` | RFC-003 | ✅ Aplicada |
| 7 | `20261215120600_reference_data` | RFC-003 | ✅ Aplicada |
| 8 | `20261220120000_service_role_least_privilege` | RFC-003 (corrección) | ✅ Aplicada |
| 9 | `20261220130000_staff_managed_inventory` | RFC-004 | ✅ Aplicada |
| 10 | `20261220130100_staff_media_promotion` | RFC-004 | ✅ Aplicada |
| 11 | `20261221120000_publication_recovery` | RFC-004 | ✅ Aplicada |
| 12 | `20261222100000_staff_mfa` | RFC-005 | ⏳ Pendiente |
| 13 | `20261222100100_owner_portal` | RFC-005 | ⏳ Pendiente |
| 14 | `20261222100200_leads` | RFC-005 | ⏳ Pendiente |
| 15 | `20261222100300_product_events` | RFC-005 | ⏳ Pendiente |
| 16 | `20261223100000_feature_switches` | RFC-005.1 | ⏳ Pendiente |
| 17 | `20261224100000_commercial_pipeline` | RFC-006 | ⏳ Pendiente |
| 18 | `20261224100100_offers_reservations_sales` | RFC-006 | ⏳ Pendiente |
| 19 | `20261224100200_commissions` | RFC-006 | ⏳ Pendiente |
| 20 | `20261224100300_seller_requests` | RFC-006 | ⏳ Pendiente |
| 21 | `20261224100400_notices_reports_privacy` | RFC-006 | ⏳ Pendiente |
| 22 | `20261226100000_business_model_v2_types` | RFC-006 (modelo v2) | ⏳ Pendiente |
| 23 | `20261226100100_business_model_v2` | RFC-006 (modelo v2) | ⏳ Pendiente |
| 24 | `20261227100000_operation_keys` | RFC-006 (consistencia) | ⏳ Pendiente |
| 25 | `20261228100000_owner_prospects` | RFC-006.1 | ⏳ Pendiente |
| 26 | `20261228100100_service_management` | RFC-006.1 | ⏳ Pendiente |

- **Existen en el remoto y no en local:** ninguna.
- **Divergencias de identificador u orden:** ninguna. Las 15 pendientes son todas posteriores a la última aplicada.
- **En `main` (lo que despliega Vercel):** las 11 aplicadas. Las 15 pendientes solo están en la rama `rfc-006.1-owner-acquisition`.

## 3. *Dry-run* contra producción

`supabase db push --remote --dry-run` lista exactamente las **15** pendientes, de la 12 a la 26, y `"seeds": []`: el seed **no** se aplicaría.

> En una primera lectura de esta auditoría aparecieron 14. Era un error del filtro que usé para ocultar claves (`grep -v key`), que también borraba la línea `operation_keys.sql`. Se repitió sin ese filtro y contra una base local con las mismas 11 migraciones: 15 en los dos casos.

## 4. Divergencias de esquema

**Método:** volcado de solo estructura (`supabase db dump --remote -s public,private,storage`, sin datos: 0 `INSERT`/`COPY`) comparado con el de una base local aislada a la que se le aplicaron **solo las mismas 11 migraciones**. Los volcados quedaron fuera del repositorio.

| Objeto | Resultado |
|---|---|
| Tablas, columnas, tipos y *enums* de `public` y `private` | Idénticos |
| Restricciones, índices, *triggers* | Idénticos |
| Funciones y RPC | Idénticas en su texto, salvo los finales de línea (abajo) |
| Vistas | Idénticas |
| Políticas RLS, incluidas las de `storage.objects` | Idénticas |
| *Buckets* (definición en la migración) | Idénticos |
| **Permisos de dos secuencias** | ⚠️ **Diferencia.** En producción, `anon` y `authenticated` tienen `ALL` sobre `public.audit_events_id_seq` y `public.moderation_events_id_seq`; en local, solo `UPDATE`. Requiere revisión manual (abajo) |
| Esquema `storage` propio de Supabase | Diferencias de **versión del servicio** (tablas `iceberg_*`, permisos de `bucket_lifecycle_states`, `buckets`, `objects`). Son de la plataforma, no de este repositorio |

**Sobre las secuencias.** Ni `anon` ni `authenticated` pueden escribir en `audit_events` ni en `moderation_events`, y PostgREST no expone `nextval` ni `setval`, así que no hay un camino conocido para usar ese permiso. Igual es más de lo necesario en los dos entornos (también en local tienen `UPDATE`). Se propone corregirlo con una **migración nueva** que revoque esos permisos y una prueba en `01_schema_security`. No se hizo en esta auditoría.

**Sobre los finales de línea.** Cinco migraciones están con CRLF en esta copia de trabajo (`core.autocrlf=true`; en Git están con LF): `20261220120000`, `20261220130000`, `20261220130100`, `20261221120000` y `20261227100000`. Aplicadas desde acá, sus funciones guardan `\r` en el cuerpo (489 líneas en local, 0 en producción). No cambia el comportamiento, pero ensucia cualquier comparación de esquemas.

## 5. Plan de migración

Detalle por etapa: [staging-readiness-checklist.md](staging-readiness-checklist.md). Orden general: [infrastructure-sync-runbook.md](infrastructure-sync-runbook.md).

| Tema | Plan |
|---|---|
| Orden | 12 → 26, en el orden de la tabla. En Staging, por etapas: 11 (estado de producción) → +5 (RFC-005/005.1) → +8 (RFC-006) → +2 (RFC-006.1) |
| Desde dónde | Copias con LF: `git show HEAD:supabase/migrations/<archivo>` o un *clone* nuevo con `core.autocrlf=false` |
| Dependencias | Cada RFC depende del anterior. La 16 crea los interruptores que exigen las funciones de 17, 19, 20, 23, 25 y 26. La 24 reemplaza funciones públicas de la 17–23 |
| Cambios que se pueden considerar destructivos | **12 `staff_mfa`:** desde ese momento, el equipo sin segundo factor **no lee ni cambia nada**. Por eso se activa el segundo factor antes (runbook de RFC-005 §4). **24 `operation_keys`:** mueve funciones a `private` y deja versiones públicas con clave: una aplicación vieja que las llame sin clave falla. Ninguna borra tablas ni columnas con datos |
| Compatibilidad con la versión desplegada (RFC-004) | El sitio público sigue funcionando. El **panel** de RFC-004 no tiene pantalla de segundo factor: queda inutilizable desde la 12 hasta desplegar la aplicación nueva. Migrar y desplegar van sin pausa |
| Copias | Volcado de esquema, datos y roles **antes** de producción, fuera del repositorio, y restauración probada en local (runbook §3–4) |
| Recuperación | Interruptores cerrados; *Instant Rollback* (con la limitación del panel); restaurar la copia como último recurso |
| Validación posterior | Consultas de solo lectura de los *runbooks* de RFC-005 §6, RFC-006 §4 y RFC-006.1 §3; `migration list` 26 y 26 |
| No se hace | Editar migraciones aplicadas, `migration repair`, `db reset --remote`, `--include-seed`, `--include-all`, `config push` |

## 6. Reproducir esta auditoría

```bash
cat supabase/.temp/project-ref                          # confirmar el destino
pnpm exec supabase migration list --remote
pnpm exec supabase db push --remote --dry-run           # no aplica nada
pnpm exec supabase db dump --remote -s public,private,storage -f /fuera/del/repo/remote.sql
```

Para la base local de comparación, usá una carpeta de trabajo aparte con **otro `project_id` y otros puertos**, con solo las 11 migraciones, y `supabase db dump --db-url <local>` con los mismos esquemas.
