# RFC-006 — Verificación

21 de diciembre de 2026 · Mac del product owner, Node 22.23.3. Supabase oficial **local y aislado**, con datos ficticios. **Nada se ejecutó contra el proyecto alojado, GitHub ni Vercel.**

## 1. Resultado

| Decisión | Estado | Por qué |
|---|---|---|
| Staging | ✅ **GO**, con autorización | Las pruebas pasan y el [runbook](../operations/rfc-006-deployment-runbook.md) está escrito. Antes van el repositorio privado, el proyecto de Staging y RFC-005 |
| Producción | ⛔ **NO-GO** | Falta validar en Staging, el contrato y los textos legales, y cerrar el repositorio |

## 2. Pruebas

| Control | Resultado |
|---|---|
| Tipos, ESLint, Prettier y compilación | Sin errores |
| Unitarias | 282 de 282 |
| Base de datos (pgTAP), desde cero, con las 23 migraciones | 619 de 619 |
| Integración por API directa | 49 de 49; 16 de 16 con las funciones cerradas |
| Integración comercial y recuperación de publicaciones | 22 de 22 |
| E2E con Supabase real, Chrome de escritorio | 48 de 48, en dos corridas: 41 en la primera, y las 29 de propietario y comerciales repetidas después de corregir una medición de la prueba |
| E2E con Supabase real, Chrome en tamaño de celular | 48 de 48, en una sola corrida |
| E2E sin base, Chrome de escritorio | 107 aprobadas, 100 omitidas |
| E2E sin base, Chrome en tamaño de celular | 96 aprobadas, 111 omitidas |
| WebKit, sin base | 70 aprobadas en escritorio y 48 en tamaño de celular (calidad, navegación y `/vender`; en escritorio, también portada y ficha) |
| Accesibilidad (axe) y desborde horizontal | Sin hallazgos en las pantallas de la evidencia |
| *Linter* de la base | Sin errores. Avisos menores sobre conversión de textos a estados |
| Archivos que recibe el navegador | 45 revisados, sin claves |

Las omitidas necesitan la base real o corresponden al otro tamaño de pantalla. Las corridas sin base y las de WebKit son anteriores a dos retoques del panel interno (un texto y un margen del menú), que no aparecen en esas pantallas.

### Por qué las unitarias pasaron de 245 a 240

El *commit* `cc1390a`, de RFC-005.1, retiró el formulario simulado de `/vender` y las cinco pruebas de su validador (`validateSellerIntake`). La carga real del propietario tiene su propia validación, en la app y en la base, con sus pruebas. **No se perdió cobertura de negocio.** Hoy son 282.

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
| Con dos pruebas a la vez, en varias corridas la pantalla no se actualizó en 5 segundos después de guardar. Los datos quedaron bien guardados | El Supabase local se quedaba sin procesador: consultas al ingreso que suelen tardar 16 ms tardaron entre 1 y 6 segundos. La Mac compartía recursos con otros proyectos | 15 repeticiones medidas: siempre se actualizó, la mayoría en 1 o 2 segundos, y tres entre 4 y 13. Las pruebas con la base real corren de a una y esperan hasta 20 segundos. **Falta medirlo en Staging** |
| La accesibilidad marcó un enlace demasiado chico en la confirmación de envío | Lo tapaba a medias el encabezado fijo, con la página a medio desplazar | La prueba mide desde arriba |
| Una venta por revisar decía «Lo trajo el propietario» | Texto fijo | Ahora dice «Sin interesado vinculado» hasta que alguien decida |
| Importes largos desbordaban en teléfonos | Texto sin corte | Corregido y verificado a 390 px |

## 5. Sin probar

- **Teléfonos y Safari reales.** WebKit en la computadora no equivale a un iPhone.
- **Firefox** en las pantallas nuevas.
- WebKit en el panel comercial, que necesita la base real.
- Varias personas del equipo trabajando a la vez con cuentas distintas; se probaron operaciones simultáneas por API.
- Volumen: las consultas se probaron con pocas decenas de registros.
- Nada en Staging: todavía no existe.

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
