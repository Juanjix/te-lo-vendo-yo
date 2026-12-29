# Demo en línea: procedimiento definitivo (sin ejecutar)

RFC-006.2A, 29/12/2026. **No se ejecutó ningún paso.** Cada paso que escribe en Supabase, Vercel o GitHub necesita una autorización explícita de Juanjo, dada después de leer este documento. Los comandos exactos están en el anexo de [staging-demo-setup.md](staging-demo-setup.md); acá va el orden, quién hace cada paso y cómo se comprueba.

## Estado de partida (leído el 29/12/2026)

| Entorno | Estado | Fuente |
| --- | --- | --- |
| Producción, Supabase | `bzggkesckrblfwgtwidt`, `ACTIVE_HEALTHY`, **11 de 26** migraciones, ninguna solo remota | `supabase migration list --remote` (lectura) |
| Producción, Vercel | `te-lo-vendo-yo.vercel.app` responde 200; CSP nombra `bzggkesckrblfwgtwidt`, sin `unsafe-*`; `/cuenta` y `/admin/captacion` dan 404 | `curl` de cabeceras |
| Staging | **No existe** | `supabase projects list` |
| GitHub | `main` = `dcc816f`; `rfc-006.1-owner-acquisition` = `6f2558f` (publicado por Juanjo el 29/12) | `git ls-remote` |
| *Preview* de `6f2558f` | Vercel la construyó el 29/12 a las 18:54 UTC (*status* `success`). **No se sabe a qué base apunta**: su URL solo se ve con sesión de Vercel | *Commit status* en GitHub |

**Riesgo R-1 sin cerrar:** si el paso A (variables de *Preview*) no se hizo antes del *push*, la *preview* de `6f2558f` tiene código de 26 migraciones contra la base de producción de 11. No puede romper tablas, porque la app no migra. Pero puede mostrar errores, y su panel aceptaría a un miembro del equipo **sin segundo factor**, porque producción todavía no tiene RFC-005. Hay que revisarla primero (paso 0).

## Los 15 pasos

| # | Paso | Quién | Cómo se comprueba |
| --- | --- | --- | --- |
| 0 | **Previews fuera de producción.** Paso A de staging-demo-setup: quitar `SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY` del ámbito *Preview* si son de producción, y revisar las *previews* de `7025e99` y `6f2558f` (protegidas, o borradas si apuntan a producción) | Juanjo, en Vercel | Juanjo dice qué valor había. En una *preview* nueva, la CSP no nombra `bzggkesckrblfwgtwidt` |
| 1 | **Supabase Staging independiente.** Paso B: proyecto nuevo, `us-east-2`, contraseña en el gestor | Juanjo | Aparece en `supabase projects list` |
| 2 | **Verificar la referencia.** La que pasa Juanjo, comparada con la lista de proyectos y distinta de `bzggkesckrblfwgtwidt`. Carpeta de trabajo temporal, nunca la del repositorio (vinculada a producción) | Claude | `cat <carpeta>/supabase/.temp/project-ref` |
| 3 | **Simulación de migraciones.** `db push --dry-run` desde copias LF de `git show <commit>` | Claude, con la 1.ª autorización | Lista exactamente 26 y ningún seed |
| 4 | **Migraciones autorizadas.** `db push` | Claude, con la 2.ª autorización | `migration list`: 26 de 26. `feature_switches`: todos `false` |
| 5 | **Cuentas demo y segundo factor.** Una cuenta del equipo y una propietaria, con contraseñas del gestor, nunca las `@tlv.test`. `private.grant_staff()` en el *SQL editor*; el segundo factor se registra en `/admin` | Juanjo | `/admin` pide el código y lo acepta |
| 6 | **Rama `demo` y variables de Vercel.** Paso C: variables solo *Preview* con *Git branch* = `demo`. Después, los seis interruptores en Staging (`private.set_feature`) y las tres `TLV_ENABLE_*` solo en esa rama | Juanjo | En el panel, ninguna variable de Staging en *Production* |
| 7 | **Despliegue independiente.** `git push origin <commit>:refs/heads/demo` | Claude, con autorización de *push* | *Status* «Vercel» `success` del commit; la URL fija `…-git-demo-…vercel.app` |
| 8 | **Acceso controlado.** *Vercel Authentication* activa en *Preview*; `TLV_INDEXING=disallow` | Juanjo | Sin sesión de Vercel se ve la pantalla de acceso. `robots.txt` dice `Disallow: /` |
| 9 | **Carga del dataset.** Ver «El bloqueo de la carga» más abajo | Juanjo o Claude, con autorización y la referencia confirmada | `seed-showcase`: ~329 operaciones; segunda corrida: 0 |
| 10 | **Publicar los 20 activos.** Lo hace la misma carga | — | `verify-showcase`: «Todo en orden.», 22 de 22 |
| 11 | **Verificar las 83 fotos.** Lo comprueba `verify-showcase`; además, una mirada a `/maquinaria` y `/vehiculos` | Claude | 83 fotos públicas; ninguna imagen rota en la *preview* |
| 12 | **Validar los módulos del equipo.** Panel, consultas, oportunidades, agenda, ventas, captación, propuestas, servicios, asesorías, inventario, revisión, publicaciones, reportes | Juanjo y Claude | Cada pantalla abre sin error, con datos de la demo |
| 13 | **Smoke tests.** Runbook de sincronización §8: rutas, segundo factor, consola sin errores, CSP sin `unsafe-inline` y **con la referencia de Staging** | Claude | Lista marcada |
| 14 | **Pruebas comerciales.** Un recorrido completo en la *preview*: consulta → oportunidad → oferta → reserva → venta → comisión; prospecto → propuesta → orden → cobro | Juanjo (y Mariano) | Los reportes cambian como corresponde; nada se suma como ingreso propio por la venta de una máquina |
| 15 | **Señal visible de demo.** Hoy la marca son los títulos «Demo · …», las fotos con créditos y los teléfonos inválidos. La franja fija «DEMO · INVENTARIO FICTICIO» **no existe**: es un cambio de código pequeño, a decidir (demo-dataset-guide §6) | Decisión de Juanjo | Si se aprueba: la franja aparece solo con la variable de la rama `demo` |

## El bloqueo de la carga, y cómo se resuelve

**El problema.** La carga sube las fotos y publica con un navegador que abre `TLV_DEMO_URL`. Si esa URL es la *preview* protegida, el navegador ve la pantalla de acceso de Vercel y no puede seguir.

**La salida más simple y segura: la app en este computador, conectada a Staging.** Las protecciones de la carga no miran *dónde* corre la app, sino **qué base declara** su CSP. Una app local, construida con las variables de Staging:

1. declara `<ref>.supabase.co` en su CSP, así que las tres protecciones se cumplen igual: no es producción, `SUPABASE_URL` es la misma base, y se exigen `TLV_DEMO_STAGING_PROJECT` y `TLV_SHOWCASE_CONFIRM`;
2. guarda todo en Staging, fotos incluidas, así que la *preview* las muestra apenas termina;
3. no necesita desactivar la protección de Vercel, ni la CSP, ni el segundo factor, ni RLS, ni usar la clave `secret`, ni cambiar código.

Se probó el control, no la carga: `src/config/supabase-env.ts` acepta una base `https` remota en un *build* local, y `scripts/demo/target.mjs` y `showcase/lib.mjs` solo comparan la base de la CSP con `SUPABASE_URL`. Las páginas públicas se generan en cada pedido (CSP con *nonce*), así que la *preview* no queda con una copia vieja.

```bash
REF=<ref de Staging>
[ "$REF" = bzggkesckrblfwgtwidt ] && { echo 'Es PRODUCCIÓN: no seguir'; exit 1; }
export SUPABASE_URL=https://$REF.supabase.co
read -rs SUPABASE_PUBLISHABLE_KEY && export SUPABASE_PUBLISHABLE_KEY   # la publicable
# La app local, solo en 127.0.0.1, con las mismas banderas que la rama demo:
CIRCLE_NODE_TOTAL=3 pnpm build
TLV_ENABLE_OWNER_PORTAL=true TLV_ENABLE_INQUIRIES=true TLV_ENABLE_SELLER_REQUESTS=true \
TLV_INDEXING=disallow TLV_CONTACT_WHATSAPP=573000000000 NEXT_PUBLIC_SITE_URL=http://localhost:3510 \
  pnpm start --hostname 127.0.0.1 --port 3510 &
# En otra terminal, con las mismas SUPABASE_URL y clave:
curl -sI http://localhost:3510/ | grep -o "$REF.supabase.co" | head -1   # tiene que imprimir la ref
export TLV_DEMO_URL=http://localhost:3510
export TLV_DEMO_STAGING_PROJECT=$REF TLV_SHOWCASE_CONFIRM=cargar-demo-en-$REF
export TLV_DEMO_STAFF_EMAIL=<cuenta del equipo de Staging>
read -rs TLV_DEMO_STAFF_PASSWORD && export TLV_DEMO_STAFF_PASSWORD
read -rs TLV_DEMO_STAFF_TOTP_SECRET && export TLV_DEMO_STAFF_TOTP_SECRET
node scripts/demo/seed-showcase.mjs     # ~329 operaciones
node scripts/demo/verify-showcase.mjs   # 22 de 22
node scripts/demo/seed-showcase.mjs     # 0 operaciones
# Al terminar: detener la app local.
```

No se usa `TLV_ALLOW_LOCAL_SUPABASE`: la base no es local. El secreto TOTP de la cuenta de Staging se escribe en la terminal de quien carga y nunca pasa por el chat.

**Alternativas descartadas:**

- Desactivar la protección unos minutos: expone la demo mientras dura y depende de acordarse de volver a activarla.
- Encabezado de *Protection Bypass for Automation*: necesita un secreto más y un cambio de código en los scripts.

## Checklist corto para crear Staging (Juanjo)

1. [ ] Vercel → *Settings → Environment Variables*: anotar el valor de `SUPABASE_URL` en *Preview*. Si es producción, quitarlo de *Preview* junto con la clave.
2. [ ] Vercel → *Deployments*: las *previews* de `7025e99` y `6f2558f`, protegidas, o borradas si apuntan a producción.
3. [ ] Supabase → *New project* `te-lo-vendo-yo-staging`, `us-east-2`. Contraseña al gestor.
4. [ ] Pasarme el *project ref* (no es secreto) y escribir «Autorizo la simulación en Staging `<ref>`».
5. [ ] Ver la simulación y escribir «Autorizo migrar Staging `<ref>`».
6. [ ] Cuentas, `grant_staff`, segundo factor, interruptores (pasos 5 y 6).
7. [ ] Variables de la rama `demo` y «Autorizo publicar la rama `demo`».
8. [ ] Decidir quién corre la carga del paso 9.

Ninguno de estos pasos toca producción ni su base.
