# Staging — Estrategia de entornos y configuración

**Para:** Juanjo. **Nada de esto está creado.** El proyecto Supabase actual (`bzggkesckrblfwgtwidt`) queda reservado como producción: no recibe pruebas ni datos ficticios.

## 1. Los cinco entornos

| Entorno | Para qué | Base | Datos | Quién entra | Portal y consultas |
|---|---|---|---|---|---|
| **Local** | Desarrollar y todas las pruebas automáticas | Supabase en Docker | Ficticios (`seed.sql` o la demo) | Quien desarrolla | Abiertos |
| **Supabase Staging** | Probar migraciones y la experiencia en internet | Proyecto **nuevo** | Ficticios, marcados «Demo» | Juanjo y Mariano | Abiertos |
| **Vercel Preview** | Ver una rama antes de publicarla | **Staging** | Los de Staging | Con *Vercel Authentication* | Abiertos |
| **Supabase Producción** | El proyecto actual | — | Solo reales | Cuentas del equipo | Cerrados hasta aprobar los textos legales |
| **Vercel Producción** | El sitio público | **Producción** | Los de producción | Público | Cerrados |

Tres reglas:

1. **Nada cruza.** Ni claves, ni cuentas, ni contraseñas, ni autenticadores, ni copias de datos entre Staging y producción.
2. **Las migraciones pasan primero por Staging.** A producción llega exactamente lo que ya se aplicó ahí.
3. **Vercel Preview nunca usa la base de producción.** Hoy sí lo hace; el paso 6 lo cambia.

## 2. Costos y límites

Consultados en la documentación oficial en diciembre de 2026. Confirmalos antes de contratar.

| Servicio | Lo que importa | Costo |
|---|---|---|
| Supabase Free | Hasta **2 proyectos activos** por cuenta; 500 MB de base; se pausa tras una semana sin actividad | USD 0 |
| Supabase Pro | Sin pausas. Incluye USD 10 de cómputo; cada proyecto extra suma cerca de USD 10 al mes | USD 25/mes |
| Supabase *Branching* | Copias temporales de la base, por hora. No hace falta para esta etapa | USD 0,01344/h por rama |
| Vercel Hobby | Solo para uso **personal, no comercial** | USD 0 |
| Vercel Pro | Lo que corresponde a un sitio comercial | Según la tabla de precios vigente |

**Recomendación:** Staging en el plan gratuito, si te queda un lugar entre los dos proyectos activos. Que se pause sola no molesta: se reanuda desde el Dashboard. **Antes de abrir el sitio al público** hay que resolver dos cosas pagas: Supabase Pro para producción, porque un sitio real no puede pausarse, y Vercel Pro, por el uso comercial.

## 3. Crear el proyecto

En [supabase.com/dashboard](https://supabase.com/dashboard) → *New project*:

- **Nombre:** `telovendoyo-staging`. Que se lea «staging»: es la primera defensa contra una confusión.
- **Región:** la misma que producción.
- **Contraseña de la base:** generada, distinta de la de producción, en el gestor de contraseñas.
- **Tiene que ser nuevo y vacío.** No sirve copiar ni reutilizar otro: las migraciones se aplican desde cero.

Anotá la **referencia** del proyecto. No es secreta, pero es la que evita aplicar algo en el lugar equivocado.

Después, en *Authentication*:

| Dónde | Valor |
|---|---|
| *Sign In / Providers → Allow new users to sign up* | **Apagado**. Las cuentas se crean a mano |
| *Sign In / Providers → Email* | Confirmación encendida; 12 caracteres; mayúscula, minúscula y número |
| *Multi-Factor → TOTP* | Encendido |
| *URL Configuration → Site URL* | La dirección de la *preview* |

No hace falta un proveedor de correo: con las cuentas creadas a mano no se manda ninguno.

## 4. Aplicar las migraciones

La carpeta del repositorio puede estar vinculada con **producción**. Por eso Staging usa una carpeta aparte:

```bash
mkdir -p ~/tlv-staging/supabase
cp supabase/config.jsonc ~/tlv-staging/supabase/
ln -s "$PWD/supabase/migrations" ~/tlv-staging/supabase/migrations
ln -s "$PWD/supabase/templates" ~/tlv-staging/supabase/templates

pnpm exec supabase link --workdir ~/tlv-staging --project-ref <referencia-de-staging>
cat ~/tlv-staging/supabase/.temp/project-ref      # tiene que ser la de STAGING
```

**Si muestra `bzggkesckrblfwgtwidt`, detenete.** Es producción.

```bash
pnpm exec supabase migration list --workdir ~/tlv-staging --remote                        # 16 en local, 0 en remoto
pnpm exec supabase db push --workdir ~/tlv-staging --remote --skip-vault --dry-run        # las 16
pnpm exec supabase db push --workdir ~/tlv-staging --remote --skip-vault
pnpm exec supabase migration list --workdir ~/tlv-staging --remote                        # 16 y 16
```

No uses `--include-seed` (el seed trae contraseñas conocidas), `db reset --remote` ni `config push`.

## 5. Cuentas y permisos

En *Authentication → Users → Add user*, con *Auto Confirm User*, creá dos cuentas con contraseñas nuevas:

- una del equipo, por ejemplo `equipo.staging@<tu-dominio>`;
- una propietaria, por ejemplo `propietaria.staging@<tu-dominio>`.

No uses las direcciones `@tlv.test` ni la contraseña del seed: están publicadas en el repositorio.

En *SQL Editor*, **comprobando arriba que dice staging**:

```sql
select private.grant_staff((select id from auth.users where email = '<equipo>'), 'staging');
select private.set_feature('owner_portal', true, 'staging: datos ficticios');
select private.set_feature('buyer_inquiries', true, 'staging: datos ficticios');
```

Con RFC-006 aplicado, abrí también `seller_requests`, `manual_contacts` y `commissions` ([runbook](rfc-006-deployment-runbook.md#5-interruptores)).

Activá el segundo factor de la cuenta del equipo desde tu computadora:

```bash
node scripts/ops/enrol-staff-factor.mjs      # pide la URL, la clave publicable y tu contraseña
```

## 6. Conectar Vercel Preview

En *Vercel → Settings → Environment Variables*:

1. En `SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY`, **destildá *Preview*** de las que existen hoy. Quedan solo en *Production*.
2. Creá las dos de nuevo, **solo para *Preview***, con los valores de Staging. *Settings → API Keys* de Supabase: la **publicable**, nunca la secreta.
3. Creá el resto, también solo para *Preview*:

| Variable | Preview | Production |
|---|---|---|
| `TLV_ENABLE_OWNER_PORTAL` | `true` | no definir |
| `TLV_ENABLE_INQUIRIES` | `true` | no definir |
| `TLV_ENABLE_SELLER_REQUESTS` (desde RFC-006) | `true` | no definir |
| `NEXT_PUBLIC_SITE_URL` | dirección de la *preview* | sin cambios |
| `TLV_CONTACT_WHATSAPP` | vacía | vacía hasta D-OPS-01 |
| `TLV_INDEXING` | `disallow` | `disallow` |

4. En *Settings → Deployment Protection*, dejá *Vercel Authentication* con *Standard Protection*. Está incluida en todos los planes.
5. Volvé a desplegar: un cambio de variables no afecta lo ya desplegado.

**Comprobalo, no lo supongas.** Abrí la *preview*, y en las herramientas del navegador, pestaña *Network*, mirá el encabezado `content-security-policy` de la página. Tiene que nombrar la referencia de **Staging**. Si nombra la de producción, quitá las variables y no sigas.

Usá valores generales de *Preview* y no por rama: así una rama nueva no puede quedar apuntando a otra base.

## 7. Cargar la demo

A mano, con la [guía de la demo](demo-guide.md), o con el cargador, corriendo la app en tu computadora contra Staging:

```bash
# .env.local con SUPABASE_URL y SUPABASE_PUBLISHABLE_KEY de STAGING y las dos banderas en true
pnpm build && pnpm start
# en otra terminal, con las variables TLV_DEMO_* de la guía
TLV_DEMO_STAGING_PROJECT=<referencia-de-staging> pnpm demo prepare
```

El cargador lee qué base usa la app y **se niega** si es la de producción. Al terminar, volvé `.env.local` a los valores locales.

## 8. Uso habitual

- **Una versión nueva:** migraciones en Staging → *preview* → lista de aceptación → autorización → producción.
- **Empezar de cero:** borrá el proyecto de Staging y creá otro. Es más seguro que tener a mano un comando que vacía bases remotas.
- **Si está pausado:** *Restore project* en el Dashboard y esperá unos minutos.
- **Señal de alarma:** cualquier título «Demo ·» en el sitio público es un incidente. Retiralo y revisá las variables.

## 9. Qué falta comprobar

Los comandos de migración y las cuentas se probaron en local, con una carpeta de trabajo separada como la del paso 4. **Nada se probó contra un proyecto alojado**: la primera vez, seguí los pasos en orden y detenete si algo no coincide.

## Fuentes

- Supabase: [entornos](https://supabase.com/docs/guides/deployment/managing-environments), [precios](https://supabase.com/pricing), [facturación](https://supabase.com/docs/guides/platform/billing-on-supabase), [preguntas de facturación](https://supabase.com/docs/guides/platform/billing-faq), [cómputo](https://supabase.com/docs/guides/platform/manage-your-usage/compute), [pausa de proyectos gratuitos](https://supabase.com/kb/faqs/platform/free-project-pausing).
- Vercel: [variables de entorno](https://vercel.com/docs/projects/environment-variables), [entornos](https://vercel.com/docs/deployments/environments), [protección de despliegues](https://vercel.com/docs/deployment-protection/usage-and-pricing), [plan Hobby](https://vercel.com/docs/plans/hobby), [términos](https://vercel.com/legal/terms).
