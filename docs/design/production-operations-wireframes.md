# Production Operations — wireframes de baja fidelidad (RFC-006.2)

**Estado:** diseño de RFC-006.2A. Usa el sistema de diseño vigente ([design-system.md](design-system.md)) y los patrones de Captación y Servicios: mismas tarjetas, etiquetas de estado, avisos y formularios. **No** es el refinamiento visual de RFC-008. Flujos: [production-workflows.md](../product/production-workflows.md).

Convenciones de los dibujos: `[Botón]`, `(etiqueta de estado)`, `▸` enlace, `☐/☑` ítem de lista de control. Los nombres son ficticios.

## Puntos de quiebre

| Ancho | Patrón |
|---|---|
| 390 px (teléfono) | Una columna. Tableros como **lista por etapa** con encabezados plegables; acciones al pie, fijas; objetivos táctiles de 44 px o más |
| 768 px (tableta) | Dos columnas: lista a la izquierda, detalle a la derecha; el tablero muestra 3 etapas por pantalla con desplazamiento horizontal **dentro** del tablero, nunca de la página |
| 1440 px (computadora) | Tablero completo; detalle con columna lateral de acciones, como la orden de servicio |

## 1. Centro de operaciones — `/admin/produccion`

```text
┌───────────────────────────────────────────────────────────────────────────────┐
│ Producción                                        [Programar visita]          │
│ Responsable [Todos ▾]  Ciudad [Todas ▾]  Prioridad [Todas ▾]                  │
├──────────────── Hoy ──────────────────────────────────────────────────────────┤
│ 09:00  VIS-00012  Bucaramanga · 5 máquinas · Ana    (programada)  ▸ abrir      │
│ 14:00  VIS-00013  Girón · 1 máquina · Ana           (programada)  ▸ abrir      │
│ 2 controles pendientes · 1 en espera                                          │
├──── Por planificar (6) ──┬─ Programadas (5) ─┬─ Edición (3) ─┬─ Control (2) ──┤
│ (alta) Excavadora 20 t   │ Retro 4x4         │ Volqueta      │ Minicargador   │
│ ORD-00001 · cobrada hace │ VIS-00012 · hoy   │ 2 días        │ 1 día          │
│ 3 días · Bucaramanga     │                   │ ☑ 6/6 tomas   │ versión enviada│
│ ...                      │                   │ ☐ video       │                │
├─────────────── Capacidad de la semana ────────────────────────────────────────┤
│ Visitas: 7      Entregadas: 4      Meta: 10 por semana · es un objetivo       │
└───────────────────────────────────────────────────────────────────────────────┘
```

Teléfono: «Hoy» primero; debajo, cada etapa como sección plegable con su número; «Programar visita» fijo al pie.

## 2. Agenda — `/admin/seguimientos` (ampliada)

```text
┌ Agenda ─────────── [Día] [Semana] ─────────── ◂ 12–17 ene ▸ ─────────────────┐
│ Lun 12   09:00 (visita) VIS-00012 · Bucaramanga · 5 máq. · Ana               │
│          11:00 (llamada) Transportes del Llano Demo · Pablo                   │
│ Mar 13   —                                                                   │
│ Mié 14   10:00 (visita) VIS-00014 · Villavicencio · 2 máq. · Ana  ⚠ se superpone│
│ ...                                                                          │
└──────────────────────────────────────────────────────────────────────────────┘
```

Teléfono: la semana es una lista por día; el aviso de superposición es texto, no solo color.

## 3. Detalle de producción — `/admin/produccion/[id]`

```text
┌ PRD-00007 · Excavadora de oruga 20 t                    (edición) (prioridad alta)┐
│ ORD-00001 · Constructora Andina Demo S.A.S. ▸ · Bucaramanga                       │
│ Activo: TLV-0042 ▸   Servicio: sin iniciar (decisión 1)   Publicación: borrador   │
├──────────── Lista de control ───────────────┬──── Acciones ───────────────────────┤
│ Fotos (de la versión abierta)               │ [Pedir control de calidad]          │
│ ☑ Vista general  ☑ Perfil  ☑ Trasera        │ [Poner en espera]                   │
│ ☑ Cabina  ☑ Horómetro  ☐ Tren de rodaje     │ Responsable [Ana ▾]                 │
│ ⚠ Perfil: posiblemente movida (aconseja)    │ Fecha límite [__/__/____] opcional  │
│ Ficha técnica   ☑ completa                  │ ─────────────────────────────────── │
│ Material externo  ▸ Carpeta de originales   │ Historial                           │
│                   [+ Agregar enlace]        │ 12/01 Visita hecha · Ana            │
│ Tareas  ☐ Editar video · Luis · 15/01       │ 13/01 Empezó la edición · Luis      │
│         [+ Agregar tarea]                   │                                     │
└─────────────────────────────────────────────┴─────────────────────────────────────┘
```

Los ítems que se deducen (fotos, ficha) no tienen casilla editable: muestran el dato. Teléfono: estado y acción principal arriba; lista de control; acciones secundarias en un menú «Más».

## 4. Pipeline operativo (vista por etapa)

Es el tablero del §1 a pantalla completa, con contadores, días en la etapa y filtro por responsable. En el teléfono, la lista por etapa con el selector de etapa arriba:

```text
Etapa [Edición (3) ▾]
┌───────────────────────────┐
│ Volqueta doble troque     │
│ ORD-00001 · 2 días · Luis │
│ ☑ 6/6 tomas · ☐ video     │
└───────────────────────────┘
```

## 5. Programar o cerrar una visita

```text
┌ Programar visita ───────────────────────────────┐   ┌ Cerrar VIS-00012 ─────────────────────────┐
│ Fecha [12/01/2027]  Desde [09:00] Hasta [12:00] │   │ Excavadora 20 t   (●) Fotografiada         │
│ Lugar [Bucaramanga, Santander]                  │   │ Retro 4x4         (●) Fotografiada         │
│ Dirección (solo equipo) [_______________]       │   │ Volqueta          ( ) Parcial  ( ) No      │
│ Responsable [Ana ▾]                             │   │ ...                                         │
│ Máquinas  ☑ Excavadora ☑ Retro ☑ Volqueta ...   │   │ Nota [__________________]                   │
│                         [Programar]             │   │ [Marcar hecha]   [No se pudo hacer]         │
└─────────────────────────────────────────────────┘   └────────────────────────────────────────────┘
```

## 6. Control de calidad

```text
┌ Control de calidad · PRD-00007 ──────────────────────────────────────────────┐
│ Versión enviada v2 ▸ ver como la verá el comprador                           │
│ ☐ Las fotos corresponden a esta máquina   ☐ No se ven placas ni personas     │
│ ☐ Horas y año coinciden con la ficha      ☐ El texto no promete la venta     │
│ ☐ No menciona drones ni IA                                                   │
│ [Aprobar producción]  → aprueba también la versión (moderación existente)    │
│ [Volver a edición]  [Volver a fotografiar]  motivo [________________]        │
└──────────────────────────────────────────────────────────────────────────────┘
```

La lista de control es una propuesta (decisiones 30 y 31). El botón de aprobar queda deshabilitado, con el motivo escrito, hasta marcar todo.

## 7. Vinculación con la publicación

```text
┌ Máquina 1 de ORD-00001 · Excavadora de oruga 20 t ───────────────────────────┐
│ Sin activo en el inventario.                                                 │
│ [Crear el activo]  tipo (●) Maquinaria  categoría [Excavadora ▾]             │
│ o vincular uno existente: [buscar TLV-…]                                     │
├──────────────────────────────────────────────────────────────────────────────┤
│ Con activo: TLV-0042 ▸  Versión v2 (aprobada)  Autorización (falta) ▸        │
│ Publicación: (no publicada)  → [Ir a publicar] (pantalla existente)          │
└──────────────────────────────────────────────────────────────────────────────┘
```

## 8. Seguimiento del propietario — `/cuenta/servicios` (RFC-006.2C)

```text
┌ Tus servicios ───────────────────────────┐
│ ORD-00001 · 5 máquinas                   │
│ ┌──────────────────────────────────────┐ │
│ │ Excavadora de oruga 20 t             │ │
│ │ (Publicada) ▸ Ver ficha              │ │
│ │ Servicio: quedan 150 días (19/07)    │ │
│ │ 12 consultas                         │ │
│ └──────────────────────────────────────┘ │
│ ┌──────────────────────────────────────┐ │
│ │ Volqueta doble troque                │ │
│ │ (Visita programada) 14/01            │ │
│ │ Servicio: todavía no empezó          │ │
│ │ Próximo paso: te llamamos para       │ │
│ │ confirmar la visita                  │ │
│ └──────────────────────────────────────┘ │
└──────────────────────────────────────────┘
```

Pensado primero para el teléfono. Sin datos de compradores ni notas internas.

## Accesibilidad

- Cada estado se lee como texto, no solo por color.
- Los tableros son listas semánticas por etapa, recorribles con el teclado.
- Los avisos de error van en `role="alert"` y se enfocan, como en los formularios actuales.
- Revisión con axe y control de desborde horizontal a 390, 768 y 1440 px.
