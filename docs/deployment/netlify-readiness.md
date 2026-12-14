# Preparación para Netlify

**RFC:** RFC-002 · **Estado:** configuración preparada en local. **No se creó ningún sitio, no se desplegó nada, no se tocó DNS ni el dominio.** Decisiones abiertas: D-TEC-02 (previsualización), D-TEC-03 (titularidad de cuentas).

## 1. Configuración

Archivo: `netlify.toml` (en la raíz del repositorio).

| Elemento | Valor | Motivo |
|---|---|---|
| Comando de build | `pnpm build` | `next build` con Turbopack |
| Directorio publicado | `.next` | Requerido por el adaptador |
| `NODE_VERSION` | `22.23.5` | Igual al local |
| `PNPM_VERSION` | `10.28.0` | Igual al `packageManager` |
| `PNPM_FLAGS` | `--shamefully-hoist` | Netlify lo exige para Next.js con pnpm (alternativa: `public-hoist-pattern[]=*` en `.npmrc`; se eligió la variable para no cambiar la instalación local) |
| `NEXT_TELEMETRY_DISABLED` | `1` | Sin telemetría en builds |

## 2. Adaptador

Netlify ejecuta Next.js con el adaptador de OpenNext (`@netlify/plugin-nextjs`), que instala automáticamente y **recomienda no fijar**. Se sigue esa recomendación; la versión usada queda en el log de cada build. En el build local *offline* fue **«Next.js Runtime v5.16.10»**.

Qué hace con esta aplicación (observado en el build local):
- El servidor de Next se empaqueta como Netlify Function (`___netlify-server-handler`).
- `proxy.ts` (CSP con nonce) se convierte en una Edge Function (`___netlify-edge-handler-node-middleware`).
- Las cabeceras de `next.config.ts` las aplica el adaptador.

Si una actualización del adaptador rompe algo, se puede fijar instalando `@netlify/plugin-nextjs` como dependencia de desarrollo y declarándolo en `[[plugins]]`.

## 3. Entornos y contextos

| Contexto Netlify | Indexación | Design Lab / prototipos | Protección de acceso |
|---|---|---|---|
| `deploy-preview` (uno por PR) | `noindex` + `robots: Disallow: /` | Activos | **Obligatoria**: visibilidad privada o contraseña |
| `branch-deploy` (rama de staging) | `noindex` | Activos | **Obligatoria** si contiene datos no públicos |
| `production` | `noindex` **hasta la aprobación del lanzamiento** (RFC-008) | Apagados | Pública solo tras aprobación |

`TLV_INDEXING=allow` es el **único** valor que habilita la indexación, y hoy no está en ningún contexto.

### `noindex` no es control de acceso

`X-Robots-Tag`, la meta `robots` y `robots.txt` solo piden a los buscadores que no indexen. **No impiden que alguien con la URL vea la página.** Mientras las previsualizaciones solo muestren datos sintéticos, el riesgo es bajo; en cuanto haya datos reales (RFC-003 en adelante), la protección de acceso es obligatoria.

Opciones de Netlify (verificar el plan contratado):
- Visibilidad del proyecto privada o con contraseña, aplicada a «solo previsualizaciones» o a «producción y previsualizaciones». En los planes con créditos, las previsualizaciones son privadas por defecto.
- Protección con contraseña básica o con inicio de sesión del equipo Netlify (planes Pro o superiores).

## 4. Cabeceras de seguridad

| Cabecera | Origen | Verificado en local | Verificado en Netlify |
|---|---|---|---|
| `Content-Security-Policy` con nonce | `proxy.ts` | ✅ (E2E: nonce distinto por solicitud, sin `unsafe-*`) | ❌ Pendiente |
| `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options`, `Cross-Origin-Opener-Policy` | `next.config.ts` | ✅ | ❌ Pendiente |
| `Strict-Transport-Security` | `next.config.ts` (solo build de producción) | ✅ presente (sin efecto en HTTP local) | ❌ Pendiente |
| `X-Robots-Tag: noindex, nofollow` | `next.config.ts` según `TLV_INDEXING` | ✅ | ❌ Pendiente |

## 5. Producción futura

Pasos, todos con aprobación explícita y no antes de RFC-008:
1. Cuentas a nombre del negocio (D-TEC-03).
2. Sitio Netlify conectado al repositorio privado.
3. Variables por contexto (las de RFC-003: Supabase; la clave secreta solo en el servidor).
4. Previsualización protegida → revisión de cabeceras (§6) → revisión de diseño.
5. Dominio `telovendoyo.com` y HTTPS; luego HSTS con `includeSubDomains` si corresponde.
6. `TLV_INDEXING=allow` en producción solo con la aprobación de Mariano.

## 6. Verificación pendiente en Netlify

Al autorizarse la primera previsualización:

```bash
curl -sI https://<preview>.netlify.app/ | grep -iE 'content-security|strict-transport|x-robots|permissions|referrer|nosniff|cache-control'
curl -s  https://<preview>.netlify.app/robots.txt
```

1. La CSP llega con `nonce-…` y cambia en cada solicitud.
2. El nonce del HTML (`<script nonce="…">`) coincide con el de la cabecera.
3. `Cache-Control` del HTML no permite caché compartida.
4. Sin violaciones de CSP en la consola (Chrome, Firefox, Safari).
5. `/admin` responde 404; `/design-lab` solo existe donde se activó.
6. La protección de acceso pide contraseña o inicio de sesión.

## 7. Portabilidad a Vercel (evaluación, sin cambio de proveedor)

| Aspecto | Netlify (aprobado) | Vercel (alternativa evaluada) |
|---|---|---|
| Soporte de Next.js | Adaptador OpenNext; soporte completo del App Router documentado | Plataforma de los autores de Next.js; soporte nativo |
| `proxy.ts` | Edge Function | Ejecución nativa |
| CSP con nonce | Igual código; pendiente de verificar | Igual código |
| Protección de previsualizaciones | Según plan | Según plan |
| Cambios en el código para migrar | — | Ninguno previsto: no hay APIs específicas de Netlify en el código. Solo se reemplazaría `netlify.toml` por la configuración de variables en Vercel. |

Conclusión: el código es portable; el único archivo específico de proveedor es `netlify.toml`. **No se autoriza ni se recomienda cambiar de proveedor.**
