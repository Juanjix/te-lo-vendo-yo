# Runbook — Despliegue de RFC-005 (actualizado en RFC-005.1)

**Para:** Juanjo. **Nada de esto se ejecutó** sobre infraestructura real; lo marcado «probado en local» sí se probó en el Supabase local.
**Objetivo:** llevar RFC-005 a producción **después** de validarlo en Staging.

Si un resultado no coincide con el esperado, **detenete** en ese paso.

> **Orden obligatorio:** [Staging](staging-setup.md) → lista de aceptación (paso 8) → autorización → producción.
> En Staging, los pasos 2 y 4 se reemplazan por los de su guía. **Este documento describe producción.**

> **Por qué el orden de los pasos 4 a 6 importa.** Al aplicar las migraciones, el panel de la versión anterior deja de funcionar: no sabe pedir el segundo factor que la base ya exige. Con el autenticador activado **antes** y el despliegue **enseguida**, ese corte dura minutos y nadie queda afuera. El catálogo público no se interrumpe.

## 1. Requisitos

- [ ] Lista de aceptación completa en Staging.
- [ ] El estado de RFC-004 en producción, verificado: sus migraciones están aplicadas, pero **no hay constancia de que se haya validado su funcionamiento**. [Runbook](rfc-004-deployment-runbook.md), paso 10.
- [ ] Un teléfono con una app de autenticación, y un segundo dispositivo para el respaldo.
- [ ] Docker abierto y espacio en disco, para la copia de seguridad.
- [ ] El repositorio de GitHub en **privado** (*Settings → General → Danger Zone*). Hoy es público, contra D-TEC-05: no se hace *push* hasta entonces.
- [ ] En Vercel, *Preview* ya apunta a Staging y no a producción ([paso 6](staging-setup.md#6-conectar-vercel-preview)). **Es lo que evita que un *push* toque la base de producción.**

## 2. Copia de seguridad

La misma del [paso 3 de RFC-004](rfc-004-deployment-runbook.md#3-copia-de-seguridad), fuera del repositorio.

## 3. Publicar la rama

Solo con el repositorio privado y *Preview* apuntando a Staging:

```bash
git push -u origin rfc-005-smart-listing
gh pr create --draft --base main --title "RFC-005: smart listing, owner portal and inquiries"
```

El *push* genera una *preview*; **no** aplica migraciones ni cambia producción: no hay ninguna automatización conectada a la base. El *merge* a `main` **sí** despliega producción.

## 4. Activar el segundo factor, antes de migrar

Cada persona del equipo, desde su computadora y con su propia contraseña:

```bash
node scripts/ops/enrol-staff-factor.mjs     # URL y clave publicable de producción
node scripts/ops/enrol-staff-factor.mjs     # otra vez, para el autenticador de respaldo
```

Usa la API pública de Supabase Auth, que ya existe en la base de RFC-004: el panel actual sigue funcionando. Requiere *Authentication → Multi-Factor → TOTP* encendido.

Comprobá en *SQL Editor* que **cada persona activa tenga dos**:

```sql
select u.email, count(f.id) filter (where f.status = 'verified') as factores
from public.staff_members s
join auth.users u on u.id = s.user_id
left join auth.mfa_factors f on f.user_id = s.user_id
where s.active group by u.email;
```

**Con alguien en cero, no migres.** Si no puede activarlo hoy, quitale el acceso con `select private.revoke_staff('<uuid>');` y devolvéselo después.

## 5. Migraciones y despliegue, sin pausa

Primero, comprobá el destino: `cat supabase/.temp/project-ref` tiene que mostrar producción.

```bash
pnpm exec supabase migration list --remote                    # 11 en ambos lados, 5 solo en local
pnpm exec supabase db push --remote --skip-vault --dry-run    # exactamente las cinco de abajo
pnpm exec supabase db push --remote --skip-vault
pnpm exec supabase migration list --remote                    # 16 en ambos lados
```

`20261222100000_staff_mfa` · `20261222100100_owner_portal` · `20261222100200_leads` · `20261222100300_product_events` · `20261223100000_feature_switches`

Nunca uses `--include-seed`, `--include-all`, `db reset --remote` ni `config push`: este último abriría el registro con los valores de desarrollo.

**Enseguida:** hacé *merge* **sin** las dos banderas y, cuando termine el despliegue, ingresá en `/admin` con contraseña y código.

## 6. Verificar la base

En *SQL Editor*; solo lee. Esperado: `0 | 0 | 0 | 0`.

```sql
select
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity) as tablas_sin_rls,
  (select count(*) from (values ('public.leads'), ('public.lead_notes'), ('public.product_events')) t(x)
   where has_table_privilege('anon', x, 'SELECT, INSERT, UPDATE, DELETE')) as visibles_para_anonimos,
  (select count(*) from public.leads) as consultas,
  (select count(*) from private.feature_switches where enabled) as funciones_abiertas;
```

## 7. Registro de propietarios

**Mantenelo cerrado** hasta tener todo esto. Con el registro abierto, cualquiera puede crear una cuenta por la API aunque el portal esté cerrado. No podría guardar nada, pero la cuenta existiría.

| Dónde, en Supabase | Valor |
|---|---|
| *Authentication → Emails → SMTP* | Proveedor propio. El incluido manda 2 correos por hora |
| *Emails → Templates* | *Confirm signup* y *Reset password*, con el contenido de `supabase/templates/` |
| *URL Configuration → Site URL* | La URL canónica. Los correos enlazan ahí, también los que se originan en la *preview* |
| *Sign In / Providers → Email* | Confirmación de correo encendida; 12 caracteres; mayúscula, minúscula y número |
| *Sign In / Providers → Phone* | Confirmación encendida, aunque no se use SMS |
| *Rate Limits* | Revisar correo, ingreso y verificación: todos los usuarios llegan desde las IP de Vercel |

Comprobá la configuración:

```bash
curl -s "https://bzggkesckrblfwgtwidt.supabase.co/auth/v1/settings" -H "apikey: <clave publicable>" \
  | grep -oE '"(disable_signup|mailer_autoconfirm|phone_autoconfirm)":[a-z]*'
```

- `mailer_autoconfirm` y `phone_autoconfirm`: `false`.
- `disable_signup`: `true` mientras esté cerrado.

Para probar el portal en la *preview* con el registro cerrado, creá una cuenta desde *Authentication → Users → Add user*.

## 8. Lista de aceptación (en Staging)

- [ ] Con la contraseña y sin el código, `/admin` lleva siempre a la verificación.
- [ ] Con el código se abren moderación, consultas e inventario.
- [ ] Propietario, desde un teléfono real: crear, tomar tres fotos, cortar la conexión, escribir, reconectar y ver «Guardado».
- [ ] Enviar, pedir una corrección, corregir, reenviar y aprobar.
- [ ] *Logs* sin errores 500 ni tiempos agotados.
- [ ] `/cuenta` y el formulario de consultas **no** aparecen en producción.

La lista completa está en [rfc-005.1-acceptance.md](../quality/rfc-005.1-acceptance.md). **En producción no se publica ni se carga nada ficticio**, ni siquiera para probar.

## 9. Abrir el portal o las consultas

Son **dos llaves**, y hacen falta las dos:

| Llave | Dónde | Qué hace |
|---|---|---|
| Variable | Vercel, *Production*: `TLV_ENABLE_OWNER_PORTAL`, `TLV_ENABLE_INQUIRIES` | Muestra u oculta las pantallas |
| Interruptor | La base, *SQL Editor* | **Rechaza las operaciones**, también las que llegan directo a la API o a Storage |

```sql
select private.set_feature('owner_portal', true, 'textos legales aprobados el …');
select private.set_feature('buyer_inquiries', true, 'textos legales aprobados el …');
```

Los dos interruptores nacen **cerrados** y cada cambio queda auditado. Abrirlos requiere: D-LEG-02 y D-LEG-03 aprobadas, los textos definitivos en `src/config/consents.ts` con una versión nueva, el paso 7 completo y una persona responsable de la bandeja.

## 10. Volver atrás

| Problema | Qué hacer |
|---|---|
| Portal o consultas | `select private.set_feature('owner_portal', false, 'motivo');` Corta **en el momento**, sin desplegar. Después, quitar la variable. Los datos se conservan y se pueden leer |
| Falla general del sitio | *Instant Rollback* en Vercel. El catálogo vuelve; el panel anterior queda **sin acceso**. Corré esta versión en tu computadora contra producción solo si hay que administrar algo urgente |
| Error en una migración | No editarla ni revertirla a mano: guardar el error y corregir con una nueva |

No quites la exigencia de segundo factor para salir del paso.

## 11. Autenticador perdido

**Si queda el de respaldo,** la persona entra con él y agrega otro en `/admin/seguridad`. No hace falta nada más.

**Si no queda ninguno,** verificá la identidad por teléfono o en persona, nunca por un correo recibido. Después, con la API administrativa de Supabase Auth, que es el mecanismo oficial:

1. *Settings → API Keys*: creá una clave secreta **temporal**.
2. `node scripts/ops/remove-staff-factors.mjs`. Pide la clave sin mostrarla, muestra la cuenta y exige escribir su correo para confirmar.
3. **Revocá la clave** apenas termine.
4. La persona ingresa con su contraseña y activa un autenticador nuevo en ese momento, y enseguida el de respaldo.

Si hay dudas sobre la contraseña, cambiala antes del paso 2.

**Último recurso,** solo si la API no responde, en *SQL Editor*:

```sql
begin;
delete from auth.mfa_factors where user_id = (select id from auth.users where email = '<correo>');
delete from auth.sessions    where user_id = (select id from auth.users where email = '<correo>');
commit;
```

Escribe en tablas internas de Supabase, que pueden cambiar sin aviso. Los dos caminos se probaron en local. Quien pueda entrar al Dashboard puede hacer esto: **esa cuenta también necesita segundo factor**.

## Operación diaria

- Revisar `/admin/moderacion` y `/admin/consultas`: **no hay avisos por correo**.
- Los propietarios tampoco reciben avisos: si pedís correcciones, contactalos.
- Las métricas se consultan con [rfc-005-metrics.sql](rfc-005-metrics.sql).
