# RFC-006 — Verificación

21 de diciembre de 2026 · Mac del product owner, Node 22.23.3. Supabase oficial **local y aislado**, con datos ficticios. **Nada se ejecutó contra el proyecto alojado, GitHub ni Vercel.**

## 1. Resultado

| Decisión | Estado | Por qué |
|---|---|---|
| Staging | ✅ **GO**, con autorización | Las pruebas pasan y el [runbook](../operations/rfc-006-deployment-runbook.md) está escrito. Antes van el repositorio privado, el proyecto de Staging y RFC-005 |
| Producción | ⛔ **NO-GO** | Falta validar en Staging, el contrato y los textos legales, y cerrar el repositorio |

## 2. Pruebas

Versión final: *commits* `d0b4262` y siguientes, con la corrección de consistencia ([detalle](../architecture/commercial-consistency.md)).

| Control | Resultado |
|---|---|
| Tipos, ESLint, Prettier y compilación | Sin errores |
| Unitarias | 302 de 302 |
| Base de datos (pgTAP), desde cero, con las 24 migraciones | 653 de 653 |
| Integración por API directa | 49 de 49; 16 de 16 con las funciones cerradas |
| Integración comercial y recuperación de publicaciones | 25 de 25 (incluye cinco pedidos simultáneos con la misma clave por operación) |
| E2E comerciales y de consistencia, Chrome de escritorio, aisladas | 9 de 9 y 10 de 10 |
| E2E con Supabase real, Chrome de escritorio, todas las suites | 58 de 58, en dos tandas seguidas de a una prueba |
| E2E con Supabase real, Chrome en tamaño de celular | 58 de 58, en dos tandas |
| E2E comerciales y de consistencia, WebKit en tamaño de iPhone | 19 de 19 |
| Accesibilidad (axe) y desborde horizontal | Sin hallazgos, también en los estados nuevos |
| Archivos que recibe el navegador | 49 revisados, sin claves |

Las pruebas con la base real usan otra vez los límites normales de Playwright. Las dos últimas tandas de escritorio corrieron con el reloj del proceso de pruebas alineado al de Docker, que quedó 17 minutos atrasado después de que la Mac se durmiera (el código de segundo factor depende de la hora); la aplicación y la base no se tocaron.

### 2.1 Sin base

| Corrida | Resultado |
|---|---|
| Chrome de escritorio | 107 aprobadas, 110 omitidas |
| Chrome en tamaño de celular | 94 aprobadas, 121 omitidas, 2 fallidas que pasaron al repetirlas (6 de 6). Estaban corriendo cuando la Mac se durmió: duraron 9 minutos |
| WebKit de escritorio: navegación, calidad y `/vender` | 47 aprobadas, 2 omitidas |

Las omitidas necesitan la base real o corresponden al otro tamaño de pantalla. Firefox no se corrió.

### Por qué las unitarias pasaron de 245 a 240

El *commit* `cc1390a`, de RFC-005.1, retiró el formulario simulado de `/vender` y las cinco pruebas de su validador (`validateSellerIntake`). La carga real del propietario tiene su propia validación, en la app y en la base, con sus pruebas. **No se perdió cobertura de negocio.** Hoy son 302.

## 3. Escenarios del modelo de negocio

| Escenario | Dónde se prueba |
|---|---|
| Venta con comprador de TE LO VENDO YO, comisión del 4% | pgTAP `19`, E2E A |
| Precio final distinto del publicado | pgTAP `19`, E2E A |
| Venta independiente del propietario, comisión cero | pgTAP `19`, E2E F |
| Varios compradores para una máquina | pgTAP `15` y `16`, integración, E2E B |
| Venta directa después de una presentación registrada | E2E F |
| Atribución por revisar | pgTAP `19`, E2E F |
| Cambios simultáneos: dos ventas, reserva y venta, cobros, atribución y comisión, dueño y equipo | Integración |
| Corregir y anular con historial | pgTAP `16`, `17` y `19`, E2E D |
| Doble envío | Integración |
| Sin segundo factor, como propietario o sin cuenta | pgTAP `01`, `15` a `19`; E2E C |
| Comisión y valor de la máquina por separado | pgTAP `18` y `19`, E2E A |

**El ingreso del servicio profesional no se probó, porque no está implementado**: es RFC-006.1. Lo que sí se comprueba es que la comisión no descuenta ni incluye otro concepto.

## 4. Fallas del camino

| Qué | Causa | Resolución |
|---|---|---|
| La prueba de seguridad del segundo factor fallaba a veces en paralelo | Dos pruebas usaban la misma cuenta: el ingreso de una cerraba la sesión de la otra | La prueba reintenta. La exigencia no cambió |
| Después de guardar, la pantalla decía «guardado» con los datos anteriores, a veces durante segundos | **Causa en el código:** el aviso salía con la primera parte de la respuesta, antes de la página nueva. La demora venía de frenos del Supabase local (medidos: una consulta trivial de 6,8 s) y la agravaban 20 precargas por operación y reintentos silenciosos de `supabase-js` | El aviso dice «Actualizando…» hasta tener los datos, con salida si tarda; sin respuesta se dice «no pudimos confirmar» y repetir no duplica. Ver [consistencia](../architecture/commercial-consistency.md) |
| La accesibilidad marcó un enlace demasiado chico en la confirmación de envío | Lo tapaba a medias el encabezado fijo, con la página a medio desplazar | La prueba mide desde arriba |
| Una venta por revisar decía «Lo trajo el propietario» | Texto fijo | Ahora dice «Sin interesado vinculado» hasta que alguien decida |
| Importes largos desbordaban en teléfonos | Texto sin corte | Corregido y verificado a 390 px |

## 5. Sin probar

- **Teléfonos y Safari reales.** WebKit en la computadora no equivale a un iPhone.
- **Firefox** en las pantallas nuevas.
- Varias personas del equipo trabajando a la vez con cuentas distintas; se probaron operaciones simultáneas por API.
- Volumen: las consultas se probaron con pocas decenas de registros.
- Nada en Staging: todavía no existe. La consistencia se midió solo contra el Supabase local.

## 6. Evidencia visual

En `evidence/rfc-006/screenshots/`, a 390, 768 y 1440 píxeles, con datos sintéticos:

| Archivo | Pantalla |
|---|---|
| `01-panel` | Panel del día |
| `02-bandeja` | Consultas |
| `03-oportunidades` | Oportunidades por etapa |
| `04-oportunidad-reservada` | Detalle, con reserva |
| `05-historial-y-ofertas` | Historial, calificación, presentación y ofertas |
| `06-agenda` | Seguimientos, con uno vencido |
| `07-oferta-con-error` | Importe mal escrito |
| `08-ventas`, `08-venta-y-comision` | Listado y detalle |
| `09-comision-cobro` | Registrar un cobro |
| `10-reportes` | Reportes |
| `11-avisos` | Avisos |
| `12-vacio-*` | Siete pantallas sin datos |
| `13-asesorias`, `14-pedir-asesoria` | Bandeja y formulario público |
| `15-atribucion-por-revisar` | Venta del propietario con interesados atendidos |
| `40-guardado-actualizando` | Guardado, con la página nueva demorada |
| `41-guardado-sin-lectura` | Guardado, sin poder leer los datos |
| `42-pagina-cortada` | La página nueva llegó rota |
| `43-sin-confirmar` | Sin respuesta: se muestran los datos y se puede repetir |
