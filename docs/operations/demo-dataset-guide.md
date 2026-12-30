# Dataset de demostración V1 (vitrina interactiva)

RFC-006.2A, Addendum 02. Carga 20 publicaciones con fotos reales con licencia y una semana comercial ficticia alrededor de ellas, para mostrar la plataforma funcionando. Todo pasa por las mismas funciones de la base que usan las pantallas, con la sesión del equipo y su segundo factor.

> **Nunca en producción.** Solo la base local o un proyecto de Staging nombrado de forma explícita. Ni las migraciones ni los despliegues cargan este dataset.

## 1. Qué carga

| Entidad | Cantidad | Detalle |
| --- | --- | --- |
| Publicaciones | 20 | 10 de maquinaria y 10 de vehículos, de 3 a 5 fotos cada una |
| Activos vendidos | 3 | Adicionales, sin fotos y sin publicar: ninguno de los 20 queda vendido |
| Propietarios | 12 | 5 clientes del servicio, 4 en proceso, 3 dueños de vehículos |
| Prospectos | 20 | Los 12 propietarios y 8 más, en todas las etapas |
| Propuestas | 8 | 5 aceptadas, 2 enviadas, 1 rechazada |
| Órdenes de servicio | 5 | 4 cobradas completas, 1 con saldo pendiente |
| Compradores | 15 | Personas y empresas ficticias |
| Consultas | 30 | Por el formulario público, como visitante |
| Negociaciones | 6 | Con ofertas; una con reserva vigente |
| Ventas | 3 | Atribución al equipo (con comisión), al propietario y pendiente |
| Seguimientos | 15 | 10 de oportunidades y 5 de prospectos |

Los archivos están en `scripts/demo/dataset/`: `machinery.json`, `vehicles.json`, `owners.json`, `commercial.json` y `media-manifest.json`.

### Reglas que respeta

- **Precios del servicio:** no están en el dataset. Cada orden toma su valor del catálogo de la base (`service_packages`). Los vehículos **no** llevan orden de servicio: el precio del servicio es de maquinaria y las condiciones para vehículos están sin definir.
- **Comisión:** solo en la venta atribuida a TE LO VENDO YO. La tasa y su fuente se leen de `commission_terms`. La atribución la registra el script como la registraría una persona, con su motivo.
- **Estados:** solo transiciones que la base permite. Nada de la producción de RFC-006.2B.
- **Una máquina empieza** solo cuando su orden está cobrada completa. La orden con saldo queda esperando.
- **Datos personales:** ninguno real. Teléfonos fijos `601 000 01NN` (un número local colombiano nunca empieza por 0), correos `@tlv.test`, placas `DEM…` y series `DEMO-…`, que no se publican.
- **Especificaciones:** horas, kilómetros y pesos son ficticios y declarados por un propietario ficticio. No se presentan como datos del fabricante.
- **Fechas:** se calculan desde el día de la carga. Las consultas, propuestas y órdenes quedan con fecha del día; la venta del vehículo, 35 días antes.

## 2. Fotos

Son archivos de Wikimedia Commons con licencia libre (CC BY, CC BY-SA, CC0 o dominio público), de la **misma unidad** en cada galería: misma persona autora, mismo día y misma máquina, comprobados a ojo. El detalle de cada foto (fuente, autor, licencia, cambios) está en `media-manifest.json` y en `evidence/rfc-006.2A/demo-dataset/media-sources.md`.

- **No están en Git.** `fetch-media.mjs` las descarga una vez en 2560 px (o en su tamaño original, si es menor) y las deja en `.demo-media/showcase/` a 2400 px como máximo; la carpeta está ignorada. Si cambia la fuente, el recorte o un desenfoque, la foto se prepara de nuevo.
- **Privacidad:** el manifiesto lista recortes y desenfoques de placas, caras y placas de serie. Se aplican en tu computador antes de subirlas.
- **Sin metadatos:** se reescriben sin EXIF ni GPS. La app vuelve a codificarlas a WebP al subirlas.
- **Sin enlaces externos:** las fotos se guardan en el almacenamiento de la propia base, como cualquier publicación.
- **Atribución:** las licencias CC BY y CC BY-SA exigen crédito. En la demo, el crédito vive en `media-sources.md`. Si las capturas o la demo se muestran fuera del equipo, ese archivo las acompaña.

## 3. Cómo se carga en la base local

Requisitos: el stack local de Supabase y la app apuntando a él.

```bash
# 1. Base local de demo desde cero: solo las dos cuentas demo, sin el seed de pruebas
scripts/demo/reset.sh

# 2. La app, con la base local (otra terminal)
pnpm build && pnpm start          # o pnpm dev

# 3. Fotos, una vez (quedan fuera de Git)
node scripts/demo/showcase/fetch-media.mjs

# 4. Carga y comprobación
export SUPABASE_URL=http://127.0.0.1:54321 SUPABASE_PUBLISHABLE_KEY=<clave publicable local>
node scripts/demo/seed-showcase.mjs
node scripts/demo/verify-showcase.mjs
```

`TLV_DEMO_URL` cambia la dirección de la app (por defecto `http://localhost:3000`). La carga usa Chrome para dos pasos que la app hace en el servidor: subir las fotos y publicar. `PLAYWRIGHT_CHROMIUM_EXECUTABLE` elige el navegador: sirve cuando el navegador que Playwright espera no está descargado y ya hay otro en `~/Library/Caches/ms-playwright/` (por ejemplo, `chromium_headless_shell-<versión>/chrome-headless-shell-mac-arm64/chrome-headless-shell`).

**Se puede repetir.** Cada paso lee primero lo que existe y solo hace lo que falta. Las operaciones con llave usan la misma llave en cada corrida. Una segunda corrida informa `Operaciones nuevas: 0`.

## 4. Protección contra producción

`seed-showcase.mjs`, `verify-showcase.mjs` y `cleanup-showcase.mjs` hacen las mismas tres comprobaciones independientes antes de tocar nada. No confían en `NODE_ENV`.

1. **La app:** su política de seguridad (CSP) nombra su base. Si es el proyecto de producción (`bzggkesckrblfwgtwidt`), se detienen.
2. **La base:** `SUPABASE_URL` tiene que ser **la misma** base que usa la app, y nunca la de producción. Así no se puede cargar en otra base, por ejemplo la de otro proyecto local.
3. **Fuera de este computador:** tienen que estar `TLV_DEMO_STAGING_PROJECT=<ref>` y `TLV_SHOWCASE_CONFIRM=cargar-demo-en-<ref>`, y las cuentas del equipo de Staging en variables (`TLV_DEMO_STAFF_EMAIL`, `TLV_DEMO_STAFF_PASSWORD`, `TLV_DEMO_STAFF_TOTP_SECRET`).

Además, la carga entra con la sesión del equipo y su segundo factor, por las funciones públicas de la base: no usa la clave `secret`, no desactiva RLS ni MFA y no escribe SQL directo. Si una regla rechaza un paso, la carga se detiene.

## 5. Staging (cuando exista y con autorización de Juanjo)

Hoy **no hay** proyecto de Staging (ver `infrastructure-audit.md`). Cuando exista:

1. Crear en Staging las dos cuentas demo y el segundo factor del equipo, por la app o el panel. No se usa `supabase/demo/accounts.sql`: tiene contraseñas públicas.
2. Encender los interruptores con `private.set_feature` (lo hace quien administra la base).
3. Desplegar una vista previa conectada a Staging con la marca «DEMO · INVENTARIO FICTICIO» (ver §6).
4. Correr los pasos 3 y 4 de §3 con las variables de §4.3.

**No** se usa producción como alternativa si Staging no está listo.

## 6. Entorno de demostración (diseño, sin crear)

No se creó ningún recurso remoto. Propuesta para cuando Juanjo lo autorice:

- **Dónde:** un proyecto de Supabase propio (`tlv-demo`) o una rama de Staging, y un despliegue de vista previa de Vercel conectado solo a esa base. Nunca la base de producción.
- **Marca visible:** una franja fija «DEMO · INVENTARIO FICTICIO» en todas las páginas. Se activa con una variable que solo tiene ese despliegue (por ejemplo `TLV_DEMO_BANNER=1`); en producción no existe y la experiencia no cambia. Hoy no está implementada: es una tarea pequeña de RFC-006.2B o de una tarea aparte.
- **Sin indexación:** `TLV_INDEXING=disallow` (robots y `noindex`). **`noindex` no protege**: para que no la vea cualquiera, la vista previa necesita la protección de despliegues de Vercel o una contraseña.
- **Sin mensajes:** los teléfonos son inválidos a propósito y no hay envíos automáticos.

## 7. Limpieza

```bash
node scripts/demo/cleanup-showcase.mjs          # muestra lo que haría
node scripts/demo/cleanup-showcase.mjs --yes    # lo hace
```

Toca solo lo del dataset: títulos que empiezan con «Demo · » y teléfonos `+57 601 000 01NN`. **No borra nada:** retira las publicaciones, archiva los activos, cierra conversaciones abiertas y cancela seguimientos. Los historiales (ventas, pagos, eventos) solo crecen. Nunca usa `TRUNCATE` ni `reset` en una base compartida.

- **Local:** para dejar la base vacía, `scripts/demo/reset.sh`.
- **Staging:** para dejarla vacía, un proyecto o una rama nuevos.

## 8. Comprobación

`verify-showcase.mjs` solo lee. Comprueba, entre otras cosas:

- 20 publicaciones visibles para un visitante, de 3 a 5 fotos.
- Ninguna de las 20 vendida.
- Precios de órdenes iguales al catálogo de la base.
- Ningún vehículo en una orden de servicio.
- Comisión solo en la venta atribuida, con la tasa de `commission_terms`.
- Teléfonos y correos sintéticos.
- La app no se deja indexar.

Termina con código 1 si algo falla. El último resultado está en `evidence/rfc-006.2A/demo-dataset/verification.md`.
