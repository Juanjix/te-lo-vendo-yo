# Servicio profesional: catálogo, propuestas, órdenes y vigencia (RFC-006.1)

Migración `20261228100100_service_management.sql`. Pantallas en `app/admin/(panel)/propuestas` y `servicios`. Cobros: [service-payments.md](service-payments.md).

## 1. Entidades

```mermaid
erDiagram
  service_packages ||--o{ service_proposals : "precio copiado"
  owner_prospects ||--o{ service_proposals : recibe
  service_proposals ||--|{ service_proposal_machines : incluye
  service_proposals |o--o| service_proposals : "revisa a"
  service_proposals ||--o| service_orders : "aceptada crea"
  service_orders ||--|{ service_order_items : "una por máquina"
  service_orders ||--o{ service_payments : cobra
  service_order_items |o--o| assets : "se vincula"
  service_order_items |o--o| sales : "cerrada por"
  service_order_items |o--o| service_order_items : "renueva a"
```

| Tabla | Para qué | Notas |
|---|---|---|
| `service_packages` | Catálogo: 1, 2, 3 y 5 máquinas | Precio, duración, activo, `valid_from`, `valid_until` (primer día sin ese precio), fuente. Solo lo cambia el DBA |
| `service_settings` | Una fila | Días de aviso (por defecto 30, 15 y 5, **valor técnico a confirmar**) y meta mensual de 40 máquinas con su fuente |
| `service_proposals` | Propuesta `PRP-…` | Paquete o cotización especial con motivo; ajuste con motivo; costos adicionales con detalle; total generado; alcance; validez opcional |
| `service_proposal_machines` | Identificación preliminar | Descripción, activo opcional, máquina que renueva |
| `service_orders` | Orden `ORD-…` | Una por propuesta aceptada (único). Copia de las condiciones en `terms` |
| `service_order_items` | Una fila por máquina | Valor asignado, duración, inicio, vencimiento generado, cierre con motivo y venta |
| `service_events` | Historial | Solo crece |

## 2. Estados, por separado

| Dimensión | Dónde | Valores |
|---|---|---|
| Propuesta | `service_proposals.status` | draft, sent, accepted, rejected, expired, cancelled |
| Contrato | `service_orders.status` | active, completed, cancelled |
| Cobro | deducido en `service_order_board.payment_status` | unpaid, partial, paid |
| Operación | `service_order_items.status` | waiting, active, ended |
| Vigencia | deducida en `service_item_board.validity` | waiting, in_force, expiring, expired, ended |
| Resultado | `end_reason` | sold_tlv, sold_owner, expired, other |

Ningún estado deducido se guarda: no puede quedar viejo.

## 3. Precio

- Con paquete, la base **lee** el precio vigente ese día (`private.package_on`); la aplicación no lo manda.
- Sin paquete para esa cantidad (por ejemplo, 4 máquinas), la propuesta es una cotización especial: precio escrito y motivo obligatorio (`no_package` si se pide paquete).
- `final_price = base_price + adjustment + extra_costs`, columna generada; tiene que quedar mayor que cero. Un ajuste distinto de cero exige motivo; un costo adicional, detalle.
- No hay descuentos automáticos.
- La propuesta copia precio y duración; la orden copia todo lo aceptado en `terms`. Cambiar el catálogo no modifica nada hecho (pgTAP 22).

## 4. Propuestas

| Función | Desde | Hacia | Efecto en el prospecto |
|---|---|---|---|
| `create_proposal` | — | draft | Necesita un prospecto vivo y ya contactado |
| `update_proposal` | draft | draft | — |
| `send_proposal` | draft | sent | → proposal_sent. No manda nada: lo marca una persona |
| `close_proposal` | draft, sent | rejected, expired, cancelled | Vuelve a interested si no queda otra enviada |
| `revise_proposal` | sent | nueva draft + cancelled | La nueva apunta a la anterior (`replaces_id`) |
| `accept_proposal` | sent | accepted | → contracted; crea orden y máquinas |

## 5. Aceptación

`accept_proposal(id, fecha, clave)` en una transacción: bloquea la propuesta, verifica que esté enviada y que el prospecto siga vivo, que ninguna máquina vinculada tenga otro servicio vivo (`asset_in_service`) y que una renovación no esté ya renovada. Crea la orden con la copia de condiciones y una fila por máquina con su parte del total por **resto mayor** (los pesos sobrantes van a las primeras). Repetir con la misma o con otra clave devuelve la misma orden.

## 6. Vigencia

- **Zona horaria:** `America/Bogota` (`private.today()`), igual que el resto de la operación comercial.
- `starts_on` lo escribe una persona (decisión 1 pendiente). Solo con la orden **cobrada completa** (`payment_pending`). Corregirlo después exige motivo.
- `expires_on = starts_on + duration_days` es el **primer día sin servicio**. Con 180 días desde el 1 de enero de 2027, el último día es el 29 de junio y el 30 ya figura vencido (pgTAP 22 prueba los dos límites).
- `validity` se calcula al leer: vencido desde `expires_on`; por vencer dentro del mayor de los días de aviso. Nunca figura vigente después de vencer.
- Una misma máquina del inventario no puede tener dos servicios vivos: índice único parcial `service_items_live_asset_idx`.

## 7. Cierre

`end_service_item(item, motivo, venta, nota)` cierra **solo esa máquina**:

| Motivo | Exige |
|---|---|
| `sold_tlv` | Venta confirmada de RFC-006, del mismo activo, atribuida a TE LO VENDO YO |
| `sold_owner` | Venta confirmada del mismo activo, atribuida al propietario |
| `expired` | Hoy ≥ `expires_on` |
| `other` | Nota de 5 letras o más |

La comisión sigue siendo la de RFC-006: 4% si la venta es de TE LO VENDO YO, nada si es del propietario, y **aparte** del servicio. Cuando todas las máquinas terminaron, la orden pasa a `completed`.

## 8. Renovación y cancelación

- `create_renewal_proposal(item, clave)`: una propuesta nueva de 1 máquina, con el precio vigente y la máquina anterior en `renews_item_id`. No para máquinas sin empezar ni vendidas. Sin renovación ni cobro automáticos.
- `cancel_service_order(orden, motivo)`: solo antes de que empiece alguna máquina. Los cobros quedan; si se devuelve dinero se decide aparte (decisiones 5 y 16).

## 9. Entrega a producción

Una orden activa, cobrada completa y con máquinas por iniciar es `ready_for_planning`. La orden muestra cliente, máquinas, ubicación, contacto autorizado (o «no contactar»), estado del cobro, ficha técnica vinculada, cantidad de fotos preliminares y lo que falta. **No publica nada** y no hay agenda de producción (RFC-006.2).

## 10. Relación con autorizaciones y publicaciones

Vincular una máquina con un activo no cambia su revisión, su publicación ni su disponibilidad. Que el servicio venza tampoco: despublicar es una decisión del equipo. Una venta registrada en RFC-006 sí marca el activo como vendido, como siempre.

## 11. Permisos y concurrencia

- Lectura del equipo con segundo factor; escritura solo por funciones `SECURITY DEFINER` con interruptor `owner_acquisition`. `service_packages` y `service_settings` se cambian solo con `private.set_service_*` (DBA).
- Orden de bloqueo: la propuesta antes que el prospecto; la orden antes que su máquina, para que cobros e inicios de una misma orden hagan fila. Las operaciones que crean algo usan claves de operación.
- Auditoría: triggers `private.audit_commercial` en los cambios de estado de propuestas, órdenes y máquinas. Los cobros no cambian: solo se agregan, con quién los registró, y su historial está en `service_events`.
