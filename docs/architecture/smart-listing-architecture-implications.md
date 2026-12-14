# Implicaciones de arquitectura de Smart Listing

**RFC:** RFC-002, Addendum 001 · **Estado:** conceptual. **Sin migraciones, sin autenticación, sin subidas reales en RFC-002.** Los nombres de entidades son candidatos, no tablas definitivas.

## 1. Arquitectura conceptual actualizada

```mermaid
flowchart TB
  subgraph Next["Aplicación Next.js (una sola)"]
    PUB["(site) Marketplace público<br/>vistas públicas"]
    OWN["(owner) Portal del propietario<br/>sesión del propietario"]
    ADM["admin Moderación y gestión<br/>sesión de personal + 2FA"]
    DOM["src/domain<br/>esquemas por categoría · tomas de foto · reglas"]
    ACT["Server Actions / Route Handlers"]
  end
  subgraph Supabase
    AUTH[Auth<br/>propietarios sin contraseña · personal con 2FA]
    PG[(Postgres + RLS)]
    PRIV[(Storage privado<br/>borradores, documentos)]
    PUBST[(Storage público<br/>solo media aprobada y autorizada)]
  end
  PUB --> DOM
  OWN --> DOM
  ADM --> DOM
  OWN --> ACT
  ADM --> ACT
  ACT --> PG
  OWN -- subida firmada --> PRIV
  ACT -- copia al publicar --> PUBST
  PUB -- lectura --> PUBST
  OWN --> AUTH
  ADM --> AUTH
```

Las tres experiencias son **fronteras de la misma aplicación**, no microservicios: comparten dominio, componentes y despliegue, y se separan por grupo de rutas, sesión y RLS.

## 2. Capacidades nuevas

| Capacidad | Decisión conceptual |
|---|---|
| Esquemas configurables por categoría | Definiciones versionadas **como datos** (no como código por categoría): campos, tipo, obligatoriedad, visibilidad pública/privada, validación. El dominio interpreta la definición; las validaciones portadas de V5 son sus primitivas. |
| Tomas de foto configurables | Entidad `photo_slot_definition` por categoría y versión (id, categoría, título, instrucciones, ilustración de referencia, obligatoria/opcional, orden, reglas de validación, instrucciones de seguridad). Nunca una lista universal en código. |
| Borradores persistentes | Guardado progresivo en servidor por paso; respaldo local en el navegador para cortes de conexión. |
| Ciclo de vida de la media | Estados separados del estado de la ficha (§5). |
| Historial de moderación | Eventos de revisión inmutables. |
| Conversión envío → publicación | Ver §3. |
| Autorización comercial | Entidad propia; **aprobar la calidad no implica autorizar comercialmente**. |

## 3. Modelo unificado versionado vs. modelos separados

| Criterio | A. Modelos separados (`listing_submission` + `listing`) | B. Modelo unificado versionado (activo + `listing_revision`) |
|---|---|---|
| Duplicación de campos | Alta: los mismos datos en dos estructuras | Baja: un esquema, varias revisiones |
| Correcciones parciales | Copiar y comparar entre estructuras | Nueva revisión con diferencias por campo |
| Historial y auditoría | Dos historiales | Uno, por revisión |
| Editar una ficha publicada | Otra «solicitud» o edición directa | Nueva revisión que pasa por moderación sin despublicar la vigente |
| Modalidad A (gestionada) | Puede saltarse la solicitud (dos caminos) | El personal crea revisiones igual que el propietario (un camino) |
| Complejidad de consultas públicas | Simple (tabla publicada) | Requiere una proyección o vista de la revisión publicada |
| Riesgo de exponer datos no aprobados | Bajo si las tablas están separadas | Requiere vistas y RLS cuidadosas |

**Recomendación: B, modelo unificado versionado**, con una **proyección pública** (vista o tabla materializada) que solo contiene la revisión aprobada, autorizada y publicada. Evita duplicar el esquema, unifica las dos modalidades y hace que las correcciones sean diferencias por campo. Reemplaza en el [modelo de dominio](domain-model.md) la relación directa activo → publicación por activo → revisiones → publicación.

Entidades candidatas:

| Entidad | Rol |
|---|---|
| `listing_revision` | Datos del activo en una versión; estado de moderación; autor (propietario o personal); modalidad |
| `revision_media` | Fotos y videos por toma (`photo_slot_id`), con estado de ciclo de vida |
| `photo_slot_definition`, `category_schema` | Configuración versionada por categoría |
| `review` / `review_request` | Decisión del moderador y pedidos de corrección por campo o por toma |
| `review_event` | Historial inmutable (envío, reenvío, pedido, aprobación, rechazo, retiro) |
| `commercial_authorization` | Registro separado de la autorización comercial (vinculado al acuerdo de RFC-001) |

## 4. Estados de moderación (separados)

```mermaid
stateDiagram-v2
  [*] --> draft
  draft --> submitted
  submitted --> under_review
  under_review --> changes_requested
  changes_requested --> resubmitted
  resubmitted --> under_review
  under_review --> approved
  under_review --> rejected
  draft --> withdrawn
  changes_requested --> withdrawn
  approved --> [*]
  rejected --> [*]
  withdrawn --> [*]
```

`approved` habilita, **junto con** una `commercial_authorization` vigente, que el personal publique. El estado público de la ficha (`published`, `reserved`, `sold`…) y el comercial (negociaciones, ventas) siguen siendo ciclos distintos, como en RFC-001.

## 5. Ciclo de vida de la media

`selected` (solo en el dispositivo) → `uploading` → `uploaded` (privado, en cuarentena) → `validated` (Nivel 1 aprobado) / `invalid` → `approved` por moderación / `correction_requested` → `published` (copia sin metadatos al almacenamiento público) → `retired`.

Reglas: lo no aprobado **nunca** está en el almacenamiento público; el original con metadatos queda privado o se elimina según la política de retención; la copia pública no tiene EXIF/GPS.

## 6. Seguridad y privacidad

| Tema | Enfoque propuesto |
|---|---|
| Autenticación del propietario | Sin contraseña: código o enlace de un solo uso al correo verificado (o al celular si se aprueba un proveedor de SMS). Se pide **después** de que el propietario entienda el valor (por ejemplo, al guardar el primer borrador). |
| Acceso a borradores | Solo con sesión; identificadores no predecibles; **sin enlaces permanentes sin autenticación**. |
| Autorización | RLS por `owner_id`: cada propietario ve solo sus revisiones, media y pedidos de corrección; personal según rol; prueba automática por rol. |
| Subidas | URL de subida firmada y de corta duración al almacenamiento privado; límite de tamaño por archivo; cuota por borrador y por propietario; límite de frecuencia. |
| Contenido del archivo | Verificar tipo real por firma de bytes (no por extensión ni MIME declarado), decodificar la imagen en el servidor, rechazar formatos no admitidos, recodificar la copia pública. |
| Metadatos | Normalizar orientación y eliminar EXIF/GPS antes de aprobar. |
| Placas, VIN, números de serie | Tomas marcadas como privadas (verificación); guía para no fotografiar placas en las públicas; difuminado en la revisión cuando haga falta. |
| Documentos sensibles | Bucket privado separado, acceso solo `admin`, sin vista previa pública. |
| Retención | Borradores abandonados: aviso y eliminación tras un plazo a definir (D-SL-LEG-04); originales privados con plazo propio. |
| Titularidad | Declaración del propietario + verificación documental humana; **ninguna verificación técnica la prueba**. |

## 7. Impacto en la implementación de RFC-002

| Decisión actual | ¿Conflicto? | Ajuste mínimo y reversible |
|---|---|---|
| `Permissions-Policy: camera=()` | Bloquearía la captura con `getUserMedia`. En principio no afecta a `<input type="file" accept="image/*" capture>`, que abre la cámara del sistema (a verificar en dispositivos reales). | **No cambiar ahora.** Si el RFC de Smart Listing elige captura en el navegador: `camera=(self)` **solo** en las rutas del portal del propietario. |
| CSP `img-src 'self' data: blob:` | No: `blob:` ya permite previsualizar fotos locales antes de subirlas. | — |
| CSP `connect-src 'self'` | Las subidas directas a Supabase Storage necesitarán su origen. | Agregarlo con `buildContentSecurityPolicy({ extra })` cuando exista el proyecto (mismo patrón de V5: solo lo activo). |
| Render dinámico por nonce | No: el portal es dinámico de todos modos. | — |
| `src/domain` sin framework | Favorable: los esquemas por categoría y las reglas de tomas vivirán allí. | — |
| Fronteras `(site)`, `(lab)`, `admin` | Falta el portal. | Agregar `app/(owner)/` en su RFC; no crear nada ahora. |
| `features/seller-intake/model.ts` | Favorable: es el embrión del paso 1–2 del asistente. | Al implementar, migrar sus reglas a esquemas por categoría. |
| `Picture` sin `next/image` | Neutral; las fotos reales necesitarán `srcset`. | Decidir el servicio de imágenes en RFC-005. |

**Conclusión: ninguna decisión de RFC-002 impide el portal del propietario; no se requieren cambios en el código actual.**

## 8. Calidad de foto por niveles

| Nivel | Contenido | Dónde | Cuándo |
|---|---|---|---|
| 1 · Determinista | Tipo real, decodificación, tamaño máximo, dimensiones mínimas, duplicados exactos (hash del contenido), completitud de tomas obligatorias, metadatos seguros, orientación | Cliente (aviso temprano) + servidor (decisión) | MVP de Smart Listing |
| 2 · Heurísticas | Desenfoque, sub/sobreexposición, sugerencias | Cliente o servidor | Posterior |
| 3 · IA asistida | Reconocimiento del tipo de activo, verificación del ángulo, relevancia, extracción de datos, borrador de descripción | Proveedor externo, previa evaluación de privacidad, costo, latencia y precisión | Opcional, posterior |

Las heurísticas **sugieren**, no rechazan por juicios estéticos inciertos. La moderación humana decide. Nunca se altera la apariencia real del activo ni se ocultan defectos.
