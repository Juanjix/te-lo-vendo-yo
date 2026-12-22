# Lista de tomas — RFC-006.1

Cada toma es una grabación de la app real (`pnpm demo … --film`), sobre la base local aislada, con la pantalla de Chrome (sin recrear la interfaz). Escritorio: 1200 × 675 a 1,8×; celular: 390 × 844 a 2,5×. Las marcas son los momentos que el editor resalta.

| Toma | Equipo | Dura | Qué pasa | Marcas |
|---|---|---|---|---|
| `d-aceptar` | Escritorio | 7.0 s | Registrar la aceptación → se crea la orden ORD-00001, sin cobrar | order |
| `d-anotar` | Escritorio | 21.2 s | Anotar un propietario: nombre, teléfono, origen, autorización y «Más datos» (empresa, contacto, ubicación, 5 máquinas, tipos) → Anotar |  |
| `d-cobro` | Escritorio | 11.0 s | Registrar el cobro: el importe ya trae el saldo ($ 4.000.000), forma de pago «Transferencia» → «Cobrada» | balance, paid |
| `d-comision` | Escritorio | 21.1 s | Atribución a TE LO VENDO YO con motivo → comisión con las condiciones vigentes (4%): $ 8.000.000 → confirmar que corresponde cobrarla → «Pendiente de cobro» | commission, to-collect |
| `d-consulta` | Escritorio | 9.3 s | Consultas: la del comprador por la retroexcavadora publicada → abrir una oportunidad | lead, opportunity |
| `d-contacto` | Escritorio | 10.2 s | Registrar una llamada atendida → pasa a «Contactado» | contacted |
| `d-ficha` | Escritorio | 5.9 s | Ficha del prospecto recién creado: etapa, referencia, máquinas y datos comerciales | header, data |
| `d-imprimir` | Escritorio | 10.4 s | Vista para compartir o imprimir: total y aviso «No es una factura ni un contrato» | total, not-invoice |
| `d-interes` | Escritorio | 4.6 s | «Le interesa el servicio» → «Interesado» | interested |
| `d-maquinas` | Escritorio | 8.5 s | Las cinco máquinas, $ 800.000 cada una, «Por iniciar», y el aviso «Lista para planificar» | items, ready |
| `d-negociacion` | Escritorio | 21.7 s | Llamada atendida, pasar a negociación, registrar y aceptar una oferta de $ 200.000.000 | offer |
| `d-panel` | Escritorio | 5.0 s | Panel del equipo con las tareas pendientes | tasks |
| `d-propuesta` | Escritorio | 23.3 s | Preparar una propuesta: la cantidad (5) viene de la ficha, el precio ($ 4.000.000) del catálogo; nombres de las máquinas; alcance; guardar y marcar como enviada | count, price, scope, sent |
| `d-reportes` | Escritorio | 14.7 s | Reportes: comisiones, captación, servicio profesional e ingresos propios | report-commissions, report-acquisition, report-services, report-income |
| `d-seguimiento` | Escritorio | 12.6 s | Programar una visita para mañana a las 09:00 | follow-up |
| `d-tablero` | Escritorio | 5.3 s | Tablero de captación por etapas | board, column |
| `d-venta` | Escritorio | 13.4 s | Confirmar la venta por $ 200.000.000 → «Ganada» → detalle de la venta VEN-00001 | final, sale |
| `m-aceptar` | Celular | 7.6 s | Registrar la aceptación → orden ORD-00002, sin cobrar | order |
| `m-anotar` | Celular | 16.2 s | Anotar a Transportes del Llano Demo (2 máquinas, Villavicencio) |  |
| `m-cartera` | Celular | 7.7 s | Captación en el celular: lista de propietarios → «Anotar un propietario» | list |
| `m-contacto` | Celular | 9.7 s | Registrar una llamada atendida → «Contactado» | contacted |
| `m-embudo` | Celular | 5.0 s | El prospecto en la lista de captación, con su próximo paso | row |
| `m-ficha` | Celular | 3.4 s | Ficha del prospecto | header |
| `m-interes` | Celular | 5.2 s | «Le interesa el servicio» | interested |
| `m-propuesta` | Celular | 19.2 s | Propuesta de 2 máquinas: $ 1.800.000 del catálogo → enviada | count, price, scope, sent |
| `m-seguimiento` | Celular | 12.6 s | Programar una visita para mañana a las 10:00 | follow-up |

En el video se aceleran o se recortan los tiempos muertos (la velocidad de cada escena está en el storyboard); nunca se cambia el resultado de una operación.
