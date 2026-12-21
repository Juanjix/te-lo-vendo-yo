# Runbook — Despliegue de validación de RFC-004

**Para:** Juanjo. **Nada de esto se ejecutó:** son pasos manuales sobre infraestructura real.
**Objetivo:** probar RFC-004 en una URL *preview* de Vercel contra el proyecto Supabase `bzggkesckrblfwgtwidt`. La producción no cambia hasta el paso 9.b.

> **Hay un solo proyecto Supabase.** La *preview* y la futura producción comparten base. Sirve ahora porque no hay clientes ni publicaciones. Antes de cargar datos de clientes, la *preview* necesita un proyecto propio.

Si algún resultado no coincide con el esperado, **detenete** en ese paso.

## 1. Rama y estado de Git

```bash
cd ~/Downloads/telovendoyo
nvm use 22
git switch rfc-004-inventory-marketplace
git status --short                      # vacío
git fetch origin
git log --oneline origin/main..HEAD     # solo commits de RFC-003 y RFC-004
pnpm install --frozen-lockfile
```

## 2. Proyecto remoto vinculado

```bash
cat supabase/.temp/project-ref          # bzggkesckrblfwgtwidt
pnpm exec supabase projects list        # ese proyecto figura como vinculado
```

Si no hay vínculo: `pnpm exec supabase login` y `pnpm exec supabase link --project-ref bzggkesckrblfwgtwidt`.

## 3. Copia de seguridad

Necesita Docker abierto. Guardala **fuera del repositorio**: puede tener datos personales.

```bash
umask 077
B=~/tlv-backups/$(date +%Y%m%d-%H%M); mkdir -p "$B"
pnpm exec supabase db dump --remote -f "$B/schema.sql"
pnpm exec supabase db dump --remote --data-only --use-copy -f "$B/data.sql"
pnpm exec supabase db dump --remote --role-only -f "$B/roles.sql"
ls -lh "$B"                             # tres archivos; schema.sql no puede pesar 0
```

- El plan gratuito de Supabase no ofrece copias automáticas para descargar; con Pro, mirá además *Database → Backups*.
- La copia no incluye los archivos de Storage ni garantiza las cuentas de Auth. Hoy hay una cuenta y ningún archivo (revisado el 20 de diciembre).

## 4. Migraciones locales y remotas

```bash
pnpm exec supabase migration list --remote
```

Esperado: las siete `20261215…` en ambos lados, y estas **cuatro solo en local**:

| Migración | Qué hace |
|---|---|
| `20261220120000_service_role_least_privilege` | `service_role` pasa a solo lectura |
| `20261220130000_staff_managed_inventory` | Inventario del equipo y vistas públicas |
| `20261220130100_staff_media_promotion` | Fotos y promoción a público |
| `20261221120000_publication_recovery` | Recuperación ante fallos, vencimiento de la autorización, `profiles` sin excepción |

Eran tres; la cuarta corrige lo que encontró esta auditoría. **Se aplican las cuatro juntas:** la app no funciona con tres.

## 5. Dry-run

```bash
pnpm exec supabase db push --remote --skip-vault --dry-run
```

Tiene que listar exactamente esas cuatro.

## 6. Aplicar

```bash
pnpm exec supabase db push --remote --skip-vault
```

Nunca agregues `--include-seed`, `--include-all` ni `--include-roles`, y nunca uses `supabase db reset --remote` ni `supabase config push`.

Si falla a mitad: no edites una migración aplicada. Guardá el error, corré de nuevo el paso 4 y se corrige con una migración nueva. El sitio actual no usa la base, así que no se ve afectado.

## 7. Confirmar

```bash
pnpm exec supabase migration list --remote      # 11 en ambos lados
```

En *SQL Editor*, esta consulta solo lee y tiene que devolver `0 | 0 | 0`:

```sql
select
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r'
     and has_table_privilege('service_role', c.oid, 'INSERT, UPDATE, DELETE, TRUNCATE')) as escritura_service_role,
  (select count(*) from public.public_listings) as publicaciones,
  (select count(*) from storage.objects where bucket_id = 'listing-media') as archivos_publicos;
```

**Cerrar el registro público** (hoy está abierto). En el Dashboard: *Authentication → Sign In / Providers →* desactivá **Allow new users to sign up** *→ Save*. Las cuentas existentes siguen entrando. Comprobalo:

```bash
curl -s "https://bzggkesckrblfwgtwidt.supabase.co/auth/v1/settings" \
  -H "apikey: <clave publicable>" | grep -o '"disable_signup":[a-z]*'     # true
```

Queda cerrado hasta RFC-005.

## 8. Variables de Vercel

*Project → Settings → Environment Variables.* Ninguna es secreta y ninguna clave privilegiada hace falta. Un cambio solo vale para despliegues **nuevos**.

| Variable | Propósito | Local | Preview | Producción |
|---|---|---|---|---|
| `SUPABASE_URL` | API de Supabase | Obligatoria para catálogo y `/admin`: `http://127.0.0.1:54321` | **Obligatoria**, limitada a esta rama | **Obligatoria**, recién en 9.b |
| `SUPABASE_PUBLISHABLE_KEY` | Clave publicable (`sb_publishable_…`). Va siempre junto con la anterior | La que imprime `pnpm db:status` | **Obligatoria**, limitada a esta rama | **Obligatoria**, recién en 9.b |
| `NEXT_PUBLIC_SITE_URL` | URL canónica, sin barra final. Se fija al compilar | `http://localhost:3000` | **Obligatoria:** URL de la rama | **Obligatoria:** `https://te-lo-vendo-yo.vercel.app` |
| `TLV_INDEXING` | Permite buscadores solo con `allow` | `disallow` | `disallow` | **`disallow`** hasta aprobar el lanzamiento |
| `TLV_CONTACT_WHATSAPP` | Número de consultas (D-OPS-01) | Opcional | Opcional; vacía = sin botón | Opcional, cuando se confirme |
| `TLV_ENABLE_PROTOTYPES` | Rutas `/preview/*` | No hace falta | Opcional; `true` solo si hay que mostrarlas | **No definir** o `false` |
| `TLV_ENABLE_DESIGN_LAB` | Ruta `/design-lab` | No hace falta | Opcional | **No definir** o `false` |
| `TLV_ALLOW_LOCAL_SUPABASE` | Permite un build de producción contra localhost | Solo para probar `pnpm start` | **No definir** | **No definir** |

- Nunca cargues una clave `sb_secret_…` ni `service_role`: la app la rechaza.
- `noindex` pide a los buscadores que no indexen. **No es control de acceso:** quien tenga la URL entra.
- *Settings → Deployment Protection*: dejá **Standard Protection** con Vercel Authentication, para que la *preview* exija ingreso.
- *Settings → Functions*: región cercana a la base y **Fluid Compute** activo.

## 9. Integrar la rama

**a. Preview.** El *push* crea la *preview*; no toca producción.

```bash
git push -u origin rfc-004-inventory-marketplace
gh pr create --draft --base main --title "RFC-004: inventory and marketplace"
```

En el PR corre el CI, que incluye Firefox y WebKit: es la primera vez que se prueban ahí. Con la URL de la rama, completá `NEXT_PUBLIC_SITE_URL` y volvé a desplegar.

**b. Producción.** Solo con la *preview* aceptada (paso 10), cargá las variables de producción y hacé *merge* del PR.

**Volver atrás:** en Vercel, *Deployments →* el anterior *→ Instant Rollback*. Las migraciones no se revierten y no hace falta: el sitio anterior no usa la base.

## 10. Verificar la aplicación

Con la sesión de Vercel iniciada, en la URL de la *preview*:

- [ ] `/` carga con su animación; `/maquinaria` y `/vehiculos` muestran el estado vacío, no un error.
- [ ] `/admin/inventario` sin sesión lleva al ingreso.
- [ ] Una contraseña incorrecta da un mensaje genérico.
- [ ] El ingreso correcto muestra el panel, sin aviso de fotos por borrar.
- [ ] `/design-lab` da 404.
- [ ] Los encabezados incluyen `x-robots-tag: noindex, nofollow`.
- [ ] Se puede crear un borrador, subir una foto tomada con el teléfono y quitarla.
- [ ] En *Logs* no hay errores 500 ni *timeouts*.

**No publiques activos ficticios.** Para no dejar rastro público, terminá el borrador de prueba con **Archivar**. La publicación completa se prueba con el primer activo real que tenga autorización firmada: publicar, abrir en una ventana privada, retirar y comprobar que la ficha da 404. Eso queda **pendiente** hasta tenerlo.

El resto de la lista manual está en [rfc-004-acceptance](../quality/rfc-004-acceptance.md#5-lista-manual).

## 11. Usuario administrador

Ya existe una cuenta con acceso; verificá primero con el `select` de abajo si alcanza. Para dar de alta otra:

1. *Authentication → Users → Add user → Create new user*, con el correo real y una contraseña larga y única. Funciona con el registro cerrado.
2. *SQL Editor*, con el correo cambiado:

```sql
select private.grant_staff(
  (select id from auth.users where email = '<correo>'),
  'Alta inicial, autorizada por <nombre>, <fecha>'
);
select u.email, s.active, s.granted_by, s.granted_at
from public.staff_members s join auth.users u on u.id = s.user_id;
```

Para quitar el acceso: `select private.revoke_staff('<uuid>');`. No existe otro camino. No uses las cuentas ni la contraseña del seed local.

## Operación diaria

- **Abrir el panel recupera fallos:** borra copias públicas que ninguna publicación usa y tienen más de diez minutos. Hacelo al menos una vez por día mientras se publique.
- Para revisar a mano, en *SQL Editor*: `select o.name, o.created_at from storage.objects o where o.bucket_id = 'listing-media' order by 2;`
- No borres archivos desde *Storage* en el Dashboard: usa permisos que saltan las protecciones y puede romper una ficha publicada.
