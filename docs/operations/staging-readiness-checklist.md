# Staging — lista de preparación por etapa (RFC-005 → RFC-006 → RFC-006.1)

**Para:** Juanjo. **Nada de esto se ejecutó.** Cada etapa necesita tu autorización explícita. El orden completo, con GitHub y Vercel, está en [infrastructure-sync-runbook.md](infrastructure-sync-runbook.md). Estado de partida: [infrastructure-audit.md](infrastructure-audit.md).

Hechos que cambian los *runbooks* anteriores:

- **No existe un proyecto de Staging.** Crearlo es el primer paso ([staging-setup.md](staging-setup.md) §3) y necesita tu autorización.
- En el repositorio hay **26 migraciones**, no 16 como dice staging-setup §4. Producción tiene 11.
- Staging se migra **por etapas, empezando por el estado de producción** (las 11 de RFC-003/004). Así se prueba exactamente el camino que después va a recorrer producción, y no solo una instalación desde cero.
- El *dry-run* contra producción lista exactamente las **15** pendientes y ningún seed ([migration-status.md](migration-status.md) §3).
- Cinco migraciones tienen finales de línea CRLF en esta copia de trabajo (`core.autocrlf=true`). Aplicadas desde acá, sus funciones guardan `\r` en el cuerpo: no cambia su comportamiento, pero sí la comparación de esquemas. Aplicá desde una copia con LF (ver la nota de copiado abajo).

## Cómo aplicar una etapa en Staging

La carpeta del repositorio está vinculada con **producción**. Staging usa una carpeta propia, con las migraciones **copiadas** hasta la etapa que corresponde (no un enlace a la carpeta completa: eso aplicaría las 26 de una vez).

```bash
mkdir -p ~/tlv-staging/supabase/migrations
cp supabase/config.jsonc ~/tlv-staging/supabase/
ln -s "$PWD/supabase/templates" ~/tlv-staging/supabase/templates
pnpm exec supabase link --workdir ~/tlv-staging --project-ref <referencia-de-staging>
cat ~/tlv-staging/supabase/.temp/project-ref          # tiene que ser la de STAGING; si es bzggkesckrblfwgtwidt, detenete

# Etapa N: copiar solo sus migraciones, desde el índice de Git (LF), no desde la copia de trabajo
git show HEAD:supabase/migrations/<archivo>.sql > ~/tlv-staging/supabase/migrations/<archivo>.sql
pnpm exec supabase migration list --workdir ~/tlv-staging --remote
pnpm exec supabase db push --workdir ~/tlv-staging --remote --skip-vault --dry-run   # tiene que listar exactamente las de la etapa
pnpm exec supabase db push --workdir ~/tlv-staging --remote --skip-vault
```

Nunca `--include-seed`, `--include-all`, `db reset --remote` ni `config push`.

## Etapa 0 — Estado de producción (RFC-003 y RFC-004)

| Tema | Detalle |
|---|---|
| Requisitos | Proyecto de Staging nuevo y vacío; *Allow new users to sign up* apagado; TOTP encendido |
| Migraciones | Las 11 primeras, de `20261215120000_foundations` a `20261221120000_publication_recovery` |
| Variables | Ninguna todavía: la *preview* no se conecta hasta la etapa 1 |
| Interruptores | No existen todavía |
| Copia de seguridad | No hace falta: está vacío |
| Aceptación | `migration list` muestra 11 y 11. Comparar el esquema con el de producción (procedimiento de [migration-status.md](migration-status.md) §4): sin diferencias |
| GO | Esquema idéntico al de producción |
| NO-GO | Cualquier diferencia: Staging no reproduce producción y las etapas siguientes no prueban nada |
| Recuperación | Borrar el proyecto de Staging y crear otro (staging-setup §8) |

## Etapa 1 — RFC-005 y RFC-005.1

| Tema | Detalle |
|---|---|
| Requisitos | Etapa 0 en GO. Cuenta del equipo creada a mano y con **segundo factor antes de migrar** (`node scripts/ops/enrol-staff-factor.mjs`), como indica el [runbook de RFC-005](rfc-005-deployment-runbook.md) §4 |
| Migraciones | 5: `20261222100000_staff_mfa`, `20261222100100_owner_portal`, `20261222100200_leads`, `20261222100300_product_events`, `20261223100000_feature_switches` |
| Variables (*Preview*) | `SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY` de **Staging**; `TLV_ENABLE_OWNER_PORTAL=true`, `TLV_ENABLE_INQUIRIES=true`, `TLV_INDEXING=disallow`, `NEXT_PUBLIC_SITE_URL` de la *preview* |
| Interruptores | `owner_portal`, `buyer_inquiries`: abiertos en Staging |
| Copia de seguridad | No hace falta (solo datos ficticios) |
| Aceptación | [rfc-005-deployment-runbook.md](rfc-005-deployment-runbook.md) §6 y §8, desde un **teléfono real**. La *preview* tiene que ser la del commit de RFC-005 o una posterior **compatible** (ver runbook de sincronización §6) |
| GO | Lista completa sin errores 500; la CSP de la *preview* nombra la referencia de Staging |
| NO-GO | Cualquier ingreso del equipo sin segundo factor que vea datos; la *preview* apunta a producción |
| Recuperación | `private.set_feature(…, false, …)`; para un error de migración, corregir con una migración nueva |

## Etapa 2 — RFC-006

| Tema | Detalle |
|---|---|
| Requisitos | Etapa 1 en GO. Ningún activo vendido sin venta ([runbook de RFC-006](rfc-006-deployment-runbook.md) §2) |
| Migraciones | 8: `20261224100000` a `20261224100400`, `20261226100000`, `20261226100100`, `20261227100000_operation_keys` |
| Variables (*Preview*) | Además: `TLV_ENABLE_SELLER_REQUESTS=true` |
| Interruptores | `seller_requests`, `manual_contacts`, `commissions`: abiertos en Staging |
| Copia de seguridad | No hace falta |
| Aceptación | [rfc-006-deployment-runbook.md](rfc-006-deployment-runbook.md) §4 y §6 |
| GO | Consultas → oportunidades → oferta → venta con atribución y 4% de `commission_terms`; reportes separan valor vendido y comisión |
| NO-GO | Una comisión calculada en el código o un activo vendido sin venta |
| Recuperación | Interruptores; *Instant Rollback* de la *preview* |


## Etapa 3 — RFC-006.1

| Tema | Detalle |
|---|---|
| Requisitos | Etapa 2 en GO |
| Migraciones | 2: `20261228100000_owner_prospects`, `20261228100100_service_management` |
| Variables | Ninguna nueva |
| Interruptores | `owner_acquisition`: abierto en Staging |
| Copia de seguridad | No hace falta |
| Aceptación | [rfc-006.1-deployment-runbook.md](rfc-006.1-deployment-runbook.md) §3 (en Staging, con el interruptor abierto, la consulta devuelve 0, 0, 4, **1** y 40) y §6 con Mariano, desde un teléfono real |
| GO | Lista completa; catálogo de paquetes igual al confirmado |
| NO-GO | Un precio en el código; una máquina que empieza sin cobro completo |
| Recuperación | `owner_acquisition` cerrado |

## Datos de demostración en Staging

Recién con la etapa 3 en GO, y con autorización: [demo-guide.md](demo-guide.md) y, cuando exista, [demo-dataset-guide.md](demo-dataset-guide.md). Los scripts se niegan si la app apunta a producción.

## Después de Staging

Producción **no** se migra por esta lista. Se evalúa con los criterios GO/NO-GO de [infrastructure-sync-runbook.md](infrastructure-sync-runbook.md) §10, con la aceptación de Mariano y la revisión legal pendiente.
