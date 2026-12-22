# Cobros del servicio profesional (RFC-006.1)

Registro manual de lo que el cliente dice haber pagado. **No mueve dinero**, no verifica bancos y no es contabilidad.

## 1. Modelo

`service_payments` solo crece:

| Columna | Detalle |
|---|---|
| `order_id` | La orden |
| `amount` | `numeric(14,0)` en pesos. Positivo para un cobro; negativo solo en una reversión |
| `currency` | COP |
| `paid_on` | Fecha declarada; hoy o antes |
| `method` | Cómo dice que pagó |
| `reference` | Número de comprobante, opcional. Nunca datos de la cuenta |
| `note`, `recorded_by`, `created_at` | — |
| `reverses_id` | En una reversión, el cobro que anula. Único: un cobro se revierte una vez |
| `idempotency_key` | Única |

Contratado, cobrado, saldo y estado se **calculan** en `service_order_board`. Una orden contratada no es una orden cobrada, y un cobro de servicio no es una comisión: viven en tablas distintas y los reportes no los suman.

## 2. Reglas

| Regla | Código |
|---|---|
| Importe mayor que cero y en pesos enteros | TLV03 `amount` |
| No pasar del saldo, ni con dos sesiones a la vez (bloqueo de la orden) | `payment_exceeds` |
| La misma referencia no se registra dos veces en la orden | `payment_duplicate` |
| No cobrar una orden cancelada | `order_cancelled` |
| Revertir exige motivo; queda el cobro y su reversión | `payment_reversed` si ya estaba |
| No se borra ni se edita nada | Trigger de solo inserción |
| Un cobro parcial no habilita el servicio | `start_service_item` exige `collected >= amount` |

`fully_paid_on` es la fecha del cobro con que la suma alcanzó el total, y solo mientras la orden siga cobrada.

## 3. Correcciones

Un error de importe se corrige revirtiendo el cobro (con motivo) y registrando el correcto. Los dos movimientos quedan en la lista y en el historial.

## 4. Claves de operación

Cada formulario manda una clave nueva por operación y la conserva si no llega respuesta. En la base, `private.claim_operation(clave, tipo, datos)`:

- clave nueva: reserva y sigue;
- misma clave, mismos datos: devuelve el resultado anterior sin registrar otro;
- misma clave, otros datos: `key_reused`.

La reserva va en la misma transacción que el registro: si algo falla, no queda ninguna de las dos.

## 5. Recuperación

Para cobros, reversiones, altas, propuestas y aceptaciones (`recover` en `CommerceForm`):

1. Antes de enviar, la pestaña guarda en `sessionStorage` **solo** `{clave, tipo de operación, hora}`. Nada de importes, nombres ni teléfonos.
2. Si llega cualquier respuesta, se borra.
3. Si no llega y la persona recarga, `PendingOperations` (en el panel) pregunta con la clave a `checkOperation`, que llama a `public.operation_result`. La base contesta **solo** si la clave la usó esa misma cuenta; para cualquier otra, nada.
4. Muestra «sí se guardó» (con enlace si creó algo), «no quedó registrado con tu cuenta» o «no pudimos comprobar». Si la operación es muy reciente y todavía no aparece, vuelve a preguntar antes de decir que no.

`sessionStorage` es por pestaña: otra persona en otra pestaña o equipo no ve esas claves, y una clave ajena no da información.

## 6. Pruebas

pgTAP 22 (reglas, negativos y permisos), integración `owner-acquisition.test.ts` (doble clic, reintento, dos sesiones, sobrepago simultáneo, referencia repetida, reversión simultánea, clave reutilizada) y E2E 2 (respuesta perdida y recarga) y 3 (cobro parcial, sobrepago, cobro completo).
