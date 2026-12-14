# RFC-001 — Descubrimiento y fundamentos de producto

| Campo | Valor |
|---|---|
| Proyecto | TE LO VENDO YO (TLV) · telovendoyo.com · Colombia · COP |
| Fundador | Mariano Vita |
| Estado | **Aprobado con enmiendas** (2026-12-14) — ver el [registro de decisiones](../discovery/stakeholder-questions.md#0-registro-de-decisiones) |
| Fecha | 2026-12-14 |
| Insumo | Entrega V5 (`TE-LO-VENDO-YO-ENTREGA-JUANJO-V5`, generada el 2026-12-09) |
| Siguiente paso | [RFC-002](RFC-002-engineering-design-foundations.md), autorizado solo en local. |

> **Enmiendas de la revisión.** Se aprobaron D-TEC-01, D-TEC-05 (solo Git local), D-TEC-07 y, como hipótesis pendientes de confirmación del fundador, D-PRD-01, D-PRD-02 y D-DIS-01. Las decisiones abiertas se reclasificaron según la fase que realmente bloquean: las incertidumbres comerciales, operativas y legales no bloquean el trabajo local reversible, pero sí la publicación o implementación de reglas comerciales que dependan de ellas. El §6 de este documento conserva la lista original; el registro vigente está en `stakeholder-questions.md §0`.

## 1. Resumen

V5 es un sitio estático bien construido y honesto: su build es reproducible, las **234 pruebas pasan en Chromium** (verificado de forma independiente), la CSP es estricta y no inventa inventario ni testimonios. Pero **no registra ninguna oportunidad comercial**: todo termina en un enlace a WhatsApp, sin base de datos ni administración. Además, la portada prioriza diez herramientas por sobre los dos flujos que generan ingresos, no hay menú en móvil y la comisión aparece con dos redacciones distintas.

Este RFC recomienda **reconstruir la plataforma en Next.js + Supabase sobre Netlify, conservando la lógica y el contenido validados de V5**, con un MVP centrado en tres cosas: *leads* persistidos, catálogo real de maquinaria y vehículos, y una administración que lleve cada operación desde el primer contacto hasta el cobro de la comisión.

## 2. Alcance de este RFC

**Incluye:** auditoría de V5, verificación de build y pruebas, descubrimiento de producto, arquitectura de información, opciones y recomendación de arquitectura, modelo de dominio conceptual, direcciones de diseño, estrategia multicanal, riesgos de seguridad y privacidad, MVP y hoja de ruta.

**No incluye (y no se hizo):** implementación de la aplicación nueva, instalación de frameworks, recursos de base de datos, migraciones, despliegues, cambios de DNS, acceso a cuentas de terceros, envío de mensajes, modificaciones a la entrega V5, *pushes* a repositorios.

## 3. Documentación

| Documento | Propósito |
|---|---|
| [quality/baseline-verification.md](../quality/baseline-verification.md) | Comandos, resultados y límites de la verificación |
| [discovery/existing-system-audit.md](../discovery/existing-system-audit.md) | Arquitectura, rutas, inventario, formularios, SEO, seguridad, accesibilidad, analítica y defectos de V5 |
| [discovery/product-vision.md](../discovery/product-vision.md) | Objetivos, posicionamiento, personas, propuesta de valor, ciclo comercial, diagnóstico de prioridades |
| [discovery/user-journeys.md](../discovery/user-journeys.md) | Recorridos de propietario, comprador y administrador |
| [discovery/business-rules.md](../discovery/business-rules.md) | Condiciones vigentes, ambigüedades y reglas de dominio |
| [discovery/stakeholder-questions.md](../discovery/stakeholder-questions.md) | Decisiones abiertas con prioridad y supuesto de trabajo |
| [architecture/architecture-options.md](../architecture/architecture-options.md) | Tres estrategias y matriz de decisión |
| [architecture/proposed-architecture.md](../architecture/proposed-architecture.md) | Arquitectura, pila, renderizado, entornos y estrategia multicanal |
| [architecture/domain-model.md](../architecture/domain-model.md) | Entidades, relaciones y ciclos de estado |
| [architecture/security-and-privacy.md](../architecture/security-and-privacy.md) | Riesgos, RLS, medición, secretos y puntos legales |
| [design/visual-audit.md](../design/visual-audit.md) | Identidad V5: qué conservar y qué cambiar |
| [design/information-architecture.md](../design/information-architecture.md) | Mapa del sitio y correspondencia de rutas V5 → propuesta |
| [design/design-directions.md](../design/design-directions.md) | Tres direcciones y recomendación |
| [roadmap/mvp-scope.md](../roadmap/mvp-scope.md) | Definición del MVP, backlog con criterios de aceptación y no objetivos |
| [roadmap/implementation-roadmap.md](../roadmap/implementation-roadmap.md) | RFC-002 a RFC-008 y pista opcional V5 provisional |

## 4. Hallazgos principales

1. **Verificación:** 65 unitarias + 99 E2E de la landing + 70 E2E del portal = **234/234 en Chromium**. El paquete de producción es reproducible desde el código fuente. Firefox, WebKit y dispositivos reales siguen sin probar.
2. **Brecha de producto:** el sitio genera clics, no registros. No se puede medir ninguno de los objetivos de negocio.
3. **Defectos nuevos** no detectados por las pruebas: sin menú en móvil, diálogo de cookies sin cerrar en todas las páginas del portal, doble escape en fichas, categorías inconsistentes, contraste insuficiente.
4. **Riesgo comercial:** la base del 4% es ambigua y está publicada con dos redacciones (D-COM-01).
5. **Riesgo legal:** la política de datos no cubre todos los formularios; afirmaciones publicitarias sin confirmar (drones, gafas, IA); datos personales del responsable publicados.
6. **Activos de V5 para conservar:** validadores, reglas de no inventar datos, modelo de eventos navegador/servidor, consentimiento, CSP, guías y calculadora del propietario.

## 5. Recomendaciones

| Tema | Recomendación | Documento |
|---|---|---|
| Arquitectura | Estrategia 3: reconstrucción con Next.js App Router + Supabase en Netlify, porte de la lógica de V5 | [architecture-options](../architecture/architecture-options.md) |
| MVP | *Leads* persistidos + catálogo de maquinaria y vehículos + administración del ciclo comercial | [mvp-scope](../roadmap/mvp-scope.md) |
| Diseño | Dirección A, «Ficha técnica editorial», con el bloque del fundador de la dirección B | [design-directions](../design/design-directions.md) |
| Multicanal | Manual asistido: copys por canal, enlaces con origen, seguimiento de URL externas | [proposed-architecture §6](../architecture/proposed-architecture.md#6-estrategia-multicanal) |
| Legal | Iniciar ya la revisión con un abogado colombiano: es la dependencia más larga | [stakeholder-questions §6](../discovery/stakeholder-questions.md#6-legales-requieren-abogado-colombiano) |

## 6. Decisiones que requieren aprobación

Las bloqueantes (🔴) para comenzar RFC-002:

| ID | Decisión |
|---|---|
| D-TEC-01 | Aprobar la estrategia 3 |
| D-TEC-02 | Autorizar un sitio de previsualización en Netlify (sin dominio, `noindex`) |
| D-TEC-03 | Titularidad de las cuentas (Netlify, Supabase, GitHub, dominio) |
| D-TEC-05 | Repositorio privado; V5 fuera de repositorios públicos |
| D-PRD-01 | Prioridad: captar propietarios antes que compradores |
| D-PRD-02 | Diferir academia, vendedores asociados, importación y calculadoras secundarias |
| D-PRD-04 | Quiénes usarán la administración |
| D-COM-01 | Base de la comisión del 4% |
| D-OPS-03 | Exactitud de las afirmaciones de la sección Diferencial |

Lista completa en [stakeholder-questions](../discovery/stakeholder-questions.md).

## 7. Supuestos explícitos

- El dominio nunca se publicó; no hay equidad SEO que preservar.
- El volumen inicial será de decenas de activos, no miles.
- La administración la usarán entre 1 y 3 personas internas.
- Netlify sigue siendo el proveedor de despliegue; no se autoriza cambiarlo.
- Las versiones de dependencias citadas son las observadas en npm el 2026-12-14 y se fijarán tras la prueba técnica de RFC-002.

## 8. Alcance recomendado para RFC-002

**«Fundaciones técnicas y sistema de diseño»:** repositorio privado, Next.js con TypeScript estricto, Tailwind, Vitest y Playwright en tres motores con CI; port de los validadores con sus 65 casos; prueba técnica de CSP sin `unsafe-inline` con el adaptador de Netlify; previsualización en Netlify con `noindex`; tokens de la dirección elegida y dos pantallas aprobadas (ficha de activo y «Vender»). Sin base de datos, sin dominio y sin datos reales.

## 9. Criterios de aceptación de RFC-001

| Criterio | Estado |
|---|---|
| V5 auditada | ✔ |
| Funcionalidad y limitaciones documentadas | ✔ |
| Verificación distingue pruebas ejecutadas de reportadas | ✔ |
| Modelo comercial preservado con exactitud | ✔ (sin cambios; ambigüedades registradas) |
| MVP realista definido | ✔ |
| Arquitectura recomendada y justificada | ✔ |
| Modelo de dominio cubre el ciclo comercial | ✔ |
| Riesgos de seguridad y privacidad identificados | ✔ |
| Tres direcciones de diseño | ✔ |
| Incertidumbres comerciales y legales documentadas | ✔ |
| Hoja de ruta con RFC incrementales | ✔ |
| Sin cambios no autorizados de infraestructura o producción | ✔ |
