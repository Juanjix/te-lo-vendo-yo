# Runbook — Despliegue de validación de RFC-005

**Para:** Juanjo. **Nada de esto se ejecutó** sobre infraestructura real; lo marcado «probado en local» sí se probó en el Supabase local.
**Objetivo:** probar RFC-005 en una *preview* de Vercel con el proyecto Supabase `bzggkesckrblfwgtwidt`.

Si un resultado no coincide con el esperado, **detenete** en ese paso.

> **Antes de empezar, dos cosas:**
> - La *preview* y la producción **comparten la base**. Al aplicar las migraciones, el panel de la versión anterior deja de funcionar hasta desplegar esta: exige un segundo factor que esa versión no sabe pedir. El catálogo público no debería cambiar.
> - Hacé los pasos 4 a 6 **seguidos, sin pausa**. Reservá una hora.

## 1. Requisitos

- [ ] RFC-004 validado en el proyecto alojado con su [runbook](rfc-004-deployment-runbook.md) (paso 10). No hay constancia de que se haya completado.
- [ ] Un teléfono con una app de autenticación y otro dispositivo para la segunda.
- [ ] Espacio en disco y Docker abierto, para la copia de seguridad.
- [ ] Confirmar que el repositorio de GitHub es privado. **Hoy figura como público**, contra lo decidido en D-TEC-05.

## 2. Copia de seguridad

La misma del [paso 3 de RFC-004](rfc-004-deployment-runbook.md#3-copia-de-seguridad), fuera del repositorio.

## 3. Publicar la rama y preparar la *preview*

```bash
git push -u origin rfc-005-smart-listing
gh pr create --draft --base main --title "RFC-005: smart listing, owner portal and inquiries"
```

En Vercel, para **Preview** y solo en esta rama:

| Variable | Preview | Producción |
|---|---|---|
| `TLV_ENABLE_OWNER_PORTAL` | `true` | **No definir** hasta aprobar los textos legales |
| `TLV_ENABLE_INQUIRIES` | `true` | **No definir** hasta aprobar los textos legales |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` | las de RFC-004 | las de RFC-004 |
| `NEXT_PUBLIC_SITE_URL` | URL de la rama | sin cambios |
| `TLV_CONTACT_WHATSAPP` | vacía | vacía hasta D-OPS-01 |
| `TLV_INDEXING` | `disallow` | `disallow` |

Volvé a desplegar y esperá a que el CI termine. Mantené **Vercel Authentication** activa en la *preview*.

## 4. Migraciones

```bash
pnpm exec supabase migration list --remote                    # 11 en ambos lados, 4 solo en local
pnpm exec supabase db push --remote --skip-vault --dry-run    # exactamente las cuatro de abajo
pnpm exec supabase db push --remote --skip-vault
pnpm exec supabase migration list --remote                    # 15 en ambos lados
```

`20261222100000_staff_mfa` · `20261222100100_owner_portal` · `20261222100200_leads` · `20261222100300_product_events`

Nunca uses `--include-seed`, `--include-all`, `db reset --remote` ni `config push`: este último abriría el registro con los valores de desarrollo.

## 5. Activar el segundo factor, enseguida

Hasta este paso la cuenta está protegida solo por la contraseña.

1. Abrí `/admin/ingresar` **en la *preview*** e ingresá.
2. Tocá **Configurar el autenticador**, escaneá el código y escribí los 6 números.
3. En `/admin/seguridad`, agregá el segundo autenticador.
4. Comprobá en *SQL Editor* que cada persona activa tenga al menos uno:

```sql
select u.email, count(f.id) filter (where f.status = 'verified') as factores
from public.staff_members s
join auth.users u on u.id = s.user_id
left join auth.mfa_factors f on f.user_id = s.user_id
where s.active group by u.email;
```

Si alguien no puede activarlo hoy, quitale el acceso con `select private.revoke_staff('<uuid>');` y devolvéselo después.

## 6. Verificar la base

En *SQL Editor*; solo lee. Esperado: `0 | 0 | 0`.

```sql
select
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity) as tablas_sin_rls,
  (select count(*) from (values ('public.leads'), ('public.lead_notes'), ('public.product_events')) t(x)
   where has_table_privilege('anon', x, 'SELECT, INSERT, UPDATE, DELETE')) as visibles_para_anonimos,
  (select count(*) from public.leads) as consultas;
```

## 7. Registro de propietarios

**Mantenelo cerrado** hasta tener todo esto. Con el registro abierto, cualquiera puede crear una cuenta por la API aunque la bandera esté apagada.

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

## 8. Lista de aceptación en la *preview*

- [ ] Con la contraseña y sin el código, `/admin` lleva siempre a la verificación.
- [ ] Con el código se abren moderación, consultas e inventario.
- [ ] Propietario, desde un teléfono real: crear, tomar tres fotos, cortar la conexión, escribir, reconectar y ver «Guardado».
- [ ] Enviar, pedir una corrección, corregir, reenviar y aprobar.
- [ ] *Logs* sin errores 500 ni tiempos agotados.
- [ ] `/cuenta` y el formulario de consultas **no** aparecen en producción.

**No publiques activos ficticios.** Terminá la prueba con el activo sin publicar y archivado. La consulta de un comprador necesita una ficha publicada: queda **pendiente** hasta el primer activo real autorizado.

## 9. Producción

Con la lista aprobada, hacé *merge* **sin** las dos banderas. Eso entrega el panel con segundo factor y mantiene cerrado lo que guarda datos de terceros.

Encender las banderas requiere: D-LEG-02 y D-LEG-03 aprobadas, los textos definitivos en `src/config/consents.ts` con una versión nueva, el paso 7 completo y una persona responsable de la bandeja.

## 10. Volver atrás

| Problema | Qué hacer |
|---|---|
| Portal o consultas | Quitar la bandera y volver a desplegar. Los datos se conservan |
| Falla general del sitio | *Instant Rollback* en Vercel. El catálogo vuelve; el panel anterior queda **sin acceso**: usá la *preview* para administrar |
| Error en una migración | No editarla ni revertirla a mano: guardar el error y corregir con una nueva |

No quites la exigencia de segundo factor para salir del paso.

## 11. Autenticador perdido

Solo si no queda ninguno. Verificá la identidad por teléfono o en persona, nunca por un correo recibido. Después, en *SQL Editor* (**probado en local**):

```sql
begin;
delete from auth.mfa_factors where user_id = (select id from auth.users where email = '<correo>');
delete from auth.sessions    where user_id = (select id from auth.users where email = '<correo>');
commit;
```

La persona ingresa con su contraseña y activa uno nuevo en ese mismo momento. Si hay dudas sobre la contraseña, cambiala antes. Quien pueda entrar al Dashboard de Supabase puede hacer esto: esa cuenta también necesita segundo factor.

## Operación diaria

- Revisar `/admin/moderacion` y `/admin/consultas`: **no hay avisos por correo**.
- Los propietarios tampoco reciben avisos: si pedís correcciones, contactalos.
- Las métricas se consultan con [rfc-005-metrics.sql](rfc-005-metrics.sql).
