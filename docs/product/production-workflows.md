# Production Operations — flujos operativos (RFC-006.2)

**Estado:** diseño de RFC-006.2A, sin implementar. Arquitectura: [production-operations.md](../architecture/production-operations.md). Pantallas: [wireframes](../design/production-operations-wireframes.md). Decisiones: [production-pending-decisions.md](production-pending-decisions.md).

Las reglas del [modelo v2](business-model-v2.md) y de [commercial-rules.md](commercial-rules.md) siguen igual. Este documento no agrega condiciones comerciales: donde algo no está decidido, lo dice.

## 1. Del servicio contratado al seguimiento comercial

| # | Paso | Quién | Qué hace la plataforma | Qué existe hoy |
|---|---|---|---|---|
| 1 | Servicio contratado | Equipo | Propuesta aceptada → orden y una fila por máquina | ✅ RFC-006.1 |
| 2 | Pago confirmado | Equipo | Registra el cobro a mano; deduce «cobrada completa» | ✅ RFC-006.1 |
| 3 | Lista para planificar | Sistema | La máquina aparece en «Por planificar» | ✅ aviso en RFC-006.1 · 🆕 tablero en 006.2B |
| 4 | Visita programada | Equipo | Visita con fecha, lugar, responsable y una o varias máquinas | 🆕 006.2B |
| 5 | Producción audiovisual | Responsable en terreno | Marca la visita hecha y el resultado por máquina; carga fotos desde el celular | 🆕 006.2B (la carga de fotos ya existe) |
| 6 | Preparación de contenido | Equipo | Edición, ficha técnica, texto; enlaces al material externo | 🆕 006.2B (ficha y fotos ya existen) |
| 7 | Control de calidad | Otra persona o la misma (decisión P-30) | Lista de control + aprobación de la versión con la moderación existente | 🆕 006.2B sobre ✅ RFC-004 |
| 8 | Publicación activa | Equipo | Autorización comercial + publicar, como siempre | ✅ RFC-004 |
| 9 | Distribución | Equipo | Texto por canal y registro manual de cada publicación externa | 🆕 006.2C |
| 10 | Seguimiento comercial | Equipo | Consultas, oportunidades, ofertas, venta, comisión | ✅ RFC-006 |

```mermaid
sequenceDiagram
  actor E as Equipo
  participant S as Servicio (006.1)
  participant P as Producción (006.2)
  participant I as Inventario y publicación (004/005)
  participant C as Comercial (006)
  E->>S: registra el cobro completo
  S-->>P: máquina «Por planificar» (deducido)
  E->>P: programa visita (varias máquinas)
  E->>P: visita hecha · resultado por máquina
  E->>I: crea o vincula el activo · carga fotos y datos
  E->>P: pide control de calidad (versión enviada)
  E->>I: aprueba la versión (moderación)
  E->>P: aprueba la producción → entregada
  E->>I: autorización comercial · publica
  E->>P: registra publicaciones externas (006.2C)
  C-->>E: consultas y oportunidades de esa ficha
```

## 2. Centro de operaciones

Una pantalla, `/admin/produccion`, con las mismas reglas visuales que Captación y Servicios.

| Bloque | Qué muestra | Orden |
|---|---|---|
| **Hoy** | Visitas del día por responsable; producciones en espera; controles pendientes | Hora de la visita |
| **Por planificar** | Máquinas de órdenes cobradas sin visita | Prioridad alta primero, después la fecha del cobro más antigua |
| **En curso** | Tablero por etapa en la computadora, lista por etapa en el teléfono | Días en la etapa, de más a menos |
| **En espera** | Motivo, desde cuándo, quién la puso | Antigüedad |
| **Capacidad de la semana** | Visitas programadas y producciones entregadas contra la **meta** (10 por semana), con la aclaración «es una meta, no un resultado» | — |

Filtros en la URL: responsable, etapa, ciudad, prioridad, orden.

## 3. Agenda

- Una sola agenda del equipo (`/admin/seguimientos`, ampliada): seguimientos comerciales **y** visitas de producción, distinguidos por una etiqueta.
- Vistas «Día» y «Semana». En el teléfono, la semana es una lista por día.
- Cada visita muestra lugar (ciudad), máquinas incluidas y responsable. La dirección exacta solo al abrir la visita.
- **Reprogramar** pide motivo; la visita conserva su código y el historial cuenta cuántas veces se movió.
- **Conflictos:** si el responsable ya tiene una visita que se superpone, la pantalla avisa y deja seguir (la decisión de capacidad es de una persona, P-39).

## 4. Responsables y roles

**Lo más simple que funciona:** el responsable es una persona de `staff_members`. No hay empresas, equipos ni sedes.

| Etapa | Ahora (006.2B) | Cuando Mariano defina roles (P-32) |
|---|---|---|
| Acceso | El nivel único de hoy: segundo factor y ve todo | Rol «producción»: ve producción, agenda y fichas; **no** ve dinero, compradores ni comisiones |
| Responsable | Cualquier persona del equipo | Igual |
| Colaborador externo | **No entra** al panel (regla vigente del modelo v2) | Entra con el rol «producción» |

## 5. Prioridades

- `normal` o `high`, a mano, con motivo si es alta.
- Sin reglas automáticas en 006.2B. Si la decisión 1 fija que los 180 días empiezan con el pago, la pantalla mostrará los **días de servicio consumidos** antes de publicar, para priorizar por eso; el orden lo sigue eligiendo una persona.

## 6. Incidencias y excepciones

| Situación | Qué se hace | Efecto |
|---|---|---|
| El propietario no está, la máquina no está, llueve, no hay acceso | Visita «no realizada» con motivo | Las máquinas vuelven a «Por planificar»; queda en el historial |
| Algo frena la producción sin visita de por medio (faltan documentos, equipo roto) | «Poner en espera» con motivo | La producción conserva su etapa; «Reanudar» vuelve al mismo punto |
| Se fotografió solo una parte | Resultado «parcial» en esa máquina | Vuelve a «Por planificar» para otra visita, con lo ya cargado |
| El control encuentra un problema | «Rechazar» con motivo: a edición o a volver a fotografiar | Historial con quién y por qué |
| La máquina se vende antes de publicarse | Se cierra el servicio con la venta (006.1) | La producción se cancela en la misma operación |
| Se cancela la orden | Solo antes de que empiece una máquina (006.1) | Sus producciones se cancelan |

## 7. Seguimiento del propietario (RFC-006.2C)

Requiere: el portal abierto (dos llaves), una cuenta del propietario y que el equipo la vincule con su ficha de captación (decisión P-37).

`/cuenta/servicios` muestra por orden y por máquina:

| Dato | Ejemplo |
|---|---|
| Servicio | ORD-00001 · 5 máquinas · contratado y cobrado (si P-37 lo aprueba) |
| Etapa | Por programar → Visita programada (14/01) → En preparación → En revisión → Publicada |
| Vigencia | Empezó el 20/01 · vence el 19/07 · quedan 150 días. «Todavía no empezó» si no tiene inicio |
| Publicación | Enlace a la ficha |
| Interés | «12 consultas» (solo la cantidad) |
| Próximo paso | «Te vamos a llamar para coordinar la visita» |

**Nunca ve:** nombres, teléfonos ni mensajes de compradores; notas internas; motivos de reprogramación; evidencia de atribución; comisión estimada. Ofertas y nombres de responsables, según P-37.

## 8. Distribución (RFC-006.2C)

1. Con la ficha publicada, el equipo elige un canal.
2. La plataforma arma un texto base con los datos públicos de la ficha y el enlace.
3. Una persona lo publica afuera, a mano.
4. Registra canal, enlace, fecha y responsable. Puede marcarla «retirada».

Canales iniciales (P-41): Facebook Marketplace, página de Facebook, Instagram, TikTok, estado de WhatsApp, otro marketplace, otro. **Sin** publicación automática, *scraping* ni APIs.

## 9. Indicadores

| Indicador | Definición exacta | Fuente |
|---|---|---|
| Pendientes de planificar | Máquinas de órdenes activas y cobradas completas, no cerradas, sin producción o en `planning` | `production_board` |
| Visitas programadas | Visitas `scheduled` con inicio en el período | `production_visits` |
| Producciones completadas | Producciones que llegaron a `delivered` en el período (por evento, no por estado actual) | `production_events` |
| Producciones atrasadas | En curso con `due_on` vencido, **o** con una visita vencida sin resultado. Sin `due_on` no se marca atraso: el plazo es la decisión P-38 | `production_jobs`, `production_visits` |
| Tiempo de cobro a publicación | Mediana y promedio de días entre el cobro que completó la orden y la **primera** publicación del activo vinculado | `service_payments`, `listings.first_published_at` |
| Máquinas publicadas por período | Primeras publicaciones de activos vinculados a una máquina contratada | `listings`, `service_order_items` |
| Cumplimiento de la meta | Producciones completadas del mes ÷ `service_settings.monthly_machine_target` | Siempre con el texto «Meta: 40 por mes. Es un objetivo, no un resultado» |
| En espera | Cantidad y antigüedad, por motivo | `production_jobs` |
| Reprogramaciones | Visitas movidas en el período ÷ visitas | `production_events` |

La meta y la cifra real se muestran en columnas distintas y nunca se suman. Las máquinas **contratadas** (RFC-006.1) y las **producidas** (006.2) son dos cifras distintas.
