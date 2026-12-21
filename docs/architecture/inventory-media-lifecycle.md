# Ciclo de vida del inventario y de las fotos (RFC-004)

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
| Promover | al publicar | Genera `listing-media/{activo}/{foto}/{480,960,1600}.webp`. La política de Storage solo acepta variantes de fotos de una versión aprobada y autorizada. |
| Limpiar | al retirar, o al publicar otra versión | Se borran las públicas que ninguna publicación usa. |

- **Sin clave privilegiada:** todo corre con la sesión del staff que ingresó.
- **Fallos a mitad de camino:** cada paso se puede repetir. Si falla una foto, no se publica nada y «Publicar» reintenta desde donde quedó. Si falla el borrado al retirar, la ficha ya no existe y el panel avisa para reintentar.
- **Límite de 4 MB:** Vercel rechaza cuerpos de más de 4,5 MB. La subida directa a Storage queda para cuando haga falta video.
- **Caché de fotos:** una hora. Después de retirar, una copia puede seguir en la CDN o en un navegador durante ese plazo.

## 4. Lectura pública y caché

- Catálogos, fichas y destacados de la portada se leen en cada pedido, **sin caché entre visitas**: lo retirado desaparece en el siguiente. Con el volumen esperado alcanza; si crece, conviene invalidar por etiqueta desde la acción de publicar.
- Los filtros viven solo en la URL. La búsqueda ignora tildes y mayúsculas, y sus términos se sanean antes de llegar a la consulta.
- Si la base falla, el catálogo avisa y ofrece reintentar. La portada no se cae.
- `noindex`, `robots.txt` y el mapa del sitio dependen de `TLV_INDEXING`. No son control de acceso.
