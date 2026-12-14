# Verificación de línea base — Entrega V5

**RFC:** RFC-001 · **Fecha de ejecución:** 2026-12-14 · **Estado:** completo dentro de los límites del entorno

Este documento separa lo que **ejecuté y verifiqué** de lo que la entrega **reporta**. No se modificó ningún archivo de la entrega original: todo se ejecutó sobre una copia.

## Convenciones

| Etiqueta | Significado |
|---|---|
| **[Verificado]** | Ejecutado o inspeccionado de forma independiente en este RFC. |
| **[Reportado]** | Afirmado por la documentación V5; no se pudo comprobar aquí. |
| **[Inferido]** | Deducido del código o de la estructura, sin ejecución directa. |
| **[No verificado]** | Afirmación que no se pudo comprobar ni inferir con confianza. |

## 1. Entorno de ejecución

| Elemento | Valor |
|---|---|
| Sistema | Linux (contenedor aislado, 2 CPU, sin GPU) |
| Node.js | v22.23.5 (la entrega pide Node 22) |
| Python | 3.13.18 |
| Playwright (Python) | 1.63.0 |
| Navegador | Chromium headless (Chrome for Testing, build de Playwright 1243) preinstalado en el entorno |
| Firefox / WebKit | **No disponibles.** La descarga desde el CDN de Playwright fue rechazada por la política de red del entorno (HTTP 403). |
| Red externa | Restringida. Las peticiones a `www.googletagmanager.com` y `connect.facebook.net` se intentaron durante las pruebas y fueron bloqueadas por el proxy del entorno. |

## 2. Preservación de la entrega

1. Se descomprimió el ZIP en un directorio propio y se dejó **en solo lectura** (`chmod -R a-w`).
2. Se copió `2-CODIGO-FUENTE/` a un directorio de trabajo separado; las compilaciones y pruebas corrieron sobre esa copia.
3. Al terminar, `diff -rq` entre `src/` de la copia y el original: **sin cambios**.

## 3. Comandos ejecutados y resultados

| # | Comando (desde la copia de `2-CODIGO-FUENTE/`) | Resultado | Estado |
|---|---|---|---|
| 1 | `node tests/unit_validadores.mjs` | `unit: 59 OK, 0 FAIL` · `unit vehículos: 6 OK, 0 FAIL` → **65/65** · exit 0 | [Verificado] |
| 2 | `node scripts/build.mjs` | Producción generada en `dist/produccion` · 0 máquinas · 0 vehículos · 0 medios · sin proveedores · 5 avisos (condiciones comerciales sin definir) · exit 0 | [Verificado] |
| 3 | `node scripts/build.mjs --staging` | Staging generado en `dist/staging` · mismos 5 avisos · exit 0 | [Verificado] |
| 4 | `TLVY_INPUTS=tests/fixture node scripts/build.mjs --out=dist/fixture` | Build del fixture: 3 máquinas · 2 vehículos · 4 medios · GA4 y Meta Pixel de prueba activos · exit 0 | [Verificado] |
| 5 | `python3 tests/server.py dist/fixture 8801` y `python3 tests/server.py dist/staging 8802` | Ambos servidores responden 200 con la CSP leída de `netlify.toml` | [Verificado] |
| 6 | `python3 tests/run_tests.py` (landing) | **TOTAL 99 · OK 99 · FALLAN 0** · exit 0 | [Verificado] (solo Chromium) |
| 7 | `python3 tests/run_tests_v5.py` (portal) | **TOTAL 70 · OK 70 · FALLAN 0** · exit 0 | [Verificado] (solo Chromium) |
| 8 | Comparación SHA-256 de `dist/produccion` contra `1-PRODUCCION-LISTO-PARA-NETLIFY/` | Idénticos salvo `sitemap.xml` (fecha `lastmod`) y `LEEME-PAQUETE.txt` (marca de tiempo) | [Verificado] |

**Total ejecutado: 234 pruebas, 234 aprobadas en Chromium.** Coincide con lo reportado.

> Nota sobre el comando 4: la entrega no documenta cómo generar el sitio del fixture. Lo deduje del código (`TLVY_INPUTS` y `--out=` en `build.mjs`) y de lo que esperan las pruebas (dominio `ejemplo-prueba.com`, 3 máquinas, proveedores activos). Si Mariano usó otro procedimiento, el resultado podría diferir.

### Hallazgo: el paquete de producción es reproducible

El build regenerado desde el código fuente produce los mismos bytes que la carpeta `1-PRODUCCION-LISTO-PARA-NETLIFY/`, salvo las dos fechas mencionadas. Es decir, **lo que se subiría a Netlify corresponde exactamente al código fuente entregado**. [Verificado]

## 4. Afirmaciones de la entrega: reportado vs. verificado

| Afirmación V5 | Estado | Evidencia |
|---|---|---|
| Arquitectura estática HTML/CSS/JS sin dependencias | [Verificado] | Sin `package.json`; un único script `build.mjs` con módulos nativos de Node. |
| Build con Node.js | [Verificado] | Comandos 2–4. |
| Inventario basado en CSV | [Verificado] | `inputs/inventario.csv` y `inputs/vehiculos.csv`, validados por `validadores.js`. |
| Inventario real vacío | [Verificado] | Ambos CSV contienen solo encabezados; `LEEME-PAQUETE.txt` informa 0 y 0. |
| Formularios redirigen a WhatsApp sin persistir | [Verificado] | `app.js` → `openWa(url)`; no hay `fetch`, `action` ni backend; la CSP declara `form-action 'none'` y `connect-src 'self'`. |
| CRM no desplegado ni conectado | [Verificado] | No hay código ni configuración de Supabase en el paquete; solo menciones en la documentación. |
| Sin interfaz administrativa | [Verificado] | No existe ruta ni código de administración. |
| Academia como lista de espera | [Verificado] | `/academia/` contiene solo un formulario que abre WhatsApp. |
| Sin datos de mercado verificados para valoraciones | [Verificado] | Los valoradores no calculan rangos; solo arman un mensaje. |
| Analítica no configurada | [Verificado] | `proveedores` vacíos en `site.config.json`; la CSP de producción no admite hosts externos. |
| 234 pruebas exitosas | [Verificado] en Chromium | Comandos 1, 6 y 7. |
| Cobertura limitada a Chromium | [Verificado] | Las pruebas solo lanzan `p.chromium`. Firefox y WebKit tampoco pudieron ejecutarse aquí. |
| Funciona en Safari, Firefox y celulares reales | [No verificado] | Ni la entrega ni este RFC lo probaron. |
| `_headers` se aplica en despliegue manual de Netlify | [Reportado] | Coincide con el comportamiento documentado de Netlify, pero no se desplegó nada (prohibido en este RFC). |
| Consentimiento: no carga trackers antes de aceptar | [Verificado] en Chromium, con matiz | Las pruebas comprueban qué URLs se *solicitan*. En este entorno las peticiones a Google y Meta fueron bloqueadas por red, así que no se observó el comportamiento real de esos scripts. |
| El paquete no contiene secretos | [Verificado] | Búsqueda de `service_role`, `secret`, `token`, `api_key`, `password`, JWT: solo aparecen menciones en la documentación, sin valores. |

## 5. Limitaciones de las pruebas existentes

1. **Un solo motor de navegador.** No hay cobertura de WebKit (Safari de iPhone), que es relevante para el público objetivo.
2. **Sin orquestación.** Hay que construir el fixture y levantar dos servidores a mano antes de correr las pruebas. No hay un comando único ni integración continua.
3. **`resultados-chromium.json` solo guarda los resultados de la landing** (99). El script del portal (70) no persiste resultados.
4. **Las pruebas usan `wait_for_timeout` fijos** (300–1500 ms): en una máquina lenta pueden dar falsos negativos.
5. **La validez HTML no se prueba.** El defecto D1 (ver auditoría) pasa todas las pruebas.
6. **No hay auditoría automática de accesibilidad** (axe o similar) ni de rendimiento (Lighthouse).
7. **El comportamiento real de los proveedores** (GA4, Meta Pixel) no se puede probar sin cuentas reales.

## 6. Verificaciones complementarias de este RFC

Corrieron sobre los builds del fixture y de staging, en Chromium, sin modificar la entrega:

| Verificación | Herramienta | Resultado | Estado |
|---|---|---|---|
| Accesibilidad automática en 15 páginas × 2 anchos (390 y 1280 px) | axe-core 4.14.1 (WCAG 2.0/2.1 A-AA + buenas prácticas) | 1 regla *serious* (`color-contrast`, 41 nodos en la portada) · 3 reglas *moderate* (`region`, `landmark-unique`, `heading-order`) | [Verificado] |
| Navegación visible en móvil (390 px) | Playwright | En las 13 páginas del portal auditadas, el menú solo muestra el logo y «Vender»; no hay menú alternativo | [Verificado] |
| Estructura HTML del diálogo de cookies en páginas del portal | Playwright (DOM) | Los 6 `<script>` quedan anidados dentro de `#ck` por un `</div>` faltante | [Verificado] |
| Doble escape en la meta descripción de fichas | Build con un CSV de prueba que contiene `&` y `<` | `content="… Motor &amp;amp; bomba …"` | [Verificado] |
| Peso transferido por página (fixture, sin media externa) | Performance API | 163–167 KB en páginas del portal; 372 KB en la portada con media de prueba | [Verificado] |
| Datos personales del responsable en archivos publicables | grep | Aparecen en `inputs/site.config.json` y `politica.html` (publicado por diseño) | [Verificado] |

Los detalles de cada hallazgo están en [`../discovery/existing-system-audit.md`](../discovery/existing-system-audit.md).

## 7. Qué queda pendiente de verificar

| Pendiente | Quién / cómo | Bloquea |
|---|---|---|
| Firefox, Safari (macOS/iOS) y Android reales | Juanjo, en dispositivos físicos o un servicio de navegadores | Publicación de V5 |
| Cabeceras reales en Netlify (`curl -sI`) | Juanjo, en una URL de prueba de Netlify, con aprobación de Mariano | Publicación de V5 |
| Recepción real del mensaje en el WhatsApp del negocio | Mariano | Publicación de V5 |
| Comportamiento de GA4/Meta con cuentas reales | Mariano y Juanjo, cuando se decida activar medición | Activación de analítica |
