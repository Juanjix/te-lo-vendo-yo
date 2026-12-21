# Ventas y atribución (RFC-006, modelo v2)

Reglas de negocio: [commercial-rules.md](../product/commercial-rules.md).

## 1. Dos caminos

| | Venta del equipo | Venta del propietario |
|---|---|---|
| Desde | La oportunidad del comprador | La ficha del activo: «La vendió el propietario» |
| Función | `confirm_sale` | `record_owner_sale` |
| Exige | Contacto previo, autorización vigente en la fecha de cierre, precio | Que no haya una reserva vigente |
| Precio | Obligatorio | Opcional: el propietario no está obligado a contarlo |
| Atribución inicial | Por revisar | Del propietario; **por revisar** si el equipo atendió a algún interesado |

No existe un tercer camino. La base rechaza pasar un activo a «vendido» sin registrar la venta (`sale_required`).

Quien trabaja en el equipo no puede registrar la venta de un activo propio.

## 2. Qué pasa al confirmar

En una sola transacción: se guarda la venta, la oportunidad queda ganada, la reserva se cumple, el activo pasa a vendido y las demás oportunidades se cierran. La persona elige si la ficha se retira o queda visible como vendida. **El precio de cierre nunca es público.**

Un activo tiene, como máximo, una venta vigente. Lo garantiza un índice único, no la pantalla.

## 3. Atribución

`set_sale_attribution` exige un motivo y agrega una fila a `sale_attributions`; no modifica las anteriores.

- «De TE LO VENDO YO» necesita una oportunidad que lo respalde.
- Con una comisión vigente no se puede cambiar: primero se anula la comisión.
- **Ningún proceso decide solo** que un comprador es de TE LO VENDO YO.

## 4. Corregir y anular

| | Corregir | Anular |
|---|---|---|
| Para | Precio, moneda, fecha o nota mal cargados | Una venta que no ocurrió |
| Motivo | Obligatorio | Obligatorio |
| Queda | El valor anterior, en `sale_corrections` | La venta, marcada como anulada |
| Efecto | — | El activo vuelve a estar disponible, **la ficha queda retirada** y la oportunidad vuelve a negociación |
| Con comisión vigente | Se permite; la comisión **no se recalcula** y la pantalla avisa que quedó sobre el precio anterior | Se rechaza |

Volver a publicar después de anular es una decisión aparte.

**Si el comprador «del propietario» resultó ser uno presentado por el equipo:** anular el registro, reabrir la oportunidad de esa persona y confirmar la venta desde ahí. Ese orden conserva la evidencia y la explicación.

## 5. Valor vendido no es ingreso

Las pantallas dicen «Valor de las máquinas vendidas» y lo separan de la comisión. Las ventas del propietario se cuentan aparte y **no suman importe**.
