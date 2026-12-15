# RFC-003 — Fundaciones de backend, autenticación y seguridad

**Estado:** implementado; base de datos verificada sobre PostgreSQL 16 + pgTAP; **verificación con el stack oficial de Supabase pendiente** (ver [verificación](../quality/rfc-003-verification.md) §6) · **Base:** RFC-002.3 aprobado · **No incluye:** CRUD administrativo, catálogo con datos reales, Smart Listing de producción, carga de medios, moderación completa, CRM, negociaciones, comisiones, pagos, integraciones, IA, infraestructura externa, despliegue ni *push*.

## 1. Qué se entregó

| Área | Resultado | Documento |
|---|---|---|
| Portada | `/` es la candidata aprobada: reutiliza los componentes (`src/features/home-final/HomePage.tsx`), sin duplicarlos. `/preview/home-final` redirige a `/`. La portada anterior quedó en `/preview/portada-anterior` (con bandera y `noindex`). El CLS de la fuente con red lenta se resolvió con `display: 'optional'`. | [verificación](../quality/rfc-003-verification.md) §5 |
| Supabase local | `supabase/config.jsonc`, 7 migraciones, `seed.sql`, 9 archivos pgTAP, tipos generados y `.env.example` | README «Base de datos local» |
| Modelo | Activo estable + revisiones versionadas + especificaciones tipadas + publicación por puntero + autorización comercial separada + auditoría | [database-model](../architecture/database-model.md) |
| Autenticación | Ingreso del staff con `@supabase/ssr`, área protegida `/admin` y sesión renovada en `proxy.ts`; MFA y OTP de propietarios evaluados | [authentication-and-authorization](../architecture/authentication-and-authorization.md) |
| RLS | Mínimo privilegio en todas las tablas; el anónimo no tiene privilegios sobre las tablas base | ídem, §2 |
| Storage | 3 *buckets*, rutas por propietario, activo, versión y toma; políticas y estrategia de promoción | [storage-and-media-lifecycle](../architecture/storage-and-media-lifecycle.md) |

## 2. Decisiones y desvíos

1. **`config.jsonc` en lugar de `config.toml`.** El CLI oficial 3.6.0 genera `config.jsonc`. Se adoptó el formato actual en vez de forzar el anterior.
2. **No hay cliente de Supabase en el navegador.** No hace falta todavía: la CSP no cambia, y las variables no llevan `NEXT_PUBLIC_`.
3. **La proyección pública es una vista que omite RLS de forma deliberada.** RLS por fila no podía ocultar el precio «a consultar» a otros usuarios autenticados ([database-model](../architecture/database-model.md) §8).
4. **Un solo nivel de staff.** La jerarquía está pendiente (D-PRD-04), así que no se hizo RBAC configurable.
5. **El rol de servicio no se usa,** y ni siquiera ese rol puede otorgar membresía de staff.
6. **Verificación sin Docker.** Los registros de imágenes están bloqueados en el entorno de la entrega. Se agregó un *runner* de respaldo que ejecuta los mismos archivos, y un *stub* de Auth que solo rechaza para las E2E negativas.

## 3. Criterios de aceptación (§18)

| Criterio | Estado |
|---|---|
| Portada aprobada integrada localmente | ✅ |
| Base de ingeniería anterior preservada | ✅ (E2E 179/0; V5 idéntica) |
| Fundaciones locales de Supabase | ✅ implementadas · ⚠️ `supabase start` sin ejecutar aquí |
| Migraciones reproducibles | ✅ (huella idéntica en dos resets, en el *runner* de respaldo) |
| Datos sintéticos | ✅ |
| Tipos generados integrados | ✅ (generador de respaldo; `pnpm db:types` pendiente de comparar) |
| La autenticación funciona | ⚠️ caminos negativos verificados; ingreso válido **sin verificar** (requiere GoTrue real) |
| Staff no autoasignable | ✅ |
| Datos de propietarios aislados | ✅ |
| Proyección pública segura | ✅ |
| Invariantes de revisiones | ✅ |
| Autorización comercial separada de la moderación | ✅ |
| Autorización de Storage | ✅ políticas SQL · ⚠️ límites de la API de Storage sin verificar |
| RLS y pruebas negativas | ✅ 131 pgTAP + 6 controles negativos |
| Pruebas existentes de la app | ✅ |
| Documentación para el entorno local | ✅ |
| Decisiones comerciales abiertas | ✅ (stakeholder-questions §0.3) |
| Sin cambios externos no autorizados | ✅ |

**RFC-003 queda implementado pero no completamente verificado** hasta ejecutar los comandos de la verificación (§6) en una máquina con Docker.
