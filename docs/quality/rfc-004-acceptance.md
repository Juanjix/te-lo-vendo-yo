# Aceptación de RFC-004

21 de diciembre de 2026. Stack oficial de Supabase **local y aislado**, datos sintéticos, Mac con Node 22.23.3 y Chrome. **Nada se ejecutó contra el proyecto alojado ni contra Vercel.**

**Veredicto: GO para un despliegue de validación** (*preview*), siguiendo el [runbook](../operations/rfc-004-deployment-runbook.md). **NO-GO para abrirlo al público** (§6).

## 1. Hallazgos de la auditoría

Los cuatro primeros se reprodujeron en la base antes de corregirlos.

| # | Hallazgo | Corrección |
|---|---|---|
| 1 | Si fallaba la subida de una variante, las ya subidas quedaban públicas sin registro. La limpieza no las encontraba nunca. | La limpieza lee el *bucket*. Corre después de cada publicación, falle o no, y al abrir el panel. |
| 2 | Se podía publicar una ficha cuyas fotos otra persona acababa de borrar. | Publicar y borrar bloquean la misma foto; publicar verifica los tres archivos. |
| 3 | Una ficha seguía pública, con sus fotos, después de vencer la autorización comercial. | Las vistas públicas exigen autorización vigente. El panel muestra «Oculta» y cómo renovarla. |
| 4 | `service_role` podía borrar un perfil y, en cascada, la membresía de staff. | Sin escritura en ninguna tabla de `public`. |
| 5 | Una pestaña vieja podía volver a publicar la versión anterior. | La app lo rechaza. Volver atrás a propósito sigue siendo posible desde la base (RFC-003). |
| 6 | `.env.example` llevaba los valores del proyecto alojado: quien lo copiaba trabajaba ahí sin saberlo. | *Placeholders* locales; prototipos apagados. La clave publicable sigue en el historial de Git: es pública por diseño y no hace falta rotarla. |
| 7 | La E2E con Supabase podía apuntar a otro host. | Se niega a arrancar si no es localhost. |

Garantías y límites: [inventory-media-lifecycle §4](../architecture/inventory-media-lifecycle.md#4-garantías-ante-fallos).

## 2. Casos de aceptación

| Caso | Resultado | Dónde |
|---|---|---|
| Ingreso del administrador, sesión y cierre | ✅ | `staff-auth-supabase` |
| Acceso no autorizado: sin sesión, sin rol, token alterado, otro origen | ✅ | `inventory-marketplace`, `staff-auth*`, `backend-boundaries` |
| Registro público cerrado (local) | ✅ | `backend-boundaries` |
| Crear activo, editar borrador, conflicto entre dos ediciones | ✅ | `inventory-marketplace`, pgTAP `09` |
| Subir, ordenar, reemplazar y quitar fotos; rechazar archivos falsos | ✅ | `inventory-marketplace` |
| Aprobar, pedir correcciones, autorizar, publicar | ✅ | `inventory-marketplace` |
| Catálogo: filtros, orden, paginación, vacío y error | ✅ | `inventory-marketplace`, `catalog-states` |
| Reservar, vender, retirar con borrado de fotos | ✅ | `inventory-marketplace` |
| Fallo de subida, fallo al publicar, respuesta perdida, proceso cortado | ✅ | `publication-recovery` |
| Dos sesiones publicando y una limpiando; revocación a mitad de camino | ✅ | `publication-recovery` |
| Autorización vencida: ficha 404 y limpieza al abrir el panel | ✅ | pgTAP `10` y comprobación única en navegador |
| Serie, acuerdo, rutas privadas y EXIF fuera de lo público | ✅ | `inventory-marketplace` |
| Prototipos y Design Lab apagados con la configuración de producción | ✅ 404 | comprobación única en navegador |

La concurrencia se probó con varias sesiones de la misma cuenta. Para la base es equivalente a dos personas.

## 3. Resultados

| Control | Resultado |
|---|---|
| TypeScript, ESLint, Prettier, build, *bundles* | ✅ |
| Unitarias | ✅ 210/210 |
| Base de datos (pgTAP) | ✅ 212/212 (182 antes) |
| Integración: límites de la API | ✅ 43/43 (42 antes) |
| Integración: fallos y concurrencia | ✅ 9/9 (nuevas) |
| E2E con Supabase real | ✅ 22/22 |
| E2E sin Supabase | ✅ 215 pasan, 0 fallan, 131 omitidas |

Registros: [`evidence/rfc-004/logs`](../../evidence/rfc-004/logs).

## 4. Imágenes y límites de Vercel

Límites según la documentación de Vercel del 21 de diciembre; costos medidos en esta Mac con un solo hilo, **no en Vercel**.

| Límite | Vercel | La app |
|---|---|---|
| Cuerpo del pedido | 4,5 MB | El navegador achica la foto y el servidor corta en 4 MB |
| Respuesta | 4,5 MB | Miniaturas de 480 px |
| Memoria (Hobby) | 2 GB | Pico de 463 MB, con una foto de 48 MP |
| Duración | 300 s por defecto | 60 s fijados en la carga y en la publicación |
| CPU | 1 vCPU en Hobby | 0,4 s por foto subida; 0,4 s por foto publicada |

- **Estimación:** 40 fotos, el máximo, son unos 15 s de CPU acá. En Vercel puede ser dos o tres veces más, cerca del límite de 60 s. Con hasta 20 fotos hay margen. Hay que medirlo en la *preview*.
- Si se corta, la ficha no sale y «Publicar» continúa con las fotos que faltan.
- `sharp` para Linux x64 ya está en el *lockfile*.

## 5. Lista manual

**Sin ejecutar.** Anotá versión del sistema, resultado y captura. No publiques activos ficticios en el proyecto alojado: lo que publica se prueba en local, o con el primer activo real autorizado.

| Prueba | Safari (Mac) | Firefox | iPhone (Safari) | Android (Chrome) |
|---|---|---|---|---|
| Portada: animación fluida al bajar y subir | ☐ | ☐ | ☐ | ☐ |
| Portada con «Reducir movimiento» activo | ☐ | ☐ | ☐ | ☐ |
| Menú: abrir, navegar y cerrar | ☐ | ☐ | ☐ | ☐ |
| Catálogo: desplegar filtros, aplicar, volver atrás | ☐ | ☐ | ☐ | ☐ |
| Ficha (local): galería, deslizar, ampliar y cerrar | ☐ | ☐ | ☐ | ☐ |
| Ficha: la barra de contacto no tapa contenido | — | — | ☐ | ☐ |
| Ingreso: el gestor de contraseñas completa los campos | ☐ | ☐ | ☐ | ☐ |
| Sesión: sigue activa al volver después de una hora | ☐ | ☐ | ☐ | ☐ |
| Foto desde la **cámara** | — | — | ☐ | ☐ |
| Foto desde la galería; en iPhone, una HEIC | ☐ | ☐ | ☐ | ☐ |
| Foto vertical: queda derecha | ☐ | ☐ | ☐ | ☐ |
| Diez fotos juntas con datos móviles | — | — | ☐ | ☐ |
| Cortar la red durante una carga: avisa y permite reintentar | ☐ | ☐ | ☐ | ☐ |
| Ordenar, elegir portada y quitar con el dedo | — | — | ☐ | ☐ |
| Teclado: recorrer el editor con Tab, foco visible | ☐ | ☐ | — | — |
| Lector de pantalla: VoiceOver o TalkBack en ficha y filtros | ☐ | — | ☐ | ☐ |
| Zoom al 200 %: nada se corta | ☐ | ☐ | ☐ | ☐ |

## 6. Riesgos residuales

| Riesgo | Qué lo cierra |
|---|---|
| El staff entra solo con contraseña | MFA, antes de cargar datos de clientes |
| La *preview* comparte base con la futura producción | Un proyecto Supabase aparte, antes de cargar datos de clientes |
| Las copias de una publicación cortada, o de una autorización vencida, esperan a que alguien abra el panel | Abrirlo a diario, o una tarea programada |
| Una foto retirada puede seguir en caché hasta una hora | Aceptado; bajar el plazo encarece la entrega |
| Tiempos de publicación en Vercel sin medir | Paso 10 del runbook |
| Safari, Firefox y teléfonos sin probar | CI del PR y §5 |
| El plan Hobby de Vercel está pensado para uso no comercial | Revisar el plan antes del lanzamiento |
