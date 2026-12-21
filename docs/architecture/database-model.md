# Modelo de base de datos (RFC-003)

> **RFC-006** agregó la operación comercial, descripta en la [§10](#10-operación-comercial-rfc-006). Donde este documento dice que ventas y comisiones no existen, vale la §10.

Implementación mínima y coherente del modelo conceptual de `domain-model.md`, enfocada en activos versionados y en la moderación de publicaciones enviadas por los propietarios. CRM, negociaciones, ventas, comisiones y pagos quedan para RFC posteriores.

Fuente de verdad: `supabase/migrations/`. Tipos generados: `src/lib/supabase/database.types.ts`.

## 1. Diagrama entidad-relación

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : "1 perfil"
  PROFILES ||--o| STAFF_MEMBERS : "membresía (solo DBA)"
  PROFILES ||--o{ ASSETS : "es propietario"
  ASSET_CATEGORIES ||--o{ ASSETS : "clasifica"
  ASSETS ||--o| ASSET_PRIVATE_DETAILS : "datos privados"
  ASSETS ||--o{ ASSET_REVISIONS : "versiones"
  ASSET_REVISIONS ||--o| MACHINERY_SPECS : "si es maquinaria"
  ASSET_REVISIONS ||--o| VEHICLE_SPECS : "si es vehículo"
  ASSETS ||--o{ ASSET_MEDIA : "archivos"
  ASSET_REVISIONS ||--o{ REVISION_MEDIA : "selecciona"
  ASSET_MEDIA ||--o{ REVISION_MEDIA : "usada en"
  PHOTO_SLOTS ||--o{ REVISION_MEDIA : "toma"
  ASSETS ||--o| LISTINGS : "publicación"
  ASSET_REVISIONS ||--o{ LISTINGS : "versión pública"
  ASSETS ||--o{ COMMERCIAL_AUTHORIZATIONS : "autorización"
  ASSET_REVISIONS ||--o{ MODERATION_EVENTS : "decisiones"
  MODERATION_EVENTS ||--o| MODERATION_NOTES : "nota interna"
  ASSETS ||--o{ AUDIT_EVENTS : "trazabilidad"
  ASSET_REVISIONS ||--o{ REVISION_CORRECTIONS : "pedidos"
  ASSETS ||--o{ LEADS : "consultas"
  LEADS ||--o{ LEAD_NOTES : "notas internas"
```

## 2. Tablas

| Tabla | Propósito | Quién escribe |
|---|---|---|
| `profiles` | Un perfil por cuenta. Sin datos de autorización. | Trigger al crear la cuenta; el usuario edita `display_name` y `phone_e164`. |
| `staff_members` | Membresía del equipo interno. | **Solo** `private.grant_staff()` / `revoke_staff()`, ejecutables únicamente por el administrador de la base. |
| `asset_categories`, `photo_slots` | Catálogos (configuración como datos). | Migraciones. |
| `assets` | Identidad estable: `reference_code` (`TLV-0001`, `VEH-0001`), tipo, categoría, propietario y disponibilidad. | El propietario crea; la disponibilidad solo cambia por función. |
| `asset_private_details` | Serie/VIN, placa y dirección. Nunca se proyectan. | Propietario; el staff lee. |
| `asset_revisions` | Contenido versionado (título, descripción, marca, año, ubicación, precio). | El propietario edita mientras está en `draft` o `changes_requested`. |
| `machinery_specs`, `vehicle_specs` | Especificaciones tipadas por tipo de activo. | Ídem revisión. |
| `asset_media`, `revision_media` | Archivo por activo y su selección por versión y toma. | Registro previsto para el flujo de carga (RFC posterior). |
| `listings` | Publicación: una fila por activo que apunta a **una** revisión aprobada. | Solo `publish_revision()` / `withdraw_listing()`. |
| `commercial_authorizations` | Autorización comercial: una referencia al acuerdo firmado, sin condiciones. | Solo funciones del staff. |
| `moderation_events`, `moderation_notes` | Historial de decisiones; mensaje al propietario y nota interna separada. | Solo funciones. |
| `revision_corrections` | Correcciones pedidas por campo o foto (RFC-005). | Solo funciones; se resuelven al corregir. |
| `leads`, `lead_notes` | Consultas de compradores y notas internas (RFC-005). Ver [lead-management](lead-management.md). | Solo funciones. |
| `product_events` | Embudo propio, sin datos personales (RFC-005). | *Triggers* y dos señales web. |
| `private.rate_salts`, `private.rate_hits` | Límite de envíos sin guardar IP (RFC-005). | Solo funciones. |
| `private.feature_switches` | Interruptores del portal y de las consultas, cerrados por defecto (RFC-005.1). | **Solo** `private.set_feature()`, como administrador de la base. |
| `audit_events` | Bitácora de transiciones sensibles, solo de inserción. | Solo *triggers*. |

## 3. Campos específicos por categoría: tipado frente a JSONB

| Criterio | Tablas tipadas por tipo (elegido) | JSONB por categoría |
|---|---|---|
| Validación | `CHECK`, tipos, enums y FK en la base | Requiere JSON Schema o validación en la app |
| Consultas y filtros del catálogo | Índices y tipos nativos (`hours_used < 5000`) | Expresiones sobre JSON, índices GIN |
| Tipos TypeScript | Generados automáticamente | `Json` genérico |
| Agregar una categoría del mismo tipo | Fila en `asset_categories` (sin migración) | Fila + esquema |
| Agregar un **tipo** nuevo (p. ej. embarcaciones) | Migración con tabla nueva | Sin migración |

Decisión: hay dos tipos de activo con campos estables y filtrables, y la regla del RFC es no guardar el dominio en JSON sin validar; por eso se eligieron tablas tipadas. La extensibilidad que se necesita es por categoría, y eso ya es configuración. Si más adelante una categoría requiere atributos raros y no filtrables, se puede sumar una columna JSONB validada con `CHECK (jsonb_matches_schema(...))` (extensión `pg_jsonschema`), sin reemplazar las columnas tipadas.

La coherencia del tipo es declarativa: las especificaciones de un vehículo no se pueden colgar de una revisión de maquinaria, porque una FK compuesta `(revision_id, kind)` lo impide.

## 4. Dinero

- `asking_price_cop bigint`: pesos colombianos enteros y exactos. El COP no usa subunidad en la práctica. No hay `float` ni `real` en ningún monto.
- `currency text CHECK (currency = 'COP')` deja preparado el soporte de otras monedas sin cambiar el tipo.
- Rango de V5: de 1.000.000 a 99.999.999.999.
- `price_visibility` (`shown` · `on_request`): con `on_request`, la proyección pública nunca expone el precio.
- **No hay** comisión, honorarios ni porcentajes. Son decisiones abiertas (D-COM-*).

## 5. Estados separados y reglas de transición

Son cinco conceptos que no se mezclan en un único campo de estado:

| Concepto | Dónde | Valores |
|---|---|---|
| 1. Moderación de la versión | `asset_revisions.status` | `draft`, `submitted`, `changes_requested`, `approved`, `rejected` |
| 2. Publicación | `listings.status` + `published_revision_id` | `published`, `paused`, `withdrawn` |
| 3. Autorización comercial | `commercial_authorizations.status` + vigencia | `active`, `revoked` (con `valid_from`/`valid_until`) |
| 4. Disponibilidad | `assets.availability` | `available`, `reserved`, `sold`, `withdrawn` |
| 5. Negociación y comisión | — | RFC posteriores |

```mermaid
stateDiagram-v2
  [*] --> draft: propietario crea
  draft --> submitted: submit_revision (completa)
  changes_requested --> submitted: reenvío
  submitted --> approved: approve_revision (staff)
  submitted --> changes_requested: request_revision_changes (staff + mensaje)
  submitted --> rejected: reject_revision (staff + mensaje)
  approved --> [*]: inmutable
  rejected --> [*]
```

Una publicación solo existe si `publish_revision()` encuentra **todo** esto en la misma transacción, con el activo bloqueado: revisión `approved` + autorización `active` y vigente hoy + disponibilidad `available` o `reserved` + staff que no sea el dueño del activo. Que la versión esté aprobada (por ejemplo, la calidad de las fotos) **no** la publica.

## 6. Invariantes y dónde se prueban

| Invariante | Mecanismo | Prueba |
|---|---|---|
| El público nunca ve una revisión no aprobada | La vista filtra `listings.status='published'` y `revision.status='approved'`; un *trigger* impide que `listings` apunte a una revisión no aprobada, para cualquier rol | `02`, `04` |
| Una versión pendiente no reemplaza a la publicada | La publicación es un puntero explícito; aprobar no lo mueve | `04` (escenario 7) |
| Sin referencias cruzadas entre activos | FK compuestas `(revision_id, asset_id)`, `(media_id, asset_id)`, `(asset_id, kind)` | `04` (escenario 8) |
| El contenido aprobado es inmutable | *Trigger* `revisions_guard_update`, también para el dueño de la tabla | `04` |
| Una sola versión abierta por activo | Índice único parcial | `04` (escenario 11) |
| Envíos duplicados y transiciones inválidas | Bloqueo `FOR UPDATE` + verificación de estado (`TLV02`) | `04` |
| Publicar exige autorización comercial | `publish_revision` (`TLV04`); revocarla retira la publicación | `04` (escenario 6) |

## 7. Estrategia de migraciones

- Archivos con marca de tiempo en `supabase/migrations/`, aplicados en orden por `supabase db reset` o `supabase migration up`. **Nunca** se edita una migración ya aplicada en un entorno compartido: se agrega una nueva.
- Cada migración corre en una transacción (el *runner* de respaldo usa `psql -1`).
- Los catálogos provisionales (`20261215120600_reference_data.sql`) se cambian con migraciones nuevas. Una categoría con activos se desactiva; no se borra.
- Antes de un entorno remoto (pendiente de D-TEC-03/04): `supabase db lint` y `supabase db diff` contra una base limpia, y revisión de las advertencias del *linter* de seguridad de Supabase (`security_definer_view` está justificada en la §8).

## 8. Proyección pública

`public_listings` y `public_listing_media` son vistas con `security_invoker = false` y `security_barrier = true`. Es una omisión **deliberada** de RLS: el visitante anónimo no tiene ningún privilegio sobre las tablas base, y la vista expone una lista cerrada de columnas sin propietario, sin datos privados, sin notas y sin precio «a consultar». La alternativa (RLS por fila sobre las tablas base) también dejaba ver a cualquier usuario autenticado el precio reservado de las publicaciones ajenas, porque RLS no oculta columnas de forma condicional. La prueba `01` verifica que solo existen estas dos vistas; la `02` verifica su contenido.

## 9. Datos de prueba (seed)

`supabase/seed.sql`: cuentas `@tlv.test` (dominio reservado) y activos con títulos `[Sintético]`. El seed usa las mismas funciones del flujo, actuando como cada usuario. El estado que deja es el documentado: una publicación pública (TLV-0001, revisión 1) con una revisión 2 en borrador, una versión aprobada sin autorización (TLV-0002), una enviada (VEH-0001) y una con cambios solicitados (VEH-0002). Instrucciones en el README, sección «Base de datos local».

## 10. Operación comercial (RFC-006)

```mermaid
erDiagram
  ASSETS ||--o{ OPPORTUNITIES : "interesados"
  OPPORTUNITIES ||--o{ LEADS : "consultas de origen"
  OPPORTUNITIES ||--o{ FOLLOW_UPS : "próximas acciones"
  OPPORTUNITIES ||--o{ OPPORTUNITY_ACTIVITIES : "historial"
  OPPORTUNITIES ||--o{ OFFERS : "ofertas"
  OPPORTUNITIES ||--o{ RESERVATIONS : "reservas"
  OPPORTUNITIES |o--o{ SALES : "termina en"
  ASSETS ||--o{ SALES : "se vende"
  SALES ||--o{ SALE_CORRECTIONS : "valores anteriores"
  SALES ||--o{ SALE_ATTRIBUTIONS : "quién aportó al comprador"
  SALES ||--o{ COMMISSIONS : "una vigente"
  COMMISSION_TERMS |o--o{ COMMISSIONS : "condición aplicada"
  COMMISSIONS ||--o{ COMMISSION_PAYMENTS : "cobros y reversiones"
```

| Tabla | Propósito | Quién escribe |
|---|---|---|
| `opportunities` | Una persona interesada en un activo | Funciones del equipo |
| `follow_ups` | Próxima acción con fecha | Ídem |
| `opportunity_activities` | Historial. Solo crece | Ídem, y el sistema |
| `offers`, `reservations` | Oferta y reserva; una aceptada, una vigente | Ídem |
| `sales` | Venta del equipo o del propietario; una vigente por activo | `confirm_sale`, `record_owner_sale` |
| `sale_corrections`, `sale_attributions` | Historia de la venta. Solo crecen | `correct_sale`, `set_sale_attribution` |
| `commission_terms` | Porcentaje con vigencia | **Solo** el administrador de la base |
| `commissions`, `commission_payments` | Comisión y lo cobrado | Funciones, con el interruptor `commissions` abierto |
| `seller_requests` | Pedidos de asesoría de propietarios | `submit_seller_request` (anónimo, con límites) |
| `notice_reads` | Qué avisos leyó cada persona | `mark_notices_read` |

Invariantes y su prueba: `15` a `19` en `supabase/tests/database`. Detalle: [oportunidades](commercial-pipeline.md), [ventas](sales-management.md), [comisiones](commission-management.md).
