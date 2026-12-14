# Modelo de dominio conceptual

**RFC:** RFC-001 · **Estado:** conceptual. **No hay migraciones** en este RFC; los nombres en inglés son identificadores técnicos propuestos.

## 1. Principios

1. **Activo ≠ publicación.** El activo es la cosa física (con su dueño); la publicación es cómo y cuándo se ofrece. Un activo puede volver a publicarse con otro precio o tras un retiro.
2. **Interés ≠ negociación ≠ venta.** Un *lead* es un contacto; una negociación es un comprador concreto frente a una publicación concreta; una venta es el hecho confirmado. Cada uno tiene su propio ciclo de estados.
3. **Las condiciones se copian, no se referencian.** El acuerdo con el propietario guarda una copia de las condiciones vigentes al firmar.
4. **Dinero como enteros.** Importes en COP enteros (`bigint`), con columna `currency` (`'COP'`); tasas en puntos básicos (`integer`, 4% = 400).
5. **Público por vista, no por tabla.** Ninguna tabla es pública; el sitio lee vistas con columnas seguras.
6. **Todo cambio relevante deja rastro** en un registro de actividad que solo se puede agregar (*append-only*).

## 2. Diagrama entidad-relación

```mermaid
erDiagram
  STAFF_USER ||--o{ ACTIVITY_LOG : "realiza"
  OWNER ||--o{ ASSET : "es dueño de"
  OWNER ||--o{ COMMERCIAL_AGREEMENT : "firma"
  ASSET ||--o| MACHINERY_DETAILS : "si es maquinaria"
  ASSET ||--o| VEHICLE_DETAILS : "si es vehículo"
  ASSET ||--o{ MEDIA_ASSET : "tiene"
  ASSET ||--o{ LISTING : "se ofrece en"
  COMMERCIAL_AGREEMENT ||--o{ LISTING : "habilita"
  COMMERCIAL_AGREEMENT ||--o{ SERVICE_CHARGE : "genera"
  LISTING ||--o{ LISTING_PRICE_HISTORY : "registra"
  LISTING ||--o{ LISTING_MEDIA : "muestra"
  MEDIA_ASSET ||--o{ LISTING_MEDIA : "se usa en"
  LISTING ||--o{ CHANNEL_PUBLICATION : "se distribuye en"
  PUBLICATION_CHANNEL ||--o{ CHANNEL_PUBLICATION : "canal"
  LEAD }o--o| LISTING : "puede referirse a"
  LEAD }o--o| CONTACT : "pertenece a"
  LEAD ||--|| CONSENT_RECORD : "acredita"
  CONTACT ||--o| OWNER : "puede convertirse en"
  LEAD ||--o{ NEGOTIATION : "origina"
  CONTACT ||--o{ NEGOTIATION : "comprador"
  LISTING ||--o{ NEGOTIATION : "objeto de"
  NEGOTIATION ||--o{ NEGOTIATION_EVENT : "visitas, ofertas"
  NEGOTIATION ||--o| DEAL : "puede cerrar en"
  ASSET ||--o| DEAL : "una venta confirmada"
  DEAL ||--o{ COMMISSION : "causa"
  COMMISSION ||--o{ PAYMENT : "se cobra con"
  SERVICE_CHARGE ||--o{ PAYMENT : "se cobra con"
```

## 3. Entidades

### Personas y acceso

| Entidad | Campos clave | Notas |
|---|---|---|
| `staff_user` | `id` (= `auth.users.id`), `role` (`admin` · `staff`), `full_name`, `active` | Solo personal interno. Sin registro público. |
| `contact` | `id`, `full_name`, `phone_e164`, `email?`, `city?`, `created_at`, `deleted_at?` | Persona externa (comprador o propietario potencial). Teléfono normalizado con la regla de V5. Deduplicación por teléfono. |
| `owner` | `id`, `contact_id`, `kind` (`natural_person` · `company`), `legal_name`, `tax_id?`, `notes` | Propietario con quien hay o hubo un acuerdo. **Datos privados.** |

### Activos

| Entidad | Campos clave | Notas |
|---|---|---|
| `asset` | `id`, `owner_id`, `asset_type` (`machinery` · `vehicle`), `brand`, `model`, `year`, `condition_summary`, `location_city`, `location_department`, `location_private_address?`, `serial_or_vin?` (privado), `created_at` | Base común. |
| `machinery_details` | `asset_id`, `category` (catálogo controlado), `hours`, `weight_class?` | Categorías: unificar la lista (D4). |
| `vehicle_details` | `asset_id`, `body_type` (`car` · `pickup`…), `mileage_km`, `transmission`, `fuel`, `plate_private?`, `documents_status` | La placa nunca es pública. |
| `media_asset` | `id`, `asset_id`, `kind` (`image` · `video`), `storage_path`, `width`, `height`, `duration_s?`, `exif_stripped` (bool), `usage_license` (`tlv_and_owner` · `owner_only` · …), `approved` | Se elimina el EXIF (GPS) antes de aprobar. Licencia según D-COM-08. |

### Publicación

| Entidad | Campos clave | Notas |
|---|---|---|
| `listing` | `id`, `public_code` (`TLV-001` / `VEH-001`, continúa la numeración de V5), `slug`, `asset_id`, `agreement_id?`, `status`, `title`, `description`, `advertised_price_cop?`, `price_visibility` (`shown` · `on_request`), `published_at?`, `closed_at?` | Una publicación activa por activo (índice único parcial). |
| `listing_price_history` | `listing_id`, `price_cop`, `changed_at`, `changed_by`, `reason` | DR-05. |
| `listing_media` | `listing_id`, `media_asset_id`, `position`, `is_cover` | Orden de galería. |
| `publication_channel` | `id`, `code` (`website` · `instagram` · `tiktok` · `fb_marketplace` · `whatsapp_status` · …), `name`, `active` | Catálogo. |
| `channel_publication` | `listing_id`, `channel_id`, `status`, `external_url?`, `copy_text`, `published_at?`, `removed_at?` | Seguimiento manual. |

### Comercial

| Entidad | Campos clave | Notas |
|---|---|---|
| `commercial_agreement` | `id`, `owner_id`, `asset_id`, `status`, `commission_rate_bp`, `commission_base` (`final_sale_price` · `referred_buyer_sale`), `exclusivity?`, `exclusivity_until?`, `terms_snapshot` (JSON), `signed_at?`, `expires_at?`, `document_path?` (privado) | DR-12. Sin valores por defecto para condiciones pendientes. |
| `service_charge` | `id`, `agreement_id`, `type` (`audiovisual_production` · `inspection` · `travel_expense` · `advertising` · `other`), `amount_cop`, `currency`, `status` (`pending` · `invoiced` · `paid` · `waived` · `cancelled`), `due_date?` | BR-02/03: independiente de la comisión. |
| `lead` | `id`, `lead_type` (`seller` · `buyer_listing` · `buyer_search` · `general`), `status`, `contact_id?`, `listing_id?`, `asset_type?`, `payload` (campos del formulario), `source_channel`, `source_page`, `utm?` (solo con consentimiento), `assigned_to?`, `next_follow_up_at?`, `created_at` | Origen siempre del servidor. |
| `consent_record` | `id`, `lead_id`, `policy_version`, `purposes[]`, `accepted_at` (hora del servidor), `channel` (`web_form` · `manual_whatsapp`), `text_shown_hash` | D-LEG-03. |
| `negotiation` | `id`, `listing_id`, `buyer_contact_id`, `lead_id?`, `referred_by_tlv` (bool), `status`, `last_offer_cop?`, `opened_at`, `closed_at?`, `lost_reason?` | Varias por publicación (DR-08). |
| `negotiation_event` | `negotiation_id`, `type` (`visit_scheduled` · `visit_done` · `inspection` · `offer` · `counter_offer` · `note`), `occurred_at`, `amount_cop?`, `notes` | Historial. |
| `deal` | `id`, `asset_id`, `listing_id`, `negotiation_id`, `agreement_id`, `status`, `final_sale_price_cop`, `currency`, `closed_at` | Índice único parcial: un solo `deal` `closed` por `asset_id` (DR-09). |
| `commission` | `id`, `deal_id`, `rate_bp`, `base_amount_cop`, `amount_cop`, `rounding_rule`, `status`, `due_date?` | Calculada con el acuerdo vigente; valores copiados. |
| `payment` | `id`, `commission_id?` / `service_charge_id?`, `amount_cop`, `paid_at`, `method`, `reference` | DR-16. |
| `activity_log` | `id`, `actor_id`, `entity_type`, `entity_id`, `action`, `before` (JSON), `after` (JSON), `at` | Solo inserción. Escrito por *triggers*. |

## 4. Ciclos de estado (separados)

### Publicación (`listing.status`)

```mermaid
stateDiagram-v2
  [*] --> draft
  draft --> ready: ficha y media completas
  ready --> published: publicar
  published --> reserved: hay una negociación avanzada
  reserved --> published: se cae la reserva
  published --> paused: pausa temporal
  paused --> published
  reserved --> sold: deal cerrado
  published --> sold: deal cerrado
  published --> withdrawn: el propietario retira / vence el acuerdo
  paused --> withdrawn
  sold --> [*]
  withdrawn --> [*]
```

Visibles en el sitio: `published`, `reserved` y, por un plazo configurable, `sold` (sin precio).

### *Lead* (`lead.status`)

```mermaid
stateDiagram-v2
  [*] --> new: lead_received
  new --> contacted
  new --> spam
  contacted --> qualified: qualified_lead
  contacted --> unresponsive
  contacted --> disqualified
  qualified --> converted: crea propietario/acuerdo o negociación
  qualified --> nurturing: interés futuro
  nurturing --> qualified
  unresponsive --> contacted
  converted --> [*]
  disqualified --> [*]
  spam --> [*]
```

### Negociación (`negotiation.status`)

```mermaid
stateDiagram-v2
  [*] --> open
  open --> visit_scheduled: visit_scheduled
  visit_scheduled --> negotiating
  open --> negotiating
  negotiating --> agreed: oferta aceptada
  agreed --> won: deal cerrado
  agreed --> lost: se cae antes del cierre
  open --> lost
  negotiating --> lost
  visit_scheduled --> lost
  won --> [*]
  lost --> [*]
```

`lost_reason`: `asset_sold` (automático, DR-09) · `price` · `condition` · `financing` · `unresponsive` · `other`.

### Venta (`deal.status`)

```mermaid
stateDiagram-v2
  [*] --> pending: precio acordado
  pending --> closing: documentos y pago en curso
  closing --> closed: machine_sold
  pending --> fallen_through
  closing --> fallen_through
  closed --> [*]
  fallen_through --> [*]
```

### Comisión (`commission.status`)

```mermaid
stateDiagram-v2
  [*] --> estimated: deal pending/closing
  estimated --> due: deal closed
  estimated --> cancelled: deal fallen_through
  due --> partially_paid
  partially_paid --> paid
  due --> paid
  due --> disputed
  disputed --> due
  due --> waived
  paid --> [*]
  waived --> [*]
  cancelled --> [*]
```

### Acuerdo comercial (`commercial_agreement.status`)

`draft` → `sent` → `signed` (emite `customer_signed`) → `active` → `completed` (venta) · `expired` · `terminated`.

## 5. Consideraciones solicitadas por el RFC

| Consideración | Cómo se resuelve |
|---|---|
| Varios compradores por publicación | `negotiation` N:1 `listing`. |
| Una venta confirmada por activo | Índice único parcial en `deal(asset_id) WHERE status = 'closed'` + cierre automático de las demás negociaciones. |
| Condiciones comerciales configurables | `commercial_agreement` con `terms_snapshot` y columnas explícitas para lo que se calcula (tasa, base). |
| Precio real vs. publicado | `deal.final_sale_price_cop` (privado) vs. `listing.advertised_price_cop` (público si `price_visibility = shown`). |
| Servicios adicionales | `service_charge` por tipo, independiente de `commission`. |
| Moneda y precisión | `bigint` en COP enteros + `currency`; tasas en puntos básicos; regla de redondeo guardada en cada comisión. |
| Historial de precios y comisiones | `listing_price_history`; `commission` guarda tasa, base y monto usados; `activity_log` guarda antes y después. |
| Propiedad de los datos | Datos de propietarios y compradores: del responsable del tratamiento (TLV); media: licencia explícita por archivo. |
| Público vs. privado | Vistas públicas (`public_listings`, `public_listing_media`) con columnas seguras; el resto, solo personal autenticado. |
| Integridad referencial | Claves foráneas con `ON DELETE RESTRICT` en entidades comerciales; borrado lógico (`deleted_at`) para contactos; borrado físico solo por proceso de supresión. |
| Auditoría | `activity_log` por *triggers*, sin permisos de actualización ni borrado para ningún rol de aplicación. |

## 6. Vista pública (propuesta)

`public_listings`: `public_code`, `slug`, `asset_type`, `title`, `description`, `brand`, `model`, `year`, `hours` o `mileage_km`, `category` o `body_type`, `transmission`, `fuel`, `location_city`, `location_department`, `status` (`published` · `reserved` · `sold`), `advertised_price_cop` (solo si `price_visibility = shown` y no vendida), `published_at`, portada.

**Nunca públicos:** propietario, contacto, dirección exacta, número de serie, VIN, placa, precio real de venta, acuerdo, negociaciones, notas internas.

## 7. Correspondencia con V5

| V5 | Nuevo modelo |
|---|---|
| Fila de `inventario.csv` | `asset` + `machinery_details` + `listing` (+ 1 `media_asset`) |
| Fila de `vehiculos.csv` | `asset` + `vehicle_details` + `listing` |
| `id` `TLV-001` / `VEH-001` | `listing.public_code` (se conserva el formato) |
| `estado` `disponible`/`reservada`/`vendida` | `listing.status` `published`/`reserved`/`sold` |
| `precio` vacío → «Consultar precio» | `price_visibility = on_request` |
| `docs` (vehículos) | `vehicle_details.documents_status` |
| `contenido.json → testimonios` | Diferido; si se retoma: entidad `testimonial` con autorización escrita adjunta |
| `site.config.json → condiciones_aprobadas` | Configuración administrable + plantilla de acuerdo |
