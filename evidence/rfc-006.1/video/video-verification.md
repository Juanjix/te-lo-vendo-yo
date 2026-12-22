# Verificación de los videos — RFC-006.1 (Business Experience V2)

Fecha: 22/12/2026. Todo se grabó en una base Supabase **local y aislada** (`tlv-demo`), con la app compilada en local (`next start`, puerto 3510). No se tocó Staging ni producción.

## 1. Archivos

| Archivo | Formato | Duración | Peso | Bitrate |
|---|---|---|---|---|
| `TLV-Business-Experience-V2.mp4` | H.264 High 4.0, 1920 × 1080, 30 fps, yuv420p · AAC 44,1 kHz estéreo | 172,0 s | 42,9 MB | ~2,0 Mbps |
| `TLV-De-la-Propuesta-al-Ingreso.mp4` | ídem, 1920 × 1080 | 76,0 s | 19,5 MB | ~2,1 Mbps |
| `TLV-Captacion-Propietarios-Vertical.mp4` | ídem, 1080 × 1920 | 59,8 s | 16,2 MB | ~2,2 Mbps |
| `whatsapp/TLV-Business-Experience-V2-WhatsApp.mp4` | H.264 High 3.1, 1280 × 720 · AAC 128 kbps | 172,0 s | 15,3 MB | — |
| `whatsapp/TLV-De-la-Propuesta-al-Ingreso-WhatsApp.mp4` | ídem, 1280 × 720 | 76,0 s | 6,8 MB | — |
| `whatsapp/TLV-Captacion-Propietarios-Vertical-WhatsApp.mp4` | ídem, 720 × 1280 | 59,8 s | 5,3 MB | — |

Las miniaturas están en `thumbnails/`. Cada una es el fotograma elegido como portada, que además es el fotograma 0 de su video: es lo que se ve antes de darle play. Los MP4 no entran en Git (ver `.gitignore`); las miniaturas y los documentos sí.

Duraciones pedidas: 120–180 s, 45–60 s y 60–90 s. Las tres están dentro del rango.

## 2. Control técnico (FFmpeg / FFprobe)

| Prueba | Resultado |
|---|---|
| Resolución, FPS, códec y formato de píxel (`ffprobe`) | Los pedidos (tabla anterior) |
| Decodificación completa (`ffmpeg -v error -i … -f null -`) | **0 errores** en los seis archivos: sin fotogramas corruptos |
| `moov` antes de `mdat` | Sí en los seis: empiezan a reproducirse sin descargarse enteros |
| Perfil H.264 | High 4.0 y High 3.1, con yuv420p: compatible con iPhone, Android, WhatsApp y navegadores |
| Sonoridad (`loudnorm`) | −17,1 / −17,1 / −17,2 LUFS integrados; pico real −2,8 a −2,9 dBTP: sin saturación |
| Sincronía | El audio es música sintetizada con acentos en los cortes y en las cifras, generada a partir del mismo guion que la imagen. No hay voz que pueda desfasarse |
| Pesos para WhatsApp | Todos por debajo de 16 MB |

## 3. Control visual

Se revisaron hojas de contacto (un fotograma cada 4 a 8 s), los fotogramas 0, las placas de cifras al final de su conteo y un fotograma de la versión de 720p con mucha interfaz.

- La marca **«DEMO · DATOS FICTICIOS»** se ve en todos los fotogramas de los tres videos, incluidos las placas y el logo.
- Los títulos (112–124 px a 1080p) y los subtítulos (≥ 30 px) se leen. En la versión de 720p también se lee la interfaz de la app, por ejemplo el panel «Para hacer hoy».
- Márgenes: el texto queda a ≥ 70 px del borde en horizontal y a ≥ 70 px en vertical. Arriba deja lugar para la barra de la app del teléfono.
- Contraste: texto claro sobre fondo casi negro; en las grabaciones, la app con sus propios colores. Lo que se señala lleva un marco amarillo y el resto se oscurece.
- **Coherencia de cifras.** Lo que se ve coincide con la base: $ 4.000.000, $ 800.000 por máquina, $ 200.000.000, $ 8.000.000, $ 1.800.000 y $ 12.000.000. Las cifras de las placas finales cuentan hacia arriba durante ~1 s antes de fijarse: un fotograma tomado a mitad de ese conteo muestra un número intermedio (por ejemplo, $ 6.800.000). Es animación, no un dato.
- **Datos personales y secretos.** En pantalla solo hay datos sintéticos: nombres «Demo», teléfonos 601 000 00NN y la cuenta «Equipo Demo». No aparecen contraseñas, claves, códigos del segundo factor, URL del proyecto alojado ni correos reales.

No se pudo reproducir en un teléfono físico. La compatibilidad móvil se deduce del perfil, del formato de píxel y de la posición de `moov`.

## 4. Verificación funcional antes de editar

Cada flujo se ejecutó completo en la app real antes de grabar, y se volvió a ejecutar en limpio para la toma final. Después se comprobó:

**En la base:**

- Prospectos en todas las etapas.
- Propuestas:
  - PRP-00002 (5 máquinas, $ 4.000.000): aceptada.
  - PRP-00003 (2 máquinas, $ 1.800.000): aceptada.
  - PRP-00001: enviada.
- Órdenes:
  - ORD-00001: cobrada completa, 5 ítems de $ 800.000 «por iniciar».
  - ORD-00002: sin cobrar.
- Un cobro de $ 4.000.000 por transferencia.
- Venta VEN-00001 de $ 200.000.000, atribuida a TE LO VENDO YO. Comisión de $ 8.000.000 confirmada y sin cobrar. Oportunidad ganada.

**Al recargar** (Chrome de escritorio, sesión del equipo con segundo factor), cada pantalla mostró lo esperado:

- Servicios: órdenes y por planificar.
- Captación: clientes.
- Propuestas, ventas y panel.
- Reportes: «Ingresos propios», 4.000.000, 8.000.000 y «Meta mensual».
- La orden: «Cobrada», «Lista para planificar», 800.000.
- La venta: 200.000.000, 8.000.000, «Pendiente de cobro».

**Errores en consola: 0.**

**Durante la preparación se probaron también los rechazos.**

- En dos ensayos, el script escribió encima de un valor ya cargado: «55» máquinas y «4.000.0004.000.000» como importe. La app rechazó los dos y no guardó nada. Se corrigió el script, no la app.
- Un teléfono repetido fue rechazado, como corresponde.

No apareció ningún error funcional bloqueante. No se cambió código de la aplicación.

## 5. Edición

Se acortaron esperas y tiempos muertos y se cortaron tramos. Ningún resultado se alteró: cada importe, estado y código que aparece es el que la app guardó en esa toma. Los recuadros amarillos se ubican sobre los elementos reales de la pantalla grabada.

## 6. Narración

Se evaluó una locución sintética con la herramienta del método anterior (Kokoro vía Hyperframes) y se descartó:

- su única voz en español es peninsular;
- había que instalar paquetes y un modelo de ~0,5–0,7 GB con poco disco libre;
- el brief prohíbe clonar voces.

Los videos están pensados para verse **sin audio**: todo el mensaje está en pantalla, como en RFC-005.1. La música es sintetizada y sin licencias de terceros.

## 7. Limitaciones

- **Sin locución.** Si hace falta, conviene una voz humana grabada aparte, sobre `script.md`.
- **La segunda operación (venta y comisión) es independiente de la orden de servicio.** El video lo dice en pantalla y no las liga.
- **La agenda de visitas y producción (RFC-006.2) no existe.** Solo se menciona como próxima etapa; no hay interfaz simulada.
- **La retroexcavadora 2018** usa las fotos de demostración de RFC-005.1. Su publicación no aparece en los videos.
- **La orden del video vertical** (ORD-00002, $ 1.800.000) quedó sin cobrar y se grabó después de los reportes, así que no figura en ellos.
- **Los $ 12.000.000 son un ejemplo:** brutos, potenciales y sujetos a cobro. La placa lo dice.
- **RFC-006.1 no está aceptado.** La suite móvil integral tiene validaciones pendientes. Estos videos muestran funciones implementadas en local; no son una aprobación.

## 8. Entornos

- Sin cambios en producción ni en Staging.
- Sin migraciones remotas.
- Sin _push_, _merge_ ni despliegue.
- No se enviaron mensajes ni se registraron cobros reales.
- No se desactivaron MFA ni RLS: el equipo entró con su segundo factor.
- La base `tlv-demo` y la app local se apagaron al terminar, y se borraron solo los volúmenes de `tlv-demo`.
