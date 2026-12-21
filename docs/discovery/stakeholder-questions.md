# Preguntas y decisiones abiertas

**RFC:** RFC-001 · **Destinatarios:** Mariano Vita (fundador), revisores de producto y arquitectura, abogado colombiano (cuando se indique).

Cada decisión tiene un identificador que se usa en el resto de la documentación. La columna **Supuesto de trabajo** indica cómo se avanza mientras no haya respuesta: ninguno de esos supuestos se publica como condición comercial.

**Prioridad (columna original de RFC-001):** 🔴 bloquea RFC-002 o la publicación · 🟠 bloquea una fase del MVP · 🟢 puede esperar. **Desde RFC-002, la fase que bloquea cada decisión la fija el §0**, que prevalece sobre esa columna.

## 0. Registro de decisiones

### 0.0 Cerradas por el modelo de negocio v2 (21 de diciembre de 2026)

**Prevalece sobre lo que dicen las tablas de abajo.** Detalle en [commercial-rules.md](../product/commercial-rules.md); lo que falta, en [pending-decisions.md](../product/pending-decisions.md).

| ID | Resolución de Mariano | Qué queda abierto |
|---|---|---|
| D-COM-01 | ✅ 4% del precio **real** de cierre, solo si el comprador vino por TE LO VENDO YO. Si el propietario vende a su comprador, cero | Plazo durante el que cuenta un comprador presentado |
| D-COM-02 | Sin definir para vehículos | Si el 4% también les aplica |
| D-COM-03 | ✅ El servicio se paga por adelantado | Cuándo se cobra la comisión |
| D-COM-04 | ✅ Traslado incluido en la zona habitual; adicional fuera | La zona y la tarifa |
| D-COM-05 | Sin definir | Se redondea la mitad hacia arriba, como supuesto |
| D-COM-06 | ✅ Sin exclusividad. El servicio dura 180 días | Desde qué hecho se cuentan |
| D-COM-07 | 🟡 Mariano propone que no sea reembolsable | Revisión legal |
| D-COM-10 | ✅ La publicidad está incluida, con presupuesto interno | El presupuesto |
| D-PRD-01 | ✅ Primero, captar propietarios | — |
| D-SL-COM-01, D-SL-COM-02 | Sin definir. No se supone que la autogestión sea gratuita | Precio y comisión |
| D-PRD-04 | Se prevén colaboradores sin acceso al dinero | Roles concretos (RFC-006.2) |

Actualizado el 2026-12-21 (RFC-005); antes, el 2026-12-14 con la revisión de RFC-001 (enmiendas incorporadas en RFC-002).

### 0.1 Decisiones aprobadas

| ID | Decisión | Estado | Alcance de la aprobación |
|---|---|---|---|
| D-TEC-01 | Estrategia 3: reconstruir la plataforma con Next.js y Supabase, preservando la lógica de negocio y el contenido validados de V5. | ✅ Aprobada | Habilita RFC-002 en local. |
| D-TEC-05 | Repositorio privado. | ✅ Aprobada | Se autoriza **solo** el repositorio Git local. Crear un remoto y hacer *push* **no** está autorizado. |
| D-TEC-07 | Elegir y fijar versiones compatibles según una verificación real. | ✅ Aprobada | Resultado en [dependency-decisions](../architecture/dependency-decisions.md). |
| D-PRD-01 | La captación de propietarios es la hipótesis inicial de producto. | 🟡 Aprobada como hipótesis | **Pendiente de confirmación del fundador.** |
| D-PRD-02 | Academia, vendedores asociados, importación y calculadoras secundarias quedan fuera del MVP. | 🟡 Aprobada como hipótesis | **Pendiente de confirmación del fundador.** |
| D-DIS-01 | Dirección A para prototipos, con mayor presencia de la dirección B en marca y marketing. | 🟡 Aprobada para prototipar | La aprobación definitiva queda sujeta a la revisión de los prototipos ([prototype-review](../design/prototype-review.md)). |
| D-SL-00 | Smart Listing (alta guiada y autogestionada de activos con moderación). | 🟡 Aprobada estratégicamente | Para descubrimiento y desarrollo futuro. **Implementación no autorizada**; requiere un RFC dedicado ([propuesta](../roadmap/smart-listing-rfc-proposal.md)). |
| D-TEC-03 (rev.) | CSP con *nonce* por solicitud y `'strict-dynamic'`. | 🟡 Aceptada provisionalmente (revisión RFC-002) | Mantener las políticas estrictas de scripts. Implicancias de rendimiento del renderizado dinámico y de la caché de HTML para un catálogo grande, y arquitectura de imágenes: documentadas en [homepage-redesign §4](../design/homepage-redesign.md). |
| D-TEC-08 | ESLint 10.17.0 con `eslint-config-next` 16.5.1. | 🟡 Aceptada provisionalmente | Tres complementos no declaran ESLint 10 como par soportado; `tests/unit/eslint-rules-operational.test.ts` prueba que las reglas siguen activas. Sin actualizaciones ajenas al RFC. |
| D-TEC-02 (rev.) | Netlify como hosting propuesto. | 🟡 Propuesta | Sin despliegue ni cuentas. |
| D-SL-01 (rev.) | Smart Listing: descubrimiento y prototipo; revisiones versionadas de publicaciones. | 🟡 Aprobado para prototipar; revisiones versionadas aceptadas conceptualmente | Prototipo no operativo en `/preview/publicar` (RFC-002.1). Sin esquemas ni migraciones. |
| D-MOT-01 | GSAP, ScrollTrigger y `@gsap/react` para la exploración creativa (Addendum 002). | ✅ Autorizado para la exploración | Solo en `/preview/motion-lab`. Lenis evaluado y **no recomendado**. Three.js/R3F evaluados, **no instalados**. |
| D-MOT-02 | three.js para la exploración 3D aislada (RFC-002.2); Blender/Cycles como herramienta local de render. | ✅ Autorizado para la exploración | Solo en `/preview/assembly-3d`, `/preview/assembly-sequence`, `/preview/cinematic-home`. La portada `/` no cambia sin aprobación. Sin compra de recursos. |
| D-DIS-04 | Dirección creativa «TLV — Industrial Cinema». | 🟡 Aprobada para refinar (revisión RFC-002.2) | Candidata en `/preview/home-final`; recurso 3D de producción pendiente ([brief](../design/production-3d-asset-brief.md)). |
| D-TEC-09 | Secuencia pre-renderizada como enfoque de producción de la portada; three.js fuera de la portada. | ✅ Aprobada (revisión RFC-002.2) | Aplicada en RFC-002.3. |
| D-DIS-05 | Reemplazar `/` por la portada candidata. | ✅ Aprobada (RFC-003 §1–3) | Integrada en `/`; los modelos procedurales se aceptan como temporales. La medición en dispositivos reales sigue pendiente. |
| D-TEC-10 | Supabase como persistencia, autenticación y storage; Netlify como hosting propuesto; revisiones versionadas. | ✅ Aprobada (RFC-003 §2) | Implementada en local. No hay proyecto remoto (sigue D-TEC-03/04). |

| D-AUTH-01 | Segundo factor (TOTP) obligatorio para el equipo, con nuevo código cada 12 horas. | ✅ Pedida en RFC-005 §11 | Implementada en local. El plazo de 12 horas es un supuesto técnico, ajustable con una migración. |
| D-TEC-11 | Portal y consultas con dos llaves: variable en Vercel e interruptor en la base, cerrado por defecto. | ✅ Pedida en RFC-005.1 §2 | Implementada en local. |
| D-TEC-12 | Staging separado de producción, con *preview* apuntando a Staging. | 🟡 Propuesta en RFC-005.1 §3 | Falta la autorización para crear el proyecto. [Guía](../operations/staging-setup.md). |
| D-SL-02 | Implementar Smart Listing, portal de propietarios y registro de consultas. | ✅ Autorizada en RFC-005 | Reemplaza la restricción de D-SL-00, **solo en local**. La apertura pública sigue bloqueada por D-LEG-02/03, D-SL-LEG-01/02 y D-SL-COM-01/02. |

### 0.1.1 Clasificación de RFC-002.1

| Tipo | Elementos |
|---|---|
| Experimentos implementados | Portada, ficha, `/vender` con dos modalidades, Smart Listing `/preview/publicar`, Motion Lab `/preview/motion-lab`, variantes del logotipo, paleta «cal/asfalto», movimiento CSS |
| Dirección recomendada | A + B en el marketplace público, C en captación y Smart Listing ([creative-direction-exploration](../design/creative-direction-exploration.md)); producción de «El ensamblaje» con secuencia prerenderizada desde un modelo licenciado ([factibilidad](../design/assembly-technical-feasibility.md)) |
| Decisiones de ingeniería aprobadas | CSP estricta sin cambios; `Picture` con contrato de imágenes adaptables; GSAP solo desde `@/lib/motion/gsap`; máximo 2 escenas fijadas en escritorio |
| Pendientes de aprobación visual | Combinación de direcciones (D-DIS-01 revisada), titulares, placa amarilla como signo, integración de «El ensamblaje» en la portada |
| Pendientes del fundador | Logotipo definitivo (D-DIS-02), presencia en imagen (D-DIS-03), condiciones comerciales de cada modalidad (D-COM-01/02), fotos reales (D-OPS-04), tomas obligatorias por categoría |

### 0.2 Decisiones abiertas, reclasificadas por la fase que realmente bloquean

**Principio:** una incertidumbre comercial, operativa o legal **no bloquea** trabajo local y reversible de ingeniería y diseño. **Sí bloquea** la publicación o la implementación de cualquier regla comercial que dependa de ella.

| ID | Tema | Bloquea | No bloquea |
|---|---|---|---|
| D-TEC-02 | Previsualización en Netlify | Cualquier despliegue y la verificación de cabeceras en infraestructura real | Configuración local de Netlify (RFC-002) |
| D-TEC-03 | Titularidad de las cuentas externas | Creación de sitio Netlify, proyecto Supabase, repositorio remoto (desde RFC-003 en adelante) | Desarrollo local |
| D-TEC-04 | Región de Supabase | Creación de cualquier proyecto Supabase (RFC-003) | Diseño del esquema en local |
| D-TEC-06 | Monitoreo y antispam de terceros | Integración de esos servicios | Controles propios (*honeypot*, límites) |
| D-PRD-03 | Volumen de inventario real | Planificación de capacidad del catálogo (RFC-005) | Prototipos con datos sintéticos |
| D-PRD-04 | Usuarios y roles de administración | Políticas RLS definitivas y autenticación (RFC-003) | Modelo conceptual y pruebas con roles ficticios |
| D-PRD-05 | Publicar V5 como provisional | Pista T0 | Todo lo demás |
| D-PRD-06 | URL de V5 ya difundidas | Lanzamiento (redirecciones) | Diseño de rutas |
| D-COM-01 | Base de la comisión de maquinaria | **Implementación del cálculo de comisión** (RFC-006), publicación de condiciones y de la calculadora del propietario | Modelo de datos configurable; referencia V5 aislada (RFC-002) |
| D-COM-02 | Honorarios de vehículos | Publicación de honorarios y calculadora de vehículos | Prototipos sin cifras |
| D-COM-03 a D-COM-10 | Pago, viáticos, redondeo, exclusividad, cancelación, propiedad de la media, inspecciones, pauta | Implementación de cargos y acuerdos (RFC-006); publicación de condiciones | Modelo de datos con campos opcionales |
| D-OPS-01 | Número y cuenta de WhatsApp | Botones de WhatsApp operativos (RFC-004) | Prototipos sin navegación a WhatsApp |
| D-OPS-02 | Publicar antes de firmar | Reglas de publicación (RFC-005) | — |
| D-OPS-03 | Afirmaciones sobre drones, gafas inteligentes e IA | **Cualquier texto público que las mencione** | Prototipos (las omiten) |
| D-OPS-04 | Material propio del fundador y del equipo | Sección del fundador con imagen real | Prototipos con marcador documentado |
| D-MED-01, D-MED-02 | Nombres de eventos y proveedores de medición | Activación de analítica (posterior al MVP) | — |
| D-DIS-02, D-DIS-03 | Logo definitivo; presencia del fundador en imagen | Aprobación visual final | Prototipos |
| D-LEG-01 a D-LEG-14 | Todas las decisiones legales | Publicación de formularios reales, política de datos, textos comerciales y lanzamiento (RFC-004 en adelante, según el tema) | Trabajo local y prototipos no operativos |
| D-SL-COM-01 | ¿Costo de la modalidad autogestionada para el propietario? | Apertura pública de Smart Listing | Prototipos y descubrimiento |
| D-SL-COM-02 | ¿Comisión igual en ambas modalidades? | Ídem | Ídem |
| D-SL-COM-03 | ¿Ofrecer pasar de autogestión a servicio gestionado? | Diseño final del flujo de moderación | Ídem |
| D-SL-OPS-01 | Quién modera y con qué tiempo de respuesta | RFC-SL-1 | Ídem |
| D-SL-OPS-02 | Categorías piloto para la autogestión | RFC-SL-0 (esquemas y tomas) | Ídem |
| D-SL-LEG-01 | Declaración y verificación de titularidad del activo | RFC-SL-1 | Ídem |
| D-SL-LEG-02 | Autorización comercial electrónica (mandato) | RFC-SL-1 | Ídem |
| D-SL-LEG-03 | Derechos sobre fotos y videos subidos por el propietario | RFC-SL-1 | Ídem |
| D-SL-LEG-04 | Retención y supresión de borradores abandonados y originales | RFC-SL-2 | Ídem |
| D-SL-LEG-05 | Documentos de identificación y propiedad: base legal y acceso | RFC-SL-1 | Ídem |

### 0.3 Decisiones abiertas registradas en RFC-003 (no bloquean el trabajo local)

El esquema las deja **configurables o ausentes**; ninguna tiene un valor por defecto inventado.

| ID | Pendiente | Cómo quedó en el código |
|---|---|---|
| D-COM-01, D-COM-02 | Comisión de vehículos y base de la comisión de maquinaria | No existe ningún campo de porcentaje ni de cálculo; se modela en el RFC de comisiones |
| D-SL-COM-01 | Cargos de la modalidad autogestionada | Sin cargos en el esquema |
| D-COM-03 a D-COM-10 | Producción audiovisual, exclusividad, cancelación, propiedad de la media | `commercial_authorizations` guarda solo una **referencia** al acuerdo firmado, no sus condiciones |
| D-PRD-04 | Estructura del equipo y jerarquía de roles | Un solo nivel `staff`; se amplía con una migración cuando se decida |
| D-SL-LEG-01, D-SL-LEG-05 | Verificación de titularidad y documentos | *Bucket* privado `asset-documents` listo; sin flujo de verificación |
| D-SL-LEG-02, D-LEG-* | Acuerdos legales definitivos y mandato electrónico | Sin textos legales en la app |
| D-SL-LEG-04 | Retención de datos y borradores | Rutas que permiten limpiar por prefijo; sin borrado automático |
| D-AUTH-01 *(nueva)* | Exigir MFA (TOTP, `aal2`) al staff antes del primer entorno remoto | Recomendado; TOTP habilitado en la configuración, todavía no exigido |
| D-AUTH-02 *(nueva)* | Método de ingreso de los propietarios: OTP por correo (recomendado) o *magic link* | Identidad preparada; *onboarding* sin implementar |

## 1. Comerciales (Mariano)

| ID | Pregunta | Por qué importa | Supuesto de trabajo | Prioridad |
|---|---|---|---|---|
| D-COM-01 | ¿El 4% se calcula sobre **el precio final de venta** o sobre **la venta concretada con un comprador referido por TLV**? | Cambia el contrato, la exclusividad y qué datos hay que registrar. Hoy el sitio publica las dos redacciones. | Base configurable por acuerdo; siempre se registra quién refirió al comprador. | 🔴 |
| D-COM-02 | Honorarios de **vehículos**: ¿porcentaje, monto fijo o mixto? ¿Hay producción audiovisual para vehículos y a qué precio? | Sin esto, la calculadora de vehículos y el acuerdo no tienen valores. | El modelo admite porcentaje, cargo fijo o ambos; sin valores por defecto. | 🟠 |
| D-COM-03 | ¿Cuándo se cobra la comisión y cuándo la producción (antes o después)? | Estado de los cargos y flujo de caja. | Cargos con fecha de vencimiento configurable. | 🟠 |
| D-COM-04 | Viáticos: ¿quién los cubre y desde qué distancia? | Posible cargo adicional del acuerdo. | Tipo de cargo `travel_expense` opcional. | 🟢 |
| D-COM-05 | Regla de redondeo de la comisión. | Cálculo exacto y auditable. | Al peso más cercano, mitad hacia arriba. | 🟢 |
| D-COM-06 | Exclusividad: ¿se exige? ¿por cuánto tiempo? | Determina si se puede cobrar si el propietario vende por su cuenta. | Campos `exclusivity` y `exclusivity_until` opcionales. | 🟠 |
| D-COM-07 | Cancelación: ¿qué pasa con la producción ya realizada? | Estado del cargo de producción al terminar el acuerdo. | El cargo de producción no se anula automáticamente al cancelar. | 🟢 |
| D-COM-08 | ¿Se confirma que **el material audiovisual queda para el propietario** (BR-05)? ¿Puede TLV seguir usándolo para su marca? | Propiedad de los medios y permisos de uso. | Se registra la licencia de uso de cada medio. | 🟠 |
| D-COM-09 | ¿Hay **inspecciones técnicas** como servicio pagado? ¿Precio, quién las hace? | Servicio adicional y responsabilidad. | Tipo de cargo `inspection` opcional; sin publicación de precio. | 🟢 |
| D-COM-10 | ¿Se cobra la **pauta publicitaria** al propietario como reembolso, con margen o la paga él directamente? | Cargo adicional y transparencia. | Tipo de cargo `advertising` opcional. | 🟢 |

## 2. Producto y operación (Mariano)

| ID | Pregunta | Por qué importa | Supuesto de trabajo | Prioridad |
|---|---|---|---|---|
| D-PRD-01 | ¿Cuál es la prioridad comercial de los próximos 6 meses: **captar propietarios** (oferta) o **atraer compradores** (demanda)? | Define la jerarquía de la portada y el orden del MVP. | Captar propietarios primero: sin inventario no hay catálogo. | 🔴 |
| D-PRD-02 | ¿Se aprueba **diferir** academia, vendedores asociados, importación, simulador, rentabilidad y comparador? | Reduce el alcance del MVP. | Se difieren (ver [mvp-scope](../roadmap/mvp-scope.md)). | 🔴 |
| D-PRD-03 | ¿Hay inventario real listo para cargar? ¿Cuántas máquinas y vehículos aproximadamente? | Volumen y prioridad del catálogo. | Menos de 50 activos en el primer año. | 🟠 |
| D-PRD-04 | ¿Quiénes usarán la administración (solo Mariano, un asistente, vendedores)? | Roles y permisos. | 1–3 personas internas con rol de administrador o personal. | 🔴 |
| D-PRD-05 | ¿Se necesita publicar V5 como sitio **provisional** mientras se construye el MVP? | Decide si hay que corregir V5 en paralelo. | No; se decide tras ver los plazos del roadmap. | 🟠 |
| D-PRD-06 | ¿Alguna URL de V5 o de versiones anteriores ya circuló en redes o anuncios? | Si no, las URL se rediseñan sin redirecciones. | Ninguna. | 🟢 |
| D-OPS-01 | ¿Desde qué número(s) de WhatsApp se atiende? ¿Es una cuenta de WhatsApp Business? ¿Hay más de una persona respondiendo? | Enrutamiento de *leads* y futura integración. | Un número, WhatsApp Business, una persona. | 🟠 |
| D-OPS-02 | ¿Se puede publicar un activo **antes** de firmar el acuerdo comercial? | Regla DR-07. | No se publica sin acuerdo vigente (desactivable). | 🟠 |
| D-OPS-03 | ¿Las afirmaciones de la sección Diferencial son exactas hoy? (producción cinematográfica, drones, dos gafas inteligentes, herramientas de IA) | Riesgo de publicidad engañosa; drones requieren registro ante la Aerocivil. | Se retiran del MVP hasta confirmación. | 🔴 |
| D-OPS-04 | ¿Hay fotos y videos propios (fundador, equipo, trabajos reales) con autorización de imagen? | Dirección de diseño y sección de confianza. | Se diseña con espacios que se ocultan si no hay material. | 🟠 |

## 3. Medición (Mariano + revisores)

| ID | Pregunta | Supuesto de trabajo | Prioridad |
|---|---|---|---|
| D-MED-01 | ¿Se renombran `customer_signed` → `owner_agreement_signed` y `machine_sold` → `asset_sold`, conservando los nombres actuales como alias? Los actuales pueden leerse como «firmó un comprador» y excluyen vehículos. | Se conservan los nombres actuales como contrato y se agrega `asset_type` como propiedad. | 🟢 |
| D-MED-02 | ¿Qué proveedores de analítica y publicidad se activarán y cuándo? | Ninguno en el MVP; solo medición propia en servidor. | 🟢 |

## 4. Técnicas (revisores)

| ID | Pregunta | Supuesto de trabajo | Prioridad |
|---|---|---|---|
| D-TEC-01 | ¿Se aprueba la **estrategia 3** (reconstrucción en Next.js + Supabase conservando lógica y contenido de V5)? | Sí; ver [architecture-options](../architecture/architecture-options.md). | 🔴 |
| D-TEC-02 | Netlify se mantiene como proveedor. ¿Se aprueba crear un sitio de **previsualización** en Netlify durante RFC-002? | Sí, sin dominio y con `noindex`, solo con aprobación explícita. | 🔴 |
| D-TEC-03 | ¿Quién es titular de las cuentas de Netlify, Supabase, GitHub y del dominio? ¿A nombre de Mariano o de una sociedad? | Cuentas a nombre del negocio; Juanjo como colaborador. | 🔴 |
| D-TEC-04 | ¿Región de Supabase? La más cercana a Colombia suele ser São Paulo; confirmar disponibilidad y la transferencia internacional con el abogado. | São Paulo, sujeto a revisión legal. | 🟠 |
| D-TEC-05 | ¿Repositorio privado en GitHub? La entrega V5 **no** debe subirse a un repositorio público. | Repositorio privado; V5 como referencia fuera del repositorio o en una rama privada de archivo. | 🔴 |
| D-TEC-06 | ¿Se aprueba un servicio de monitoreo de errores (por ejemplo Sentry) y uno antispam (por ejemplo Cloudflare Turnstile)? Son terceros que tratan datos. | Ninguno en el MVP inicial; *honeypot* y límite de frecuencia propios. | 🟢 |
| D-TEC-07 | Versión de TypeScript: el *tag* `latest` de npm es 7.0.2 (compilador nativo). ¿Se acepta fijar la versión que resulte compatible con Next.js tras la prueba técnica de RFC-002? | Sí. | 🟢 |

## 5. Diseño (Mariano)

| ID | Pregunta | Supuesto de trabajo | Prioridad |
|---|---|---|---|
| D-DIS-01 | ¿Se aprueba la dirección **A — Ficha técnica editorial**? | Sí; ver [design-directions](../design/design-directions.md). | 🟠 |
| D-DIS-02 | ¿Se mantiene el amarillo de V5 como color de marca? ¿Hay logo definitivo? | Se mantiene el amarillo como señal, no como fondo dominante; logotipo tipográfico actual. | 🟠 |
| D-DIS-03 | ¿Mariano quiere aparecer en foto y video como cara visible de la marca? | Sí, si hay material autorizado. | 🟠 |

## 6. Legales (requieren abogado colombiano)

Este RFC **no afirma cumplimiento legal**. Los puntos siguientes amplían `REVISION-LEGAL.md` de V5.

| ID | Tema | Detalle |
|---|---|---|
| D-LEG-01 | Forma jurídica del responsable | ¿Persona natural o sociedad? Hoy la política publica documento y domicilio de una persona natural. |
| D-LEG-02 | Alcance de la política de datos | Incluir vehículos, valoraciones, postulantes a vendedores asociados, academia, compradores, datos de propietarios en contratos y el nuevo almacenamiento en base de datos propia. |
| D-LEG-03 | Prueba de la autorización | Pasar de un texto en WhatsApp a un registro en servidor (versión, fecha, finalidades). ¿Es suficiente? ¿Qué se conserva? |
| D-LEG-04 | Transferencia o transmisión internacional | Netlify, Supabase (región fuera de Colombia), Meta/WhatsApp, Google, TikTok. |
| D-LEG-05 | Registro Nacional de Bases de Datos | Según la normativa citada por la SIC, la obligación alcanza a sociedades con activos superiores a 100.000 UVT; confirmar si aplica a TLV. |
| D-LEG-06 | Contacto comercial (Ley 2300 de 2023) | Horarios y frecuencia de contacto por WhatsApp y llamadas a quienes dejan sus datos; mecanismo para revocar. |
| D-LEG-07 | Contrato de corretaje o mandato | Base de la comisión (D-COM-01), exclusividad, cancelación, producción audiovisual, propiedad de los medios, responsabilidad por información del activo. |
| D-LEG-08 | Derechos de imagen | Personas, propietarios, operarios y menores que aparezcan en fotos o videos; placas de vehículos; ubicaciones. |
| D-LEG-09 | Drones | Registro de equipos y piloto ante la Aerocivil (RAC 100) para uso comercial, si se mantienen en la oferta. |
| D-LEG-10 | Publicidad y Estatuto del Consumidor | Exactitud de afirmaciones (D9), calculadoras con resultados ilustrativos, «$16 millones en comisiones», «sin tener maquinaria propia». |
| D-LEG-11 | Vendedores asociados | Naturaleza del vínculo (laboral, comercial, independiente) antes de publicar cualquier convocatoria. |
| D-LEG-12 | Modelo de importación | Cualquier participación de terceros o captación de dinero requiere estructura jurídica previa. |
| D-LEG-13 | Términos y condiciones del sitio | No existen hoy. |
| D-LEG-14 | Retención y supresión | Plazos de conservación de *leads* no convertidos, acuerdos, ventas y comisiones (obligaciones contables y tributarias). |
