# Catálogo de demostración en producción

Excepción a la regla «la demo nunca va a producción» (AGENTS.md), autorizada por escrito en el RFC «Production Deployment & Demo Catalog Migration» (2026-12-31), para mostrar el sitio con un catálogo de ejemplo.

## Qué entra y qué no

- **Entra:** las 20 publicaciones de `scripts/demo/dataset/` (10 máquinas, 10 vehículos) con sus 62 fotos, y por cada una la autorización comercial de demostración (`DEMO-AUT-<clave> (sin valor comercial)`), que la publicación exige.
- **No entra:** propietarios, prospectos, propuestas, órdenes, cobros, ofertas, reservas, ventas, comisiones, consultas, activos históricos (vendidos), cuentas ni sesiones de Staging.

## Cómo se marca

- Título con el prefijo `Demo · ` (lo reconoce `src/features/demo/demo-listing.ts`).
- Tarjeta y ficha con la etiqueta «Ficha de ejemplo».
- La ficha no ofrece contacto: en lugar del formulario o de WhatsApp muestra «Ficha de ejemplo: no está a la venta», con los créditos de sus fotos. No hay barra de contacto en el celular.
- Sin datos estructurados de producto y con `noindex` en cada ficha de ejemplo; el sitio entero sigue con la indexación apagada (`TLV_INDEXING`).
- Créditos de todas las fotos en `/creditos` (enlace en el pie). Se generan con `node scripts/demo/showcase/credits-module.mjs` a partir del manifiesto.

## Carga

Requiere una cuenta del equipo de producción con segundo factor. Sus datos se leen de variables de entorno (`TLV_DEMO_STAFF_EMAIL`, `TLV_DEMO_STAFF_PASSWORD`, `TLV_DEMO_STAFF_TOTP_SECRET`) de un archivo fuera del repositorio; nunca se escriben en Git ni en informes.

```bash
export TLV_DEMO_URL=https://te-lo-vendo-yo.vercel.app
export TLV_SHOWCASE_PRODUCTION=solo-catalogo-demo-en-<ref de producción>
export SUPABASE_URL=… SUPABASE_PUBLISHABLE_KEY=…   # los de producción
node scripts/demo/seed-showcase.mjs --production-catalog --only assets --dry-run   # solo lista
node scripts/demo/seed-showcase.mjs --production-catalog --only assets             # carga
```

Controles: la app tiene que ser la URL oficial, su política de seguridad y `SUPABASE_URL` tienen que nombrar el mismo proyecto de producción, y la confirmación tiene que coincidir. Sin `--production-catalog`, todos los scripts de la demo siguen rechazando producción. Es idempotente: una segunda corrida no crea nada.

## Retiro

```bash
node scripts/demo/cleanup-showcase.mjs --production-catalog          # lista
node scripts/demo/cleanup-showcase.mjs --production-catalog --yes    # retira y archiva
```

Retira las publicaciones y archiva los activos `Demo · `; no borra filas. Las fichas dejan de mostrarse de inmediato. Los archivos de las fotos siguen en el bucket público `listing-media` (sin ningún enlace desde el sitio); si se quieren borrar, es un paso aparte del administrador de la base, con un respaldo previo.
