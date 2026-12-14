# Arquitectura propuesta

**RFC:** RFC-001 · **Basada en:** estrategia 3 de [architecture-options](architecture-options.md) · **Estado:** propuesta; no se instaló ni configuró nada en este RFC.

## 1. Vista general

```mermaid
flowchart TB
  subgraph Clientes
    V[Visitante<br/>móvil primero]
    ADM[Administrador<br/>celular y escritorio]
  end
  subgraph Netlify
    CDN[CDN + cabeceras de seguridad]
    subgraph Next["Aplicación Next.js (App Router)"]
      PUB["Rutas públicas<br/>(marketing)/ · /maquinaria · /vehiculos · /vender"]
      ADMR["Rutas privadas<br/>/admin/*"]
      ACT["Server Actions / Route Handlers<br/>formularios, mutaciones"]
      MW["Proxy / middleware<br/>sesión de /admin, CSP"]
    end
  end
  subgraph Supabase
    AUTH[Auth]
    PG[(PostgreSQL<br/>+ RLS)]
    ST[(Storage<br/>media pública / documentos privados)]
  end
  WA[WhatsApp<br/>enlace wa.me]
  SOC[Instagram · TikTok · Facebook Marketplace<br/>publicación manual]
  V --> CDN --> PUB
  ADM --> CDN --> ADMR
  PUB --> ACT
  ADMR --> ACT
  MW --> ADMR
  ACT --> PG
  ACT --> ST
  ADMR --> AUTH
  PUB -->|lectura pública vía vistas| PG
  PUB -->|imágenes públicas| ST
  ACT -->|tras guardar el lead| WA
  ADM -.copia textos y media.-> SOC
```

## 2. Pila tecnológica

Versiones **observadas en el registro de npm el 2026-12-14**. No se fijan en este RFC: RFC-002 las fija tras una prueba técnica de compatibilidad.

| Pieza | Elección | Versión observada | Nota |
|---|---|---|---|
| Framework | Next.js, App Router | 16.5.1 | Requiere Node ≥ 20.9. |
| UI | React | 19.3.1 | |
| Lenguaje | TypeScript, `strict: true` | `latest` = 7.0.2 | La 7.x es el compilador nativo. Verificar compatibilidad con la verificación de tipos de Next.js; si falla, fijar la última versión compatible (D-TEC-07). |
| Estilos | Tailwind CSS | 4.3.5 | Tokens del sistema de diseño como variables CSS. |
| Datos | Supabase (PostgreSQL, Auth, Storage) | `@supabase/supabase-js` 2.120.0 · `@supabase/ssr` 0.12.7 | `supabase-js` exige Node ≥ 22. |
| Validación | Zod | 4.6.7 | Esquemas compartidos entre formularios, Server Actions y administración. Port de `validadores.js`. |
| Pruebas unitarias | Vitest | 5.1.2 | Exige Node ^22.12 o ≥ 24. |
| Pruebas E2E | Playwright Test | 1.66.0 | **Chromium, Firefox y WebKit** en CI (WebKit cubre Safari de iPhone). |
| Animación | GSAP | 3.15.1 | Solo donde se justifique (ver [design-directions](../design/design-directions.md)). Verificar licencia vigente. |
| Paquetes | pnpm | 12.29.0 | Netlify requiere configuración específica para pnpm con Next.js (documentado por OpenNext). |
| Despliegue | Netlify + adaptador OpenNext (`@netlify/plugin-nextjs`) | 5.16.11 | Netlify documenta soporte completo del App Router, middleware y Route Handlers. |
| Node.js | 22 LTS | — | Mínimo común a `supabase-js` y Vitest. |

## 3. Estrategia de renderizado

| Tipo de página | Estrategia | Motivo |
|---|---|---|
| Portada, «Cómo trabajamos», guías, política | Estática (generada en build) | Contenido estable; máxima velocidad. |
| Catálogos y fichas | Estática con revalidación **bajo demanda** al publicar, editar o cambiar de estado desde la administración | SEO + frescura sin recompilar todo el sitio. |
| Formularios | Server Actions con validación Zod; respuesta inmediata y luego enlace a WhatsApp | R1: guardar antes de abrir WhatsApp. |
| Administración | Dinámica, sin caché, solo con sesión válida | Datos privados. |

**Mejora progresiva:** igual que V5, el contenido comercial debe leerse sin JavaScript. Los formularios con Server Actions funcionan como `POST` nativo sin JS (a diferencia de V5, que los ocultaba); hay que validar la CSP `form-action 'self'` y la protección CSRF nativa de Server Actions en RFC-002.

## 4. Seguridad de plataforma (resumen)

Detalle en [security-and-privacy](security-and-privacy.md).

- **CSP:** sin `unsafe-inline` en `script-src`; nonces por solicitud o *hashes*. Prueba técnica obligatoria en RFC-002 con el adaptador de Netlify. Se conserva el principio de V5: la CSP solo se amplía por cada proveedor activo.
- **Cabeceras:** las mismas de V5 (`nosniff`, `frame-ancestors 'none'`, `Referrer-Policy`, `Permissions-Policy`, HSTS).
- **Clave `service_role` de Supabase:** solo en el servidor, nunca con prefijo `NEXT_PUBLIC_`. Se usa únicamente en procesos que no actúan en nombre de un usuario (por ejemplo, inserción de *leads* públicos mediante una función con permisos acotados).
- **RLS activada en todas las tablas**, sin excepciones. El sitio público lee **vistas** que exponen solo columnas públicas.

## 5. Entornos

| Entorno | Datos | Dominio | Indexable | Quién lo crea |
|---|---|---|---|---|
| Local | Supabase local (CLI) con datos de prueba marcados como tales | `localhost` | No | Juanjo |
| Previsualización por PR | Proyecto Supabase *staging* | URL de Netlify | No (`noindex` + `robots` bloqueante) | RFC-002, **con aprobación** (D-TEC-02) |
| Staging | Proyecto Supabase *staging* | URL de Netlify | No | RFC-002, con aprobación |
| Producción | Proyecto Supabase *prod* | `telovendoyo.com` | Sí | Solo tras aprobación de Mariano y revisión legal |

No se crean recursos de producción hasta RFC-008 (lanzamiento).

## 6. Estrategia multicanal

### Principio

**El sitio es la fuente de verdad; las redes son canales de distribución.** Cada publicación nace en la administración y se adapta a cada canal; la URL externa se registra para trazar el origen.

### Flujo inicial (manual asistido)

```mermaid
sequenceDiagram
  actor A as Administrador
  participant ADM as Administración
  participant S as Sitio
  participant IG as Instagram / TikTok / Marketplace
  A->>ADM: Ficha completa + media aprobada
  ADM->>ADM: Genera descripción base y copys por canal (plantillas editables)
  A->>ADM: Publica en el sitio
  ADM->>S: Revalida catálogo y ficha
  A->>ADM: «Kit del canal»: descarga media + copia texto + enlace con ?src=canal
  A->>IG: Publica a mano desde la app
  A->>ADM: Pega la URL externa y marca «publicado en IG»
  Note over ADM: Estados por canal: pendiente · publicado · actualizado · retirado
  A->>ADM: Al vender: checklist de retiro en cada canal
```

### Funcionalidades del MVP

| Funcionalidad | Descripción |
|---|---|
| Descripción comercial reutilizable | Texto base de la publicación, con campos estructurados (año, horas/km, ubicación, estado). |
| Copys por canal | Plantillas por canal con límites de caracteres y *hashtags* sugeridos; editables. |
| Media descargable | Descarga de fotos y video en los formatos que cada canal acepta. |
| Enlaces para compartir | URL de la ficha con `?src=instagram|tiktok|marketplace|whatsapp`, registrada en el *lead* del lado del servidor. |
| Seguimiento manual | Estado y URL externa por canal; recordatorio de retiro al reservar o vender. |
| Atribución | El origen del *lead* combina el parámetro `src`, la página de entrada y, si hay consentimiento, UTM. |

### Integraciones automáticas: qué requiere verificación

No se implementa ninguna en este RFC. Estado según documentación oficial consultada el 2026-12-14:

| Canal | Qué existe | Requisitos y límites | Recomendación |
|---|---|---|---|
| **Instagram** | API de publicación de contenido (imágenes, videos/reels, carruseles) para cuentas profesionales | Cuenta profesional, permisos `instagram_business_content_publish` (o equivalentes vía Facebook Login), revisión de la app por Meta; la media debe estar en una URL pública; límite de publicaciones por cuenta en 24 h | Candidata para una fase posterior. |
| **TikTok** | Content Posting API (Direct Post) | Los clientes **no auditados** solo publican en modo privado y para un número reducido de usuarios; se necesita una auditoría de TikTok para publicar en público | No antes de tener un flujo manual estable y la auditoría aprobada. |
| **Facebook Marketplace** | Programa de socios de Marketplace (API de ítems y vendedores) para socios elegibles en ciertos países | Acceso restringido a socios aprobados; disponibilidad para Colombia y para la categoría vehículos **no confirmada** | Publicación manual. Revisar elegibilidad solo si el volumen lo justifica. |
| **WhatsApp** | Enlaces `wa.me` (sin integración) · WhatsApp Business Platform (API) | La API requiere número dedicado, verificación del negocio y costos por conversación | Enlaces en el MVP; evaluar la API cuando el volumen de *leads* lo justifique. |

## 7. Costos operativos (orientativos)

No se cotizó ningún servicio. Antes de RFC-002 hay que verificar precios vigentes.

| Servicio | Etapa MVP | Riesgo de costo |
|---|---|---|
| Netlify | Plan gratuito o inicial | Minutos de build, ancho de banda de video (preferir video comprimido y alojado con criterio). |
| Supabase | Plan gratuito para desarrollo; plan pago para producción | Los proyectos gratuitos tienen límites y pueden pausarse por inactividad (verificar). Almacenamiento de video. |
| Dominio | Existente | — |
| Monitoreo, antispam | No en el MVP inicial (D-TEC-06) | — |

## 8. Estructura de repositorio sugerida

```text
telovendoyo/
├── app/
│   ├── (public)/          # portada, catálogos, fichas, vender, guías, legales
│   ├── admin/             # administración (sesión obligatoria)
│   └── api/               # route handlers puntuales (revalidación, webhooks futuros)
├── src/
│   ├── domain/            # tipos, esquemas Zod, reglas (comisiones, estados)
│   ├── server/            # acceso a datos, Server Actions, auth
│   ├── ui/                # componentes y tokens
│   └── lib/               # utilidades (teléfono, precio, texto: port de V5)
├── supabase/
│   ├── migrations/        # desde RFC-003
│   └── seed/              # solo datos de prueba, marcados como tales
├── tests/
│   ├── unit/              # incluye la batería portada de unit_validadores.mjs
│   └── e2e/               # Chromium + Firefox + WebKit
└── docs/                  # este conjunto de documentos
```

## 9. Qué se porta de V5 y cómo

| Pieza V5 | Destino | Criterio de aceptación |
|---|---|---|
| `validadores.js` | `src/lib/` + esquemas Zod | Pasan los 65 casos de `unit_validadores.mjs` traducidos a Vitest. |
| Reglas de salida del build | Pruebas de CI | Sin scripts ni estilos en línea, sin `target=_blank` sin `noopener`, sin enlaces internos rotos, sin `noindex` en producción. |
| Consentimiento (`app.js`) | Módulo cliente aislado | Los casos de consentimiento de `run_tests.py` traducidos a Playwright Test. |
| `SERVER_ONLY` | Tipos del módulo de eventos | Imposible emitir eventos de servidor desde el cliente (verificado por tipos y prueba). |
| Calculadora del propietario | Componente | Mismos resultados que V5 para los casos de prueba (400.000.000 → 16.000.000 / 383.000.000). |
| Guía de inspección | Contenido + componente | 10 puntos, progreso local, impresión. |
| Textos de condiciones y FAQ | Configuración administrable | Ninguna condición se publica si no está aprobada. |
