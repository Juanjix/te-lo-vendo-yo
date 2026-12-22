# Matriz de compatibilidad de entornos

22 de diciembre de 2026. Cada celda sale de una verificación de [infrastructure-audit.md](infrastructure-audit.md); ninguna se completó solo porque el código exista.

**Columnas:**

- **Local:** la rama en esta máquina.
- **GitHub:** `origin`, en `main` o en la rama.
- **Supabase:** el proyecto de producción, `bzggkesckrblfwgtwidt`.
- **Staging:** no existe.
- **Vercel:** producción (`main`) y la *preview* de la rama.

| Módulo | Local | GitHub | Supabase (producción) | Staging | Vercel | Estado |
|---|---|---|---|---|---|---|
| RFC-003 · Fundamentos | Implementado; pgTAP 825/825 sobre las 26 | `main` y la rama | 8 migraciones aplicadas; sin deriva salvo dos permisos de secuencias | — | En producción | **Sincronizado** (con revisión manual de las secuencias) |
| RFC-004 · Marketplace y administración | Implementado | `main` (`dcc816f`) | 3 migraciones aplicadas; sin publicaciones | — | En producción: catálogos responden, sin errores; panel protegido | **Sincronizado**. Catálogo vacío |
| RFC-005 · Smart Listing, portal, consultas | Implementado | Solo en la rama (`7025e99`) | 4 migraciones pendientes | — | No en producción (`/cuenta` da 404). *Preview* sin verificar | **Pendiente de migración** y **pendiente de deployment** |
| RFC-005.1 · Interruptores y seguridad | Implementado | Solo en la rama | 1 migración pendiente | — | Ídem | **Pendiente de migración** |
| RFC-006 · Operación comercial | Implementado | Solo en la rama | 8 migraciones pendientes | — | No en producción (`/vender/asesoria` da 404) | **Pendiente de migración**, **pendiente de deployment** y, al llegar, **deshabilitado por feature flag** |
| RFC-006.1 · Captación y servicio | Implementado; **6 commits sin *push*** (correcciones, pruebas, documentación, demo) | La rama, sin esos 6 commits | 2 migraciones pendientes | — | No en producción (`/admin/captacion` da 404) | **Pendiente de push**, **pendiente de migración**, **pendiente de deployment**; aceptación funcional pendiente (E2E en celular) |
| RFC-006.2 · Producción | Solo diseño (RFC-006.2A) | — | — | — | — | No implementado |
| Staging (entorno) | Carpetas y pasos documentados | — | — | **No existe** | *Preview* conectada a producción (según staging-setup; sin verificar) | **Bloqueado**: hace falta autorización para crear el proyecto |

## Lo que la aplicación desplegada espera y lo que tiene

| Versión de la aplicación | Migraciones que necesita | Producción tiene | ¿Compatible? |
|---|---|---|---|
| `main` @ `dcc816f` (producción) | 11 | 11 | ✅ Sí |
| Rama @ `7025e99` (*preview*) | 26 | 11 | ⛔ **Incompatible** si la *preview* usa la base de producción |
| Local @ `2409411` | 26 | 11 | ⛔ Incompatible con producción; ✅ con el stack local |

## Lo que pasa si se combinan

| Base | Aplicación | Resultado |
|---|---|---|
| 11 (hoy) | RFC-004 | ✅ Lo de hoy |
| 26 | RFC-004 | Según los *runbooks* (sin probar en esta auditoría): público ✅; panel ⛔, porque exige segundo factor y RFC-004 no tiene esa pantalla. Por eso migrar y desplegar van sin pausa |
| 11 | Rama completa | **Sin verificar.** Lo esperable: las pantallas que usan tablas o funciones nuevas fallan (`/cuenta`, asesorías, panel). Es el caso de la *preview* si apunta a producción |
| 26, interruptores cerrados | Rama completa, sin banderas `TLV_ENABLE_*` | ✅ Probado en local por partes (interruptores cerrados: pruebas de funciones cerradas 20/20). «Desplegado pero deshabilitado»: el público ve lo de hoy; el equipo, con segundo factor, ve el panel nuevo en solo lectura donde el interruptor está cerrado |
