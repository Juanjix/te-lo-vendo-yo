# Runbook — Sincronizar local, GitHub, Supabase y Vercel

**Para:** Juanjo. **Nada de esto se ejecutó.** Cada paso que escribe en un entorno remoto necesita tu autorización explícita. Estado de partida: [infrastructure-audit.md](infrastructure-audit.md) · [compatibilidad](environment-compatibility-matrix.md).

## Por qué este orden

1. **Vercel despliega solo.** Un *push* a `main` publica en producción; un *push* a cualquier otra rama crea una *preview* ([deployment-status.md](deployment-status.md) §6).
2. **Hoy las *previews* usan la base de producción** (staging-setup §1) y la rama ya tiene código que necesita 15 migraciones que producción no tiene.
3. **Las migraciones no esperan a Vercel, ni Vercel a las migraciones.** Nadie coordina las dos cosas salvo este orden.

La regla que se desprende: **ningún código llega a un entorno cuya base no tiene sus migraciones**, y ninguna *preview* toca producción.

## 0. Cortar el riesgo antes de tocar nada

- [ ] En Vercel, *Settings → Environment Variables*: comprobar `SUPABASE_URL` de *Preview*. Si es la de producción, **destildar *Preview*** en `SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY`. Hasta tener Staging, las *previews* quedan sin base y muestran «no disponible»; es preferible a que apunten a producción.
- [ ] Opcional, más estricto: *Settings → Git → Ignored Build Step* con `[ "$VERCEL_ENV" != "production" ] && exit 0 || exit 1`, para no construir *previews* hasta el paso 7. Se quita después.
- [ ] Revisar la *preview* de `7025e99` (deployment-status §5) y, si apunta a producción, borrarla o dejarla protegida.

## 1. Verificar el destino, cada vez

```bash
cat supabase/.temp/project-ref                 # bzggkesckrblfwgtwidt = PRODUCCIÓN
cat ~/tlv-staging/supabase/.temp/project-ref   # la de Staging, cuando exista
```

Todo comando remoto de Staging lleva `--workdir ~/tlv-staging`. Si un comando no lo lleva, apunta a producción.

## 2. Revisar secretos antes de publicar commits

```bash
git diff origin/rfc-006.1-owner-acquisition..HEAD | grep -nE '^\+' \
  | grep -iE 'sb_secret_|service_role|eyJhbGciOi|BEGIN .*PRIVATE KEY|sk_live_|password *[:=]'
git ls-files | grep -iE '(^|/)\.env($|\.)|\.pem$|\.key$'      # solo .env.example
```

Hallazgos de esta auditoría: ninguno (infrastructure-audit §2). La contraseña de las cuentas `@tlv.test` y el secreto TOTP de la demo son **públicos a propósito** y solo valen en local; nunca se usan en Staging ni en producción.

## 3. Copia de seguridad de producción

Antes de cualquier migración de producción, **no** antes de Staging:

```bash
mkdir -p <carpeta cifrada fuera del repositorio>
pnpm exec supabase db dump --remote -f <carpeta>/schema.sql
pnpm exec supabase db dump --remote --data-only -f <carpeta>/data.sql
pnpm exec supabase db dump --remote --role-only -f <carpeta>/roles.sql
```

El volcado de datos puede tener datos personales: nunca en el repositorio, en una carpeta temporal compartida ni en un chat. Storage no entra en el volcado: con el catálogo vacío (deployment-status §2) no hay fotos públicas que perder; confirmalo en el *dashboard*.

## 4. Validar que la copia sirve

En una base **local** aislada (otro `project_id`, otros puertos): restaurar `roles.sql`, `schema.sql` y `data.sql`, y comprobar que las tablas y los recuentos coinciden con los de producción. Una copia que no se probó no es una copia.

## 5. Staging

- [ ] Crear el proyecto (staging-setup §3). **Requiere tu autorización: es un recurso remoto nuevo.**
- [ ] Etapas 0 a 3 de [staging-readiness-checklist.md](staging-readiness-checklist.md), con *dry-run* antes de cada una.

## 6. Conectar las *previews* a Staging

staging-setup §6: variables solo para *Preview*, con los valores de Staging; banderas `TLV_ENABLE_*` en `true` solo ahí. Comprobar en la CSP de la *preview* que nombra la referencia de Staging.

**Compatibilidad:** una *preview* con el código de la rama necesita las 26 migraciones. Si Staging está a mitad de camino (por ejemplo, en la etapa 1), la *preview* de la rama completa falla. Para validar RFC-005 solo, desplegá desde Vercel un commit de RFC-005 (*Deployments → Create Deployment* con ese SHA) o esperá a tener las 26.

## 7. Sincronizar GitHub

Recién con el paso 6 hecho:

```bash
git status                                    # limpio
git log --oneline origin/rfc-006.1-owner-acquisition..HEAD   # los commits locales (hoy 6, o más)
git push origin rfc-006.1-owner-acquisition   # crea una preview contra STAGING
```

**Nunca** `--force`, ni *push* a `main`. Abrir un PR hacia `main` es posible (crea otra *preview*), pero **no** se hace *merge* hasta el paso 11.

## 8. *Smoke tests* de la *preview*

Los de [deployment-status.md](deployment-status.md) §2, más: `/cuenta`, `/vender/asesoria`, `/admin/captacion` y `/admin/servicios` responden (no 404); `/admin` exige el segundo factor; sin errores de consola; CSP sin `unsafe-inline`.

## 9. Aceptación

Las listas de cada etapa, con Mariano y desde un teléfono real. Además, la corrida E2E completa en celular, limpia ([rfc-006.1-final-validation.md](../quality/rfc-006.1-final-validation.md)).

## 10. Evaluar producción

Ver los criterios del §13. Separar dos decisiones:

- **Actualizar la infraestructura:** migraciones y código nuevos, con **todos los interruptores cerrados** y sin las banderas `TLV_ENABLE_*`. El sitio público sigue igual; el panel del equipo exige segundo factor.
- **Habilitar funciones:** abrir interruptores y banderas. Necesita textos legales, aceptación de Mariano y condiciones comerciales confirmadas. Es otra autorización.

## 11. Producción, cuando corresponda

En este orden, **sin pausa** entre migrar y desplegar:

1. Copia (pasos 3 y 4).
2. Segundo factor del equipo **antes** de migrar (runbook de RFC-005 §4): con la base nueva, quien no lo tenga no ve nada.
3. `pnpm exec supabase db push --remote --skip-vault --dry-run` → exactamente las pendientes (hoy 15). Luego, sin `--dry-run`.
4. Verificaciones de lectura de los *runbooks* de RFC-005 §6, RFC-006 §4 y RFC-006.1 §3 (en producción, `owner_acquisition` cerrado: 0, 0, 4, **0**, 40).
5. *Merge* del PR a `main` → Vercel despliega producción.
6. Paso 12.

Entre 3 y 5, el panel de RFC-004 no tiene pantalla de segundo factor: **el equipo no puede trabajar** hasta el despliegue. El sitio público sigue funcionando.

## 12. Verificación posterior

- CSP con `bzggkesckrblfwgtwidt`; `/cuenta` y `/vender/asesoria` siguen en 404 si las banderas no están; ningún «Demo ·» en público.
- `select feature, enabled from private.feature_switches;` → todos `false`.
- *Logs* de Vercel sin 500 durante una hora.

## 13. Volver atrás

| Problema | Acción | Limitación |
|---|---|---|
| Una función se comporta mal | Cerrar su interruptor | Inmediato; conserva los datos |
| Falla la aplicación nueva | *Instant Rollback* a `dcc816f` | El panel de RFC-004 **no funciona** con la base nueva (segundo factor); el sitio público sí |
| Falla una migración a mitad | Detenerse. `migration list --remote` para ver cuáles quedaron registradas, y comparar el esquema. No editar la fallida: corregir con una nueva | No se probó qué deja una migración cortada a mitad en el proyecto alojado |
| Error grave de datos | Restaurar la copia del paso 3 | Se pierde lo escrito después; es el último recurso |

## 14. Criterios GO/NO-GO (22/12/2026)

| Decisión | Estado | Condición para GO |
|---|---|---|
| Sincronizar GitHub (*push* de la rama) | ⛔ **NO-GO** | Paso 0 hecho: ninguna *preview* contra producción |
| Migraciones de Staging | ⛔ **NO-GO** | Proyecto creado con tu autorización y paso 0 hecho |
| Despliegue de *Preview* | ⛔ **NO-GO** | *Preview* conectada a Staging y Staging con las 26 |
| Migraciones de producción | ⛔ **NO-GO** | Staging aceptado, copia probada, E2E completa en celular limpia, autorización |
| Despliegue de producción | ⛔ **NO-GO** | Lo anterior y las migraciones aplicadas |
| Activar funciones comerciales | ⛔ **NO-GO** | Aceptación de Mariano, textos legales (decisiones 16 a 20), condiciones confirmadas |
