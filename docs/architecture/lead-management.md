# Consultas de compradores (RFC-005)

> **RFC-006:** al atender una consulta se abre una **oportunidad**, y el seguimiento pasa ahí. La consulta conserva su texto original y deja de cambiar de estado a mano. Ver [commercial-pipeline](commercial-pipeline.md).

## 1. Qué es una consulta

Es un mensaje que un comprador envió y **quedó guardado**: nombre, celular, interés, mensaje opcional y autorización. Tocar WhatsApp no crea una consulta ni cambia su estado.

## 2. Ciclo de vida

```text
nueva → contactada → archivada
nueva → archivada
archivada → nueva   (reabrir)
```

| Estado | Significa | Quién lo cambia |
|---|---|---|
| `new` | Recibida, sin respuesta | El sistema al guardarla; el equipo al reabrirla |
| `contacted` | Una persona del equipo habló con el comprador | El equipo |
| `archived` | Sin acciones pendientes | El equipo |

No hay estados de venta, visita ni oferta aceptada: pertenecen al ciclo comercial, que sigue sin definirse. Cada cambio queda en `audit_events`.

## 3. Envío

1. El formulario de la ficha manda los datos a una Server Action.
2. El servidor valida y llama a `submit_listing_inquiry` como visitante anónimo.
3. La base comprueba que la ficha sea pública y esté disponible o reservada, y guarda la versión que el comprador estaba viendo.
4. El comprador recibe un número `CON-00001`. **Recién ahí** se ofrece seguir por WhatsApp, si hay número configurado.

Si falla el guardado, el formulario conserva lo escrito y lo dice. Nunca muestra un recibo falso.

## 4. Abuso y duplicados

| Control | Regla |
|---|---|
| Reintento o doble toque | Mismo identificador, mismo recibo |
| Repetida | Mismo teléfono, activo, interés y mensaje en 24 h: se conserva una |
| Por dirección | 6 cada 10 minutos |
| Por teléfono | 8 por día |
| Por activo | 40 por hora |
| Total | 300 por hora |
| Robots | Campo oculto |

No se guarda la dirección IP: se usa un *hash* con una clave que cambia cada día. Quien llame a la función sin pasar por el sitio evita ese límite, pero no los demás. No hay CAPTCHA (D-TEC-06).

## 5. Acceso

| Quién | Puede |
|---|---|
| Visitante | Enviar. No puede leer, listar ni comprobar si una consulta existe |
| Propietario | Nada |
| Equipo con segundo factor | Leer, cambiar el estado y agregar notas |

Las notas no se editan ni se borran. Falta definir cuánto tiempo se conservan los datos (D-LEG-14).

## 6. Cierre (RFC-005.1)

El interruptor `buyer_inquiries` de la base rechaza toda consulta nueva con `TLV08`, también por la API directa. Nace cerrado y es independiente de `TLV_ENABLE_INQUIRIES`, que solo decide si se muestra el formulario. Las consultas ya guardadas se siguen atendiendo.
