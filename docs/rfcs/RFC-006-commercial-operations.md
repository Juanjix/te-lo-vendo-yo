# RFC-006 — Operación comercial: consultas, ventas y comisiones

21 de diciembre de 2026 · Estado: **implementado en local, sin desplegar**. Incluye la alineación con el [modelo de negocio v2](../product/business-model-v2.md).
Resultados de las pruebas: [rfc-006-verification.md](../quality/rfc-006-verification.md). Despliegue: [runbook](../operations/rfc-006-deployment-runbook.md).

## 1. Qué resuelve

Que Mariano pueda abrir el panel a la mañana y saber a quién contestar, qué vence hoy, qué está por cerrarse y qué se vendió. Desde el teléfono o la computadora.

## 2. Qué incluye

| Parte | Ruta | Detalle |
|---|---|---|
| Panel del día | `/admin` | Lo pendiente primero; después, los números del mes |
| Consultas | `/admin/consultas` | Bandeja con búsqueda, filtros y paso a oportunidad |
| Oportunidades | `/admin/oportunidades`, `/nueva`, `/[id]` | Etapas, historial, calificación, ofertas, reserva |
| Agenda | `/admin/seguimientos` | Vencidos, hoy y próximos |
| Ventas | `/admin/ventas`, `/[id]` | Confirmadas, por revisar y anuladas; atribución, correcciones, comisión y pagos |
| Reportes | `/admin/reportes` | Por período y tipo de activo |
| Avisos | `/admin/notificaciones` | Dentro de la plataforma |
| Asesorías | `/admin/asesorias` | Propietarios que piden ayuda para vender |
| Pedido de asesoría | `/vender/asesoria` | Formulario público, cerrado por defecto |

Cómo funciona: [oportunidades](../architecture/commercial-pipeline.md) · [ventas](../architecture/sales-management.md) · [comisiones](../architecture/commission-management.md).

## 3. Decisiones de producto

| Decisión | Por qué |
|---|---|
| Una oportunidad por persona **y** activo | Es como se negocia; dos máquinas son dos conversaciones |
| No hay tarjetas para arrastrar | Una etapa es consecuencia de un hecho. Arrastrar permitiría una «Ganada» sin venta |
| No hay módulo de contactos | Sería empezar un CRM genérico. El teléfono alcanza para reconocer a la persona |
| Las reservas avisan y no vencen solas | Liberar una máquina es una decisión comercial |
| La atribución la decide una persona | Determina una comisión, y puede haber desacuerdo |
| La venta del propietario se registra igual | Sin ella no se sabe cómo terminó cada máquina |
| Los avisos se calculan | No quedan avisos de cosas ya resueltas |
| COP y USD sin convertir | Una conversión exige elegir una tasa, y eso no está decidido |
| Un formulario de asesoría separado de las consultas | Es un propietario, no un comprador |

## 4. Decisiones técnicas

- **Toda escritura pasa por funciones** de la base que exigen al equipo con segundo factor. Las tablas no admiten escritura directa.
- Un solo orden de bloqueo: activo y después oportunidad.
- Claves contra duplicados en contactos, notas, ofertas, ventas, comisiones, pagos, oportunidades manuales y asesorías.
- La pantalla separa «guardando», «guardado, actualizando», «al día» y «sin confirmar» ([consistencia](../architecture/commercial-consistency.md)).
- Dinero en `numeric`, transportado como texto.
- Historiales que solo crecen: actividades, atribuciones, correcciones y pagos.
- `TLV09`: conflicto comercial con un código que la pantalla traduce.
- Cero dependencias nuevas.

## 5. Interruptores

| Función | Variable | Interruptor en la base | Al nacer |
|---|---|---|---|
| Pedidos de asesoría | `TLV_ENABLE_SELLER_REQUESTS` | `seller_requests` | Cerrado |
| Contactos cargados a mano | — | `manual_contacts` | Cerrado |
| Comisiones | — | `commissions` | Cerrado |

Consultas y portal siguen con los suyos de RFC-005.1.

## 6. Migraciones

| Archivo | Qué hace |
|---|---|
| `20261224100000_commercial_pipeline` | Oportunidades, seguimientos, historial, interruptores |
| `20261224100100_offers_reservations_sales` | Ofertas, reservas, ventas y correcciones |
| `20261224100200_commissions` | Comisiones y pagos |
| `20261224100300_seller_requests` | Pedidos de asesoría |
| `20261224100400_notices_reports_privacy` | Avisos, reportes, exportar y anonimizar |
| `20261226100000_business_model_v2_types` | Valores nuevos |
| `20261226100100_business_model_v2` | 4% configurable, atribución, venta del propietario, calificación |
| `20261227100000_operation_keys` | Una operación, un registro: claves para repetir sin duplicar ([consistencia](../architecture/commercial-consistency.md)) |

Las ocho están **sin aplicar** en cualquier entorno remoto.

## 7. Fuera de alcance

Contabilidad, facturación electrónica, cobros, liquidación automática, avalúos, campañas, WhatsApp automático, publicación en redes, correos, bancos y aplicaciones nativas. La contratación del servicio profesional es [RFC-006.1](RFC-006.1-owner-acquisition-proposal.md).

## 8. Limitaciones

- Un solo nivel de equipo: quien entra al panel ve todo, también el dinero.
- Una persona puede atribuir la venta y confirmar su comisión sin otra aprobación.
- Sin correos: hay que entrar al panel para ver lo nuevo.
- La evidencia de atribución vale lo que valgan los registros del equipo. Un contacto que no se anotó no aparece.
- Las visitas se agendan, pero no se sincronizan con ningún calendario.
- No hay exportación de reportes.
