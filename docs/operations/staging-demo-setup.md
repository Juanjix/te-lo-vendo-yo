# Staging y demo: procedimiento reducido para Juanjo

RFC-006.2A, recuperación. Resume en cinco pasos lo que hay que hacer **fuera del repositorio** para tener una demo persistente que **nunca** toque producción. El detalle completo está en [infrastructure-sync-runbook.md](infrastructure-sync-runbook.md); la sincronización de producción no forma parte de esta fase.

> Ninguno de estos pasos se ejecutó. Los pasos A, B, C y E los hacés vos en los paneles de Vercel y Supabase. El paso D lo puede correr Claude, solo después de que confirmes el *project ref* de Staging y lo autorices por escrito. En el chat no hacen falta contraseñas, claves `secret` ni el secreto del segundo factor.

## Estado de partida (22/12/2026)

| | Hoy |
| --- | --- |
| Producción (Vercel) | `main` @ `dcc816f`, base `bzggkesckrblfwgtwidt` con 11 de 26 migraciones |
| *Preview* existente | `rfc-006.1-owner-acquisition` @ `7025e99`. Según [staging-setup.md](staging-setup.md), las *previews* usan la base de producción (sin confirmar en el panel) |
| Staging | No existe |
| Rama local | 9 commits sin publicar, con código que necesita las 26 migraciones |

## Paso A — Separar las *previews* de producción

**Por qué primero:** hoy cualquier `git push` a cualquier rama crea una *preview* que, según la documentación, apunta a la base de producción.

1. **Vercel → proyecto → Settings → Environment Variables.** Mirá qué valor tienen `SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY` en el ámbito **Preview**.
   - Si es la URL de producción (`https://bzggkesckrblfwgtwidt.supabase.co`), **quitalas del ámbito Preview** y dejalas solo en *Production*. Sin esas variables, una *preview* muestra el sitio sin datos y no puede escribir en ninguna base.
2. En el mismo panel, confirmá que `TLV_ENABLE_OWNER_PORTAL`, `TLV_ENABLE_INQUIRIES` y `TLV_ENABLE_SELLER_REQUESTS` **no** estén en *Preview* ni en *Production*.
3. **Settings → Deployment Protection:** dejá activa la protección de Vercel (*Vercel Authentication*) para las *previews*. Así solo las ven personas de tu equipo de Vercel.
4. **Deployments:** la *preview* de `7025e99` conserva las variables con las que se creó, porque un cambio de variables solo afecta a los despliegues nuevos.
   - Abrí sus *Runtime Logs*. Si ves errores de tablas o funciones inexistentes, apunta a producción.
   - En ese caso, borrala, o al menos confirmá que está protegida.

**Qué me decís después:** «Paso A hecho» y qué encontraste en el punto 1: la URL de *Preview* era producción, era otra o no había.

## Paso B — Crear el proyecto de Staging

1. **Supabase → New project**, en la misma organización que producción.
   - Nombre sugerido: `te-lo-vendo-yo-staging`.
   - Región: la misma que producción (`us-east-2`).
   - Plan gratuito alcanza para la demo.
2. Guardá la contraseña de la base **en tu gestor de contraseñas**, no en el chat.
3. **Authentication → Providers → Email:** igual que producción. Si los correos de confirmación no salen, dejá la confirmación como esté en producción y lo resolvemos en el paso E.

**Qué me decís después:** el **_project ref_** de Staging. Son 20 letras; está en la URL del panel y no es secreto.

## Paso C — Variables de Vercel solo para la demo

La demo vive en una rama propia, `demo`, y solo esa rama ve Staging.

1. **Settings → Environment Variables → Add**, ámbito **Preview**, con «Git branch» = `demo`:

| Variable | Valor |
| --- | --- |
| `SUPABASE_URL` | `https://<ref-de-staging>.supabase.co` |
| `SUPABASE_PUBLISHABLE_KEY` | La clave **publicable** de Staging (*Settings → API Keys*). Nunca la `secret` |
| `NEXT_PUBLIC_SITE_URL` | La URL fija de la rama: `https://<proyecto>-git-demo-<equipo>.vercel.app`, la que muestra Vercel |
| `TLV_INDEXING` | `disallow` |
| `TLV_CONTACT_WHATSAPP` | `573000000000` (número inválido a propósito) |

2. No agregues las banderas `TLV_ENABLE_*` todavía: el paso E dice cuándo.

**Qué me decís después:** «Paso C hecho». Nada más: los valores quedan en Vercel.

## Paso D — Migraciones de Staging (lo corre Claude, con tu autorización)

Lo que haría, en este orden:

1. **Verificar el destino.** Una carpeta de trabajo **aparte**, nunca la del repositorio, porque esa está vinculada a producción. Se vincula al *ref* que me diste y se comprueba que no es `bzggkesckrblfwgtwidt`.
2. **Copiar las 26 migraciones** desde el commit (`git show`), con finales de línea LF. Las copias locales de 5 migraciones tienen CRLF.
3. **Simulación** (`supabase db push --dry-run`): tiene que listar 26 migraciones y ningún seed. Te muestro la lista.
4. **Con tu segundo «sí»**, aplicar las 26 migraciones.
5. **Comprobar** que `supabase migration list` muestra 26 de 26 y que las pruebas de seguridad del esquema pasan contra Staging en modo solo lectura.

Para el paso 1 necesito una sesión de Supabase CLI con acceso a esa organización (ya existe en este equipo) y la contraseña de la base de Staging. **No me la des en el chat:** la escribís vos en la terminal cuando la CLI la pida, o la ponés en la variable `SUPABASE_DB_PASSWORD` de tu sesión.

**Compatibilidad:** el código de la rama necesita las 26 migraciones, y la simulación confirma que no falta ninguna. Detalle por RFC en [migration-status.md](migration-status.md) y [environment-compatibility-matrix.md](environment-compatibility-matrix.md).

## Paso E — Despliegue de demo persistente

1. **Cuentas demo en Staging:** creá vos, por la app de la rama `demo` o por *Authentication → Users*, dos usuarios:
   - uno del equipo, por ejemplo `equipo.demo@<un dominio tuyo>`;
   - uno propietario.

   Las contraseñas, en tu gestor. No se usa `supabase/demo/accounts.sql`, que tiene contraseñas públicas.
2. **Membresía del equipo y segundo factor:** el miembro del equipo se activa con `private.grant_staff()` (*SQL editor* de Staging, como DBA) y registra su segundo factor en `/admin`.
3. **Interruptores:** en el *SQL editor* de Staging, `select private.set_feature('<nombre>', true, 'demo en Staging');` para los seis interruptores. Después agregá en Vercel, solo en la rama `demo`, las tres banderas `TLV_ENABLE_*` = `true`.
4. **Publicar la rama `demo`:** es un `git push` a GitHub, así que necesita tu autorización. Crea la *preview* con URL fija y protección de Vercel.
5. **Cargar el dataset de demostración** desde tu computadora, con las variables de [demo-dataset-guide.md](demo-dataset-guide.md) §4.3: `TLV_DEMO_STAGING_PROJECT`, `TLV_SHOWCASE_CONFIRM` y las credenciales de la cuenta del equipo **en tu terminal**. Lo corrés vos, o yo con tu autorización y el *ref* confirmado.

**Pendiente de código, fuera de este paso:** la franja «DEMO · INVENTARIO FICTICIO» todavía no existe. Ver [demo-dataset-guide.md](demo-dataset-guide.md) §6.

## Resumen: qué necesito de vos

| Paso | Lo hacés vos | Me decís |
| --- | --- | --- |
| A | Variables de *Preview*, protección, *preview* vieja | «A hecho» y qué valor tenía `SUPABASE_URL` en *Preview* |
| B | Crear el proyecto | El *project ref* de Staging |
| C | Variables de la rama `demo` | «C hecho» |
| D | Nada en el panel | «Autorizo migrar Staging `<ref>`», y después un segundo «sí» tras ver la simulación |
| E | Cuentas, `grant_staff`, interruptores | «Autorizo publicar la rama `demo`» y quién corre la carga |

Nada de esto toca producción ni su base.

## Anexo — Comandos preparados (sin ejecutar)

Preparados el 23/12/2026 para cuando exista el *ref* de Staging. **No se corrió ninguno.** Ninguno usa la carpeta del repositorio como destino, ni toca producción.

### D. Migraciones

```bash
REF=<ref de Staging>                       # el que pasa Juanjo, copiado del panel
[ "$REF" = bzggkesckrblfwgtwidt ] && { echo 'Es PRODUCCIÓN: no seguir'; exit 1; }
COMMIT=$(git rev-parse HEAD)               # el commit revisado, anotado en el informe
W=$(mktemp -d)/staging && mkdir -p "$W/supabase/migrations"
git show "$COMMIT:supabase/config.jsonc" > "$W/supabase/config.jsonc"
for f in $(git ls-tree --name-only "$COMMIT" supabase/migrations/); do
  git show "$COMMIT:$f" > "$W/$f"
done
perl -pi -e 's/\r\n/\n/' "$W"/supabase/migrations/*.sql   # LF, como en Git
ls "$W/supabase/migrations" | wc -l                        # 26
supabase link --project-ref "$REF" --workdir "$W"          # la contraseña la escribe Juanjo
supabase db push --dry-run --workdir "$W"                  # 26 migraciones, ningún seed
# Solo con el segundo «sí»:
supabase db push --workdir "$W"
supabase migration list --workdir "$W"                     # 26 de 26, local y remoto
```

**Prohibido en este destino:** `db reset`, `--include-seed`, `--include-all`, `config push`, `migration repair`.

### Verificaciones después de migrar

- `supabase migration list`: las 26, sin diferencias.
- En el *SQL editor*, solo lectura: `select count(*) from public.assets;` da 0 (Staging nuevo, sin seed). También `select feature, enabled from private.feature_switches;` (todos apagados hasta el paso E.3).
- La app de la rama `demo` abre `/`, `/maquinaria` y `/admin/ingresar` sin error de base.

### E.5. Carga del dataset

Se corre en la terminal de quien carga. Las claves no pasan por el chat:

```bash
export TLV_DEMO_URL=https://<url fija de la preview demo>
export SUPABASE_URL=https://$REF.supabase.co
export SUPABASE_PUBLISHABLE_KEY=<clave publicable de Staging>
export TLV_DEMO_STAGING_PROJECT=$REF
export TLV_SHOWCASE_CONFIRM=cargar-demo-en-$REF
export TLV_DEMO_STAFF_EMAIL=<cuenta del equipo de Staging>
read -rs TLV_DEMO_STAFF_PASSWORD && export TLV_DEMO_STAFF_PASSWORD
read -rs TLV_DEMO_STAFF_TOTP_SECRET && export TLV_DEMO_STAFF_TOTP_SECRET
node scripts/demo/showcase/fetch-media.mjs   # 83 fotos; no descarga lo que ya está
node scripts/demo/seed-showcase.mjs          # primera corrida: ~329 operaciones
node scripts/demo/verify-showcase.mjs        # «Todo en orden.», 22 comprobaciones
node scripts/demo/seed-showcase.mjs          # segunda corrida: «Operaciones nuevas: 0»
```

Las tres protecciones de [demo-dataset-guide.md](demo-dataset-guide.md) §4 se comprueban antes de escribir. Si la app nombra otra base, o falta la confirmación, la carga se detiene.

**Bloqueo conocido:** si la *preview* tiene la protección de despliegues de Vercel, el navegador de la carga ve la pantalla de acceso y no puede subir las fotos ni publicar. Hay dos salidas, que se deciden antes del paso E.5:

- correr la carga con la protección desactivada unos minutos;
- agregar a los scripts el encabezado de *Protection Bypass for Automation*. Es un cambio de código pequeño, todavía no hecho.
