# Opciones de arquitectura

**RFC:** RFC-001 · **Decisión solicitada:** D-TEC-01

## 1. Requisitos que deciden la arquitectura

| # | Requisito | Origen |
|---|---|---|
| R1 | Persistir *leads* en servidor antes de abrir WhatsApp | Visión de producto, DR-11, DR-18 |
| R2 | Administración privada con autenticación y permisos | RFC-001 §4 |
| R3 | Inventario editable sin recompilar, con varias fotos y videos por activo | Puntos de dolor 3 y 4 |
| R4 | Modelo relacional: propietarios, activos, publicaciones, *leads*, negociaciones, ventas, comisiones, historial | [domain-model](domain-model.md) |
| R5 | SEO para fichas de activos (páginas indexables, datos estructurados) | Canal de búsqueda |
| R6 | Seguridad equivalente o superior a V5 (CSP sin `unsafe-inline`, cabeceras) | Auditoría V5 |
| R7 | Costo operativo bajo al inicio; una sola persona técnica (Juanjo) | Contexto |
| R8 | Despliegue en Netlify (proveedor autorizado) | RFC-001 §5-D |

## 2. Estrategias evaluadas

### Estrategia 1 — Continuar el sitio estático

Agregar a V5 lo que falta sin cambiar de base: Netlify Forms o Netlify Functions para guardar *leads*, un CMS basado en Git (o una planilla) para el inventario y una administración aparte.

- **A favor:** costo inicial mínimo; aprovecha el 100% del código; seguridad ya resuelta.
- **En contra:** R2, R3 y R4 no tienen solución natural. La administración terminaría siendo una segunda aplicación con su propia base de datos, que es la estrategia 3 con más piezas. El contenido vive en cadenas de JS (`paginas.mjs`), difícil de mantener. Cada cambio de inventario sigue requiriendo una nueva compilación.

### Estrategia 2 — Migración progresiva

Mantener V5 como sitio público y agregar por etapas: (a) Supabase + una función serverless para persistir *leads*; (b) una administración nueva (Next.js) que lee y escribe en Supabase; (c) el build de V5 lee el inventario desde Supabase en vez del CSV; (d) con el tiempo, reemplazar páginas de V5 por páginas de la aplicación nueva.

- **A favor:** valor temprano (los *leads* se guardan en semanas); riesgo por etapa bajo.
- **En contra:** **dos sistemas de presentación** (plantillas de V5 y React) conviviendo durante meses; dos pipelines, dos juegos de pruebas, dos implementaciones de consentimiento y CSP; el inventario publicado depende de recompilar V5 cuando cambia la base. Para un equipo de una persona, el costo de mantener ambos supera el ahorro.

### Estrategia 3 — Reconstrucción preservando lógica y contenido

Nueva aplicación en Next.js (App Router) + Supabase, que **porta** de V5 los validadores, las reglas de no inventar, el modelo de eventos, el consentimiento, la disciplina de CSP, las calculadoras y el contenido de guías. V5 queda como referencia y, si Mariano lo decide (D-PRD-05), como sitio provisional.

- **A favor:** un solo sistema; modelo de datos relacional desde el día uno; administración y sitio público comparten tipos, validaciones y componentes; páginas de fichas generadas desde la base e invalidadas al publicar; ecosistema preferido por el equipo.
- **En contra:** más trabajo inicial; hay que **volver a ganar** la seguridad y las pruebas que V5 ya tiene; dependencia de servicios gestionados (Supabase, Netlify).

## 3. Matriz de decisión

Escala 1 (peor) a 5 (mejor). Pesos acordes al contexto: equipo pequeño, producto que debe crecer hacia la operación interna.

| Criterio | Peso | E1 Estático | E2 Progresiva | E3 Reconstrucción |
|---|---|---|---|---|
| Esfuerzo inicial (5 = menor) | 10% | **5** | 3 | 2 |
| Reutilización de V5 | 10% | **5** | 4 | 3 |
| Mantenibilidad | 15% | 2 | 2 | **5** |
| Seguridad (incl. autenticación y autorización de datos) | 15% | 2 | 3 | **4** |
| SEO | 5% | 4 | 4 | **5** |
| Escalabilidad (datos, funcionalidades) | 10% | 1 | 3 | **5** |
| Costo operativo (5 = menor) | 5% | **5** | 3 | 3 |
| Capacidad de administración | 15% | 1 | 4 | **5** |
| Complejidad de despliegue (5 = menor) | 5% | **5** | 2 | 3 |
| Riesgo de migración (5 = menor) | 10% | **4** | 3 | 3 |
| **Total ponderado** | 100% | **2,95** | **3,10** | **3,95** |

**Cómo se calculó:** suma de (puntaje × peso), verificada por script. La seguridad de E1 es 2 porque, aunque el sitio estático es muy seguro, la administración que habría que agregar no tiene un modelo de autorización natural. Los puntajes son juicio del autor: los revisores pueden cambiarlos. El resultado es sensible sobre todo a los pesos de *capacidad de administración* y *mantenibilidad*; con esos dos criterios a la mitad de su peso, E3 sigue primera.

## 4. Recomendación

**Estrategia 3: reconstrucción en Next.js + Supabase, preservando la lógica de negocio y el contenido validado de V5.** La ejecución es incremental y por RFC (ver [implementation-roadmap](../roadmap/implementation-roadmap.md)); el primer entregable útil es el registro de *leads*.

### Por qué no E2, si da valor antes

La ventaja de E2 es tener *leads* persistidos en pocas semanas. E3 puede priorizar exactamente eso (RFC-004 del roadmap) y llegar a un resultado similar sin dejar dos sistemas vivos. Si Mariano necesita presencia pública **antes** de que el MVP esté listo, la opción de menor riesgo es publicar V5 corregido como sitio provisional (D-PRD-05), no construir un puente.

### Concesiones que se aceptan

| Concesión | Mitigación |
|---|---|
| Más esfuerzo inicial | Alcance de MVP acotado; herramientas secundarias diferidas. |
| Volver a ganar seguridad y pruebas | Portar las pruebas de V5 como criterios de aceptación (CSP, sin scripts en línea, consentimiento, validadores). |
| Dependencia de Supabase | Postgres estándar; migraciones versionadas; exportaciones periódicas. |
| Next.js en Netlify depende del adaptador OpenNext | Netlify documenta soporte completo del App Router con su adaptador; fijar versiones y probar en previsualización antes de cada actualización. |
| CSP más difícil con React Server Components | Estrategia de nonces o *hashes* a validar en la prueba técnica de RFC-002; criterio de aceptación: sin `unsafe-inline` en `script-src`. |

### Qué haría cambiar la recomendación

- Si Mariano decide **no** tener administración en los próximos 6 meses → E1 con un formulario persistido es suficiente.
- Si aparece una persona técnica adicional con experiencia en el stack de V5 y no en React → reconsiderar E2.
- Si la prueba técnica de RFC-002 muestra que no se puede sostener una CSP sin `unsafe-inline` con el adaptador de Netlify → evaluar el renderizado estático (`output: 'export'`) para el sitio público y una administración separada.
