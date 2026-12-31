# AGENTS.md — instrucciones para agentes de código

Fuente única de instrucciones para cualquier agente (Claude Code, Codex, Cursor, etc.). `CLAUDE.md` solo importa este archivo.

## Proyecto

TE LO VENDO YO: intermediación comercial de maquinaria pesada, equipos de construcción, carros y camionetas **de terceros** en Colombia (COP). No es una tienda en línea: no hay carrito ni pagos. La plataforma genera, registra y hace avanzar oportunidades comerciales.

Estado: **RFC-006.1 (captación de propietarios y servicio profesional)** sobre RFC-006 (operación comercial), con el modelo de negocio v2, sin desplegar. RFC-006.2 no se empieza sin aprobación. Hay un proyecto Supabase alojado y un despliegue en Vercel: son entornos protegidos y no se tocan sin autorización. El desarrollo y todas las pruebas usan el Supabase local con datos sintéticos.

## Idioma

- Documentación, textos de interfaz y mensajes de error: **español**.
- Código, identificadores, nombres de archivo técnicos y mensajes de commit: **inglés**.

## Antes de escribir código

- Next.js 16 tiene cambios incompatibles con versiones anteriores (por ejemplo, `middleware` ahora es `proxy`). Leé la guía correspondiente en `node_modules/next/dist/docs/` antes de usar una API de Next.js.
- Leé las reglas del negocio en `docs/product/commercial-rules.md`, el RFC vigente en `docs/rfcs/` y el registro de decisiones en `docs/discovery/stakeholder-questions.md §0`.

## Comandos

```bash
pnpm install --frozen-lockfile   # instalar exactamente lo del lockfile
pnpm dev                         # http://localhost:3000
pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build
pnpm e2e                         # requiere un navegador (ver README)
```

Una tarea no está terminada si alguno de esos comandos falla.

## Reglas de arquitectura

- `src/domain/` es TypeScript puro: **no importa** React, Next.js ni nada de `src/ui` o `src/features`. Las pruebas unitarias viven en `tests/unit/`.
- Server Components por defecto. `'use client'` solo para interacción real (menú móvil, galería, formulario).
- Sin estado global, sin librerías de componentes de terceros, sin dependencias de runtime nuevas sin justificarlas en `docs/architecture/dependency-decisions.md`.
- Colores, espacios, tipografías, radios y duraciones salen de los tokens de `app/globals.css`. No usar valores sueltos de Tailwind (`[#…]`, `p-[13px]`) salvo justificación.
- Rutas: `app/(site)` es público; `app/(lab)` (Design Lab y prototipos aislados) está deshabilitado en producción salvo bandera; `app/(site)/cuenta` es el portal de propietarios; `app/admin` es el área del equipo. Ambas están protegidas en el servidor y por RLS.

## Reglas de base de datos (RFC-003)

- El esquema solo cambia con **migraciones nuevas** en `supabase/migrations/` (nunca editar una ya aplicada). Después: `pnpm db:types` y `pnpm db:test`.
- Toda tabla expuesta lleva RLS y _grants_ explícitos; toda función `SECURITY DEFINER` fija `search_path = ''`. Las pruebas `01_schema_security` lo verifican.
- La autorización nunca lee metadatos editables por el usuario. La membresía de staff solo la otorga `private.grant_staff()` (DBA).
- Cada regla nueva lleva una prueba pgTAP **negativa** además de la positiva.
- No usar claves `secret`/`service_role` en la app sin documentar la operación en `docs/architecture/authentication-and-authorization.md` §6. No hay cliente de Supabase en el navegador.
- **Segundo factor:** `private.is_staff()` exige `aal2` reciente. Toda regla del equipo pasa por esa función; no uses `is_staff_member()` para autorizar.
- El contenido de un propietario lo edita solo su dueño, mediante las funciones `*_owner_*`. El equipo pide correcciones; no reescribe.
- `leads`, `lead_notes`, `opportunities` y `seller_requests` son datos personales: ni `anon` ni propietarios los leen, y no se proyectan en vistas públicas.
- **Operación comercial (RFC-006):** toda función bloquea primero el activo y después la oportunidad. Los historiales solo crecen. Un choque se informa con `private.conflict('codigo')` (`TLV09`) y su texto va en `src/domain/commerce/`. El dinero es `numeric` y viaja como texto.
- **Captación y servicio (RFC-006.1):** toda escritura respeta el interruptor `owner_acquisition` (solo del equipo, sin variable de entorno). Un prospecto pasa a cliente solo aceptando una propuesta; una máquina empieza solo con la orden cobrada completa; los cobros solo crecen y se corrigen con una reversión. Los precios del catálogo viven en `service_packages`, nunca en el código.
- `pnpm db:test` necesita el seed limpio: corré `pnpm db:reset` si antes corriste las E2E.
- La demo (`supabase/demo`, `scripts/demo`) es solo para la base local o Staging. Nunca producción. Única excepción, autorizada por escrito (RFC «Production Deployment & Demo Catalog Migration», 2026-12-31): el catálogo de demostración, solo publicaciones y fotos, con `seed-showcase.mjs --production-catalog --only assets` y su doble confirmación. Ver `docs/operations/production-demo-catalog.md`.
- El seed es sintético (`@tlv.test`, títulos `[Sintético]`): nunca datos reales.

## Reglas de negocio que no se pueden romper

1. **No inventar datos**: ni inventario, ni testimonios, ni cifras de ventas, ni afirmaciones comerciales no confirmadas. Los datos de prototipo llevan la marca «Ejemplo» visible.
2. **No implementar condiciones comerciales sin confirmar.** Las confirmadas y las pendientes están en `docs/product/`. La comisión del 4% vive en la tabla `commission_terms`, nunca en el código, y solo se acuerda si la venta está atribuida a TE LO VENDO YO. La atribución la decide una persona. `src/domain/reference/` es la calculadora de V5 y no se usa.
   Un activo pasa a vendido **solo registrando una venta**. El valor de una máquina vendida nunca se suma como ingreso propio.
3. **Un clic en WhatsApp nunca es un _lead_**. Los eventos `lead_received` y posteriores solo los emite el servidor.
4. **Portal, consultas y asesorías apagados en producción**, con dos llaves: la variable (`TLV_ENABLE_OWNER_PORTAL`, `TLV_ENABLE_INQUIRIES`, `TLV_ENABLE_SELLER_REQUESTS`) y el interruptor de la base (`private.set_feature`). Toda escritura nueva de un propietario o comprador tiene que respetar el interruptor (`TLV08`). Siguen cerrados hasta aprobar los textos legales. Cambiar un texto de `src/config/consents.ts` exige cambiar su versión.
5. No mencionar drones, gafas inteligentes ni IA en textos públicos hasta que se cierre D-OPS-03.

## Seguridad

- CSP estricta: `script-src` **nunca** lleva `'unsafe-inline'` ni `'unsafe-eval'` en producción. Si algo no funciona con la CSP, se documenta; no se debilita la política.
- Ningún secreto en el código, en `.env.example` ni en la documentación. Nunca usar el prefijo `NEXT_PUBLIC_` para secretos.
- No copiar al repositorio material de la entrega V5 (código, ZIP, configuración con datos personales).

## Prohibido sin autorización explícita

Crear repositorios remotos o hacer _push_; crear sitios en Netlify o Vercel; crear proyectos remotos en Supabase; desplegar; tocar DNS o el dominio; enviar mensajes (WhatsApp, correo); instalar dependencias no aprobadas.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
