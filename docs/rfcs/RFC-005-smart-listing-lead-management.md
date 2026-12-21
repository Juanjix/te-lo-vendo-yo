# RFC-005 — Smart Listing, portal de propietarios y consultas

**Estado:** implementado y verificado **en local** (21 de diciembre de 2026), con el stack oficial de Supabase y datos sintéticos. Sin desplegar y con cuatro migraciones sin aplicar en el proyecto alojado · **Base:** RFC-004.

> Que funcione en local no autoriza el lanzamiento público.

## 1. Qué se entregó

| Flujo | Recorrido |
|---|---|
| Propietario | Crea su cuenta → confirma el correo → carga datos y fotos → revisa la vista previa → envía → ve las correcciones → reenvía → sigue el estado |
| Equipo | Ingresa con segundo factor → bandeja de moderación → pide correcciones o aprueba → registra la autorización comercial → publica → atiende consultas |
| Comprador | Catálogo → ficha → consulta guardada → opción de seguir por WhatsApp |

Detalle: [portal](../architecture/owner-portal.md), [Smart Listing](../architecture/smart-listing.md), [consultas](../architecture/lead-management.md). Resultados: [verificación](../quality/rfc-005-verification.md). Despliegue: [runbook](../operations/rfc-005-deployment-runbook.md).

## 2. Rutas nuevas

| Ruta | Acceso |
|---|---|
| `/cuenta/registro`, `/cuenta/ingresar`, `/cuenta/recuperar`, `/cuenta/nueva-clave` | público, con `TLV_ENABLE_OWNER_PORTAL` |
| `/auth/confirmar` | enlaces de correo |
| `/cuenta`, `/cuenta/perfil`, `/cuenta/publicaciones/nueva`, `/cuenta/publicaciones/[id]` | propietario |
| `POST /cuenta/publicaciones/[id]/fotos`, `POST …/borrador`, `GET /cuenta/fotos/[mediaId]` | propietario, solo lo propio |
| `/admin/verificacion` | equipo, con contraseña y sin segundo factor todavía |
| `/admin/seguridad`, `/admin/moderacion`, `/admin/consultas`, `/admin/consultas/[id]` | equipo con segundo factor |
| `POST /eventos` | público; solo registra que se tocó WhatsApp |

## 3. Cambios de base de datos

| Migración | Contenido |
|---|---|
| `20261222100000_staff_mfa` | `private.is_staff()` exige segundo factor reciente |
| `20261222100100_owner_portal` | Borradores del propietario, correcciones, envío, vistas `my_listings` y `moderation_queue` |
| `20261222100200_leads` | Consultas, notas, límites de envío y vista `lead_inbox` |
| `20261222100300_product_events` | Eventos propios, escritos por *triggers* |

Por qué hizo falta cada tabla nueva:

| Tabla | Motivo |
|---|---|
| `revision_corrections` | Un mensaje único no permite marcar qué campo o foto corregir ni saber qué falta |
| `leads`, `lead_notes` | La consulta es de alguien sin cuenta; las notas son internas y tienen autor |
| `product_events` | `audit_events` responde quién hizo qué; esta mide el embudo, sin datos personales |
| `private.rate_salts`, `private.rate_hits` | Limitar abusos sin guardar direcciones IP |

## 4. Decisiones

**De producto**

- Los pasos no bloquean: se puede avanzar y volver. Lo que falta se lista al final, con un enlace a cada campo.
- Las observaciones de las fotos aconsejan; nunca rechazan ni opinan sobre el estado mecánico.
- El equipo no reescribe lo que cargó un propietario: pide correcciones.
- Aprobar no publica. Publicar sigue exigiendo la autorización comercial.
- Un propietario no ve las consultas (pendiente D-LEG sobre compartir datos del comprador).

**Técnicas**

- El segundo factor se exige dentro de `private.is_staff()`. Así cubre a la vez el panel, la API, las funciones y Storage.
- El guardado manda solo los campos que cambiaron, con control de versión. «Guardado» aparece recién cuando el servidor confirmó.
- El envío anónimo de consultas usa una función con permisos mínimos. No se usa `service_role`.
- Cero dependencias nuevas de runtime. No hay cliente de Supabase en el navegador y la CSP no cambió.

## 5. Supuestos y riesgos

| Tema | Supuesto en el código | Falta |
|---|---|---|
| Textos de autorización | Provisionales, con versión `…-borrador-2026-12` | Aprobación legal: D-LEG-02, D-LEG-03, D-SL-LEG-01/02 |
| Costo y comisión de la autogestión | No se menciona ninguna cifra | D-SL-COM-01, D-SL-COM-02 |
| Tiempo de respuesta | No se promete ninguno | D-SL-OPS-01 |
| WhatsApp | Sin número, no aparece el botón | D-OPS-01 |
| Tomas y campos por categoría | Los del catálogo de RFC-003 | D-SL-OPS-02 |

Por eso el portal y las consultas quedan **apagados en producción** salvo que se enciendan con `TLV_ENABLE_OWNER_PORTAL` y `TLV_ENABLE_INQUIRIES`.

Las banderas ocultan la interfaz; **no cierran la API de Supabase**. Con las migraciones aplicadas, quien tenga la clave publicable podría llamar a la función de consultas, que solo acepta activos ya publicados. El registro se controla desde el Dashboard.

La validación remota de RFC-004 sigue sin confirmarse y es requisito del runbook.

## 6. Límites de plataforma

| Límite | Valor | Efecto |
|---|---|---|
| Cuerpo de una función de Vercel | 4,5 MB | La app acepta fotos de hasta 4 MB, ya reducidas en el teléfono |
| Duración en Vercel | 300 s en Hobby; hasta 800 s en Pro | Se usan 60 s como máximo |
| Correo incluido en Supabase | 2 por hora | **No alcanza para abrir el registro:** hace falta SMTP propio |
| SMTP propio en Supabase | 30 por hora al inicio | Se ajusta en *Rate Limits* |
| Verificación de enlaces | 360 por hora por IP | El servidor de Vercel es una IP compartida por todos los usuarios |
| Verificación de segundo factor | 15 por minuto por IP | Suficiente para el equipo |

Fuentes, consultadas el 21 de diciembre: [Vercel, límites de funciones](https://vercel.com/docs/functions/limitations.md), [Vercel, duración](https://vercel.com/docs/functions/configuring-functions/duration), [Supabase, límites de Auth](https://supabase.com/docs/guides/auth/rate-limits), [Supabase, SMTP](https://supabase.com/docs/guides/auth/auth-smtp). Confirmalos en el panel de cada servicio antes de abrir.

## 7. Limitaciones

- Las correcciones y los cambios de estado se ven solo en el portal: no se envía correo ni WhatsApp.
- El formulario de asesoría de `/vender` sigue siendo una demostración que no guarda nada.
- Sin video. Una foto HEIC que el teléfono no convierta se rechaza con una explicación.
- Un solo nivel de permisos en el equipo (D-PRD-04).
- Un activo cargado por el equipo no se puede pasar a la cuenta de un propietario.
- Los umbrales de calidad se ajustaron con imágenes sintéticas, no con fotos reales.
- Sin borrado programado de borradores ni de consultas viejas (D-LEG-14).
- Quien llame a la función de consultas sin pasar por el sitio evita el límite por dirección; siguen vigentes los límites por teléfono, activo y total.

## 8. Propuesta para RFC-006 (sin empezar; requiere aprobación)

1. **Avisos por correo** al propietario (correcciones, publicación) y al equipo (envíos, consultas).
2. **Seguimiento comercial:** responsable, próxima acción, visita y resultado de cada consulta.
3. **Asesoría real en `/vender`**, sobre la misma bandeja.
4. **Retención y derechos del titular:** exportar, borrar y vencer datos.
5. **Pase de un activo del equipo a la cuenta de su propietario.**

Acuerdos, ventas y comisiones esperan a D-COM-01.
