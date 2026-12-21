# Autenticación y autorización (RFC-003)

> **RFC-006** no agregó roles ni claves: toda la operación comercial exige `private.is_staff()`, es decir, segundo factor reciente. Exportar o anonimizar a una persona y cambiar el porcentaje de comisión son operaciones del **administrador de la base**, sin función en la API.
>
> **RFC-005** hizo obligatorio el segundo factor del equipo y abrió las cuentas de propietarios. Lo vigente sobre ambos está en [owner-portal](owner-portal.md) y reemplaza las §4 y §5. Las consultas de compradores: [lead-management](lead-management.md).

## 1. Modelo de acceso inicial

| Actor | Cómo se identifica | Qué decide su acceso |
|---|---|---|
| Visitante anónimo | Sin sesión (rol `anon`) | Solo las vistas `public_*` y los catálogos |
| Propietario | Cuenta de Supabase Auth (rol `authenticated`) | RLS: filas de sus propios activos (`assets.owner_id = auth.uid()`) |
| Staff | Cuenta de Supabase Auth **y** fila activa en `staff_members` | `private.is_staff()`, evaluada en la base en cada consulta |

Principios:

- **La membresía del staff no se registra sola.** No hay política, *grant* ni función de API que escriba `staff_members`. Solo el administrador de la base la otorga (`select private.grant_staff('<uuid>', '<motivo>')`), y ni siquiera el rol de servicio del servidor puede hacerlo.
- **Los metadatos editables no autorizan nada.** `raw_user_meta_data`, `user_metadata`, `app_metadata` y cualquier *claim* personalizado del JWT se ignoran. La prueba `05` intenta escalar privilegios con todos esos campos marcados como «staff».
- **La jerarquía de roles está pendiente** (D-PRD-04): hoy hay un solo nivel, «staff». Cuando se confirme, se agrega una columna `role` en `staff_members` o una tabla de permisos. No se implementó RBAC configurable.
- **Separación de funciones:** un miembro del staff no puede moderar ni publicar un activo propio.

## 2. Matriz de autorización

✓ = permitido · ✗ = rechazado (con su verificación) · «propio» = filas de activos del usuario

| Recurso / acción | Anónimo | Propietario | Staff |
|---|---|---|---|
| `public_listings`, `public_listing_media` (lectura) | ✓ | ✓ | ✓ |
| Catálogos (lectura) | ✓ | ✓ | ✓ |
| `assets` (lectura) | ✗ sin privilegio | propio | ✓ todos |
| `assets` (crear) | ✗ | ✓ a su nombre | — (CRUD admin en RFC posterior) |
| `assets.availability` | ✗ | ✗ sin privilegio de columna | `set_asset_availability()` |
| `asset_private_details` | ✗ | propio (leer y editar) | ✓ lectura |
| `asset_revisions` (leer) | ✗ | propio | ✓ |
| `asset_revisions` (crear y editar contenido) | ✗ | propio, solo `draft` o `changes_requested` | ✗ |
| `asset_revisions.status` y campos de decisión | ✗ | ✗ sin privilegio de columna | solo por funciones |
| `submit_revision()`, `create_revision_from_latest()` | ✗ | propio | ✗ (no es dueño) |
| `approve_revision()`, `request_revision_changes()`, `reject_revision()` | ✗ | ✗ `42501` | ✓ (no si es dueño) |
| `record_/revoke_commercial_authorization()` | ✗ | ✗ `42501` | ✓ |
| `publish_revision()`, `withdraw_listing()` | ✗ | ✗ `42501` | ✓ (no si es dueño) |
| `moderation_events` | ✗ | propio (incluye el mensaje para el propietario) | ✓ |
| `moderation_notes` (internas) | ✗ | ✗ | ✓ |
| `commercial_authorizations` | ✗ | propio (lectura) | ✓ lectura |
| `revision_corrections` | ✗ | propio; marcar como resuelta | ✓ crear por función |
| `leads`, `lead_notes` | ✗ (solo enviar, por función) | ✗ | ✓ lectura; cambios por función |
| `product_events` | ✗ | ✗ | ✓ lectura |
| `audit_events` | ✗ | ✗ | ✓ lectura; nadie modifica ni borra |
| `profiles` | ✗ | el propio | ✓ lectura |
| `staff_members` | ✗ | su propia fila (lectura) | ✓ lectura; escritura solo por el DBA |
| Storage: ver `storage-and-media-lifecycle.md` | | | |

Cada celda ✗ tiene al menos una prueba negativa en `supabase/tests/database/`. En la columna «Staff», ✓ supone el segundo factor vigente.

## 3. Integración con Next.js

- **Enfoque SSR soportado:** `@supabase/ssr` con cookies. No hay cliente de Supabase en el navegador, porque hoy no hace falta. Por eso la CSP (`connect-src 'self'`) no cambia, y una prueba unitaria y `pnpm check:bundle` verifican que los *bundles* del cliente no contengan el SDK ni claves.
- **Variables de entorno:** `SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY`, solo del servidor. `src/config/supabase-env.ts` las valida de forma estricta:
  - https fuera de localhost;
  - sin ruta ni credenciales en la URL;
  - rechaza claves `sb_secret_` o `service_role`;
  - un build de producción no puede apuntar a un Supabase local sin habilitarlo explícitamente.
- **Sesión:** `proxy.ts` renueva la sesión solo en `/admin/*`, antes de renderizar. Ahí también agrega `Cache-Control: private, no-store`.
- **Verificación de la sesión:** `getUser()` le pide al servidor de Auth que valide el token, así que nunca se decodifica la cookie para confiar en ella. Una cookie falsificada o vencida termina en el ingreso. Las E2E lo prueban y comprueban que el servidor de Auth fue consultado.
- **Autorización en el servidor:** `src/server/auth/staff.ts` → `decideStaffAccess()` (lógica pura, en `src/domain/auth`). Es una segunda barrera: aunque se saltara, RLS y las funciones rechazan igual.
- **Rutas mínimas:**
  - `/admin/ingresar`: ingreso con Server Action; funciona sin JavaScript; mensaje genérico, sin enumeración de cuentas; destino posterior restringido a `/admin…`.
  - `/admin`: área protegida con lecturas bajo RLS.
  - Cierre de sesión.
  - `/preview/publicaciones`: proyección pública leída como anónimo.

## 4. MFA para administradores de producción

| Opción | Evaluación |
|---|---|
| TOTP de Supabase (`auth.mfa`) | Ya está habilitado en `config.jsonc` (`enroll_enabled`/`verify_enabled`). Para exigirlo hay que (a) cambiar `private.is_staff()` para que pida `(auth.jwt() ->> 'aal') = 'aal2'` y (b) agregar en `/admin` las pantallas de enrolamiento y verificación. |
| Passkeys / WebAuthn | En la configuración local está como opción; conviene evaluarlas cuando haya staff real. |
| SSO corporativo | Desproporcionado para el tamaño actual del equipo. |

**Recomendación:** exigir TOTP (`aal2`) a todo el staff antes del primer entorno remoto con datos reales. **El ingreso local con contraseña de este RFC no es una configuración de seguridad de producción**, y la propia interfaz lo avisa.

## 5. Identidad del propietario (preparada, sin implementar el *onboarding*)

- Un propietario es una cuenta de Auth con perfil. Los activos lo referencian por `owner_id`, y todas las reglas de RLS para propietarios ya existen y están probadas.
- **Recomendación para Smart Listing:** OTP de 6 dígitos por correo, antes que *magic link*:
  - se completa en el mismo dispositivo y la misma pestaña, sin depender de que el correo abra el navegador correcto en el celular;
  - resiste mejor los escáneres de enlaces de los clientes de correo;
  - tiene límite de intentos y vencimiento configurables (`otp_length`, `otp_expiry`).
- El SMS/WhatsApp queda para cuando se decidan el número y el proveedor (D-OPS-01).
- Localmente, los correos de prueba llegan a la bandeja local de Supabase (Mailpit), en `http://127.0.0.1:54324`.

## 6. Operaciones privilegiadas

- **RFC-004 tampoco usa ninguna clave privilegiada.** La carga, la aprobación, la promoción de fotos y la publicación corren con la sesión del staff que ingresó; las limitan RLS, las políticas de Storage y las RPC. El staff solo edita activos **sin propietario con cuenta** (`owner_id is null`); los de un propietario los puede revisar, no reescribir. Detalle en [inventory-media-lifecycle](inventory-media-lifecycle.md).
- **`service_role` solo lee, sin excepciones.** `20261220120000` le había dejado escritura en `profiles`, heredada de RFC-003. Nada la usaba (el perfil lo crea un *trigger* y lo edita su dueño) y permitía borrar un perfil y, en cascada, la membresía de staff. `20261221120000` la quitó.
- **Eso no vuelve inofensiva a una clave secreta filtrada.** La plataforma le da acceso a Storage y a la API de administración de Auth, desde donde se puede cambiar la contraseña de una cuenta del equipo. Por eso la app no la usa, no se guarda en Vercel y, si se filtrara, hay que rotarla en el acto. El segundo factor (RFC-005) limita ese riesgo, pero una clave así también puede borrar factores.
- **Registro público:** abierto en local desde RFC-005. En el proyecto alojado debe seguir cerrado hasta cumplir el [runbook, paso 7](../operations/rfc-005-deployment-runbook.md#7-registro-de-propietarios). Una cuenta nueva nunca fue staff, pero sí `authenticated`, y podría crear activos propios.
- **Recuperar a alguien del equipo sin autenticador (RFC-005.1):** `scripts/ops/remove-staff-factors.mjs` usa la API administrativa de Auth. La clave secreta se escribe en el momento, no se guarda, y se revoca al terminar. Corre en la computadora de quien administra, nunca en la app.
- **No hay ninguna en RFC-003.** El servidor nunca usa la clave secreta ni la de `service_role`. Si en el futuro una tarea las necesita (por ejemplo, promover medios al bucket público), irá:
  - en un módulo `server-only` propio;
  - con su verificación de autorización documentada aquí;
  - sin prefijo `NEXT_PUBLIC_`.
- **Inventario de funciones `SECURITY DEFINER`:** todas fijan `search_path = ''` y tienen `EXECUTE` explícito. La prueba `01` falla si alguna no lo fija, o si `anon` puede ejecutar una función fuera de las tres previstas: `submit_listing_inquiry`, `record_public_signal` y `open_features`, que solo dice qué funciones están abiertas.

## 7. Auditoría

- `audit_events` registra quién actuó (`actor_id` y `actor_kind`), la acción, el recurso, la revisión, el estado anterior y el nuevo, y el momento.
- Cubre: alta de activo, versión creada o enviada o reenviada, aprobada, con cambios pedidos o rechazada, autorización registrada o revocada, publicación o retiro, cambios de disponibilidad, y alta o baja de staff. Queda lista para el registro de ventas.
- **No copia datos personales ni texto libre.** Los mensajes al propietario y las notas internas viven en sus tablas, con su propia RLS.
- **Solo inserción** para todos los roles de la API, y un *trigger* lo impide también al dueño de la tabla. **No es inmutable frente a un superusuario:** puede desactivar *triggers*. Si se necesitara inmutabilidad fuerte, habría que exportar la bitácora a un almacenamiento externo de solo escritura.

## 8. Pruebas requeridas por el RFC y dónde están

| Escenario | Prueba |
|---|---|
| Acceso anónimo | `02_anonymous_access` (BD) · E2E `staff-auth` (redirección) |
| Autenticación válida, sesión y cierre | E2E `staff-auth-supabase` (requiere el stack real) |
| Autenticación inválida | E2E `staff-auth` (incluye sin JavaScript) · `staff-auth-supabase` |
| Sesiones vencidas o alteradas | E2E `staff-auth` (vencida sin renovación, cookie falsificada) · `staff-auth-supabase` (token alterado) |
| Acceso no autorizado y entre propietarios | `03_owner_isolation`, `04_revision_lifecycle` |
| Acceso del staff | `05_staff_privileges` |
| Escalada de privilegios | `05_staff_privileges`, unitarias `backend-foundations` |

El estado real de ejecución está en `docs/quality/rfc-003-verification.md`.
