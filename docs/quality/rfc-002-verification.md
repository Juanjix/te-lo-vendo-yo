# Verificación de RFC-002

**Fecha:** 2026-12-14 · **Entorno:** Linux, Node 22.23.5, pnpm 10.28.0, Chrome for Testing 158 (sustituto local de Chromium). Logs completos en `evidence/rfc-002/logs/`.

## 1. Puertas de calidad

| Comando | Resultado |
|---|---|
| `pnpm install --frozen-lockfile` | ✅ |
| `pnpm typecheck` | ✅ exit 0 (TypeScript 6.0.3, `strict`) |
| `pnpm lint` | ✅ exit 0, 0 advertencias (`--max-warnings=0`) |
| `pnpm format:check` | ✅ exit 0 |
| `pnpm test` | ✅ 6 archivos, **125 pruebas** |
| `pnpm build` | ✅ 8 rutas, todas dinámicas (por la CSP con nonce) + proxy |
| `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/bin/google-chrome pnpm e2e --project=chromium --project=mobile-chromium` | ✅ **75 aprobadas**, 37 omitidas (32 capturas *opt-in* y 5 pruebas exclusivas de escritorio o de móvil) |
| `pnpm e2e --project=firefox --project=webkit --project=mobile-webkit` | ❌ No ejecutable: `Executable doesn't exist at /opt/pw-browsers/firefox-1572/…` y `…/webkit-2388/…`. La descarga desde `cdn.playwright.dev` devolvió **HTTP 403** (política de red del entorno). |

### Pruebas unitarias (125)

| Archivo | Casos |
|---|---|
| `v5-validators.test.ts` | 65 (`V5-U01..65`) |
| `validators-boundaries.test.ts` | 18 (`N-01..18`) |
| `v5-reference-estimate.test.ts` | 2 (referencia aislada) |
| `intake-models.test.ts` | 6 |
| `design-tokens.test.ts` | 25 (paridad CSS/TS, 20 contrastes, 3 combinaciones prohibidas, movimiento reducido) |
| `security.test.ts` | 9 (CSP, cabeceras, banderas) |

Más: **comparación diferencial con V5**, 230.000 comparaciones, 0 diferencias ([matriz](validation-migration-matrix.md)).

## 2. Cobertura E2E exigida

| Requisito | Prueba (`tests/e2e/`) | Chromium escritorio | Chromium móvil |
|---|---|---|---|
| Portada | `home.spec.ts` (4) | ✅ | ✅ |
| Navegación pública | `navigation.spec.ts` | ✅ | ✅ |
| Menú móvil (abrir, Escape, foco, navegar) | `navigation.spec.ts` | — | ✅ |
| Ficha de activo (maquinaria y vehículo) | `asset-detail.spec.ts` | ✅ | ✅ |
| Galería (botones, miniaturas, flechas) | `asset-detail.spec.ts` | ✅ | ✅ |
| Validación del formulario de venta | `seller-form.spec.ts` | ✅ | ✅ |
| Teclado (saltar al contenido, recorrido completo) | `quality.spec.ts` | ✅ | ✅ |
| Foco visible | `quality.spec.ts` | ✅ | ✅ |
| Foco no tapado por la barra fija | `asset-detail.spec.ts` | — | ✅ |
| Diseño adaptable sin desborde (320, 390, 768, 1024, 1440) | `quality.spec.ts` | ✅ | ✅ |
| Nombres accesibles | `quality.spec.ts` + axe | ✅ | ✅ |
| Movimiento reducido | `quality.spec.ts` | ✅ | ✅ |
| Escape de texto (sin ejecución, sin doble escape) | `asset-detail.spec.ts` | ✅ | ✅ |
| Estados de error | `seller-form.spec.ts` | ✅ | ✅ |
| Estados vacíos | `home.spec.ts` | ✅ | ✅ |
| Sin red al enviar, sin WhatsApp, sin almacenamiento | `seller-form.spec.ts` | ✅ | ✅ |
| CSP y cabeceras, sin violaciones en consola | `quality.spec.ts` | ✅ | ✅ |

**Sin verificar:** Firefox, WebKit y Safari real. **WebKit no equivale a Safari en dispositivos Apple**: la validación en iPhone y Android reales sigue siendo un requisito separado.

## 3. Accesibilidad

**Automática (axe-core 4.14.1, etiquetas WCAG 2.0/2.1/2.2 A y AA + buenas prácticas):** 6 rutas × 2 anchos → **0 violaciones de cualquier severidad** en la última corrida.

Hallazgos que el propio conjunto de pruebas encontró y que se corrigieron durante el RFC:

| Hallazgo | Regla | Corrección |
|---|---|---|
| El nombre accesible del logo no contenía el texto visible | `label-content-name-mismatch` (serio) | Texto visible con espacios + «, ir al inicio» solo para lectores de pantalla |
| Aviso de prototipo fuera de regiones | `region` | Pasó a ser `<aside aria-label>` |
| Tabla con desplazamiento horizontal no enfocable (Design Lab) | `scrollable-region-focusable` (serio) | `tabIndex=0`, `role="region"` y nombre |
| Miniaturas de la galería parcialmente bajo la barra fija | WCAG 2.4.11 | Reserva de altura + `scroll-padding-bottom` |

**Lighthouse 13.8.0** (móvil simulado, mediana de 3 corridas): accesibilidad **100** en las tres rutas.

**Limitaciones:** sin pruebas con lectores de pantalla reales (VoiceOver, TalkBack, NVDA), sin pruebas con usuarios, sin evaluación de zoom al 400 % ni de modos de alto contraste del sistema operativo. axe no detecta todos los problemas (orden lógico del contenido, calidad de los textos alternativos, carga cognitiva).

## 4. Rendimiento (local, sintético)

Lighthouse 13.8.0 sobre `next start` en `localhost`, perfil móvil con limitación simulada, Chrome 158, mediana de 3 corridas (`evidence/rfc-002/lighthouse/`):

| Ruta | Rendimiento | FCP | LCP | TBT | CLS | Peso |
|---|---|---|---|---|---|---|
| `/` | 93 | 0,79 s | 0,79 s | 311 ms | 0 | 219 KB |
| `/vender` | 95 | 0,79 s | 0,79 s | 251 ms | 0 | 220 KB |
| `/preview/ficha-activo` | 97 | 0,82 s | 0,91 s | 200 ms | 0 | 231 KB |

SEO marca 63–66 **a propósito**: `noindex` está activo. Prácticas recomendadas: 100.

**Estas cifras no son Core Web Vitals de usuarios reales**: son mediciones sintéticas en una máquina local, sin red real ni CDN. El TBT viene sobre todo del runtime de React/Next; vigilarlo cuando crezcan los componentes cliente.

## 5. Seguridad

Verificado en local con el build de producción: CSP con nonce distinto por solicitud, sin `unsafe-inline`/`unsafe-eval` en `script-src`, `frame-ancestors 'none'`, cabeceras base, `x-powered-by` ausente, `robots.txt` bloqueante, `/admin` 404, 0 violaciones de CSP en 6 rutas. **No verificado en Netlify.**

## 6. Cambios externos

Ninguno: no se crearon cuentas, repositorios remotos, sitios, proyectos ni DNS; no se enviaron mensajes; no hubo *push*. Descargas realizadas: paquetes de npm (dependencias, fuentes, Lighthouse y Netlify CLI en una carpeta de herramientas fuera del repositorio).
