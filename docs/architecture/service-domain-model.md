# Modelo de dominio del servicio

**Estado:** documento de diseño previo a RFC-006.1, que ya está implementado en local. Lo que existe se describe en [owner-acquisition.md](owner-acquisition.md), [service-management.md](service-management.md) y [service-payments.md](service-payments.md); donde difieran, mandan esos. Reglas: [commercial-rules.md](../product/commercial-rules.md).

## 1. Qué existe y qué falta

De las entidades que pide el modelo v2, la mitad ya está resuelta. Se reusa; no se duplica.

| Concepto | Estado | Dónde |
|---|---|---|
| Oportunidad de compra | Existe | `opportunities` |
| Calificación del comprador | Existe | Columnas de `opportunities`, con su historial en `opportunity_activities` |
| Visitas | Existe | `follow_ups` con tipo `visit` y `opportunity_activities` |
| Presentación al propietario | Existe | Actividad `presentation` |
| Ofertas y reservas | Existe | `offers`, `reservations` |
| Venta | Existe | `sales`, `sale_corrections` |
| Atribución | Existe | `sales.attribution` y `sale_attributions` |
| Comisión y sus pagos | Existe | `commissions`, `commission_payments`, `commission_terms` |
| Pedido de asesoría | Existe | `seller_requests`: es el **origen** de un prospecto, no el prospecto |
| Prospecto de propietario | Propuesta | `owner_prospects` |
| Plan y paquetes | Propuesta | `service_plans`, `service_plan_prices` |
| Propuesta | Propuesta | `service_proposals` |
| Orden y sus máquinas | Propuesta | `service_orders`, `service_engagements` |
| Pagos del servicio | Propuesta | `service_payments` |
| Tareas de producción | **Postergada** a RFC-006.2 | — |

## 2. Entidades propuestas, y por qué

| Entidad | Por qué hace falta | Por qué no alcanza con lo que hay |
|---|---|---|
| `owner_prospects` | Seguir a un propietario antes de que tenga cuenta o máquina cargada | `seller_requests` es un mensaje recibido. Un prospecto también llega por teléfono o recomendación, y reúne varios mensajes |
| `service_plans` y `service_plan_prices` | Los precios son configurables y tienen vigencia | Un precio en el código obliga a desplegar para cambiarlo y borra el anterior |
| `service_proposals` | Medir cuántas propuestas se vuelven contrato | Sin registro, solo se ven las que se aceptaron |
| `service_orders` | Un paquete es **un** contrato y **un** cobro por varias máquinas | Repartirlo por máquina duplicaría el ingreso o inventaría divisiones: 2.500.000 entre 3 no da entero |
| `service_engagements` | Cada máquina tiene su plazo, su producción y su resultado | Una máquina puede venderse mientras otra del mismo paquete no empezó |
| `service_payments` | Saber qué se cobró del servicio | `commission_payments` es otro ingreso. Juntarlos impediría separarlos |

**Entidades que se descartaron**

- *Oportunidad de captación* aparte del prospecto: por ahora es una etapa del prospecto. Se separa si un propietario tiene varias conversaciones de contratación simultáneas.
- *Visitas* como tabla propia: ya es un tipo de seguimiento.
- *Atribución* como entidad: es una propiedad de la venta con historial.
- *Cliente* genérico que junte propietarios y compradores: se decide cuando haya duplicados reales.

```mermaid
erDiagram
  owner_prospects ||--o{ service_proposals : recibe
  owner_prospects ||--o{ seller_requests : "se origina en"
  owner_prospects }o--o| profiles : "llega a ser"
  service_plans ||--o{ service_plan_prices : "vale según fecha"
  service_proposals ||--o| service_orders : "se acepta como"
  service_orders ||--|{ service_engagements : "una por máquina"
  service_orders ||--o{ service_payments : cobra
  assets ||--o{ service_engagements : "se contrata"
  service_engagements ||--o| service_engagements : "renueva a"
  assets ||--o{ sales : "se vende"
```

La venta **no** cuelga de la orden: una máquina autogestionada también se vende, y una contratada puede venderla su dueño. Se relacionan por el activo y la fecha.

## 3. Tres estados que no se mezclan

Una orden puede estar firmada y sin pagar, o pagada y sin producir. Un solo campo de estado no puede decir las dos cosas.

| Dimensión | Dónde | Valores | Quién la mueve |
|---|---|---|---|
| **Comercial** | Orden | borrador → propuesta → aceptada → activa → terminada · cancelada | Una persona, salvo «terminada», que ocurre cuando terminaron todas sus máquinas |
| **Cobro** | Orden | sin cobrar · parcial · pagada | **Se deduce** de los pagos. No se escribe a mano |
| **Operativa** | Cada máquina | por iniciar → en producción → lista → publicada → terminada | Una persona |

Reglas entre dimensiones:

1. **Producir exige el pago completo.** La excepción se puede autorizar, con motivo y responsable.
2. **Cobrar no publica.** La publicación sigue exigiendo versión aprobada, autorización comercial y revisión.
3. **Publicar no activa el plazo.** El plazo tiene su propia fecha (§4).
4. Volver atrás es posible solo con motivo.
5. Cada cambio queda en `audit_events`.

## 4. Los 180 días

Cada máquina contratada guarda:

| Campo | Regla |
|---|---|
| `starts_on` | **Se escribe a mano.** Vacío hasta que alguien lo registre: no está definido qué hecho lo dispara |
| `expires_on` | `starts_on` más la duración copiada al contratar |
| `duration_days` | 180, copiado del plan |
| `ended_on`, `end_reason` | Fin real, y por qué |
| `renews_id` | Si es una renovación, a cuál continúa |

Termina de una de estas tres formas:

| Resultado | De dónde sale |
|---|---|
| Venta con comprador de TE LO VENDO YO | `sales.attribution = 'tlv'` |
| Venta del propietario | `sales.attribution = 'owner'` |
| Vencimiento | Pasó `expires_on` y una persona lo cerró |

Una venta **por revisar** no cierra el resultado: queda pendiente hasta que alguien decida.

El sistema **avisa** 30, 15 y 5 días antes (plazos a confirmar). **No** renueva, cobra, retira ni vuelve a publicar nada por su cuenta. Renovar crea un registro nuevo enlazado al anterior.

## 5. Dinero

- Precio, duración y paquete se **copian** en la orden al aceptarla. Cambiar el plan no la altera.
- El ingreso del servicio se cuenta **por orden**, nunca por máquina.
- Un volumen sin precio definido solo se carga como propuesta a medida, con su motivo.
- El costo de traslado fuera de zona es un renglón de la propuesta, escrito a mano.
- Un pago cargado por error se revierte con un asiento opuesto, como en las comisiones.
- Reportes: *servicio contratado*, *servicio cobrado*, *comisión confirmada* y *comisión cobrada* son cuatro cifras. El valor de las máquinas vendidas va aparte.

## 6. Seguridad

Las mismas reglas de siempre: RLS en toda tabla, escritura solo por funciones que exigen al equipo con segundo factor, interruptor cerrado por defecto y pruebas negativas.

**Una diferencia:** el modelo v2 prevé colaboradores que producen y no ven dinero. Por eso los importes van en tablas distintas de las tareas (`service_orders` y `service_payments`, separadas de `service_engagements`): cuando haya roles, alcanza con una política por tabla. Mientras tanto, `is_staff()` sigue siendo el único nivel.
