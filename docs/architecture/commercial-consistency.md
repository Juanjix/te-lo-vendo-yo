# Consistencia entre lo guardado y lo que muestra la pantalla

RFC-006 · 21 de diciembre de 2026. Para quien mantenga el panel del equipo.

## 1. El problema

En las pruebas con Supabase local, a veces la pantalla decía «Venta corregida.» y seguía mostrando el precio anterior y el botón en «Guardando…» durante varios segundos. La base tenía el cambio guardado. Nunca se perdió ni se duplicó un dato, pero la pantalla contradecía a la base.

## 2. Causa raíz

**En nuestro código, no en la Mac.** Una Server Action de Next.js 16 responde en dos partes dentro de la misma respuesta: primero el resultado de la acción y después la página actualizada. La promesa de la acción se resuelve con la primera parte (`server-action-reducer.js` llama a `resolve(actionResult)` antes de aplicar la página nueva). `CommerceForm` anunciaba el éxito en ese momento. Así, el aviso y los datos viejos convivían siempre, y si la segunda parte tardaba, nada lo decía ni daba una salida.

Medido con la misma sonda en la versión anterior y en la nueva (12 correcciones seguidas, base sin carga, en milisegundos, mediana/máximo):

| | Base (la operación) | Primera parte | Aviso | Página nueva en pantalla | Precargas después |
|---|---|---|---|---|---|
| Antes | 16/67 | 80/145 | 75/90 | 194/347 | 20/20 |
| Después | 15/20 | 88/128 | 112/141 | 210/282 | 0/4 |

En los 12 casos, antes y después, el aviso apareció **con el precio viejo todavía en pantalla**: no es azar, es el diseño de Next. La diferencia es que ahora el aviso dice «Actualizando los datos de la pantalla…» hasta que llegan.

**Por qué a veces eran segundos.** La página nueva hace unas 15 lecturas a la base. Cuando el Supabase local se frena, esas lecturas esperan:

- El mismo pedido trivial a la base, sin la aplicación de por medio, tardó entre 19 y 1.183 ms en una misma tanda.
- En una corrida fallida, la prueba hizo clic a las 20:05:22 y una consulta de sesión que suele tardar milisegundos tardó 6.787 ms a las 20:05:24 (registro del proxy de pruebas). En esa tanda hubo 62 respuestas de más de 1 segundo, con un máximo de 9,4 s, mientras la Mac usaba 8 a 11 GB de memoria virtual y el disco llegó a llenarse.
- Al dormirse la Mac, el reloj de Docker quedó 17 minutos atrasado y su servicio de control dejó de responder.

**Dos agravantes propios, también corregidos:**

1. `revalidatePath('/admin', 'layout')` borraba la caché del cliente y provocaba 20 precargas por cada operación, que competían con la página nueva. Ahora es `refresh()` (`next/cache`): todo el panel es dinámico, así que alcanza con volver a leer la página abierta.
2. `supabase-js` reintenta las lecturas fallidas esperando 1, 2 y 4 segundos, en silencio. Se reemplazó por un límite de 20 s por pedido y un único reintento a los 250 ms (`src/lib/supabase/timed-fetch.ts`).

## 3. Qué ve ahora la persona

Un solo lugar, arriba de cada pantalla del panel (`OperationFeedback` en `app/admin/(panel)/layout.tsx`), con el atributo `data-state`:

| Estado | Qué dice | Salida |
|---|---|---|
| `saving` | Nada; el botón dice «Guardando…». A los 8 s: «Está tardando más de lo normal… no hace falta volver a tocar el botón» | «Recargar y ver si quedó guardado» |
| `refreshing` | El resultado y «Actualizando los datos de la pantalla…». A los 8 s: «Lo que ves abajo todavía puede ser lo anterior» | «Ver los datos actuales» |
| `saved` | El resultado, con la página ya al día | — |
| `unconfirmed` | «No pudimos confirmar si se guardó… si el cambio no aparece, podés repetirlo. No se va a duplicar.» Pide los datos actuales sola si hay conexión | «Ver los datos actuales» |

Un rechazo de la base (código `TLV…` o SQLSTATE) es un «no» seguro: el formulario muestra el motivo y no se guardó nada. Sin respuesta no se afirma ni un sí ni un no (`src/domain/workflow/outcome.ts`).

Si la página nueva llega rota, `app/admin/(panel)/error.tsx` conserva el aviso de arriba; si se rompe el panel entero, `app/admin/error.tsx` repite el último resultado confirmado. Si una lectura falla, la pantalla ofrece «Volver a cargar los datos» sin recargar todo.

Si el chequeo de sesión no recibe respuesta, se dice eso, no «Tu sesión terminó».

## 4. Una operación, un registro

Cada formulario manda una clave que conserva hasta tener respuesta. Repetir con la misma clave devuelve el registro original; repetir con la misma clave **y otros datos** se rechaza (`key_reused`), nunca se ignora.

| Operación | Si se repite |
|---|---|
| Contacto o nota, nota de una consulta, oferta, venta, venta del propietario, comisión, cobro | Misma clave: el mismo registro (`private.operation_keys`) |
| Cambiar de etapa, perder, reabrir | La base rechaza la transición repetida |
| Reservar | Devuelve la reserva existente |
| Programar un seguimiento | No duplica uno igual |
| Completar, reprogramar o cancelar un seguimiento | Rechazado si ya terminó |
| Corregir una venta, atribuir | Rechazado si no cambia nada |
| Anular una venta, revertir un cobro | Rechazado si ya está hecho |
| Abrir una oportunidad | Una por persona y activo |

La migración `20261227100000_operation_keys` mueve las siete funciones originales a `private` sin cambiar sus reglas y deja en `public` versiones con la clave. La tabla guarda solo un resumen (`md5`) de lo enviado.

## 5. Pruebas

- pgTAP `20_operation_keys`: repetición, datos cambiados, clave ajena, sin segundo factor, propietarios y anónimos, y que un intento rechazado no deja la clave.
- Integración: cinco pedidos simultáneos con la misma clave para cada operación.
- E2E `commercial-consistency.spec.ts`, con `tests/e2e/support/fault-proxy.mjs` entre la aplicación y Supabase: lectura lenta después de guardar, lecturas que fallan, respuesta de la base perdida, respuesta al navegador perdida, página cortada, sin conexión, datos cambiados entre intentos, doble envío y el recorrido completo perdiendo cada respuesta.
- Las pruebas E2E con la base real usan otra vez los límites normales de Playwright (5 s por comprobación). El aumento a 20 s se retiró.

## 6. Incertidumbre que queda

- **No se midió en Staging** ni con la red de un teléfono real. Lo que se sabe del Supabase alojado es lo publicado, no una medición nuestra.
- La ventana entre el aviso y los datos nuevos existe siempre (unos 100 ms con la base sana): ahora está dicha, no eliminada. Eliminarla exigiría esperar a la página antes de avisar, y entonces un aviso confirmado podría no llegar nunca.
- No se pudo reconstruir qué causó cada demora anterior a esta medición. Las que se midieron coinciden con frenos de la base local; que alguna viniera de los reintentos de `supabase-js` es posible y no está probado.
- Una operación sin respuesta que la persona abandona recargando la página pierde la clave: si después la carga a mano otra vez, puede duplicarla. La pantalla le pide mirar los datos antes.
