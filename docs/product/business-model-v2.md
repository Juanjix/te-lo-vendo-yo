# Modelo de negocio v2

**Fuente:** definición de Mariano Vita, recibida por Juanjo el 21 de diciembre de 2026. **Reemplaza** las suposiciones anteriores que la contradigan.
Las cifras y condiciones exactas están en [commercial-rules.md](commercial-rules.md). Lo que falta decidir, en [pending-decisions.md](pending-decisions.md).

## 1. Qué es TE LO VENDO YO

El **departamento comercial externo** de quien tiene una máquina para vender.

> «Vos tenés la máquina. Nosotros nos encargamos de venderla.»

No es solo un marketplace, un portal de clasificados, una productora ni una agencia de publicidad. Usa piezas de todo eso, pero lo que vende es la **gestión de la venta**.

**No garantiza la venta.** Se compromete a gestionarla de forma profesional. Ningún texto público puede prometer otra cosa.

## 2. Dos modalidades

| | A. Autogestión | B. Servicio profesional |
|---|---|---|
| Quién hace el trabajo | El propietario, con la carga guiada | El equipo de TE LO VENDO YO |
| Qué incluye | Publicar y recibir consultas | Fotos, video, ficha, publicación en web y redes, pauta, búsqueda y calificación de compradores, seguimiento, negociación, visitas y acompañamiento hasta el cierre |
| Precio | **Sin definir** | COP 1.000.000 por máquina, con paquetes |
| Comisión | **Sin definir** | 4% del precio real de cierre, si el comprador vino por TE LO VENDO YO |
| En la plataforma | Existe desde RFC-005, cerrada en producción | La venta y la comisión, desde RFC-006. La contratación, en RFC-006.1 |

No se supone que la autogestión sea gratuita, ni se le aplican las condiciones del servicio profesional.

El dron se usa cuando esté autorizado. Coordinar una inspección **no es certificarla**: nada que no se haya hecho se presenta como verificado.

## 3. De qué vive el negocio

Son **dos ingresos independientes**:

1. **El servicio**, cobrado por adelantado. No depende de que la máquina se venda y no se descuenta de la comisión.
2. **La comisión**, cobrada después, solo por ventas a compradores que aportó TE LO VENDO YO.

Un ejemplo, con cifras inventadas: una máquina publicada en COP 300.000.000 se vende en COP 280.000.000 a un comprador atendido por el equipo.

| Concepto | Valor |
|---|---|
| Valor de la máquina vendida | COP 280.000.000 — **es del propietario, no es ingreso** |
| Servicio profesional | COP 1.000.000 |
| Comisión, 4% de 280.000.000 | COP 11.200.000 |
| **Ingreso de TE LO VENDO YO** | **COP 12.200.000** |

Si el propietario la hubiera vendido a un conocido suyo, el ingreso sería solo el servicio: COP 1.000.000. Por eso la plataforma nunca suma el valor de las máquinas con los ingresos propios.

## 4. La prioridad: conseguir propietarios

Sin máquinas no hay compradores que atender. El recorrido que hay que hacer crecer es:

```mermaid
flowchart LR
  A[Prospecto] --> B[Contactado] --> C[Propuesta] --> D[Contrato] --> E[Pago] --> F[Producción] --> G[Publicada] --> H[Compradores] --> I[Venta]
```

RFC-006 cubre de **Publicada** a **Venta**. [RFC-006.1](../rfcs/RFC-006.1-owner-acquisition.md) cubre de **Prospecto** a **Pago**, y deja la orden «lista para planificar». La producción es de RFC-006.2.

## 5. Qué hay que poder medir

| Medida | Hoy |
|---|---|
| Consultas, oportunidades, visitas, ofertas, ventas | Sí, en `/admin/reportes` |
| Valor de las máquinas vendidas, separado de la comisión | Sí |
| Comisión acordada, confirmada y cobrada | Sí |
| Ventas por TE LO VENDO YO y por el propietario, por separado | Sí |
| Prospectos, propuestas y contratos de propietarios | Sí, desde RFC-006.1 (local) |
| Servicio contratado y cobrado | Sí, desde RFC-006.1 (local), aparte de las comisiones |
| Máquinas producidas y publicadas contra la capacidad | No: RFC-006.2 |

**Capacidad objetivo:** 2 máquinas por día, 10 por semana, 40 por mes. Es una **meta**, no un resultado medido, y no puede aparecer como logro en ningún texto.

## 6. Quién usa la plataforma

Hoy, un solo nivel de equipo que ve todo. Cuando entren colaboradores (fotógrafos, editores, asesores), cada uno verá lo suyo: **quien produce no accede a la información financiera**. Los roles se definen en RFC-006.2; mientras no existan, no se le da acceso a `/admin` a un colaborador operativo.
