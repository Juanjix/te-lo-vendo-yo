# Reglas de negocio

**RFC:** RFC-001 · **Principio rector:** este documento **registra** las condiciones comerciales existentes; no las crea, cierra ni modifica. Toda regla marcada como *pendiente* necesita una decisión escrita de Mariano y, cuando corresponda, la revisión de un abogado colombiano.

> **Reemplazado en parte (21 de diciembre de 2026).** Las condiciones comerciales vigentes están en [commercial-rules.md](../product/commercial-rules.md), definidas por Mariano. BR-01 a BR-04 y BR-07, y la ambigüedad del §2, se conservan como antecedente de V5. Cambios principales: la comisión es 4% del precio real de cierre **solo con comprador de TE LO VENDO YO**, y la publicidad **está incluida** en el servicio. BR-05, BR-06, BR-08, BR-09 y BR-10 siguen igual.

## 1. Condiciones según la documentación V5

| ID | Regla | Fuente | Estado |
|---|---|---|---|
| BR-01 | Comisión por venta de **maquinaria**: **4%**, sujeta a las condiciones contractuales acordadas. | Portada, `/vender-maquinaria/`, `PENDIENTES-COMERCIALES.md` | Vigente · **base de cálculo ambigua (ver §2)** |
| BR-02 | Producción audiovisual: **COP 1.000.000**, independiente de la comisión. | Mismas fuentes | Vigente |
| BR-03 | La producción audiovisual **no se descuenta** de la comisión. | Portada (FAQ), `/vender-maquinaria/` | Vigente |
| BR-04 | La pauta publicitaria **no está incluida** y se acuerda por separado. | Mismas fuentes | Vigente |
| BR-05 | El material audiovisual **queda para el propietario**, independientemente de cuándo se concrete la venta. | Solo `/vender-maquinaria/` | Vigente según V5 · **confirmar** (no aparece en la portada ni en los documentos comerciales) |
| BR-06 | Honorarios de la división **Vehículos**: no definidos; «se informan según cada caso». | `site.config.json → honorarios_vehiculos` vacío | **Pendiente** |
| BR-07 | Pago (momento de cobro de comisión y producción), viáticos, inspecciones, exclusividad y cancelaciones: el sitio muestra respuestas neutrales («se acuerdan por escrito antes de empezar»). | `build.mjs → faqDefs`, `PENDIENTES-COMERCIALES.md` | **Pendientes** |
| BR-08 | La empresa comercializa activos **de terceros**; no es concesionaria ni distribuidora oficial de ninguna marca. | Portada, FAQ | Vigente |
| BR-09 | Los vendedores asociados no tienen esquema de colaboración ni remuneración definidos; no se prometen ingresos. | `/vendedores-asociados/`, informe V5 | **Pendiente** |
| BR-10 | Ningún esquema de importación con terceros (inversores) sin una estructura jurídica previa. | `/importar-maquinaria/`, informe V5 | Vigente como restricción |

## 2. Ambigüedad crítica: la base de la comisión (D5)

Hoy el sitio publica dos redacciones distintas:

| Redacción | Dónde | Implicación |
|---|---|---|
| A. «4% sobre el **precio final de venta**» | Portada, FAQ, calculadora principal, `PENDIENTES-COMERCIALES.md`, `REVISION-LEGAL.md` | La comisión se causa por cualquier venta, sea quien sea el comprador. |
| B. «4% sobre la **venta concretada con un comprador referido por nosotros**, según las condiciones contractuales» | `/vender-maquinaria/`, descripción meta | La comisión se causa solo si el comprador vino por TE LO VENDO YO. |

Las dos lecturas tienen consecuencias muy distintas para el contrato, la exclusividad y el modelo de datos (por ejemplo, registrar **quién refirió al comprador** pasa a ser obligatorio en el caso B).

**Decisión requerida (D-COM-01).** Hasta que se decida, la nueva plataforma:
- modelará la base de comisión como un **atributo configurable del acuerdo comercial** (`commission_base`: `final_sale_price` | `referred_buyer_sale`), sin un valor por defecto en el código;
- registrará siempre el origen del comprador en la negociación, porque sirve para ambas lecturas.

## 3. Reglas de dominio propuestas para la plataforma

Estas reglas **no son condiciones comerciales**: describen cómo el sistema debe comportarse para representar fielmente el negocio. Requieren aprobación junto con el modelo de dominio.

### Activos y publicaciones

| ID | Regla |
|---|---|
| DR-01 | Un **activo** (máquina o vehículo) pertenece a un **propietario** registrado. Ningún dato del propietario es público. |
| DR-02 | Un activo puede tener **una sola publicación activa** a la vez; las anteriores quedan en el historial. |
| DR-03 | Solo se muestran públicamente las publicaciones en estado `published` o `reserved`. Las vendidas pueden mostrarse como «vendida» durante un periodo configurable, sin precio de venta. |
| DR-04 | El **precio publicado** y el **precio real de venta** son campos distintos. El precio real nunca es público. |
| DR-05 | Cada cambio del precio publicado queda en un historial con fecha, autor y motivo. |
| DR-06 | La ubicación pública se limita a municipio y departamento; la dirección exacta es privada. |
| DR-07 | No se publica un activo sin al menos una foto aprobada y sin un acuerdo comercial vigente con el propietario (se puede desactivar mientras no exista el flujo de contratos, decisión D-OPS-02). |

### Oportunidades (*leads*), negociaciones y ventas

| ID | Regla |
|---|---|
| DR-08 | Una publicación admite **múltiples compradores interesados** en paralelo, cada uno con su propia negociación. |
| DR-09 | Un activo admite **una sola venta confirmada**. Al confirmarla, las demás negociaciones abiertas se cierran como `lost` con motivo `asset_sold`. |
| DR-10 | Un *lead* registrado por el navegador nunca se marca como calificado ni convertido de forma automática; esos cambios los hace una persona. |
| DR-11 | Todo *lead* guarda su **origen** (canal, campaña si hubo consentimiento, página, publicación relacionada) y la **constancia de autorización** de datos (versión de política, fecha y hora del servidor). |

### Comisiones y cargos

| ID | Regla |
|---|---|
| DR-12 | Las condiciones del acuerdo (tasa, base, cargo de producción, exclusividad, etc.) se **copian** en el acuerdo al firmarlo. Un cambio posterior en la configuración general no altera acuerdos existentes. |
| DR-13 | La comisión se calcula sobre el **precio real de venta** registrado en la venta, con la tasa y la base del acuerdo vigente en ese momento. |
| DR-14 | La producción audiovisual y otros servicios son **cargos independientes** de la comisión (BR-02/03); se registran como cargos del acuerdo y no restan de la comisión. |
| DR-15 | Los importes monetarios se almacenan como **enteros en pesos colombianos** (COP sin centavos), con la moneda explícita en cada registro. Las tasas se almacenan en **puntos básicos** (4% = 400). La regla de redondeo de la comisión debe aprobarse (D-COM-05); propuesta: redondeo al peso más cercano, mitad hacia arriba. |
| DR-16 | Ninguna comisión pasa a `paid` sin un registro de pago con fecha y referencia. |

### Medición

| ID | Regla |
|---|---|
| DR-17 | Los eventos del navegador (`whatsapp_click`, `contact_intent`) **nunca** representan una conversión comercial. |
| DR-18 | `lead_received` se emite solo cuando el servidor guarda un *lead* (formulario persistido o registro manual de un contacto de WhatsApp). |
| DR-19 | `qualified_lead`, `visit_scheduled`, `customer_signed` y `machine_sold` se derivan de cambios de estado hechos por una persona en la administración. |

## 4. Mapa de eventos a hechos de negocio

| Evento | Emisor | Hecho de negocio que lo origina |
|---|---|---|
| `whatsapp_click` | Navegador, con consentimiento | Clic en un enlace a WhatsApp. No implica mensaje enviado. |
| `contact_intent` | Navegador, con consentimiento | Formulario validado. No implica envío. |
| `lead_received` | Servidor | Se creó un registro de *lead*. |
| `qualified_lead` | Servidor (acción humana) | *Lead* pasa a `qualified`. |
| `visit_scheduled` | Servidor (acción humana) | Se agenda una visita en una negociación. |
| `customer_signed` | Servidor (acción humana) | Un **propietario** firma el acuerdo comercial. *El nombre puede confundirse con un comprador; ver D-MED-01.* |
| `machine_sold` | Servidor (acción humana) | Se confirma una venta. *El nombre excluye vehículos; ver D-MED-01.* |

## 5. Pendientes que bloquean la publicación de condiciones

Ver detalle y preguntas en [stakeholder-questions.md](stakeholder-questions.md): D-COM-01 a D-COM-08.
