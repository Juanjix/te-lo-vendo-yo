# Auditoría de infraestructura (RFC-006.2A, addendum 01)

22 de diciembre de 2026. **Solo lectura.** No hubo *push*, migraciones, despliegues, cambios de interruptores ni escritura en ningún entorno remoto. Detalle: [migraciones](migration-status.md) · [despliegues](deployment-status.md) · [matriz](environment-compatibility-matrix.md) · [runbook](infrastructure-sync-runbook.md).

## 1. Resumen

| Pregunta | Respuesta, con evidencia |
|---|---|
| ¿Qué versión hay en local? | Rama `rfc-006.1-owner-acquisition`, HEAD `2409411`: RFC-003 a RFC-006.1 completos, 26 migraciones |
| ¿Qué hay en GitHub? | `main` = `dcc816f` (RFC-004). `rfc-006.1-owner-acquisition` = `7025e99` («RFC-006 WIP», 40 commits sobre `main`, ya incluye las 26 migraciones). El local está **6 commits adelante** y 0 atrás |
| ¿Qué migraciones tiene Supabase? | Producción: **11 de 26** (RFC-003 y RFC-004). Staging: **no existe** |
| ¿Qué esquema espera la aplicación? | `main`: las 11. La rama: las 26 |
| ¿Qué hay en Vercel? | Producción: `main` @ `dcc816f` (21/12, *build* correcto). *Preview*: `7025e99` (22/12, *build* correcto) |
| ¿Qué funciona en el sitio? | RFC-004 con el catálogo **vacío**. Portal, asesorías, captación y servicios: 404 |
| ¿Hay deriva de esquema en producción? | No en tablas, funciones, vistas ni políticas. Sí en los permisos de dos secuencias (menor, revisión manual) |
| ¿Qué falta para sincronizar? | Cortar las *previews* contra producción → crear Staging → migrar por etapas → conectar *previews* → *push* → aceptación → producción. Todo con autorización |

## 2. Local y GitHub

| Control | Resultado |
|---|---|
| Rama actual / *upstream* | `rfc-006.1-owner-acquisition` → `origin/rfc-006.1-owner-acquisition` |
| HEAD local | `2409411` («demo: RFC-006.1 business experience videos…») |
| HEAD remoto de la rama | `7025e99` («RFC-006 WIP») |
| Commits locales sin *push* | 6: `4e94e2a`, `9122d2d`, `7615681`, `c867a37`, `d280a44`, `2409411` |
| Commits remotos sin incorporar | 0 |
| Ramas remotas | `main` y `rfc-004-inventory-marketplace` (las dos en `dcc816f`), `rfc-006.1-owner-acquisition` |
| Ramas solo locales | `develop`, `rfc-005-smart-listing`, `rfc-006-commercial-operations` (sin *upstream*) |
| Rama de producción en Vercel | `main` (rama por defecto; confirmar en el *dashboard*) |
| Estrategia | Una rama por RFC que se encadena con la anterior; *merge* a `main` por PR (solo RFC-004, PR #1). RFC-005, 006 y 006.1 viajan juntos en la rama de 006.1 |
| *Working tree* | Limpio al empezar (antes de esta auditoría) |
| Cambios de esquema pendientes | Las 15 migraciones de RFC-005 a 006.1. Ya están en GitHub (en `7025e99`); los 6 commits locales **no** agregan migraciones |
| Visibilidad | **Pública**, autorizada por Juanjo para esta etapa. No se cambió |
| CI (GitHub Actions) | Corre en cada PR y en cada *push* a `main`, **sin base de datos** (las suites con base se omiten). La rama de 006.1 no tiene PR, así que nunca pasó por CI. Último resultado en `main`: `failure` (E2E de Firefox, WebKit y WebKit móvil; Chromium y `quality` aprobados) |

**Secretos y datos sensibles** (búsqueda en el diff pendiente y en todo lo versionado):

- Sin claves `sb_secret_`, `service_role`, JWT, claves privadas ni `.env` versionados (solo `.env.example`).
- Sin correos personales.
- La contraseña de las cuentas `@tlv.test` y el secreto TOTP de la demo son **públicos a propósito**: solo valen en local y nunca se usan fuera.
- La referencia del proyecto de producción aparece en *runbooks* y en `scripts/demo/target.mjs` (que la usa para **negarse**). No es un secreto, pero identifica la URL de la base.
- Los videos y sus versiones para WhatsApp están ignorados (`evidence/rfc-006.1/video/*.mp4`, `…/whatsapp/`). `.env.local` está ignorado.

## 3. Supabase

| Proyecto | Ref | Estado | Uso |
|---|---|---|---|
| `te-lo-vendo-yo` | `bzggkesckrblfwgtwidt` | `ACTIVE_HEALTHY`, `us-east-2`, Postgres 17.12 | **Producción**; vinculado en `supabase/.temp` |
| Otros 3 proyectos de la cuenta | — | 2 inactivos, 1 activo | Ajenos a este repositorio |
| Staging | `mvvxgvqwxlpuksrvbhnu` | Creado el 30/12; 28 de 28 migraciones, sin datos (ver §7) | — |

La carpeta `supabase/.temp` quedó vinculada a producción el 18/12 y fija las versiones del servidor remoto (por ejemplo, PostgREST v17.1). Por eso `supabase start` falla en esta carpeta («imagen no encontrada»): las pruebas locales usan una copia sin `.temp`. **Riesgo:** cualquier comando con `--remote` o `--linked` desde la carpeta del repositorio apunta a producción.

### 3.1 Compatibilidad por RFC en producción

| RFC | Estructuras | Estado en producción |
|---|---|---|
| RFC-003 | Perfiles, activos, revisiones, auditoría, Storage, proyecciones públicas, permisos mínimos | ✅ Aplicado y sin deriva (salvo las secuencias) |
| RFC-004 | Inventario del equipo, promoción de fotos, recuperación de publicaciones | ✅ Aplicado; sin publicaciones |
| RFC-005 | Segundo factor del equipo (`is_staff` con `aal2`), portal, consultas, eventos | ⛔ Sin aplicar. Hoy **un miembro del equipo entra con contraseña sola**: el segundo factor obligatorio llega con la migración 12 |
| RFC-005.1 | Interruptores en la base (`private.feature_switches`) | ⛔ Sin aplicar. La tabla no existe |
| RFC-006 | Oportunidades, ofertas, reservas, ventas, comisiones, asesorías, avisos, claves de operación | ⛔ Sin aplicar |
| RFC-006.1 | Captación, propuestas, órdenes, cobros | ⛔ Sin aplicar |

### 3.2 Interruptores (`private.feature_switches`)

| Interruptor | Qué habilita | Local (seed y demo) | Staging | Producción | Depende de | Riesgo de abrirlo |
|---|---|---|---|---|---|---|
| `owner_portal` | Escritura del propietario: activos, borradores, fotos | Abierto | No existe | La tabla no existe; al migrar nace **cerrado** | 13, 16 | Recibe datos personales sin textos legales (D-LEG) |
| `buyer_inquiries` | Consultas de compradores | Abierto | — | Ídem | 14, 16 | Ídem |
| `seller_requests` | Formulario público de asesoría | Abierto | — | Ídem | 20 | Ídem, y promesas de servicio sin contrato |
| `manual_contacts` | Anotar a mano a alguien que no llenó un formulario | Abierto | — | Ídem | 17, 25 | Datos sin autorización (decisión 19) |
| `commissions` | Registrar comisiones y sus pagos | Abierto | — | Ídem | 19 | Cobrar sin contrato firmado (decisión 17) |
| `owner_acquisition` | Captación, propuestas, órdenes, cobros del servicio | Abierto | — | Ídem | 25, 26 | Condiciones del servicio sin revisión legal (16) |

Las banderas de Vercel (`TLV_ENABLE_*`) son la **segunda llave**: ver [deployment-status.md](deployment-status.md) §3.

## 4. Riesgos

| # | Riesgo | Severidad | Qué hacer |
|---|---|---|---|
| R-1 | Las *previews* de Vercel usan la base de producción (según staging-setup) y la *preview* de la rama tiene código de 26 migraciones | Alta | Runbook paso 0, antes de cualquier *push* |
| R-2 | No existe Staging: nada de RFC-005 a 006.1 se probó en internet | Alta | Crearlo, con autorización |
| R-3 | Producción **sin segundo factor obligatorio** hasta aplicar RFC-005 | Media | Es el estado de RFC-004; se corrige al migrar |
| R-4 | `supabase/.temp` vinculado a producción en la carpeta de trabajo | Media | Staging en carpeta aparte; verificar el *ref* siempre |
| R-5 | Un *merge* a `main` antes de migrar rompería el panel y las páginas nuevas en producción | Alta | Migrar primero; runbook §11 |
| R-6 | Permisos de más sobre dos secuencias | Baja | Migración nueva de corrección |
| R-7 | CRLF en cinco migraciones de la copia de trabajo | Baja | Aplicar desde copias con LF |
| R-8 | CI en rojo en `main` (WebKit y Firefox) y sin base de datos | Media | Revisar antes de usar CI como garantía |
| R-9 | Repositorio público con *runbooks* que nombran la base de producción | Baja (autorizado) | Ningún secreto en el repositorio |

## 5. Qué no se pudo verificar

- **Vercel por dentro** (variables, rama de producción, SHA activo, protección): no hay CLI ni sesión. La lista está en [deployment-status.md](deployment-status.md) §5.
- **Configuración de Auth del proyecto alojado** (registro abierto, TOTP, URL del sitio): solo en el *dashboard* de Supabase.
- **Datos de producción**: no se leyeron. El catálogo público está vacío; si hay cuentas o borradores, no se sabe.

## 6. Actualización del 29/12/2026 (solo lectura)

| Control | Resultado |
| --- | --- |
| Rama local | `rfc-006.1-owner-acquisition` @ `6f2558f`, limpia, 0 adelante y 0 atrás de `origin` |
| GitHub | Juanjo publicó la rama el 29/12 (`7025e99` → `6f2558f`). `main` y `rfc-004-inventory-marketplace` siguen en `dcc816f`. Sin PR de la rama, así que sin CI |
| Vercel, *preview* | Construyó `6f2558f` el 29/12 a las 18:54 UTC (*status* `success`). Su URL y sus variables solo se ven con sesión de Vercel: **no se pudo comprobar a qué base apunta** |
| Vercel, producción | `te-lo-vendo-yo.vercel.app` 200; CSP con `bzggkesckrblfwgtwidt` y sin `unsafe-*`; `/cuenta` y `/admin/captacion` 404 (banderas apagadas) |
| Supabase, producción | `ACTIVE_HEALTHY`; `migration list --remote`: 11 de 26, última `20261221120000`, ninguna solo remota. Sin cambios desde el 22/12 |
| Supabase, Staging | Sigue sin existir |
| Despliegues anteriores | Las *previews* de `7025e99` y `6f2558f` conservan las variables con que se construyeron. Si el paso 0 no se hizo antes del 29/12, **R-1 está activo** en las dos |

R-1 pasa de «riesgo antes del *push*» a «revisar ya»: la rama se publicó. El procedimiento de la demo en línea está en [online-demo-procedure.md](online-demo-procedure.md).

## 7. Staging creado (30/12/2026)

Lo autorizó Juanjo («Creá el Staging, la producción no se toca»). Producción no se tocó.

| Dato | Valor |
|---|---|
| Proyecto | `te-lo-vendo-yo-staging`, *ref* `mvvxgvqwxlpuksrvbhnu` |
| Organización y región | La misma de producción, `us-east-2`, tamaño por defecto |
| Estado | **28 de 28 migraciones** (30/12, autorizadas por Juanjo), **dataset de demostración cargado** (20 publicaciones), una cuenta de equipo sintética, interruptores encendidos solo aquí |
| Carpeta de trabajo | `.demo-media/staging` (ignorada por Git), vinculada solo a Staging, con copia de `supabase/migrations` y `supabase/templates` |
| Contraseña de la base | Fuera del repositorio, en el perfil del usuario (modo 600). No se imprime ni se documenta |

Precauciones aprendidas al crearlo:

- La CLI 3.6 apunta por defecto a la pila **local** (`127.0.0.1:54322`, que en esta máquina es de otro proyecto). Todo comando remoto lleva `--remote` y se revisa la línea `Target:` antes de seguir.
- La etiqueta «production» que muestra la CLI es la clasificación de Supabase, no la nuestra.
- R-4 sigue: `supabase/.temp` de la carpeta del repositorio está vinculado a producción desde el 18/12. Nunca correr `supabase db push` desde la raíz.

Migraciones aplicadas con `supabase db push --workdir .demo-media/staging --remote=mvvxgvqwxlpuksrvbhnu`, sin `--include-seed`, `--include-all` ni `--include-roles`, después de una simulación (`--dry-run`) que mostró el mismo destino. Verificación de solo lectura (`default_transaction_read_only`):

| Comprobación | Resultado |
|---|---|
| Historial de migraciones | 28 |
| Tablas de `public` sin RLS | 0 |
| Funciones `SECURITY DEFINER` sin `search_path` | 0 |
| Buckets | `asset-drafts`, `asset-documents`, `listing-media` (público) |
| Interruptores | Los seis apagados |
| Filas en `assets`, `listings` y `auth.users` | 0, 0 y 0 |

La configuración de Auth de `supabase/config.jsonc` no se subió (no se usa `config push`). La URL del sitio y las redirecciones de Staging se fijan en el panel cuando exista la *preview*.

### Cuenta de equipo (30/12, autorizada por Juanjo)

`staff@tlv.test` («Equipo Staging»), creada como en `supabase/demo/accounts.sql`: usuario confirmado en la base (no se envió ningún correo), membresía con `private.grant_staff()` y un factor TOTP verificado. La contraseña y el secreto TOTP se generaron al azar y están fuera del repositorio, en el perfil del usuario (modo 600), con los nombres de variable que espera la carga de la demo (`TLV_DEMO_STAFF_*`). No se encendió ningún interruptor.

| Comprobación (API real de Staging) | Resultado |
|---|---|
| Ingreso con contraseña | 200, `aal1` |
| Segundo factor | 200, `aal2` |
| `staff_session_state()` con `aal1` y con `aal2` | `needs-second-factor` y `staff` |
| `commercial_today()` con `aal1` y con `aal2` | 403 y 200 |
| `staff_inventory` sin sesión | 401 |

### Interruptores y demo (30/12, autorizados por Juanjo)

Los seis interruptores se encendieron **solo en Staging** con `private.set_feature` (motivo «staging: demo autorizada por Juanjo 30/12/2026»). Producción sigue con todo apagado.

La demo se cargó desde una copia local de la app (`next start --port 3520`, con las variables de Staging y sin `TLV_ALLOW_LOCAL_SUPABASE`; la CSP nombra solo `mvvxgvqwxlpuksrvbhnu`):

```bash
TLV_DEMO_URL=http://localhost:3520 TLV_DEMO_STAGING_PROJECT=mvvxgvqwxlpuksrvbhnu \
TLV_SHOWCASE_CONFIRM=cargar-demo-en-mvvxgvqwxlpuksrvbhnu node scripts/demo/seed-showcase.mjs
```

- La primera corrida hizo 47 operaciones y se cortó: la octava publicación no confirmó en 60 s, sin error en la app. La segunda continuó sola, con 282 operaciones: 329 en total, igual que en local.
- `verify-showcase`: **20 de 22**. Las dos que fallan son la desviación ya conocida (7 vehículos con 2 fotos en lugar de 3 a 5).
- Hay 62 fotos públicas en `listing-media` con su variante de 2400 px (comprobada: 200, 385 KB). La ficha muestra los datos técnicos.
- `scripts/demo/target.mjs` ahora lee las variables de cada cuenta solo cuando se usan, porque la carga entra únicamente como equipo y Staging no tiene cuenta propietaria.
- Retiro: `cleanup-showcase.mjs` con las mismas variables (sin `--yes` solo lista). Los historiales quedan, como en cualquier base compartida.

### Preview de Vercel contra Staging (30/12, autorizada por Juanjo)

- **R-1 descartado.** Antes de cambiar nada, `vercel env ls` (CLI con `npx`, sin agregarla al proyecto) mostró que las cinco variables existentes son solo de Production y Preview no tenía ninguna. La CSP de una preview anterior (leída con `vercel curl`) no nombraba ninguna base de Supabase. Las previews nunca usaron producción.
- Se agregaron `SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY` de Staging, marcadas como sensibles, **solo** para Preview de la rama `rfc-006.1-owner-acquisition`. Las variables de Production no cambiaron.
- El proyecto de Vercel se vinculó desde `.demo-media/staging` (ignorada por Git), no desde la raíz del repositorio.
- *Push* de la rama (`01526a1..b8b76d2`). La preview de `b8b76d2` está lista. Su CSP nombra `mvvxgvqwxlpuksrvbhnu`, el catálogo y las fichas muestran la demo con fotos de Staging, y no hay ninguna referencia a producción.
- Las previews tienen la protección de Vercel (inicio de sesión del equipo de Vercel). Para mostrarla a alguien de fuera hace falta un enlace para compartir desde el panel.
- En la preview, las banderas `TLV_ENABLE_*` no están definidas, así que portal, consultas y asesorías siguen cerrados ahí aunque los interruptores de Staging estén encendidos (dos llaves).
- Con el *push* no corrió ningún flujo de GitHub Actions (solo Vercel). Las E2E por CI siguen pendientes.
