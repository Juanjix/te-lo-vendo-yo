# RFC-004 — Inventario administrativo y catálogo público

**Estado:** implementado y verificado con el stack oficial de Supabase **en local** (20 de diciembre de 2026). Sin desplegar; las migraciones no están aplicadas en el proyecto alojado. No equivale a listo para producción · **Base:** RFC-003.

## 1. Qué se entregó

- **Administración:** panel con lo pendiente, inventario con búsqueda y filtros, editor de maquinaria y vehículos, fotos, revisión, autorización comercial, publicación, disponibilidad e historial.
- **Catálogo:** maquinaria y vehículos con filtros, orden y paginación en la URL; ficha por activo con galería, estado, defectos y datos estructurados.
- **Portada:** los accesos llevan a los catálogos y hay un bloque de publicaciones recientes. La secuencia cinematográfica no cambió.
- **Consulta:** mensaje de WhatsApp con título y referencia. Abrir WhatsApp **no** se registra como *lead*.

## 2. Rutas nuevas

| Ruta | Acceso |
|---|---|
| `/maquinaria`, `/vehiculos` y `/maquinaria/[ref]`, `/vehiculos/[ref]` | público |
| `/sitemap.xml` | público, vacío mientras `TLV_INDEXING` no sea `allow` |
| `/admin`, `/admin/inventario`, `/admin/inventario/nuevo`, `/admin/inventario/[id]`, `/admin/publicaciones` | staff |
| `POST /admin/inventario/[id]/fotos`, `GET /admin/fotos/[id]` | staff |

## 3. Cambios de base de datos

| Migración | Contenido |
|---|---|
| `20261220120000_service_role_least_privilege` | `service_role` pasa a solo lectura (hallazgo de RFC-003) |
| `20261220130000_staff_managed_inventory` | Defectos conocidos, implementos, RPC para crear y guardar borradores, vista `staff_inventory`, vistas públicas ampliadas, índices |
| `20261220130100_staff_media_promotion` | Políticas de Storage para el staff, RPC de fotos y promoción; `publish_revision` exige fotos promovidas |
| `20261221120000_publication_recovery` | Limpieza a partir del *bucket*, bloqueos al publicar y borrar, la autorización vencida oculta la ficha, `service_role` sin escritura en `profiles` |

Agregan o reemplazan objetos; no borran datos.

## 4. Decisiones

1. **El staff solo edita activos sin propietario con cuenta.** Así, la administración no debilita el aislamiento entre propietarios.
2. **La promoción de fotos usa la sesión del staff,** no una clave de servicio.
3. **Los campos obligatorios se exigen al enviar a revisión,** no al guardar.
4. **Al filtrar por precio no aparecen los «a consultar»:** mostrarlos revelaría el rango.
5. **El número de WhatsApp es configuración** (`TLV_CONTACT_WHATSAPP`). No está confirmado (D-OPS-01); sin él, la ficha muestra la referencia y ningún botón.

Arquitectura: [inventory-media-lifecycle](../architecture/inventory-media-lifecycle.md) · Resultados: [rfc-004-verification](../quality/rfc-004-verification.md).

## 5. Variables de entorno

`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` y `NEXT_PUBLIC_SITE_URL` son necesarias en el despliegue. `TLV_CONTACT_WHATSAPP` y `TLV_INDEXING` son opcionales. No se necesita ninguna clave secreta.

## 6. Aplicar las migraciones en el proyecto alojado

> Las cuatro migraciones, la copia de seguridad, las variables y la verificación están paso a paso en el [runbook](../operations/rfc-004-deployment-runbook.md). Lo que sigue es un resumen.

Las aplica la persona responsable del proyecto, **antes** de desplegar esta rama. Conviene hacer antes una copia de seguridad.

```bash
pnpm exec supabase migration list --remote      # deben faltar solo las cuatro de §3
pnpm exec supabase db push --remote --skip-vault --dry-run    # debe listar esas cuatro y ninguna otra
pnpm exec supabase db push --remote --skip-vault
pnpm exec supabase migration list --remote      # 11 de 11
```

- **No usar** `--include-seed` ni `supabase db reset --remote`.
- En el CLI 3.6.0, `db push` sin `--remote` apunta a la base **local**.
- No hay migración de reversa. Si algo falla, se corrige con una migración nueva.

## 7. Limitaciones

- Sin MFA para el staff ni jerarquía de roles (D-PRD-04).
- Solo fotos, no video ni HEIC. En un iPhone, elegir una foto suele convertirla a JPG; falta probarlo en un dispositivo real.
- Las consultas no se guardan en la plataforma.
- No se puede asociar a un propietario con cuenta un activo cargado por el staff.
- Sin tarea programada de limpieza: los borradores abandonados se acumulan y las copias públicas de una publicación interrumpida esperan a que alguien abra el panel.

## 8. Propuesta para RFC-005 (sin empezar; requiere aprobación)

1. Ingreso de propietarios y su espacio propio.
2. Smart Listing de producción sobre el mismo gestor de fotos.
3. Pantalla de moderación de envíos de propietarios.
4. Registro de consultas en el servidor (`lead_received`), con el consentimiento que defina la revisión legal.
5. MFA obligatoria para el staff.
