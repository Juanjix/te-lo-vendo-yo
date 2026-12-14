# Addendum de producto 001 — Smart Listing: alta guiada de activos

**Origen:** RFC-002, Product Addendum 001 (2026-12-14) · **Estado:** **aprobado estratégicamente para descubrimiento y desarrollo futuro.** Implementación **no autorizada**; condiciones comerciales y legales **abiertas**.

Este documento amplía la [visión de producto](product-vision.md) de RFC-001. No reescribe los hallazgos de la auditoría.

## 1. Posicionamiento actualizado

TE LO VENDO YO evoluciona hacia una **plataforma curada de intermediación comercial** con tres experiencias conectadas:

```mermaid
flowchart LR
  B[Compradores<br/>marketplace público] -- consultas --> A
  O[Propietarios<br/>portal de alta guiada] -- envíos para revisión --> A
  A[Administración<br/>moderación y gestión comercial] -- publica activos aprobados<br/>y autorizados --> B
```

**La empresa sigue siendo la responsable de la intermediación.** Un propietario **nunca** publica directamente en el marketplace: todo envío pasa por revisión de calidad **y** por autorización comercial, que son decisiones distintas.

## 2. Modalidades de captación

| | A. Servicio comercial gestionado | B. Publicación autogestionada y guiada |
|---|---|---|
| Quién recopila la información | El equipo de TLV | El propietario, guiado paso a paso |
| Fotografía y video | Producción profesional de TLV | El propietario, con instrucciones por toma |
| Preparación de la ficha | TLV | Generada a partir de lo que carga el propietario; revisada por TLV |
| Revisión | Interna | Moderación obligatoria con pedidos de corrección |
| Distribución, compradores y venta | TLV | TLV |
| Condiciones comerciales | Pendientes (D-COM-*) | **Pendientes (D-SL-COM-*)**: no se asume que sea gratuita ni que aplique el cargo de producción audiovisual |

Las dos modalidades terminan en el **mismo** catálogo, con las mismas reglas de publicación y la misma gestión comercial. Cada ficha debe registrar de qué modalidad vino.

## 3. Objetivos

| Objetivo | Por qué |
|---|---|
| Reducir la carga operativa del fundador | Hoy cada ficha depende de un viaje, una sesión de fotos y una redacción manual |
| Bajar el costo de preparar una publicación | Habilita activos de menor valor que hoy no justifican producción profesional |
| Escalar la captación sin perder calidad | La calidad la garantiza la moderación humana, no la autocarga |

## 4. Personas afectadas

| Persona | Cambio |
|---|---|
| **P1/P2 Propietario** (RFC-001) | Puede iniciar solo, desde el celular, en el momento que quiera. Muchos tienen **poca experiencia digital, fotográfica y comercial**: la experiencia debe guiarlos como un asistente, no como un formulario largo. |
| **P5 Administrador** | Pasa de «cargar fichas» a **moderar envíos**: revisar datos y fotos, pedir correcciones puntuales, aprobar, autorizar comercialmente y publicar. |
| Comprador | No percibe la modalidad; ve la misma calidad de ficha. |

## 5. Recorrido propuesto (sujeto a validación de UX)

1. Elegir la categoría del activo.
2. Identificación básica (marca, modelo, año).
3. Especificaciones técnicas según la categoría.
4. Estado y documentación.
5. Preparación para las fotos (qué tener a mano, luz, seguridad).
6. Captura guiada de fotos, toma por toma.
7. Video guiado, opcional.
8. Precio y ubicación.
9. Identificación y contacto del propietario.
10. Vista previa de la ficha.
11. Envío a revisión.
12. Correcciones, si se piden (solo lo señalado).
13. Autorización comercial y publicación (las hace TLV).

Número y orden de pantallas: a validar con prototipos y usuarios. Requisitos detallados en [guided-asset-onboarding-requirements](../design/guided-asset-onboarding-requirements.md).

## 6. Información por categoría

Los esquemas son **configurables por categoría**: no se exige a una camioneta lo que se exige a una excavadora. Cada campo se clasifica como **público** (aparece en la ficha) o **privado** (verificación interna).

| Vehículos | Maquinaria pesada |
|---|---|
| Marca, modelo, versión, año | Marca, modelo, categoría, año |
| Kilometraje | Horas de trabajo |
| Transmisión, combustible | Especificaciones técnicas de la categoría |
| Estado general | Estado operativo |
| Historial de mantenimiento | Historial de mantenimiento |
| Estado de la documentación | Identificación y documentación (privada) |
| Defectos conocidos | Defectos conocidos |
| Accesorios relevantes | Implementos y aditamentos |
| — | Tren de rodaje o llantas (si aplica) |
| — | Sistema hidráulico (si aplica) |
| Placa, VIN: **privados** | Número de serie, placa de identificación: **privados** |

## 7. Métricas de éxito propuestas

**No hay datos todavía.** Se definen para medirlas desde el primer día; no se fijan metas hasta tener 8–12 semanas de registros reales. Todas distinguen **interacciones** de **resultados comerciales**.

| Métrica | Definición | Fuente |
|---|---|---|
| Tasa de finalización del asistente | Envíos a revisión ÷ borradores iniciados | Servidor (estados del envío) |
| Abandono por paso | Borradores cuyo último paso completado es N ÷ borradores que llegaron a N | Servidor (progreso del borrador) |
| Tiempo medio de finalización | Mediana entre creación del borrador y envío | Servidor |
| Tasa de fallo de subida de fotos | Subidas fallidas ÷ intentos, por toma y navegador | Servidor + cliente (solo técnica, sin datos personales) |
| Aprobación en la primera revisión | Envíos aprobados sin pedidos de corrección ÷ envíos revisados | Moderación |
| Ciclos de corrección promedio | Pedidos de corrección por envío aprobado | Moderación |
| Tiempo medio de moderación | Mediana entre envío y decisión | Moderación |
| Adopción de la autogestión | Fichas publicadas por modalidad B ÷ total | Catálogo |
| Costo por ficha aprobada | (Horas de moderación × costo hora + almacenamiento) ÷ fichas aprobadas, por modalidad | Administración (requiere registrar tiempos) |
| Conversión por modalidad | `machine_sold` ÷ fichas publicadas, por modalidad | Administración (evento de servidor) |

Un borrador iniciado o un clic en «Enviar» **no** son resultados comerciales; solo lo son los eventos de servidor definidos en RFC-001 (`customer_signed`, `machine_sold`).

## 8. Decisiones abiertas

Registradas en [stakeholder-questions §0](stakeholder-questions.md#0-registro-de-decisiones) con los códigos D-SL-*. Las más relevantes:

- **D-SL-COM-01** ¿La modalidad B tiene costo para el propietario? ¿Cuál?
- **D-SL-COM-02** ¿La comisión es la misma en ambas modalidades?
- **D-SL-COM-03** ¿Se ofrece pasar de B a A (producción profesional) durante la moderación?
- **D-SL-OPS-01** ¿Quién modera y con qué tiempo de respuesta comprometido?
- **D-SL-OPS-02** ¿Qué categorías se abren primero a la autogestión?
- **D-SL-LEG-01..05** Declaración de titularidad del activo, autorización comercial, derechos sobre las fotos que sube el propietario, retención de borradores abandonados, datos de identificación privados (ver §9).

## 9. Puntos para revisión legal colombiana ⚖️

1. **Titularidad del activo**: ninguna verificación técnica prueba la propiedad legal. ¿Qué declaración y qué documentos se piden, y quién los revisa?
2. **Autorización comercial**: forma del mandato o acuerdo cuando el propietario se da de alta solo (aceptación electrónica, firma).
3. **Derechos sobre fotos y videos** subidos por el propietario: licencia de uso para TLV, personas que aparezcan, placas.
4. **Datos personales** de propietarios en borradores: finalidad, plazos de conservación y supresión de borradores abandonados.
5. **Documentos sensibles** (identificación, tarjeta de propiedad, facturas de importación): base legal, acceso y conservación.
6. **Responsabilidad por la información publicada** generada por el propietario y revisada por TLV.
