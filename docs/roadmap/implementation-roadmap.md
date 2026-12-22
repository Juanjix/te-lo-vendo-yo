# Hoja de ruta de implementación

> **Orden vigente: [§0](#0-orden-vigente-desde-el-modelo-de-negocio-v2).** Lo demás se conserva como historia de la planificación.
>
> **Numeración real (diciembre de 2026):** RFC-004 entregó inventario y catálogo. RFC-005 entregó Smart Listing, portal de propietarios y consultas, es decir, lo que abajo figura como «Leads» y «RFC-SL-1». La propuesta vigente para RFC-006 está en [RFC-005 §8](../rfcs/RFC-005-smart-listing-lead-management.md#8-propuesta-para-rfc-006-sin-empezar-requiere-aprobación).

**RFC:** RFC-001 · **Forma de trabajo:** un RFC por incremento; cada uno termina con una demostración en previsualización y **aprobación explícita** antes de empezar el siguiente. Ningún RFC arranca automáticamente.

## 0. Orden vigente desde el modelo de negocio v2

Definido el 21 de diciembre de 2026 a partir del [modelo v2](../product/business-model-v2.md). **Se hace de a uno, y cada uno espera aprobación.**

| RFC | Objetivo | Estado |
|---|---|---|
| **RFC-006** Operación con compradores | Consultas, oportunidades, agenda, ofertas, reservas, ventas, atribución, comisiones y reportes | Implementado en local. [Documento](../rfcs/RFC-006-commercial-operations.md) |
| **RFC-006.1** Captación y contratación | Prospectos, planes y paquetes, propuestas, órdenes, pagos del servicio, 180 días | Implementado en local, sin desplegar. [Documento](../rfcs/RFC-006.1-owner-acquisition.md) |
| **RFC-006.2** Gestión operativa | Producción por máquina, agenda de grabación, responsables, roles sin acceso al dinero, capacidad real contra la meta, presupuesto de pauta | Sin empezar |
| **RFC-006.3** Experiencia comercial | Portada, `/vender` y condiciones públicas según el modelo v2; medición de captación | Sin empezar. Necesita la revisión legal |
| **RFC-007** Preparación para producción | Staging, textos legales, correos, privacidad y retención, teléfonos reales, copias de seguridad, dominio, lanzamiento | Sin empezar |

**Lo que no espera a ningún RFC** y puede avanzar ya: repositorio en privado, proyecto de Staging, contrato y textos con un abogado, y las [decisiones pendientes](../product/pending-decisions.md).

La revisión legal es la dependencia más larga: frena RFC-006.3 y RFC-007.

## 1. Secuencia

```mermaid
flowchart LR
  R1[RFC-001<br/>Descubrimiento<br/>este documento] --> R2[RFC-002<br/>Fundaciones técnicas<br/>y sistema de diseño]
  R2 --> R3[RFC-003<br/>Modelo de datos v1,<br/>autenticación y RLS]
  R3 --> R4[RFC-004<br/>Leads persistidos<br/>y bandeja]
  R3 --> R5[RFC-005<br/>Inventario y<br/>catálogo público]
  R4 --> R6[RFC-006<br/>Ciclo comercial:<br/>acuerdos, negociaciones,<br/>ventas, comisiones]
  R5 --> R6
  R5 --> R7[RFC-007<br/>Multicanal manual<br/>y atribución]
  R6 --> R8[RFC-008<br/>Contenido, legal,<br/>pruebas y lanzamiento]
  R7 --> R8
  T0[[Pista opcional T0<br/>V5 provisional corregido]] -.decisión D-PRD-05.-> R8
```

## 2. Detalle por RFC

| RFC | Objetivo | Entregables | Épicas | Decisiones necesarias | Tamaño relativo |
|---|---|---|---|---|---|
| **RFC-002** Fundaciones | Base técnica segura y verificable | Repositorio privado; Next.js + TS estricto + Tailwind; Vitest y Playwright (3 motores) en CI; port de validadores; prueba técnica de CSP con el adaptador de Netlify; previsualización en Netlify con `noindex`; tokens de diseño y 2 pantallas aprobadas | E0 | D-TEC-01, 02, 03, 05, 07 · D-DIS-01, 02 | M |
| **RFC-003** Datos y acceso | Modelo v1 seguro | Migraciones; RLS con pruebas por rol; vistas públicas; Supabase Auth con TOTP; registro de actividad; datos de prueba marcados | E1 | D-TEC-04 · D-PRD-04 | M |
| **RFC-004** *Leads* | **Primer valor de negocio:** ningún contacto se pierde | Formularios de propietario y comprador persistidos; constancia de consentimiento; antiabuso; bandeja de *leads* y registro manual desde WhatsApp; `lead_received` y `qualified_lead` | E2, E5-1, E5-2 | D-LEG-03 (al menos un criterio provisional) | M |
| **RFC-005** Catálogo | Inventario real, editable desde el celular | Alta de propietarios y activos; subida y aprobación de media con EXIF eliminado; estados de publicación; catálogos y fichas de maquinaria y vehículos; revalidación; SEO de fichas | E3, E4 | D-OPS-02 · D-COM-08 | L |
| **RFC-006** Ciclo comercial | Del interés al cobro | Acuerdos con condiciones copiadas; cargos; negociaciones con visitas y ofertas; venta única por activo; comisión calculada; pagos; panel de pendientes; eventos de servidor restantes | E5 | **D-COM-01**, 03, 05, 06 · D-MED-01 | L |
| **RFC-007** Multicanal | Distribuir sin reescribir y saber qué canal rinde | Copys por canal; enlaces `?src=`; estado y URL externa por canal; recordatorios de retiro; reporte por canal | E6 | — | S |
| **RFC-008** Lanzamiento | Publicar con seguridad | Portada, «Vender», «Cómo trabajamos», «Nosotros», guías, calculadora; textos legales revisados; pruebas en dispositivos reales; producción en Supabase; dominio | E7 | D-LEG-01, 02, 04, 06, 13 · D-OPS-03, 04 · aprobación de Mariano | M |

**Tamaños:** S ≈ 1 semana, M ≈ 2–3 semanas, L ≈ 3–4 semanas para una persona a dedicación parcial alta. Son órdenes de magnitud para planificar, no compromisos; se recalculan al cerrar RFC-002.

**Paralelismo posible:** RFC-004 y RFC-005 pueden avanzar en paralelo una vez cerrado RFC-003. La revisión legal (D-LEG-*) debe empezar **ya**, porque es la dependencia más larga de RFC-008.

## 3. Pista opcional T0 — V5 provisional

Solo si Mariano necesita presencia pública antes del MVP (D-PRD-05). Se trabaja sobre **una copia** de V5, nunca sobre la entrega original.

| Paso | Contenido |
|---|---|
| T0-1 | Correcciones mínimas: cerrar el diálogo de cookies (D1), menú móvil (D2), doble escape (D3), unificar categorías (D4) y redacción de la comisión (D5) según D-COM-01, tarjeta 07 (D6), pie (D8), afirmaciones no confirmadas (D9). |
| T0-2 | Ampliar la política de datos (D7) con revisión legal, o retirar los formularios cuyo tratamiento no cubre (vendedores asociados, academia). |
| T0-3 | Pruebas en Firefox, Safari y celulares reales. |
| T0-4 | Despliegue en URL de prueba de Netlify; verificación de cabeceras con `curl -sI`; informe a Mariano. |
| T0-5 | Dominio solo con su aprobación. |

## 4. Después del MVP

| Iniciativa | Condición |
|---|---|
| Activación de analítica y publicidad con conversiones *offline* desde la base | D-MED-02 y consentimiento |
| Publicación automática en Instagram | App aprobada por Meta, cuenta profesional |
| Publicación automática en TikTok | Auditoría aprobada por TikTok |
| WhatsApp Business Platform | Volumen que lo justifique; número dedicado |
| Comparador sobre inventario real | Inventario con volumen |
| Valoraciones con rangos | Historial de ventas propio suficiente |
| Portal del propietario | Modelo de permisos y demanda |
| Academia, vendedores asociados, importación | Modelo de negocio y revisión legal |

## 5. Actualización — RFC-002 y Addendum 001

- **RFC-002 (fundaciones)** completó lo previsto para el antiguo RFC-002: repositorio local, pila fijada, validadores portados, sistema de diseño, prototipos, CSP con nonce y Netlify preparado. Ver [RFC-002](../rfcs/RFC-002-engineering-design-foundations.md).
- **Smart Listing** se agrega como pista propia, **después** de RFC-003, RFC-005 y RFC-006, con un descubrimiento de UX (RFC-SL-0) que puede adelantarse porque no requiere backend. Ver [propuesta](smart-listing-rfc-proposal.md).
- **Ajuste a RFC-003 y RFC-005:** modelar activos con **revisiones versionadas y una proyección pública**, para que la carga por el equipo (modalidad A) y por el propietario (modalidad B) compartan el mismo camino. Evita una migración posterior.
- **Ajuste a RFC-003:** prever dos tipos de identidad desde el inicio (personal con segundo factor; propietarios sin contraseña), aunque el portal llegue después.

```mermaid
flowchart LR
  R2[RFC-002 ✔] --> R3[RFC-003 Datos + Auth<br/>revisiones versionadas]
  R3 --> R4[RFC-004 Leads]
  R3 --> R5[RFC-005 Catálogo + media]
  R4 --> R6[RFC-006 Ciclo comercial]
  R5 --> R6
  R5 --> R7[RFC-007 Multicanal]
  R6 --> R8[RFC-008 Lanzamiento]
  R7 --> R8
  R2 -.UX sin backend.-> SL0[RFC-SL-0 Descubrimiento]
  SL0 --> SL1[RFC-SL-1 MVP Smart Listing]
  R5 --> SL1
  R6 --> SL1
```
