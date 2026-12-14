# Auditoría del sistema existente — V5

**RFC:** RFC-001 · **Alcance:** todo el contenido del ZIP `TE-LO-VENDO-YO-ENTREGA-JUANJO-V5` (80 archivos, 1,5 MB) · **Etiquetas:** ver [baseline-verification](../quality/baseline-verification.md#convenciones)

## 1. Resumen

V5 es un sitio estático cuidadoso: compila de forma reproducible, valida todo lo que publica, aplica una CSP estricta y evita inventar inventario, testimonios o cifras. Su debilidad es de producto, no de ingeniería: **no captura ni registra ninguna oportunidad comercial**, prioriza diez herramientas por sobre los dos flujos que generan ingresos (vender y comprar) y no tiene dónde gestionar el ciclo comercial.

**Lo que conviene conservar:** validadores, reglas de no inventar datos, modelo de eventos que separa navegador y servidor, gestión de consentimiento, disciplina de CSP, contenido de las guías y la lógica de las calculadoras.

**Lo que no escala:** CSV como base de datos, WhatsApp como único canal de entrada, contenido incrustado en plantillas JS y ausencia de backend.

## 2. Arquitectura actual

```mermaid
flowchart LR
  subgraph Fuente["2-CODIGO-FUENTE"]
    CFG[inputs/site.config.json]
    CSV1[inputs/inventario.csv]
    CSV2[inputs/vehiculos.csv]
    CONT[inputs/contenido.json]
    MED[inputs/media/]
    TPL[src/*.template.html]
    PAG[scripts/paginas.mjs<br/>contenido de 15 páginas]
    VAL[src/validadores.js<br/>compartido build + navegador]
  end
  BUILD[scripts/build.mjs<br/>Node 22, sin dependencias]
  CFG & CSV1 & CSV2 & CONT & MED & TPL & PAG & VAL --> BUILD
  BUILD --> OUT[dist/produccion<br/>HTML + JS + _headers + netlify.toml]
  OUT -->|deploy manual| NET[Netlify]
  NET --> USER[Visitante]
  USER -->|formulario validado| WA[wa.me/57… con mensaje armado]
  WA --> PHONE[WhatsApp del negocio]
```

| Capa | Implementación | Estado |
|---|---|---|
| Generación | `build.mjs` (296 líneas) + `paginas.mjs` (352 líneas). Reemplazo de marcadores `{{…}}`, validación de entradas y de salida. | [Verificado] |
| Contenido | Portada y política en plantillas HTML; las 15 páginas del portal como cadenas en `paginas.mjs`. | [Verificado] |
| Datos | Dos CSV + un JSON, convertidos en `contenido.js` (`window.INVENTARIO`, `window.VEHICULOS`). | [Verificado] |
| Interactividad | `app.js` (514 líneas): consentimiento, formularios, catálogo, medios, eventos. `herramientas.js` (207 líneas): calculadoras, checklist, marketplace. Cada módulo aislado en `safe()`. | [Verificado] |
| Estilos | `styles.css` (277 líneas, minificado a mano), tema oscuro único, 8 variables de color. | [Verificado] |
| Seguridad | CSP generada según proveedores activos; `_headers` y `netlify.toml`. | [Verificado] |
| Pruebas | 1 script de Node (unitarias) + 2 scripts de Python/Playwright (E2E). | [Verificado] |

## 3. Rutas y funcionalidades

| Ruta | Función | Captura de datos | Observaciones |
|---|---|---|---|
| `/` | Portada: hero, 10 tarjetas, diferencial, formulario de venta, calculadora, proceso, secciones audiovisuales (ocultas sin media), catálogo de maquinaria, sección vehículos, formulario de compra, preguntas frecuentes | 2 formularios → WhatsApp | Contiene el único catálogo de vehículos del sitio. |
| `/vender-maquinaria/` | Proceso, modelo comercial, formulario | → WhatsApp | Usa la redacción «venta concretada con comprador referido» (ver D5). |
| `/maquinaria/` | Marketplace con 8 filtros | Formulario de búsqueda → WhatsApp | Hoy vacío, con mensaje honesto. |
| `/maquinaria/tlv-xxx/` | Ficha de máquina | Botón WhatsApp | Solo se genera si hay inventario. |
| `/herramientas/` | Hub de 9 herramientas | — | |
| `/herramientas/valorador-maquinaria/` | Solicitud de valoración | → WhatsApp | Sin rango automático (correcto). |
| `/herramientas/valorador-vehiculos/` | Solicitud de valoración o venta | → WhatsApp | |
| `/herramientas/calculadora-comisiones/` | Comisión bruta y neta por operación y mes | — | Orientada a vendedores, no a propietarios. |
| `/herramientas/simulador-operaciones/` | 3 escenarios de ingresos mensuales | — | Orientada a vendedores. |
| `/herramientas/calculadora-importacion/` | Costo de importación y margen | — | Sin valores precargados (correcto). |
| `/herramientas/calculadora-rentabilidad/` | Compra-reventa: utilidad, margen, retorno | — | |
| `/herramientas/comparador-maquinaria/` | Hasta 3 máquinas, precio por hora | — | No usa el inventario real. |
| `/herramientas/guia-negociacion/` | Contenido | — | |
| `/guia-inspeccion/` | Checklist de 10 puntos con progreso en `localStorage` e impresión | — | Contenido técnico reutilizable. |
| `/academia/` | Lista de espera | → WhatsApp | |
| `/importar-maquinaria/` | Contenido educativo sobre importación | — | |
| `/vendedores-asociados/` | Solicitud de colaboración | → WhatsApp | Sin modelo de colaboración definido. |
| `/politica.html` | Política de tratamiento de datos (borrador) | — | Publica datos personales del responsable. |
| `/404.html` | Error | — | Sin navegación ni pie. |

**Total:** 18 páginas HTML (más una ficha por máquina), 8 formularios, 15 enlaces de WhatsApp solo en la portada y 8 calculadoras o simuladores (3 en la portada y 5 en herramientas). [Verificado]

## 4. Inventario: maquinaria y vehículos

| Aspecto | Maquinaria | Vehículos |
|---|---|---|
| Fuente | `inventario.csv` | `vehiculos.csv` |
| Columnas | `id,cat,marca,modelo,anio,horas,ubic,estado,precio,desc,img,video` | `id,tipo,marca,modelo,anio,km,transmision,combustible,ubic,estado,precio,docs,desc,img,video` |
| Formato de id | `TLV-001` a `TLV-99999` | `VEH-001` a `VEH-99999` |
| Categorías | 10 fijas en `validadores.js` | `Carro`, `Camioneta` |
| Estados | `disponible`, `reservada`, `vendida` | iguales |
| Precio | Entero COP, 1.000.000 a 99.999.999.999, opcional | igual |
| Media | 1 imagen y 1 video por ítem | igual |
| Página de detalle | Sí (`/maquinaria/tlv-xxx/`) | **No** |
| Listado propio | Sí (`/maquinaria/` con filtros) + sección en portada | **Solo sección en portada, sin filtros** |
| En sitemap | Sí (fichas) | **No** |

**Limitaciones estructurales [Inferido]:** una sola foto por ítem; sin galería; sin propietario asociado; sin historial de precio; el estado se cambia editando el CSV y recompilando; no hay campos para número de serie, placa, documentación verificada ni ubicación pública vs. privada; el departamento se deduce tomando el texto después de la última coma de `ubic`.

## 5. Validadores, esquemas y build — lógica reutilizable

| Elemento | Valor para la nueva plataforma |
|---|---|
| `validadores.js → phone()` | Normalización de teléfonos colombianos (+57, 57, 0057; celular 3XX y fijo 60X). **Portar con sus pruebas.** |
| `price()` | Rechazo estricto de formatos ambiguos (decimales, notación científica, separadores incorrectos). **Portar.** |
| `mediaUrl()` | Lista blanca de hosts y rutas seguras; rechaza credenciales en URL y `..`. **Portar como concepto** (en Supabase Storage cambia la forma). |
| `machine()`, `vehicle()` | Base del esquema de datos y de las validaciones de formularios de administración. |
| `txt()` | Elimina controles y marcas bidireccionales. **Portar.** |
| Validación de salida del build | Bloquea scripts en línea, `target=_blank` sin `noopener`, formularios con `action`, enlaces rotos, `noindex` en producción y política con datos pendientes. **Replicar como pruebas automáticas en CI.** |
| Bloqueo de publicación sin datos legales | Buena regla de negocio. **Conservar como chequeo previo al despliegue.** |
| Generación de CSP según proveedores activos | **Conservar el principio** (CSP mínima, ampliada solo por proveedor activo). |
| FAQ condicionadas a `condiciones_aprobadas` | Excelente patrón: el sitio no publica condiciones que el fundador no escribió. **Convertir en configuración administrable.** |

## 6. Formularios e integración con WhatsApp

**Flujo actual [Verificado]:** el formulario nace oculto (sin JS nunca se envía), valida teléfono, campos requeridos y presupuesto, arma un texto con viñetas, agrega «Autorización de tratamiento de datos: aceptada el {ISO} (Política v1.0)» y el origen de campaña si hay consentimiento, emite `contact_intent` y abre `wa.me` en una pestaña nueva.

| Riesgo u oportunidad | Detalle |
|---|---|
| **Pérdida de oportunidades** | Si la persona no presiona «Enviar» en WhatsApp, el contacto se pierde sin rastro. No hay manera de medir la tasa de abandono. |
| **Prueba de autorización débil** | El texto de autorización lo arma el navegador y la persona puede editarlo antes de enviar. Ya figura en `REVISION-LEGAL.md` (punto 4). |
| **Datos en una cuenta de mensajería** | Toda la información de propietarios y compradores queda en el chat del número del negocio, sin estructura ni control de acceso, sin retención ni supresión ordenada. |
| **Un número único** | `573044919652` está en configuración y además como valor de respaldo en `app.js` y `herramientas.js`. |
| **Mensajes prearmados consistentes** | Reutilizables como plantillas en la nueva plataforma (modo de respaldo cuando falle el envío al servidor). |

## 7. SEO, metadatos, sitemap y robots

| Aspecto | Estado | Observación |
|---|---|---|
| `<title>`, description, canonical y Open Graph por página | [Verificado] Presentes | `og:image` único para todo el sitio (provisional según la checklist). |
| JSON-LD | [Verificado] Solo `Organization` en la portada | Las fichas no tienen datos estructurados de producto ni de vehículo. |
| `sitemap.xml` | [Verificado] Portada, política, 15 páginas del portal y fichas | `lastmod` = fecha de build para todas las URL. Vehículos ausentes. |
| `robots.txt` | [Verificado] Producción permite todo; staging bloquea todo | Correcto. |
| `noindex` en staging | [Verificado] | Probado por la suite. |
| `meta keywords` | Presente en la portada | Sin efecto en buscadores actuales; inofensivo. |
| Doble escape (D3) | [Verificado] | Las meta descripciones de fichas mostrarían `&amp;` literal si la descripción contiene `&`. |
| Equidad SEO existente | [Inferido] Ninguna | El dominio nunca se publicó, así que se pueden rediseñar las URL sin redirecciones. **Confirmar con Mariano si alguna URL ya circuló en redes.** |

## 8. CSP, cabeceras de seguridad y privacidad

**CSP de producción [Verificado]:**
`default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; media-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'; upgrade-insecure-requests`

Más `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` restrictiva y `Strict-Transport-Security: max-age=31536000`.

**Valoración:** excelente para un sitio estático. Sin `unsafe-inline`; el build impide estilos y scripts en línea. HSTS sin `includeSubDomains` ni `preload`, una decisión prudente mientras no se controle todo el dominio.

**Privacidad:**
- Los parámetros UTM e identificadores de clic quedan en memoria hasta que hay consentimiento y se borran de la URL al rechazar. [Verificado por las pruebas]
- El consentimiento está versionado, vence a los 180 días y se invalida si cambian los proveedores. [Verificado]
- **Datos personales del responsable publicados:** nombre, número de documento de identidad, domicilio y un correo personal en `politica.html`. Es necesario identificar al responsable, pero conviene que el abogado confirme si corresponde publicar el domicilio de una persona natural o si conviene constituir una sociedad. [Verificado: presencia] · [Requiere revisión legal]
- **Alcance de la política (D7):** describe solo la «división de Maquinaria Pesada» y las finalidades de propietarios y compradores de maquinaria. No cubre vehículos, postulantes a vendedores asociados (que entregan su experiencia laboral), la lista de espera de la academia ni las valoraciones. [Verificado]

## 9. Accesibilidad y diseño adaptable

| # | Hallazgo | Severidad | Estado |
|---|---|---|---|
| A1 | **Sin navegación en móvil.** Por debajo de 900 px, `nav .l{display:none}` oculta todos los enlaces y no hay menú alternativo; solo quedan el logo y «Vender». | Alta | [Verificado] en las 13 páginas del portal auditadas a 390 px |
| A2 | Contraste insuficiente en la columna «Por cuenta propia» de la sección Diferencial (41 nodos). | Seria (axe) | [Verificado] |
| A3 | Botón flotante de WhatsApp y bloque de cierre fuera de regiones (*landmarks*). | Moderada | [Verificado] |
| A4 | Saltos de jerarquía de encabezados en 2 páginas. | Moderada | [Verificado] |
| A5 | El botón flotante de WhatsApp tapa parte de la franja «Sede / Cobertura / Modelo» en móvil. | Baja | [Verificado] captura a 390 px |
| A6 | Diálogo de cookies sin cerrar en las páginas del portal (D1): los scripts quedan dentro del diálogo. Funciona en Chromium, pero el HTML es inválido. | Media | [Verificado] |
| ✓ | Enlace «Saltar al contenido», foco visible, `prefers-reduced-motion`, tamaños táctiles ≥ 44 px, mensajes de error con `role="alert"`, sin desborde horizontal de 320 a 1440 px. | — | [Verificado] por la suite y por axe |

## 10. Analítica y consentimiento

- **Modelo de eventos [Verificado]:** el navegador solo emite `whatsapp_click`, `contact_intent`, `cta_click`, `calculator_used`, `tool_used` y `card_click`. `lead_received`, `qualified_lead`, `visit_scheduled`, `customer_signed` y `machine_sold` están en una lista `SERVER_ONLY` que el navegador se niega a emitir. **Este principio pasa intacto a la nueva plataforma.**
- **Proveedores:** GA4, Google Ads (2 etiquetas de conversión), Meta Pixel y TikTok Pixel; todos vacíos. Hoy el diálogo de cookies no aparece porque no hay nada que consentir. [Verificado]
- **Riesgo [Inferido]:** `contact_intent` se mapea a conversiones de Google Ads y a `ContactIntent` en Meta. Si se activa, la optimización de anuncios aprenderá de *intenciones*, no de contactos reales, lo que puede inflar las conversiones. La propia documentación V5 recomienda importar conversiones desde el CRM.

## 11. Suites de pruebas

Detalle de ejecución en [baseline-verification](../quality/baseline-verification.md). Valoración: **cobertura funcional amplia y bien pensada** (consentimiento, almacenamiento bloqueado, red lenta, fallos de media, teclado, sin JS), pero con un solo navegador, sin orquestación ni CI, con esperas fijas y sin validación HTML.

## 12. Defectos y observaciones

| ID | Descripción | Impacto | Estado |
|---|---|---|---|
| D1 | `pagina.template.html`: falta `</div>` de `#ck`; los 6 scripts quedan anidados en el diálogo en todas las páginas del portal. | HTML inválido; riesgo en navegadores no probados. | [Verificado] |
| D2 | Sin menú en móvil (= A1). | Navegación imposible en el canal principal. | [Verificado] |
| D3 | Doble escape de la meta descripción en las fichas de máquina. | Fragmentos de búsqueda con `&amp;` literal. | [Verificado] |
| D4 | Categorías inconsistentes: `validadores.js` y el manual usan «Maquinaria minera» y «Equipos de construcción»; los formularios (`paginas.mjs`) usan «Grúas» y «Otra maquinaria». | Datos que no casan entre lo que se pide y lo que se publica. | [Verificado] |
| D5 | Redacción de la comisión inconsistente: portada y FAQ dicen «4% sobre el precio final de venta»; `/vender-maquinaria/` dice «4% sobre la venta concretada con un comprador referido por nosotros, según las condiciones contractuales». | Condición comercial ambigua y publicada. | [Reportado] por V5 y [Verificado] |
| D6 | Tarjeta 07 de la portada: «¿Cuánto cuesta una excavadora en China…?»; la página de destino dice «en origen». | Inconsistencia y alusión a un país sin respaldo. | [Verificado] |
| D7 | La política de datos no cubre vehículos, vendedores asociados, academia ni valoraciones. | Tratamiento de datos sin finalidad declarada. | [Verificado] · Requiere revisión legal |
| D8 | El pie de todas las páginas dice «División Maquinaria Pesada», incluso en vehículos. | Mensaje de marca inconsistente. | [Verificado] |
| D9 | Afirmaciones sin respaldo verificable en la sección Diferencial: «producción audiovisual cinematográfica», «grabaciones con drones», «dos gafas inteligentes para contenido POV», «herramientas profesionales de inteligencia artificial». | Riesgo de publicidad engañosa si no son exactas; los drones de uso comercial requieren registro ante la Aerocivil. | [No verificado] · Confirmar con Mariano |
| D10 | La portada dice «Mandanos solo cuatro datos», pero el formulario pide cinco. | Menor. | [Verificado] |
| D11 | `config.js` lee `comision_vehiculos_pct` y `produccion_vehiculos`, que no existen en `site.config.json` ni están documentadas. | Configuración oculta. | [Verificado] |
| D12 | `2-CODIGO-FUENTE/README.md` y el encabezado de `build.mjs` dicen «V3» y remiten a una carpeta `docs/` que no existe. | Documentación desactualizada. | [Verificado] |
| D13 | `404.html` no tiene navegación, pie ni enlace a WhatsApp. | Callejón sin salida. | [Verificado] |
| D14 | `og.jpg` usa la tipografía anterior (reportado por V5). | Imagen de marca desactualizada al compartir. | [Reportado] |

## 13. Contenido reutilizable

| Contenido | Origen | Destino propuesto |
|---|---|---|
| Proceso en 6 etapas | Portada | Página «Cómo trabajamos» |
| Modelo comercial (1.000.000 COP + 4%) | Portada y `/vender-maquinaria/` | Configuración administrable, **tras unificar la redacción (D5)** |
| FAQ con respuestas neutras | `build.mjs` | Configuración administrable |
| Guía de inspección (10 puntos con qué revisar y señales de alerta) | `paginas.mjs` | Guía + lista de verificación descargable; útil también para el equipo |
| Guía de negociación | `paginas.mjs` | Contenido de apoyo |
| Etapas y riesgos de importación | `paginas.mjs` | Diferido (ver MVP) |
| Avisos honestos (sin datos de mercado, sin inventario de ejemplo, sin promesas de ingresos) | Varias páginas | **Principio editorial que se mantiene** |
| Lista de marcas con descargo | Portada | Catálogo (filtros) |
