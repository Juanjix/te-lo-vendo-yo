# Datos de la demostración — RFC-006.1

Todo es ficticio y vive solo en una base Supabase **local y aislada** (proyecto `tlv-demo`, puertos 553xx). Nada se cargó en Staging ni en producción.

## Cómo se cargaron

| Qué | Cómo |
|---|---|
| Cuentas del equipo y de la propietaria | `supabase/demo/accounts.sql` (las de RFC-005.1, con el interruptor de captación abierto) |
| Camioneta publicada | `pnpm demo prepare`: el recorrido real de la propietaria y del equipo |
| Siete propietarios de fondo | Acto `portfolio`: las mismas funciones de la base que usan las pantallas, con la sesión del equipo y su segundo factor |
| Retroexcavadora publicada y consulta del comprador | Acto `listing`: formulario de la propietaria, revisión, autorización y publicación del equipo, y el formulario público de consulta |
| Todo lo que se ve en los videos | Actos `acquire`, `commission` y `field`, grabados mientras se hacían en la app |

## Teléfonos

Todos son fijos de la serie **601 000 00NN**. Un número local colombiano nunca empieza con 0, así que ninguno puede pertenecer a una persona. Los enlaces de llamada y WhatsApp aparecen en pantalla, pero nunca se tocaron. No se envió ningún mensaje.

## Ejemplo principal: Constructora Andina Demo S.A.S.

| Dato | Valor |
|---|---|
| Tipo | Empresa, contacto «Laura Demo» |
| Teléfono | 601 000 0010 |
| Cómo llegó | Empresa constructora |
| Ubicación | Bucaramanga, Santander |
| Máquinas | 5: excavadora de oruga 20 t, retroexcavadora 4x4, volqueta doble troque, minicargador, vibrocompactador |
| Propuesta | PRP-00002, paquete de 5 máquinas del catálogo: **$ 4.000.000 COP**, 180 días por máquina |
| Orden | ORD-00001, cobrada completa por transferencia: $ 4.000.000; **$ 800.000 por máquina**; las cinco «Por iniciar» y la orden «Lista para planificar» |

## Segunda operación (no ligada a la orden)

| Dato | Valor |
|---|---|
| Máquina publicada | «Demo · Retroexcavadora Case 580N 4x4 2018», precio pedido $ 215.000.000. Usa las fotos de demostración de RFC-005.1. La publicación no aparece en los videos |
| Comprador | «Comprador Demo», 601 000 0099, consulta CON-00001 |
| Oferta y venta | $ 200.000.000, venta VEN-00001 |
| Atribución | TE LO VENDO YO, decidida por una persona con su motivo |
| Comisión | 4% de las condiciones vigentes en la base: **$ 8.000.000 COP**, confirmada, **pendiente de cobro** |

Los $ 200.000.000 son el precio de la máquina del propietario: no son ingreso de TE LO VENDO YO, y ni la app ni los videos los suman como tal.

## Video vertical: Transportes del Llano Demo

Teléfono 601 000 0020, llegó por Facebook Marketplace, Villavicencio (Meta), 2 máquinas. Propuesta PRP-00003 de **$ 1.800.000** (paquete de 2), aceptada: orden ORD-00002, **sin cobrar**. Se grabó después de los reportes, así que no aparece en ellos.

## Cartera de fondo

| Propietario | Canal | Máquinas | Etapa |
|---|---|---|---|
| Agregados del Río Demo S.A.S. | Recomendación | 3 | Interesado |
| Transportes Sabana Demo | Facebook Marketplace | 2 | Contactado |
| Jorge Demo Pardo | TikTok | 1 | Por contactar |
| Inversiones Altiplano Demo | Instagram | 4 | Por contactar. No tiene propuesta: no hay precio confirmado para 4 máquinas |
| Martha Demo Rincón | WhatsApp | 1 | Contactado, con un seguimiento para hoy |
| Obras Civiles Demo Ltda. | Contacto directo | 2 | Propuesta enviada (PRP-00001, $ 1.800.000) |
| Equipos Demo del Caribe | Recomendación | 2 | Perdido: prefiere vender por su cuenta |

## Cifras del cierre

| Concepto | Importe | Estado |
|---|---|---|
| Servicio profesional | $ 4.000.000 | Cobrado (registro manual) |
| Comisión comercial | $ 8.000.000 | Confirmada, por cobrar |
| Ingresos brutos potenciales | $ 12.000.000 | Sujeto a que ambos se cobren. No es ganancia neta ni un resultado real |

## Rehacerlo

Seguí [docs/operations/demo-guide.md](../../../docs/operations/demo-guide.md), sección «RFC-006.1».
