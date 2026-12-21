# Consultas, oportunidades y seguimiento (RFC-006)

## 1. Tres cosas distintas

| | Qué es | Cuándo nace |
|---|---|---|
| **Consulta** (`leads`) | El mensaje que envió un comprador, tal como lo escribió | Al enviar el formulario |
| **Oportunidad** (`opportunities`) | La conversación con **una persona por un activo** | Cuando el equipo decide atenderla |
| **Seguimiento** (`follow_ups`) | Lo próximo que hay que hacer, con fecha | Cuando el equipo lo agenda |

Una persona interesada en dos máquinas tiene dos oportunidades. Dos consultas de la misma persona por la misma máquina alimentan **una sola**: la base no admite dos abiertas.

La consulta conserva sus datos originales y **no se duplica como contacto**. Con una oportunidad abierta, la bandeja la muestra «En gestión» y se sigue desde allí.

Un clic en WhatsApp no crea nada. Una oportunidad sin formulario se carga a mano, y exige indicar cómo llegó la persona y por qué se la puede contactar. Cargar contactos a mano tiene su propio interruptor (`manual_contacts`), cerrado hasta definir ese tratamiento de datos.

## 2. Etapas

```mermaid
stateDiagram-v2
  [*] --> new: tomar una consulta o cargarla
  new --> contacted: primera conversación real
  contacted --> negotiating: una persona
  negotiating --> contacted: una persona
  contacted --> reserved: reservar el activo
  negotiating --> reserved: reservar el activo
  reserved --> negotiating: terminar la reserva
  contacted --> won: confirmar la venta
  negotiating --> won: confirmar la venta
  reserved --> won: confirmar la venta
  new --> lost: con un motivo
  contacted --> lost
  negotiating --> lost
  lost --> contacted: reabrir, con explicación (o new, si nunca hubo contacto)
  won --> negotiating: anular la venta
```

A mano solo se mueve entre «Contactada» y «En negociación». Las demás son **consecuencia de un hecho registrado**: por eso no hay tablero para arrastrar tarjetas, que permitiría una «Ganada» sin venta.

- Una llamada **sin respuesta** se registra, pero no cuenta como contacto.
- Presentar el comprador al propietario tampoco: es evidencia para la atribución.
- Al vender o retirar un activo, las demás oportunidades abiertas se cierran solas, con ese motivo.
- Al cerrar, se cancelan los seguimientos pendientes.

## 3. Historial

`opportunity_activities` **solo crece**: no se edita ni se borra, ni siquiera desde el código. Cada entrada dice quién la escribió y si la cargó una persona o la produjo el sistema. El valor `integration` está reservado y nada lo usa.

## 4. Calificar al comprador

Disponible después del primer contacto: interés, plazo, para qué la quiere y hasta cuánto pagaría. Es **lo que la persona dijo**, no una verificación de solvencia, y la pantalla lo aclara. No se guardan documentos ni datos financieros.

## 5. Ofertas y reservas

- Una oferta no se edita: se registra otra. Puede ser del comprador o una contraoferta.
- Hay una sola oferta aceptada por oportunidad. Aceptarla **no** reserva ni vende.
- Reservar exige activo disponible, autorización vigente y un contacto previo.
- Hay una sola reserva vigente por activo. **No vence sola**: avisa tres días antes, y una persona decide.

## 6. Avisos

`team_notices` es una vista: se calcula de lo que está pendiente. Solo se guarda qué leyó cada persona. Así un aviso no sobrevive a lo que lo causó, y uno vencido vuelve a aparecer como nuevo. **No sale nada de la plataforma**: ni correos, ni WhatsApp.

## 7. Cambios simultáneos

Todas las operaciones bloquean **primero el activo y después la oportunidad**, en ese orden, para que dos personas no se traben. Ante un choque la base responde `TLV09` con un código, y la pantalla explica qué pasó y ofrece actualizar. Las operaciones que crean algo llevan una clave que evita duplicarlas si se toca dos veces o si se repite después de perder la respuesta. Qué ve la persona en cada caso está en [Consistencia entre lo guardado y la pantalla](commercial-consistency.md).

## 8. Reportes

`commercial_report(desde, hasta, tipo)` calcula todo en la base, en días de Colombia. No mezcla monedas ni convierte. Con pocos casos muestra cantidades en lugar de porcentajes.

## 9. Datos personales

Solo los lee el equipo con segundo factor. Los propietarios no ven quién preguntó. Para pedidos de un titular, el administrador de la base tiene:

```sql
select private.export_person('+573001234567');
select private.anonymize_person('+573001234567', 'pedido del titular del …');
```

La segunda es **irreversible**: borra quién era y los textos libres, y conserva fechas, estados e importes. Se niega si hay oportunidades abiertas. No hay borrado automático, porque el plazo no está decidido.
