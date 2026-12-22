# Verificación del dataset de demostración V1

22 de diciembre de 2026. Base: un stack de Supabase local aislado (proyecto `tlv-verify`, puertos 553xx), separado de la base local de desarrollo. App: el build de producción del código actual (sin cambios en `src/` ni `app/` desde ese build) con `next start` en el puerto 3510, `TLV_INDEXING=disallow` y los interruptores de portal, consultas y asesorías prendidos. Ningún entorno remoto se tocó.

## Corridas de la carga

| Corrida | Qué hizo | Operaciones nuevas | Resultado |
| --- | --- | --- | --- |
| `--only assets` | 19 activos nuevos y 3 vendidos, fotos, revisión, autorización y publicación (m01 ya existía) | 126 | Sin errores |
| Completa | Captación, servicio, compradores, oportunidades, seguimientos y ventas | 195 | Sin errores |
| Completa, 2.ª | Cerró los dos servicios de las máquinas vendidas y creó el seguimiento con su texto corregido | 3 | Mostró un error (abajo) |
| Completa, 3.ª | Nada | 0 | Idempotente |

**Error encontrado y corregido.** En la primera corrida, `ensureOrder` devolvía los ítems de la orden leídos antes de vincular las máquinas, así que la venta no encontraba su ítem y el servicio de h01 y h02 quedaba abierto hasta una segunda corrida. Ahora los vuelve a leer después de vincularlas (commit `c41254b`). En esta base la corrección se aplicó con la 2.ª corrida. **No se repitió una carga desde una base vacía** con la corrección: es la prueba que falta para afirmar que una sola corrida deja todo completo.

El seguimiento «Mandar la ubicación del minicargador» se canceló con `cancel_follow_up` antes de la 2.ª corrida, porque el texto cambió a «cargador».

## `verify-showcase.mjs`

Salida de la última comprobación (código 0):

```text
Destino: base local.
✓ 20 publicaciones demo visibles para un visitante — 20
✓ 10 de maquinaria y 10 de vehículos — {"machinery":10,"vehicle":10}
✓ cada activo del dataset está publicado
✓ cada publicación tiene de 3 a 5 fotos públicas — 5,5,3,4,5,3,4,3,3,5,4,5,5,4,5,5,3,3,5,4
✓ el manifiesto de medios cubre las 20 publicaciones con 3 a 5 fotos — 83 fotos
✓ ninguno de los 20 activos publicados está vendido — {"available":19,"reserved":1}
✓ las ventas usan activos adicionales que no se ven en el catálogo — h01:sold,h02:sold,h03:sold
✓ 20 prospectos (12 propietarios y 8 más) — 20
✓ etapas variadas del embudo de captación — {"contracted":5,"contacted":6,"interested":2,"new":3,"proposal_sent":2,"lost":2}
✓ 8 propuestas — {"accepted":5,"sent":2,"rejected":1}
✓ 5 órdenes de servicio — {"partial":1,"paid":4}
✓ el precio de cada orden es el del catálogo de la base — 1→1000000 · 5→4000000 · 2→1800000 · 3→2500000 · 3→2500000
✓ ningún vehículo lleva el precio del servicio de maquinaria — 12 máquinas vinculadas
✓ solo arrancan máquinas de órdenes cobradas completas — {"active":10,"waiting":2,"ended":2}
✓ 30 consultas — {"new":13,"contacted":15,"archived":2}
✓ 15 compradores — 15
✓ 6 negociaciones (una con reserva) — {"negotiating":5,"reserved":1,"contacted":4,"new":3,"lost":2,"won":3}
✓ 15 seguimientos pendientes — 15
✓ 3 ventas cerradas — {"tlv":1,"owner":1,"pending":1}
✓ comisión solo en la venta atribuida a TE LO VENDO YO, con la tasa de commission_terms — 400 pb · 10000000
✓ ningún correo o teléfono fuera de los rangos sintéticos
✓ la app de demo no se deja indexar
Todo en orden.
```

## Limpieza

`cleanup-showcase.mjs` **solo en simulación** (sin `--yes`): 97 pasos, ninguno ejecutado. Retiraría las 20 publicaciones, terminaría la reserva, cerraría 13 oportunidades, cancelaría 15 seguimientos y archivaría las 15 consultas sin oportunidad. No se ejecutó de verdad para conservar la base cargada para la revisión y las capturas.

## Fotos

- 83 fotos preparadas por `fetch-media.mjs`. Las 52 ya verificadas no se volvieron a descargar ni procesar.
- Se leyeron las 83 con `sharp`: **ninguna** tiene EXIF, XMP ni IPTC.
- Las 31 nuevas se revisaron a ojo con una cuadrícula. Se desenfocaron operadores, placas, personas al fondo, logos de empresas y la etiqueta comercial de un concesionario, y se recortó un aviso de precio. El detalle de cada una está en `media-manifest.json` y en [media-sources.md](media-sources.md).

## Capturas

Doce en [screenshots/](screenshots/), una por pantalla a 390, 768, 1440 o 1920 px. Seis públicas (inicio, catálogos, detalles) y seis del equipo con segundo factor (inventario, captación, servicios, oportunidades, seguimientos, ventas).

## Lo que esta verificación no cubre

- Una carga desde una base vacía con la corrección de `c41254b`.
- La limpieza ejecutada de verdad.
- Staging: no existe todavía.
- Las suites del proyecto (typecheck, lint, pruebas, build) se reportan aparte, en el informe de la fase.
