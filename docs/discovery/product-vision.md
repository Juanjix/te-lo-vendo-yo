# Visión de producto

**RFC:** RFC-001 · **Estado:** propuesta para aprobación

## 1. Qué es TE LO VENDO YO

Un **intermediario comercial** que vende maquinaria pesada, equipos de construcción, carros y camionetas **de terceros** en Colombia. No compra inventario: toma el encargo del propietario, produce material audiovisual, lo distribuye en redes y en el sitio, filtra compradores, negocia y acompaña el cierre. Cobra una comisión sobre la venta y un cargo por producción audiovisual.

La plataforma no es una tienda en línea: no hay carrito, pago en línea ni venta automática. **Su trabajo es generar, registrar y hacer avanzar oportunidades comerciales.**

## 2. Objetivos del negocio

| # | Objetivo | Indicador | Fuente del dato |
|---|---|---|---|
| O1 | Captar propietarios con activos para vender | Acuerdos comerciales firmados por mes (`customer_signed`) | Administración |
| O2 | Tener inventario publicado real y actualizado | Publicaciones activas; días desde la última actualización | Administración |
| O3 | Generar compradores interesados por publicación | *Leads* de compra recibidos por publicación (`lead_received`) | Servidor |
| O4 | Convertir interés en ventas | Ventas confirmadas (`machine_sold`) y tasa *lead* → venta | Administración |
| O5 | Cobrar lo acordado | Comisiones y cargos cobrados vs. causados | Administración |
| O6 | Saber qué canal funciona | *Leads* y ventas por canal de origen | Servidor + administración |
| O7 | Construir una marca de confianza | Contenido propio publicado; recurrencia de propietarios | Cualitativo al inicio |

**Ninguno de estos indicadores se puede medir hoy**, porque V5 no registra nada después del clic.

## 3. Posicionamiento

> **Para** propietarios de maquinaria pesada y vehículos en Colombia que necesitan vender un activo de alto valor sin perder tiempo con curiosos,
> **TE LO VENDO YO** es un servicio de venta acompañada
> **que** presenta el activo con producción audiovisual profesional, lo lleva a compradores reales en los canales donde están y negocia defendiendo su valor,
> **a diferencia de** publicar por cuenta propia en clasificados o redes,
> **porque** el fundador y su equipo se involucran personalmente en cada operación y muestran el proceso con transparencia.

Para el comprador, la promesa es más simple: **información verificada y una persona que responde.**

## 4. Personas

| Persona | Quién es | Qué necesita | Qué teme | Canal habitual |
|---|---|---|---|---|
| **P1. Propietario de maquinaria** | Contratista, constructora pequeña o minera con una o varias máquinas paradas o para renovar. 35–60 años, decide rápido si confía. | Vender a buen precio sin dedicar tiempo; saber cuánto le queda neto. | Que le cobren y no vendan; perder el control del precio; exponer su máquina o su ubicación. | WhatsApp, Facebook, recomendación |
| **P2. Propietario de vehículo** | Persona natural con una camioneta o carro de gama media o alta. | Vender sin atender a decenas de curiosos ni recibir visitas inseguras. | Estafas, pruebas de manejo riesgosas, papeles. | Instagram, Facebook Marketplace, WhatsApp |
| **P3. Comprador de maquinaria** | Contratista o empresa que necesita una máquina para una obra con fecha. | Encontrar un equipo disponible, en buen estado y con papeles, cerca. | Fallas ocultas, horómetros alterados, papeles incompletos. | Búsqueda, Facebook, grupos de WhatsApp, recomendación |
| **P4. Comprador de vehículo** | Persona natural o pequeña empresa. | Ver fotos reales, precio, kilometraje y papeles; agendar una visita. | Estafas, vehículos con problemas legales. | Marketplace, Instagram, TikTok |
| **P5. Administrador** | Mariano y, eventualmente, 1–2 colaboradores. | Ver en un lugar qué entró, qué hay que responder, en qué etapa está cada operación y cuánto se va a cobrar. | Perder contactos en el chat, olvidar seguimientos, no saber qué canal rinde. | Celular, en movimiento |
| *P6. Aspirante a vendedor asociado* | Persona interesada en vender para TLV. | Saber cómo funciona y cuánto ganaría. | — | *Diferida: no hay modelo definido (BR-09).* |

## 5. Propuesta de valor central

| Para | Valor |
|---|---|
| Propietario | **Producción audiovisual + distribución + filtrado + negociación**, con condiciones claras por escrito y un cálculo transparente de lo que recibe. |
| Comprador | **Fichas completas y honestas** (fotos y video reales, horas o kilometraje, estado, papeles) y **una persona que responde** y coordina la visita. |
| Administrador | **Un registro único** de activos, propietarios, interesados, negociaciones, ventas y comisiones, con el origen de cada oportunidad. |

## 6. Ciclo comercial

```mermaid
flowchart LR
  A[Captación del propietario] --> B[Valoración y acuerdo]
  B --> C[Producción audiovisual]
  C --> D[Publicación multicanal]
  D --> E[Interesados]
  E --> F[Filtrado y calificación]
  F --> G[Visita / inspección]
  G --> H[Negociación]
  H --> I{¿Acuerdo?}
  I -- Sí --> J[Cierre y venta confirmada]
  I -- No --> E
  J --> K[Cobro de comisión y cargos]
  K --> L[Archivo, referencia y reutilización de contenido]
```

## 7. Metas de conversión

| Etapa | Conversión | Medible en |
|---|---|---|
| Visita → interacción con WhatsApp o formulario | `whatsapp_click`, `contact_intent` | Navegador, con consentimiento (solo como señal) |
| Formulario → *lead* registrado | `lead_received` | Servidor (**nuevo**) |
| *Lead* → *lead* calificado | `qualified_lead` | Administración (**nuevo**) |
| *Lead* de propietario → acuerdo firmado | `customer_signed` | Administración (**nuevo**) |
| *Lead* de comprador → visita | `visit_scheduled` | Administración (**nuevo**) |
| Negociación → venta | `machine_sold` | Administración (**nuevo**) |

No se proponen metas numéricas: no hay datos de referencia. Se fijarán tras 8–12 semanas de registro real.

## 8. Puntos de dolor operativos

1. **Todo entra por WhatsApp** y se pierde en el historial del chat; no hay estados ni recordatorios.
2. **No se sabe qué canal trae compradores reales**: el origen se escribe como texto en el mensaje y solo si hubo consentimiento.
3. **Publicar un activo requiere editar un CSV y recompilar**; una persona no técnica no puede hacerlo desde el celular.
4. **Una sola foto por activo** en el modelo actual, cuando el diferencial es justamente el contenido audiovisual.
5. **La misma ficha se reescribe a mano** para Instagram, TikTok, Marketplace y WhatsApp.
6. **Las condiciones comerciales viven en textos sueltos** y ya divergen entre páginas (D5).
7. **No hay registro de comisiones** ni de qué se cobró.

## 9. ¿V5 prioriza la operación comercial central?

**No del todo.** Es honesta y está bien construida, pero su jerarquía de contenido está orientada a captar tráfico con herramientas más que a cerrar las dos transacciones del negocio.

| Observación | Evidencia |
|---|---|
| La portada abre con **10 tarjetas de igual peso**; solo 4 llevan a vender o comprar (01, 02, 03, 09). En móvil son unas 3 pantallas de tarjetas antes de la propuesta de valor. | Captura a 390 px |
| 5 de las 10 tarjetas apuntan a perfiles que **no son clientes** (aspirantes a vendedor, academia, importación) y varias usan mensajes de oportunidad de negocio («$16 millones en comisiones», «sin tener maquinaria propia»). | Tarjetas 05, 06, 07, 08, 10 |
| El **catálogo de vehículos** no tiene página propia ni fichas, aunque vehículos es una de las tres líneas. | Sección `#vehiculos` en la portada |
| El flujo del propietario se reparte en **cuatro puntos de entrada** con campos distintos. | Portada, `/vender-maquinaria/` y los dos valoradores |
| No hay presentación del **fundador** ni del equipo (se oculta sin material), cuando la participación personal es un diferencial declarado. | Sección `#equipo` |
| La navegación móvil desaparece (D2). | Auditoría |

**Conclusión:** la nueva plataforma debe reordenar la jerarquía alrededor de **dos caminos claros (vender / comprar)**, un **catálogo real por tipo de activo** y una **administración** que convierta cada contacto en un registro con estado.

## 10. Oportunidades futuras (fuera del MVP)

| Oportunidad | Condición previa |
|---|---|
| Valoración con rangos de referencia | Base propia de ventas confirmadas (precio real, horas, año) con volumen suficiente. |
| Publicación automática en Instagram y TikTok | Aprobación de apps, cuentas profesionales y auditoría de TikTok (ver [multicanal](../architecture/proposed-architecture.md#6-estrategia-multicanal)). |
| Integración con WhatsApp Business Platform | Número dedicado, verificación del negocio y costos por conversación. |
| Portal del propietario (estado de su venta, estadísticas) | Modelo de permisos maduro y acuerdo con propietarios. |
| Alertas para compradores («avisame cuando haya una excavadora 20 t») | Consentimiento específico y Ley 2300 (D-LEG-06). |
| Academia y vendedores asociados | Modelo de negocio y revisión legal (D-LEG-11). |
| Contenido de importación | Estructura jurídica (D-LEG-12). |
| Inspecciones como servicio con informe descargable | Definición comercial (D-COM-09). |

## 11. Actualización — Addendum 001 (Smart Listing)

Desde RFC-002, la visión incorpora una tercera experiencia: un **portal para que los propietarios preparen y envíen sus propias fichas**, guiados paso a paso y siempre sujetos a moderación y autorización comercial de TLV. El producto pasa a ser una plataforma curada de intermediación con tres experiencias: marketplace público, portal del propietario y administración.

Esto **no cambia** la prioridad del MVP (captación de propietarios, *leads* persistidos, catálogo y administración), pero sí orienta el modelo de datos hacia un esquema **versionado** que sirva a las dos modalidades (gestionada y autogestionada). Detalle: [smart-listing-product-addendum](smart-listing-product-addendum.md).
