# Production Operations — arquitectura propuesta (RFC-006.2)

**Estado:** diseño de RFC-006.2A. **Nada de esto está implementado.** La implementación es RFC-006.2B y espera la aprobación de Juanjo. Proceso y pantallas: [production-workflows.md](../product/production-workflows.md) · [wireframes](../design/production-operations-wireframes.md). Decisiones abiertas: [production-pending-decisions.md](../product/production-pending-decisions.md).

## 1. Qué conecta

RFC-006.1 deja cada máquina de una orden cobrada como «Lista para planificar». RFC-004/005 ya saben revisar, autorizar y publicar un activo, y RFC-006 ya atiende consultas y registra ventas. Lo que falta es el tramo intermedio: **la visita, la producción del material y su control**.

```mermaid
flowchart LR
  subgraph Existe["Existe (RFC-004 a 006.1)"]
    O[Orden cobrada<br/>service_orders] --> I[Máquina contratada<br/>service_order_items]
    A[Activo<br/>assets + asset_revisions] --> P[Publicación<br/>listings]
    P --> Q[Consultas y oportunidades] --> S[Venta y comisión]
  end
  subgraph Nuevo["Nuevo (RFC-006.2B)"]
    J[Producción por máquina<br/>production_jobs]
    V[Visitas<br/>production_visits]
    E[Historial<br/>production_events]
  end
  I -->|una producción| J
  V -->|varias máquinas| J
  J -->|crea o vincula| A
  J -->|entrega una versión aprobada| P
```

**No se crea** un segundo inventario, ni otro flujo de aprobación, ni otro motor de publicación, ni otro CRM. La producción **entrega** una versión del activo para la revisión que ya existe; publicar sigue exigiendo versión aprobada, autorización comercial y fotos promovidas (`TLV05`).

## 2. Cuatro estados que no se mezclan

| Dimensión | Fuente de verdad | Valores | Quién la mueve |
|---|---|---|---|
| **Servicio contratado** | `service_order_items.status` + vigencia deducida (RFC-006.1) | waiting, active, ended · in_force, expiring, expired | Una persona (inicio de los 180 días, cierre) |
| **Producción** | `production_jobs.stage` (nuevo) | planning, scheduled, captured, editing, quality_check, delivered, cancelled | Una persona, por hechos |
| **Publicación** | `asset_revisions.status` + `listings.status` (RFC-004) | draft… approved · published, paused, withdrawn | El flujo existente |
| **Comercialización** | `assets.availability`, `opportunities`, `sales` (RFC-006) | available, reserved, sold · etapas de la oportunidad | El flujo existente |

Reglas:

1. Ningún estado se copia en otra tabla. Las pantallas los **leen juntos** en una vista (`production_board`), no los guardan.
2. La producción no cambia el servicio: no escribe `starts_on`. Cuándo empiezan los 180 días sigue siendo la decisión 1.
3. La producción no publica. `delivered` significa «material aprobado y versión del activo aprobada»; publicar es otro paso, de otra persona o de la misma, con las reglas de siempre.
4. Una venta no pasa por la producción. Si la máquina se vende antes de producirse, la producción se **cancela** con motivo (§4).

## 3. Modelo de datos propuesto

```mermaid
erDiagram
  service_order_items ||--o| production_jobs : "una producción"
  production_jobs }o--o| assets : "entrega"
  production_visits ||--|{ production_visit_jobs : incluye
  production_jobs ||--o{ production_visit_jobs : "visitada en"
  production_jobs ||--o{ production_tasks : tiene
  production_jobs ||--o{ production_links : "material externo"
  production_jobs ||--o{ production_events : historial
  assets ||--o{ distribution_posts : "se difunde en"
  staff_members ||--o{ production_jobs : responsable
  staff_members ||--o{ production_visits : responsable
```

| Tabla | Para qué | Columnas clave | Notas |
|---|---|---|---|
| `production_jobs` | La ejecución operativa de **una** máquina contratada | `item_id` (único), `code` PRD-…, `stage`, `assignee_id`, `priority` (normal, high), `due_on` (opcional, a mano), `hold_reason`, `hold_note`, `held_since`, `qc_by`, `qc_at`, `cancel_reason` | Sin importes. La máquina del inventario se lee de `service_order_items.asset_id`: **no se copia** |
| `production_visits` | Una salida a terreno | `code` VIS-…, `starts_at`, `ends_at`, `place` (ciudad y departamento), `address_detail` (dato personal), `assignee_id`, `status` (scheduled, done, missed, cancelled), `outcome_note` | Una visita puede incluir varias máquinas (decisión P-28) |
| `production_visit_jobs` | Qué máquinas entran en la visita y cómo salió cada una | `visit_id`, `job_id`, `result` (captured, partial, not_captured) | Clave primaria compuesta |
| `production_tasks` | Trabajo manual que no se deduce de otro dato | `kind` (edit_photos, edit_video, listing_copy, technical_sheet, other), `title`, `assignee_id`, `due_on`, `status` (open, done, cancelled) | El *checklist* de fotos **no** va acá: se deduce (§5) |
| `production_links` | Dónde quedó el material que no se sube a la plataforma | `kind` (raw_folder, edited_video, drone, other), `url` (solo `https://`), `label` | Solo equipo. Nunca se proyecta en público (§6) |
| `production_events` | Historial | `job_id`, `visit_id`, `kind`, `detail`, `actor`, `at` | Solo crece (trigger como `private.activities_append_only`). Sin direcciones ni teléfonos |
| `distribution_posts` | Registro manual de difusión externa | `asset_id`, `channel`, `status` (draft, published, removed), `url`, `published_on`, `removed_on`, `assignee_id`, `copy`, `note` | De RFC-006.2C (§8) |

**Por qué tablas nuevas y no columnas en `service_order_items`:** el diseño del modelo v2 separó a propósito importes y tareas ([service-domain-model §6](service-domain-model.md#6-seguridad)). Quien produce no ve dinero; con tablas aparte alcanza una política por tabla cuando existan roles.

**Por qué no reutilizar `follow_ups` para las visitas:** un seguimiento es de **una** oportunidad o **un** prospecto, y su resultado no cambia nada más. Una visita de producción abarca varias máquinas y su resultado mueve la producción de cada una. Sí se comparte la **agenda**: la vista `team_agenda` une seguimientos y visitas, para que el equipo tenga una sola.

**Por qué no reutilizar `service_events`:** contiene cobros y reversiones. Un futuro colaborador de producción no debe leerlo.

## 4. Producción por máquina

```mermaid
stateDiagram-v2
  [*] --> Por_planificar: orden cobrada completa (deducido, sin fila)
  Por_planificar --> planning: asignar responsable o prioridad
  Por_planificar --> scheduled: programar visita
  planning --> scheduled: programar visita
  scheduled --> captured: visita hecha, resultado «captured»
  scheduled --> planning: visita cancelada, no hecha o parcial
  captured --> editing: empieza la edición
  editing --> quality_check: material listo y versión enviada
  quality_check --> editing: control rechazado (motivo)
  quality_check --> planning: hay que volver a fotografiar (motivo)
  quality_check --> delivered: control aprobado + versión aprobada
  delivered --> editing: reabrir con motivo
  planning --> cancelled
  scheduled --> cancelled
  captured --> cancelled
  editing --> cancelled
  quality_check --> cancelled
  cancelled --> [*]
  delivered --> [*]
```

| Transición | Función | Condición de avance |
|---|---|---|
| — → planning / scheduled | `open_production(item, clave)` o `schedule_visit(…)` | Orden `active` y **cobrada completa** (`private.order_collected`), máquina no `ended`, sin otra producción viva. Clave de operación |
| scheduled → captured | `complete_visit(visita, resultados, nota)` | Visita `scheduled`; un resultado por máquina |
| captured → editing | `start_editing(job)` | La máquina tiene activo vinculado (§7) |
| editing → quality_check | `request_quality_check(job)` | La versión abierta del activo pasó a `submitted`: la base ya valida tomas obligatorias y datos al enviar |
| quality_check → delivered | `approve_production(job, checklist)` | Versión **aprobada** con la función de moderación existente; lista de control manual completa; quién y cuándo |
| quality_check → editing / planning | `reject_production(job, destino, motivo)` | Motivo de 5 letras o más |
| * → cancelled | `cancel_production(job, motivo)` | Motivo. Automático **solo** como consecuencia de cerrar la máquina (`end_service_item`) o cancelar la orden, dentro de la misma transacción |
| delivered → editing | `reopen_production(job, motivo)` | Para una versión nueva del material. La publicación vigente no se toca |

**Excepciones, sin estados nuevos:**

- **En espera.** `hold_production(job, motivo, nota)` llena `hold_reason` y `held_since` sin cambiar `stage`; `resume_production(job)` los vacía. Así la reanudación vuelve exactamente al punto donde estaba. Motivos: owner_unavailable, machine_unavailable, weather, access, equipment, documents, other (catálogo configurable, decisión P-40).
- **Reprogramar.** `reschedule_visit(visita, inicio, fin, motivo)` cambia la fecha y deja el evento; la cantidad de reprogramaciones se **cuenta** en el historial.
- **Visita no realizada.** `missed` con motivo; sus máquinas vuelven a `planning`.

## 5. Checklist audiovisual: deducido, no copiado

| Ítem | De dónde sale |
|---|---|
| Tomas obligatorias y opcionales | `photo_slots` del tipo de activo contra `revision_media` de la versión abierta |
| Calidad de cada foto | Las observaciones de Smart Listing (oscura, movida, poca resolución, parecida): **aconsejan, no bloquean** |
| Placa de identificación | Toma `verification_only`: nunca se publica |
| Ficha técnica | Las validaciones de envío de la versión (`machinery_specs` / `vehicle_specs`) |
| Video editado, carpeta de originales, dron | `production_links` |
| Texto comercial, edición, otros | `production_tasks` |

Un ítem que ya se puede deducir **no se marca a mano**: si la foto está cargada, el *checklist* lo muestra hecho.

## 6. Material y almacenamiento

| Material | Dónde vive | Por qué |
|---|---|---|
| Fotos de la publicación | El flujo actual: `asset-drafts` privado → WebP sin EXIF ni GPS → `listing-media` al publicar | Ya probado; 4 MB por foto antes de procesar, mínimo 600 × 400 |
| Originales de cámara (RAW, JPEG pesados) | **Fuera de la plataforma**, en el almacenamiento del equipo; la plataforma guarda el enlace (`production_links.raw_folder`) | Un solo día de producción puede pesar varios GB. Ni el plan gratuito ni el límite de 4,5 MB por pedido de Vercel lo soportan |
| Video editado | Enlace (`edited_video`) a la plataforma donde se aloje (decisión P-43) | Subirlo a Supabase exige subida directa a Storage y un costo de salida que hoy no está evaluado |
| Dron | Igual que el video, y **sin mencionarlo en público** hasta D-OPS-03 | Registro ante la Aerocivil pendiente (decisión 21) |

**Volumen estimado con la meta de 40 máquinas por mes** (es una meta, no un dato): fotos publicadas ≈ 25 por máquina × ~0,35 MB × 3 variantes ≈ 25–30 MB por máquina, del orden de 1 GB por mes. Video editado de 60–90 s a 1080p ≈ 50–150 MB por máquina, del orden de 2–6 GB por mes, más la transferencia de cada reproducción. Los precios de almacenamiento y transferencia se confirman en la tabla vigente de Supabase antes de decidir; **no se contrata nada en 006.2B**.

## 7. Vinculación con el marketplace

| Paso | Cómo |
|---|---|
| La máquina contratada todavía no existe en el inventario | `create_service_asset(item, tipo, categoría, clave)`: crea el activo **gestionado por el equipo** (`owner_id` vacío) y su borrador con las funciones de RFC-004, y lo vincula a la máquina en la misma transacción |
| Ya existe | `set_service_item(item, descripción, activo)` de RFC-006.1, sin cambios |
| Fotos, datos y ficha | Las pantallas actuales de `/admin/inventario/[id]` |
| Revisión y aprobación | `approve_revision` (moderación existente) |
| Autorización comercial | `commercial_authorizations`, a mano (decisión P-35: si la orden aceptada sirve como autorización) |
| Publicación | `publish_revision`, sin cambios |
| Consultas, oportunidades, ventas, comisiones | RFC-006, sin cambios |
| Cierre del servicio por venta | `end_service_item(…, 'sold_tlv' / 'sold_owner', venta)` de RFC-006.1 |

**Invariantes que la base tiene que garantizar** (cada uno con su prueba negativa):

| # | Invariante | Cómo |
|---|---|---|
| I-1 | Una máquina contratada, a lo sumo una producción viva | Índice único parcial en `production_jobs(item_id)` donde `stage <> 'cancelled'` |
| I-2 | Un activo, a lo sumo un servicio vivo | Ya existe: `service_items_live_asset_idx` |
| I-3 | Crear el activo dos veces no duplica | Clave de operación + `item.asset_id` bloqueado: la segunda llamada devuelve el mismo activo |
| I-4 | Nada se publica sin aprobación | La producción no llama a `publish_revision`; `delivered` exige una versión `approved` |
| I-5 | Producir exige la orden cobrada completa | `open_production` y `schedule_visit` verifican `private.order_collected` (excepción: decisión 2) |
| I-6 | Ningún dato del propietario llega al activo público | El activo nace sin `owner_id`; las proyecciones `public_*` no cambian; la dirección vive solo en `production_visits.address_detail` |
| I-7 | La comisión no cambia | La producción no escribe en `sales` ni en `commissions`. Comisión = RFC-006 |
| I-8 | Un servicio no se cierra con una venta ajena | Ya existe: `end_service_item` exige una venta confirmada del **mismo** activo |
| I-9 | Una máquina vendida o cerrada no sigue en producción | `end_service_item` y `cancel_service_order` cancelan la producción viva en la misma transacción |
| I-10 | El historial solo crece | Trigger de solo inserción en `production_events` |

## 8. Distribución (RFC-006.2C)

Registro manual asistido, **sin APIs externas**:

- El texto por canal se arma en `src/domain/` a partir de los datos **públicos** de la ficha (título, año, horas o kilómetros, ubicación, precio visible o «a consultar», enlace). Sin datos del propietario, sin drones ni IA (D-OPS-03), sin promesas de venta.
- Una publicación externa solo pasa a `published` si el activo está publicado en el sitio: no se difunde lo que no se aprobó.
- `url` acepta solo `https://`; se muestra con `rel="noopener nofollow"`.
- La pauta (presupuesto) no se registra hasta la decisión 23.

## 9. Seguimiento del propietario (RFC-006.2C)

El prospecto no tiene cuenta y un activo con `owner_id` no lo edita el equipo. Por eso el vínculo es **prospecto ↔ cuenta** (`owner_prospects.profile_id`, nuevo, lo escribe el equipo con segundo factor, decisión P-37), y no la propiedad del activo.

`my_services()` (`SECURITY DEFINER`, `search_path = ''`, exige `owner_portal`) devuelve solo columnas permitidas:

| Ve el propietario | No ve |
|---|---|
| Su orden: código, máquinas, total contratado y cobrado (decisión P-37) | Notas internas, historial del equipo, reprogramaciones y sus motivos |
| Por máquina: etapa simplificada («Por programar», «Visita el 14/01», «En preparación», «En revisión», «Publicada») | Nombre del responsable (salvo decisión), dirección de otras visitas |
| Vigencia: inicio, vencimiento, días que quedan | Compradores: nombres, teléfonos, correos, mensajes |
| Enlace a la ficha publicada | Ofertas y montos ofrecidos (decisión P-37) |
| Cantidad de consultas recibidas | Comisión estimada, atribución, evidencia |

## 10. Seguridad

- RLS en toda tabla nueva; lectura con `private.is_staff()` (segundo factor reciente). Ninguna lectura para `anon` ni para propietarios, salvo `my_services()`.
- Escritura **solo** por funciones `SECURITY DEFINER` con `search_path = ''`, que llaman a `private.require_staff()` y `private.require_feature('production_operations')` (`TLV08`). Choques con `private.conflict('codigo')` (`TLV09`) y su texto en `src/domain/production/`.
- Interruptor nuevo `production_operations`, **cerrado por defecto**, sin variable de entorno (todo es del equipo).
- Sin importes en las tablas de producción. Roles: en 006.2B, el nivel único de hoy. El rol «producción» (ve producción y agenda, no ve dinero ni compradores) queda listo en el modelo y se implementa cuando Mariano defina quién entra (decisiones 22 y P-32).
- `address_detail` es dato personal: entra en la función de borrado existente y no aparece en eventos, avisos ni reportes.
- Orden de bloqueo: **orden → máquina → producción → visita**. Las funciones de visita bloquean primero las producciones incluidas, en orden de `id`, y después la visita. Así no hay abrazos mortales con cobros e inicios de la misma orden.
- Claves de operación (`private.claim_operation`) en todo lo que crea algo: abrir producción, programar visita, crear activo, registrar enlace o publicación externa.

## 11. Migraciones

- **Una migración nueva**, aditiva: tipos, tablas, índices, funciones, vistas (`production_board`, `team_agenda`), políticas, interruptor y el reemplazo de `end_service_item` y `cancel_service_order` para la cancelación en cascada (I-9). **Ninguna migración aplicada se edita.**
- Sin datos que mover: las órdenes existentes aparecen «Por planificar» por deducción.
- Compatible hacia atrás: la aplicación de 006.1 sigue funcionando con la base nueva, porque no lee las tablas nuevas.
- Volver atrás: cerrar `production_operations` corta toda escritura y conserva los datos. Revertir la migración no se prevé; un error se corrige con otra.
- Después: `pnpm db:types`, `pnpm db:test`, y el *runbook* de Staging, aplicando desde una copia con LF ([migration-status.md](../operations/migration-status.md) §5).
