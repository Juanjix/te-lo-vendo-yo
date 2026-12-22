# Guía de la demo

**Para:** quien presente el producto. Todo ocurre en el sistema real, sobre una base **local** con datos ficticios. No se simula ninguna acción ni se envía ningún mensaje.

## Preparación (unos 5 minutos)

Necesitás Docker abierto, `pnpm install` hecho y **2 GB libres** en disco.

```bash
pnpm db:start                 # la primera vez descarga imágenes
pnpm demo:reset               # borra la base LOCAL y crea las dos cuentas
[ -e .env.local ] && mv -n .env.local .env.local.antes-de-la-demo   # guarda tu configuración
cp -n .env.example .env.local   # y completá SUPABASE_URL y SUPABASE_PUBLISHABLE_KEY con lo que muestra pnpm db:status
```

En `.env.local` poné `TLV_ENABLE_OWNER_PORTAL=true` y `TLV_ENABLE_INQUIRIES=true`. Después:

```bash
pnpm build && pnpm start      # http://localhost:3000
pnpm demo prepare             # en otra terminal: publica la camioneta
```

Al terminar, recuperá tu configuración: `mv .env.local.antes-de-la-demo .env.local`.

`demo:reset` deja siempre el mismo punto de partida: repetilo antes de cada presentación.

| Cuenta | Correo | Contraseña |
|---|---|---|
| Propietaria | `propietaria.demo@tlv.test` | la del seed local (README, «Cuentas sintéticas») |
| Equipo | `equipo.demo@tlv.test` | la misma |

Para el segundo paso del equipo, cargá en tu app de autenticación la clave `TLVLOCALDEMOSECRETNOTREAL234567A`. Es pública a propósito: solo sirve en esta base local. **No proyectes la app de autenticación.**

Las fotos están en `demo/photos`. Para usar un celular de verdad, pasáselas antes; el teléfono y la computadora tienen que compartir la red, y la cámara directa puede no abrirse sin HTTPS: elegí las fotos desde la galería.

## 1 · Vender (celular, 4 minutos)

1. Portada → **Quiero vender** → **Empezar publicación guiada** → ingresá como propietaria.
2. **Retroexcavadora** → **Empezar**. Case, 580 Super L, 1998, Antioquia, Medellín. *Mirá el «Guardado» de la barra de abajo.*
3. Estado: funciona con detalles, bueno, 6.218 horas, «Fuga leve en un cilindro del balde».
4. Primera foto: `retro-diagonal-oscura`. **Aparece el aviso «Se ve oscura».** Tocá **Sacarla de nuevo** y elegí `retro-diagonal`.
5. Las otras cinco: `retro-perfil`, `retro-trasera`, `retro-cabina`, `retro-horometro-lejos` y `retro-llantas`.
6. Cerrá la página y volvé a **Mis publicaciones** → **Seguir completando**: está todo.
7. Precio 128.000.000. Título: `Demo · Retroexcavadora Case 580 Super L 1998`.
8. Vista previa → marcá la declaración → **Enviar a revisión**.

## 2 · Administrar (computadora, 5 minutos)

1. `/admin/ingresar` → contraseña → código.
2. **Revisión** → abrí la retroexcavadora.
3. **Pedir correcciones** → *Horómetro* → «No se leen las horas. Acercate y volvé a sacar la foto.»
4. En el celular: **Ver y corregir** → cambiala por `retro-horometro` → **Volver a enviar**.
5. En la computadora: **Aprobar versión**. *Todavía no es pública.*
6. Referencia del acuerdo: `DEMO-0001 (sin valor comercial)` → **Registrar autorización** → **Publicar**.
7. Abrí `/maquinaria`: está en el catálogo.

## 3 · Comprar (celular, 3 minutos)

1. Menú → **Maquinaria** → **Buscar y filtrar** → «retroexcavadora», marca Case.
2. Abrí la ficha, pasá las fotos y mostrá los defectos informados.
3. **Consultar**: *Quiero ir a verlo*, «Comprador Demo», 300 000 0101 → **Enviar consulta**. Queda un número de referencia.
4. **No toques el botón de WhatsApp.** Abriría una conversación con un número que puede existir.
5. En la computadora: **Panel** → **Consultas nuevas** → abrila, agregá una nota → **Ya hablé con la persona**.

## Hacerla sola, grabarla y rehacer los videos

```bash
pnpm demo all                                                       # los tres flujos, sin nadie
pnpm demo sell review correct approve buy followUp --shots capturas  # y guarda las pantallas
pnpm demo sell review correct approve buy followUp --film grabacion  # y graba cada acto
for v in vender comprar administrar business-experience; do pnpm demo:video grabacion videos $v; done
```

Cada corrida parte de `pnpm demo:reset` y `pnpm demo prepare`. Grabar y editar necesita `ffmpeg`. Si Playwright no tiene su navegador, indicá el tuyo con `PLAYWRIGHT_CHROMIUM_EXECUTABLE`. En otro puerto, `TLV_DEMO_URL`.

Para mirar cuadros sueltos sin generar el video: `pnpm demo:video grabacion pruebas vender --stills 2,10,35`.

## En Staging

El cargador funciona igual, con cuentas propias. Se pasan por variables, nunca escritas en un archivo del repositorio: `TLV_DEMO_STAGING_PROJECT`, `TLV_DEMO_OWNER_EMAIL`, `TLV_DEMO_OWNER_PASSWORD`, `TLV_DEMO_STAFF_EMAIL`, `TLV_DEMO_STAFF_PASSWORD` y `TLV_DEMO_STAFF_TOTP_SECRET` (la clave que muestra `enrol-staff-factor.mjs`). Con la base de producción **se detiene siempre**.

## Qué no decir

- Que hay clientes, ventas o equipos publicados: todo es de ejemplo.
- Comisiones, honorarios o plazos: están sin definir.
- Que el sitio avisa por correo al equipo o a los propietarios: todavía no.
- Que los textos de autorización son definitivos: falta la revisión legal.

## RFC-006.1 · Captación, servicio y comisión

Parte de la misma base de demo (`pnpm demo:reset` abre también el interruptor de captación) y de `pnpm demo prepare`. Las cifras y los nombres están en [evidence/rfc-006.1/video/demo-data.md](../../evidence/rfc-006.1/video/demo-data.md).

```bash
pnpm demo portfolio listing          # siete propietarios de fondo y una retroexcavadora publicada con su consulta
pnpm demo acquire commission field   # lo que se ve en los videos (agregá --film grabacion para grabarlo)
for v in business-experience-v2 propuesta-ingreso captacion-vertical; do pnpm demo:video grabacion videos $v; done
```

`portfolio` usa la sesión del equipo contra la API y necesita `SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY` de la base **local**: se niega con cualquier otra. Cada acto se corre una sola vez por base: un teléfono no se puede anotar dos veces (la app lo impide a propósito).

**Qué se puede decir:** los paquetes de 1, 2, 3 y 5 máquinas y sus precios; el 4% sobre el precio final, solo si la venta se atribuye a TE LO VENDO YO; que los cobros se registran a mano.

**Qué no decir:** que hay pagos en línea; que existe la agenda de producción (es RFC-006.2); que la orden y la venta del ejemplo están conectadas (son dos operaciones separadas); que el servicio es no reembolsable o que comienza en una fecha determinada (pendiente con el abogado y con Mariano); que los $ 12.000.000 son una ganancia.
