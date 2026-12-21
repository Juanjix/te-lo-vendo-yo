# Storage y ciclo de vida de los medios (RFC-003)

> RFC-004 implementó la carga del equipo y la promoción a público. Lo vigente está en [inventory-media-lifecycle](inventory-media-lifecycle.md), que reemplaza las §5 y §6 y las filas «Staff» de la §3.

En este RFC no hay interfaz de carga. Quedan definidos los *buckets*, las rutas, las políticas y la estrategia de promoción, y hay pruebas con objetos sintéticos.

## 1. Buckets

| Bucket | Visibilidad | Límite | MIME permitidos | Contenido |
|---|---|---|---|---|
| `asset-drafts` | privado | 15 MiB | JPEG, PNG, WebP, HEIC/HEIF, MP4, QuickTime | Fotos y videos del propietario, por versión y toma |
| `asset-documents` | privado | 10 MiB | PDF, JPEG, PNG | Documentos de propiedad y verificación |
| `listing-media` | **público** | 5 MiB | WebP, JPEG, MP4 | Solo medios **aprobados y procesados**, escritos por el servidor |

Ningún *bucket* acepta SVG ni HTML. La API de Storage aplica el tamaño y el MIME a partir de la fila del *bucket*. Como defensa adicional, las políticas validan la extensión.

## 2. Rutas

```text
asset-drafts/{owner_id}/{asset_id}/{revision_id}/{slot_id}/{uuid}.{ext}
asset-documents/{owner_id}/{asset_id}/{uuid}.{ext}
listing-media/{asset_id}/{media_id}.{ext}
```

- **Aislamiento por propietario:** el primer segmento debe ser `auth.uid()`.
- **Identidad del activo y la versión:** la política verifica que el activo sea del usuario y que la revisión pertenezca a ese activo y esté abierta (`draft` o `changes_requested`).
- **Toma:** `slot_id` tiene que existir, estar activo y corresponder al tipo de activo.
- **Nombre:** UUID con una extensión permitida. Se rechazan rutas mal formadas o con `..`.
- **Limpieza:** borrar un activo o un borrador abandonado es borrar un prefijo.

## 3. Políticas (`storage.objects`)

| Acción | Propietario | Otro propietario | Anónimo | Staff |
|---|---|---|---|---|
| Subir a `asset-drafts` | ✓ solo en su ruta y con la revisión abierta | ✗ | ✗ | — |
| Leer `asset-drafts` | ✓ lo propio | ✗ | ✗ | ✓ para moderar |
| Borrar en `asset-drafts` | ✓ mientras la revisión siga abierta | ✗ | ✗ | — |
| Sobrescribir (`UPDATE`/*upsert*) | ✗ no hay política | ✗ | ✗ | ✗ |
| Subir o leer `asset-documents` | ✓ lo propio | ✗ | ✗ | ✓ lectura |
| Escribir en `listing-media` | ✗ | ✗ | ✗ | ✗ (solo el proceso del servidor) |

La prueba `06_storage.test.sql` cubre cada fila, incluidos los rechazos.

## 4. Reemplazo seguro de un archivo

No se sobrescribe en el lugar. Reemplazar una foto es:

1. subir un objeto nuevo con otro UUID;
2. apuntar `revision_media` a ese nuevo `asset_media`;
3. borrar el anterior, solo si ninguna revisión aprobada lo referencia.

Así, una foto aprobada nunca cambia por debajo de una publicación.

## 5. Promoción de privado a público (estrategia futura)

Solo los medios aprobados pueden ser públicos. La promoción será un proceso del servidor, en un módulo `server-only` con permisos documentados en `authentication-and-authorization.md` §6:

1. El staff aprueba la revisión. Los `asset_media` seleccionados pasan a `approved`.
2. El proceso descarga el original privado y:
   - valida el contenido real (*magic bytes*, decodificación completa; no alcanza con la extensión ni con el MIME declarado);
   - elimina los metadatos EXIF, incluida la ubicación GPS;
   - normaliza la orientación;
   - reescala y codifica en WebP;
   - genera las variantes.
3. Escribe en `listing-media/{asset_id}/{media_id}.webp` y guarda `public_object_path`. El `CHECK` de la tabla impide guardar una ruta pública si el medio no está aprobado.
4. `public_listing_media` solo expone medios aprobados, promovidos y de la revisión publicada. Excluye las tomas `verification_only`, como la placa de identificación.

Si hay una revisión nueva pendiente, la anterior sigue publicada con sus medios: `revision_media` reutiliza los aprobados por referencia (`create_revision_from_latest`) y la versión pendiente solo agrega archivos en su propia carpeta privada.

## 6. Validación de contenido en el servidor (pendiente)

Antes de abrir la carga a propietarios reales hace falta:

- detectar el tipo real del archivo;
- rechazar archivos políglotas o corruptos;
- verificar dimensiones mínimas por toma (`photo-slots.ts`);
- calcular un *hash* para detectar duplicados;
- evaluar un análisis antimalware para PDF.

La API de Storage solo controla el tamaño y el MIME declarado.

## 7. Retención y limpieza (decisión abierta D-SL-LEG-04)

- Borradores abandonados: borrar el prefijo `{owner}/{asset}/{revision}` después de N días. N está pendiente de definición legal.
- Al retirar un activo, los archivos de `listing-media` siguen accesibles por URL hasta que se borren. El retiro tiene que incluir su borrado, o un cambio de ruta.
- Documentos de verificación: el plazo de retención depende de la base legal (D-SL-LEG-05).
