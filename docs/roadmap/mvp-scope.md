# Alcance del MVP y backlog priorizado

**RFC:** RFC-001 · **Objetivo del MVP:** que **cada oportunidad comercial quede registrada y avance por estados**, con un catálogo real de maquinaria y vehículos y una administración usable desde el celular.

## 1. Definición de terminado del MVP

El MVP está listo para lanzarse cuando:
1. Un propietario puede dejar sus datos y **queda un *lead* en la base** antes de abrir WhatsApp.
2. Un comprador puede consultar por una ficha y **queda un *lead* vinculado a esa publicación**.
3. Mariano puede, desde el celular, ver *leads* nuevos, cambiar su estado y registrar a mano un contacto llegado por WhatsApp.
4. Mariano puede crear un activo con varias fotos, publicarlo, reservarlo y marcarlo vendido sin intervención técnica.
5. Una venta confirmada calcula la comisión según el acuerdo y queda registrada con sus pagos.
6. Los eventos `lead_received`, `qualified_lead`, `visit_scheduled`, `customer_signed` y `machine_sold` salen del servidor.
7. Las pruebas E2E pasan en Chromium, Firefox y WebKit; la CSP no usa `unsafe-inline` en `script-src`.
8. La política de datos ampliada fue revisada por un abogado (D-LEG-02, D-LEG-03).

## 2. Backlog priorizado

**Prioridad:** P0 imprescindible para lanzar · P1 debería estar en el lanzamiento · P2 después del lanzamiento.
**Dependencias:** códigos de decisión en [stakeholder-questions](../discovery/stakeholder-questions.md) y de ítems de este backlog.

### Épica E0 — Fundaciones

| ID | Historia | Prioridad | Criterios de aceptación | Depende de |
|---|---|---|---|---|
| E0-1 | Como equipo, quiero un repositorio privado con Next.js, TypeScript estricto, Tailwind, Vitest y Playwright | P0 | `pnpm build`, `pnpm test`, `pnpm e2e` pasan en CI; `strict: true`; versiones fijadas; Node 22 | D-TEC-01, D-TEC-05 |
| E0-2 | Como equipo, quiero portar `validadores.js` a TypeScript con Zod | P0 | Los 65 casos de `unit_validadores.mjs` traducidos y en verde | E0-1 |
| E0-3 | Como equipo, quiero CSP y cabeceras equivalentes a V5 | P0 | `script-src` sin `unsafe-inline`; cabeceras de V5 presentes; prueba automática que lee las cabeceras del despliegue de previsualización | E0-1, D-TEC-02 |
| E0-4 | Como equipo, quiero previsualizaciones por PR en Netlify con `noindex` | P0 | Cada PR genera URL de Netlify; `robots` bloqueante y `noindex`; sin dominio | D-TEC-02, D-TEC-03 |
| E0-5 | Como equipo, quiero las reglas de salida de V5 como pruebas de CI | P1 | Sin scripts ni estilos en línea, enlaces internos válidos, `rel=noopener` en `_blank` | E0-1 |
| E0-6 | Como Mariano, quiero aprobar los tokens y dos pantallas clave de la dirección elegida | P0 | Tokens documentados; ficha y «Vender» aprobadas por escrito | D-DIS-01 |

### Épica E1 — Datos, autenticación y permisos

| ID | Historia | Prioridad | Criterios de aceptación | Depende de |
|---|---|---|---|---|
| E1-1 | Como equipo, quiero migraciones del modelo de dominio v1 | P0 | Tablas de [domain-model](../architecture/domain-model.md) para activos, publicaciones, media, contactos, *leads*, consentimiento, propietarios, acuerdos, negociaciones, ventas, comisiones, pagos, actividad | E0-1, D-TEC-04 |
| E1-2 | Como equipo, quiero RLS en todas las tablas con pruebas por rol | P0 | Prueba que falla si una tabla no tiene RLS; pruebas `anon`, `staff`, `admin` | E1-1, D-PRD-04 |
| E1-3 | Como administrador, quiero iniciar sesión con segundo factor | P0 | Sin registro público; TOTP obligatorio para `admin`; cierre de sesión; expiración | E1-1 |
| E1-4 | Como equipo, quiero un registro de actividad inalterable | P1 | *Triggers* en entidades comerciales; ningún rol puede actualizar ni borrar `activity_log` | E1-1 |
| E1-5 | Como equipo, quiero vistas públicas con lista blanca de columnas | P0 | Prueba que falla si aparece una columna no permitida | E1-1 |

### Épica E2 — Captación de *leads*

| ID | Historia | Prioridad | Criterios de aceptación | Depende de |
|---|---|---|---|---|
| E2-1 | Como propietario, quiero dejar mis datos para vender y que no se pierdan | P0 | Al enviar: *lead* `seller` creado, `consent_record` con versión de política y hora del servidor, evento `lead_received`; luego confirmación y enlace a WhatsApp con referencia | E1-1, E0-2, D-LEG-03 |
| E2-2 | Como comprador, quiero consultar por una ficha | P0 | *Lead* `buyer_listing` vinculado a la publicación; origen `src` registrado | E2-1, E3-3 |
| E2-3 | Como comprador, quiero pedir que me busquen un activo | P1 | *Lead* `buyer_search` con tipo, marca, ubicación y presupuesto validados | E2-1 |
| E2-4 | Como equipo, quiero proteger los formularios contra abuso | P0 | *Honeypot*; límite por IP y por teléfono; longitud máxima; prueba de rechazo | E2-1 |
| E2-5 | Como visitante sin JavaScript, quiero poder enviar el formulario | P1 | El `POST` nativo funciona; la CSP `form-action 'self'` lo permite | E2-1 |
| E2-6 | Como visitante, quiero elegir si acepto cookies de medición | P1 | Módulo de V5 portado; casos de consentimiento de `run_tests.py` en verde | E0-3 |

### Épica E3 — Catálogo público

| ID | Historia | Prioridad | Criterios de aceptación | Depende de |
|---|---|---|---|---|
| E3-1 | Como comprador, quiero ver el catálogo de maquinaria con filtros | P0 | Filtros de V5 (tipo, marca, modelo, departamento, disponibilidad, precio, año, horas); estado vacío honesto | E1-5 |
| E3-2 | Como comprador, quiero ver el catálogo de vehículos con filtros | P0 | Tipo, marca, año, km, transmisión, combustible, ciudad, precio | E1-5 |
| E3-3 | Como comprador, quiero una ficha con galería y datos completos | P0 | Galería con varias fotos y video; datos clave visibles sin scroll en móvil; botón de contacto fijo; estado reservado o vendido con su acción | E3-1, E4-3 |
| E3-4 | Como negocio, quiero que las fichas se indexen bien | P1 | Título y descripción únicos; datos estructurados; `og:image` = portada del activo; `sitemap` con `lastmod` real | E3-3 |
| E3-5 | Como negocio, quiero que la ficha se actualice al publicar | P0 | Revalidación bajo demanda al cambiar estado, precio o media; visible en menos de 1 minuto | E3-3, E4-2 |

### Épica E4 — Inventario en administración

| ID | Historia | Prioridad | Criterios de aceptación | Depende de |
|---|---|---|---|---|
| E4-1 | Como administrador, quiero registrar propietarios y activos | P0 | Formularios con validaciones portadas; datos privados separados | E1-3 |
| E4-2 | Como administrador, quiero publicar, pausar, reservar, marcar vendida o retirar | P0 | Solo transiciones válidas; historial de precio; registro de actividad | E4-1 |
| E4-3 | Como administrador, quiero subir fotos y video desde el celular | P0 | Subida a bucket privado; EXIF eliminado; aprobación copia a bucket público; orden y portada | E4-1 |
| E4-4 | Como administrador, quiero importar el inventario que esté en CSV con el formato de V5 | P2 | Importación con las mismas validaciones y reporte de errores por fila | E4-1 |

### Épica E5 — Ciclo comercial

| ID | Historia | Prioridad | Criterios de aceptación | Depende de |
|---|---|---|---|---|
| E5-1 | Como administrador, quiero una bandeja de *leads* con estados y próximo seguimiento | P0 | Filtros por tipo y estado; cambio de estado emite `qualified_lead` cuando corresponde | E2-1 |
| E5-2 | Como administrador, quiero registrar un contacto que llegó directo por WhatsApp | P0 | Alta en menos de 1 minuto; consentimiento con canal `manual_whatsapp` | E5-1, D-LEG-03 |
| E5-3 | Como administrador, quiero convertir un *lead* en propietario o en negociación | P0 | Conversión conserva el vínculo con el *lead* | E5-1, E4-1 |
| E5-4 | Como administrador, quiero registrar acuerdos y cargos | P1 | Condiciones copiadas al firmar; `customer_signed` al firmar; cargo de producción independiente | E4-1, D-COM-01 |
| E5-5 | Como administrador, quiero seguir negociaciones con visitas y ofertas | P1 | Varias por publicación; `visit_scheduled` | E5-3 |
| E5-6 | Como administrador, quiero confirmar una venta y calcular la comisión | P1 | Una venta cerrada por activo; demás negociaciones cerradas con `asset_sold`; comisión según tasa, base y redondeo del acuerdo; `machine_sold` | E5-4, E5-5, D-COM-01, D-COM-05 |
| E5-7 | Como administrador, quiero registrar pagos de comisiones y cargos | P1 | Estados de comisión; `paid` solo con pago registrado | E5-6 |
| E5-8 | Como administrador, quiero un panel con lo pendiente de hoy | P1 | *Leads* nuevos, seguimientos vencidos, publicaciones sin canal, comisiones por cobrar | E5-1 |

### Épica E6 — Multicanal manual

| ID | Historia | Prioridad | Criterios de aceptación | Depende de |
|---|---|---|---|---|
| E6-1 | Como administrador, quiero copys por canal a partir de la ficha | P1 | Plantillas por canal editables; límites de caracteres | E4-2 |
| E6-2 | Como administrador, quiero un enlace por canal y registrar la URL externa | P1 | `?src=` por canal; estado por canal; recordatorio de retiro al reservar o vender | E4-2 |
| E6-3 | Como administrador, quiero descargar la media lista para cada red | P2 | Paquete descargable de fotos y video | E4-3 |
| E6-4 | Como administrador, quiero ver *leads* y ventas por canal | P1 | Reporte simple por `source_channel` | E5-6 |

### Épica E7 — Contenido y lanzamiento

| ID | Historia | Prioridad | Criterios de aceptación | Depende de |
|---|---|---|---|---|
| E7-1 | Portada, «Vender», «Cómo trabajamos», «Nosotros» | P0 | Contenido aprobado por Mariano; afirmaciones confirmadas (D-OPS-03) | E0-6 |
| E7-2 | Guías de inspección y negociación migradas | P1 | Contenido de V5; checklist con progreso e impresión | E0-6 |
| E7-3 | Calculadora del propietario | P1 | Mismos resultados que V5; solo con condiciones aprobadas | D-COM-01, D-COM-02 |
| E7-4 | Política de privacidad, términos y cookies | P0 | Textos revisados por abogado | D-LEG-02, D-LEG-13 |
| E7-5 | Pruebas en navegadores y dispositivos reales | P0 | Chromium, Firefox, WebKit en CI + un iPhone y un Android reales | Todo lo anterior |
| E7-6 | Conexión del dominio | P0 | Solo con aprobación escrita de Mariano | E7-4, E7-5 |

## 3. Fuera del MVP (no objetivos)

- Carrito, pago en línea o cobro de vehículos o máquinas en la plataforma.
- Publicación automática en Instagram, TikTok o Facebook Marketplace.
- Integración con la API de WhatsApp Business.
- Valoraciones automáticas o rangos de precio.
- Academia, vendedores asociados, importación y calculadoras para revendedores.
- Portal para propietarios o compradores con cuenta propia.
- Testimonios, contadores de ventas o logos de clientes sin respaldo verificable.
- Proveedores de analítica o publicidad activos (se puede activar después con el módulo de consentimiento).
- Multimoneda, multiidioma, multipaís.
- Aplicación móvil nativa.
