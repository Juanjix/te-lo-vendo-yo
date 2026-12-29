# Ciclo de vida del inventario y de las fotos (RFC-004)

> RFC-005 agregó la carga del propietario por `/cuenta/publicaciones/[id]/fotos`, con el mismo procesamiento y las rutas privadas de su cuenta. La promoción a público no cambió. Ver [smart-listing](smart-listing.md).

## 1. De la carga a la ficha pública

```text
crear activo → borrador v1 → enviar a revisión → aprobar versión ─┐
                    ▲                │                            ├→ promover fotos → publicar
                    └─ correcciones ─┘   autorización comercial ──┘
publicado → editar en una versión nueva (la pública no cambia) → aprobar → publicar esa versión
publicado → retirar → se borran las fotos públicas
```

- **Aprobar y autorizar son decisiones separadas.** Aprobar no publica. Publicar exige versión aprobada, autorización comercial vigente y fotos ya promovidas (`TLV05` si faltan).
- **Una versión enviada no se edita.** El staff abre otra, que copia los datos y reutiliza las fotos por referencia.
- **Dos personas en el mismo borrador:** `save_managed_draft` recibe el `updated_at` leído. Si cambió, responde `TLV06` y no pisa el trabajo ajeno.
- **Disponibilidad** (disponible, reservado, vendido, archivado) es independiente de la publicación. Un vendido puede seguir visible, sin contacto.

## 2. Quién puede qué

| Acción | Staff | Propietario | Anónimo |
|---|---|---|---|
| Crear y editar activos sin propietario con cuenta | ✓ | ✗ | ✗ |
| Editar el activo de un propietario | ✗ (revisa, no reescribe) | ✓ el suyo | ✗ |
| Aprobar, autorizar, publicar, retirar | ✓ | ✗ | ✗ |
| Ver borradores y fotos privadas | ✓ | ✓ los suyos | ✗ |
| Leer publicaciones | ✓ | ✓ | ✓ solo `public_*` |

La regla vive en la base (RLS, RPC y políticas de Storage). La interfaz solo la refleja. El catálogo consulta siempre con el cliente **anónimo**, aunque quien navega sea staff, así que no puede filtrar columnas internas.

## 3. Fotos

| Etapa | Dónde | Qué pasa |
|---|---|---|
| Elegir | navegador | Se achica antes de subir (`src/features/media-manager`, reutilizable en Smart Listing). |
| Subir | `POST /admin/inventario/[id]/fotos` | Sesión → mismo origen → máximo 4 MB → decodificar y recodificar a WebP. Se ignoran el nombre y el MIME; se eliminan EXIF y GPS. Mínimo 600 × 400, máximo 2400 px. |
| Original privado | `asset-drafts/staff/{activo}/{versión}/photos/{uuid}.webp` | Sin acceso anónimo. El staff lo ve por `/admin/fotos/[id]`, que valida la sesión en cada pedido. |
| Ordenar y clasificar | RPC `arrange_managed_media` | La primera es la portada. Las tomas internas (placa, documentos) no se publican nunca. |
| Promover | al publicar | Genera `listing-media/{activo}/{foto}/{480,960,1600}.webp` y, si la foto maestra mide más de 1600 px de ancho, también `2400.webp` (migración `20261229110000`). Las tres primeras son obligatorias; la de 2400 queda registrada en `asset_media.public_max_width` y la página solo la ofrece si existe. La política de Storage solo acepta variantes de fotos de una versión aprobada y autorizada. **Orden de despliegue:** la migración antes que la aplicación. |
| Limpiar | al publicar (salga bien o mal), al retirar y al abrir el panel | Se borran las públicas que ninguna publicación usa. |

- **Sin clave privilegiada:** todo corre con la sesión del staff que ingresó.
- **Costo:** preparar una foto consume cerca de 0,4 s de CPU (medido en una Mac). La publicación tiene 60 s; si Vercel la corta, «Publicar» sigue con las fotos que falten.
- **Límite de 4 MB:** Vercel rechaza cuerpos de más de 4,5 MB. La subida directa a Storage queda para cuando haga falta video.

## 4. Garantías ante fallos

Una foto es **pública** si su archivo está en `listing-media`. Está **vigente** si pertenece a la versión publicada y la autorización comercial no venció ni se revocó.

| Situación | Qué pasa |
|---|---|
| Falla la subida de una variante | No se publica. En el mismo pedido se borran las copias preparadas. |
| Falla `publish_revision` | Ídem. Si en realidad publicó y se perdió la respuesta, las fotos se conservan. |
| El proceso se corta | Nada se publica. Las copias quedan sin enlace hasta la próxima limpieza: reintentar, retirar o abrir el panel. |
| Dos personas publican a la vez | La base las pone en fila. Queda una sola publicación, completa. |
| Alguien limpia mientras otra persona publica | La publicación falla y se reintenta. Nunca sale con fotos rotas. |
| La autorización se revoca o vence durante la publicación | Se rechaza y se borran las copias. |
| Se aprueba una versión más nueva | Una pestaña vieja no puede publicar la anterior. |
| Se retira o vence | La ficha desaparece en el siguiente pedido. Al retirar, las fotos se borran en el acto; al vencer, en la próxima limpieza. |

**Cómo se sostiene:** publicar, marcar y borrar bloquean la misma fila de la foto y vuelven a mirar el estado después del bloqueo. Para borrar hay que soltar primero la marca, y la base se niega si la foto está vigente. La lista de lo que sobra sale del propio *bucket*, no de un registro que un corte puede dejar incompleto. Todo se puede repetir.

**Se garantiza siempre:** solo llegan al *bucket* público fotos de una versión aprobada y autorizada en ese momento; nunca un borrador, una placa ni un documento.

**No se garantiza:**

- **Ventana al publicar.** Las copias existen unos segundos antes que la ficha. Su URL tiene dos UUID y no aparece en ningún lado, pero quien la tuviera podría abrirla.
- **Plazo de recuperación tras un corte o un vencimiento.** Depende de que alguien del equipo abra el panel. Automatizarlo exige una tarea programada con una clave privilegiada, que hoy no se usa.
- **Copias en caché.** Se sirven con una hora de vigencia. La CDN de Supabase puede tardar hasta 60 s en enterarse de un borrado con Smart CDN, o la hora completa sin él. Lo que alguien ya descargó no se puede retirar.

**Alternativa evaluada:** *bucket* privado y un *proxy* propio que consulte la vigencia en cada pedido. Elimina las dos primeras limitaciones, a cambio de servir todas las imágenes desde funciones de Vercel. No se justifica para fotos ya aprobadas; conviene reconsiderarlo si cambia el volumen o la sensibilidad.

## 5. Lectura pública y caché

- Catálogos, fichas y destacados de la portada se leen en cada pedido, **sin caché entre visitas**: lo retirado desaparece en el siguiente. Con el volumen esperado alcanza; si crece, conviene invalidar por etiqueta desde la acción de publicar.
- Los filtros viven solo en la URL. La búsqueda ignora tildes y mayúsculas, y sus términos se sanean antes de llegar a la consulta.
- Si la base falla, el catálogo avisa y ofrece reintentar. La portada no se cae.
- `noindex`, `robots.txt` y el mapa del sitio dependen de `TLV_INDEXING`. No son control de acceso.
