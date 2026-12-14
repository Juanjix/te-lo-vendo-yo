# RFC-002 — Fundaciones de ingeniería y diseño

| Campo | Valor |
|---|---|
| Proyecto | TE LO VENDO YO (TLV) |
| Estado | **Técnicamente completo — pendiente de revisión humana** (diseño y estrategia de CSP) |
| Fecha | 2026-12-14 |
| Antecesor | [RFC-001](RFC-001-discovery-product-foundations.md), aprobado con enmiendas |
| Anexo | Product Addendum 001 — Smart Listing |
| Autorización | Solo trabajo local. Sin despliegues, cuentas, repositorios remotos ni dominio. |
| Siguiente paso | Revisión. **RFC-003 no comienza sin aprobación explícita.** |

## 1. Resumen

Se creó una aplicación Next.js local, reproducible y con versiones verificadas y fijadas. Los validadores de V5 se portaron con trazabilidad completa a sus 65 casos y una comparación diferencial sin diferencias. Hay un sistema de diseño con contraste AA verificado por pruebas, un Design Lab, tres prototipos navegables (portada, ficha de activo, vender), una CSP estricta con nonce elegida tras comparar tres alternativas y una configuración de Netlify preparada sin desplegar. Todas las puertas de calidad pasan; la cobertura E2E está verificada **solo en Chromium**.

## 2. Enmiendas a RFC-001

Registradas en [stakeholder-questions §0](../discovery/stakeholder-questions.md#0-registro-de-decisiones): aprobadas D-TEC-01, D-TEC-05 (solo Git local), D-TEC-07; aprobadas como hipótesis pendientes del fundador D-PRD-01, D-PRD-02 y D-DIS-01; D-SL-00 (Smart Listing) aprobada estratégicamente. Las decisiones abiertas se reclasificaron por la fase que bloquean: no frenan trabajo local reversible, sí cualquier regla comercial publicada o implementada.

## 3. Documentación

| Documento | Contenido |
|---|---|
| [engineering-foundations](../architecture/engineering-foundations.md) | Estructura, fronteras, principios, entorno, variables |
| [dependency-decisions](../architecture/dependency-decisions.md) | Versiones elegidas y descartadas, con evidencia |
| [csp-technical-spike](../architecture/csp-technical-spike.md) | Nonce vs. SRI vs. *hashes*, restricciones, decisión |
| [design-system](../design/design-system.md) | Tokens, contraste, tipografía, componentes |
| [visual-direction-approved-for-prototyping](../design/visual-direction-approved-for-prototyping.md) | Cómo se combinan A y B |
| [prototype-review](../design/prototype-review.md) | URL, capturas, principios de contacto, preguntas para revisar |
| [validation-migration-matrix](../quality/validation-migration-matrix.md) | 65 casos V5 → pruebas nuevas |
| [rfc-002-verification](../quality/rfc-002-verification.md) | Resultados exactos, accesibilidad, rendimiento |
| [netlify-readiness](../deployment/netlify-readiness.md) | Configuración, contextos, protección, Vercel |
| [smart-listing-product-addendum](../discovery/smart-listing-product-addendum.md) | Visión y métricas de Smart Listing |
| [smart-listing-architecture-implications](../architecture/smart-listing-architecture-implications.md) | Modelo versionado, media, seguridad, impacto en RFC-002 |
| [guided-asset-onboarding-requirements](../design/guided-asset-onboarding-requirements.md) | Requisitos de UX del asistente |
| [smart-listing-rfc-proposal](../roadmap/smart-listing-rfc-proposal.md) | RFC dedicado propuesto |

## 4. Criterios de aceptación

| Criterio | Estado |
|---|---|
| La aplicación corre en local | ✅ |
| Versiones verificadas y fijadas | ✅ |
| Build de producción | ✅ |
| Verificación de tipos | ✅ |
| Lint | ✅ |
| Validadores V5 migrados y probados | ✅ 65/65 + 230.000 comparaciones diferenciales |
| Trazabilidad a los 65 casos | ✅ |
| Sistema de diseño implementado y documentado | ✅ |
| Design Lab accesible en local | ✅ `/design-lab` |
| Tres prototipos | ✅ |
| Capturas móvil y escritorio | ✅ 390, 768 y 1440 px |
| Navegadores E2E disponibles probados | ✅ Chromium (escritorio y móvil). Firefox y WebKit **no disponibles** (descarga bloqueada) |
| Hallazgos de accesibilidad documentados | ✅ |
| Spike de CSP completo | ✅ |
| Hosting preparado sin desplegar | ✅ |
| Decisiones de negocio abiertas explícitas | ✅ |
| Sin cambios externos no autorizados | ✅ |

**Completitud técnica ≠ aprobación de diseño.** La dirección visual sigue siendo provisional hasta que los revisores inspeccionen los prototipos.

## 5. Decisiones solicitadas

1. Aprobar la CSP con nonce y render dinámico como estrategia de producción.
2. Revisar los prototipos y la dirección visual (preguntas en *prototype-review*).
3. Aceptar ESLint 10 con el riesgo de complementos sin soporte declarado, o volver a 9.
4. Autorizar (o no) una previsualización protegida en Netlify para verificar cabeceras (D-TEC-02, D-TEC-03).
5. Aprobar el ajuste de roadmap: modelo versionado desde RFC-003 por Smart Listing.

## 6. Alcance recomendado para RFC-003

**Modelo de datos v1, autenticación y RLS**, solo en local o en un proyecto de desarrollo si se autoriza: migraciones del modelo con **revisiones versionadas y proyección pública**; RLS con pruebas por rol; vistas públicas con lista blanca de columnas; Supabase Auth para personal con segundo factor (propietarios sin contraseña, diseñado pero sin portal); registro de actividad inmutable; datos de prueba marcados; Storage privado y público configurado sin media real. Requiere D-TEC-03, D-TEC-04 y D-PRD-04.
