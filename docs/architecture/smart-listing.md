# Smart Listing (RFC-005)

Carga guiada para el propietario, pensada primero para el celular. Código: `src/features/owner-listing/` y reglas puras en `src/domain/listing/`.

## 1. Recorrido

Tipo y categoría → qué es y dónde está → cómo está → fotos → precio y descripción → revisar y enviar.

- El activo y su borrador se crean en la base al elegir la categoría. Repetir el pedido no crea otro.
- Los campos dependen del tipo: horas para maquinaria, kilómetros para vehículos.
- La vista previa usa los mismos componentes que la ficha pública. Placa y serie no aparecen.
- La base vuelve a comprobar los requisitos al enviar; la interfaz solo los anticipa.

## 2. Guardado con mala conexión

| Situación | Qué pasa |
|---|---|
| Se escribe | A los 0,9 s se mandan solo los campos que cambiaron |
| Falla o tarda más de 15 s | Reintenta a los 3, 8, 20 y 60 s, y apenas vuelve la conexión |
| Sin señal | Avisa que está sin conexión y sigue aceptando texto |
| Se cierra la página | Intenta un último envío y deja en el navegador lo no confirmado |
| Se vuelve a abrir | Si la versión no cambió, recupera y guarda; si cambió, pregunta |
| Dos pestañas | La segunda recibe un aviso de conflicto y no pisa a la primera |
| Vence la sesión | Avisa y conserva lo escrito hasta ingresar de nuevo |

La copia del navegador es un respaldo temporal: se borra al confirmarse el guardado. **La base es la única fuente de verdad.** Las fotos no se guardan sin conexión; si una falla, se reintenta con el mismo identificador y no se duplica.

## 3. Asistente fotográfico

- Pide una toma por vez, con una indicación concreta para cada una.
- El teléfono reduce la foto; el servidor la decodifica, la convierte a WebP y elimina EXIF y GPS.
- La foto de la placa va a un espacio privado y nunca se publica.

| Observación | Cómo se detecta |
|---|---|
| Oscura o muy clara | Brillo medio y zonas quemadas |
| Posiblemente movida | Poca variación en los bordes; no se informa si ya es oscura |
| Poca resolución | Menos de 1200 × 800 |
| Parecida a otra | Huella visual casi igual a otra foto de la misma publicación |

Son cálculos fijos hechos en el servidor, sin servicios externos. **Aconsejan y nunca bloquean.** Una foto que no se puede abrir o mide menos de 600 × 400 sí se rechaza.

## 4. Moderación y correcciones

```text
borrador → enviada → aprobada → (autorización comercial) → publicada
              │  ▲
              ▼  └── reenviada
        con correcciones
```

- Cada pedido apunta a un campo, a una foto o a la publicación en general.
- Al cambiar ese campo o esa foto, el pedido se marca como resuelto. También existe «Ya lo resolví».
- La nota interna del equipo va separada y el propietario no la ve.
- El equipo ve el contacto del propietario solo a través de una función que exige segundo factor.

## 5. Eventos

Los escribe la base en la misma transacción que la operación, sin nombres, teléfonos, correos ni textos, y no salen a terceros. `owner_registration_started` y `whatsapp_clicked` son solo señales de intención.

Las consultas para conversión, abandono por paso, tiempo de carga, correcciones, tiempo de moderación e interés por activo están en [rfc-005-metrics.sql](../operations/rfc-005-metrics.sql).
