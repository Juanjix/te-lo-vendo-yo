# Preguntas y decisiones abiertas

**RFC:** RFC-001 · **Destinatarios:** Mariano Vita (fundador), revisores de producto y arquitectura, abogado colombiano (cuando se indique).

Cada decisión tiene un identificador que se usa en el resto de la documentación. La columna **Supuesto de trabajo** indica cómo se avanza mientras no haya respuesta: ninguno de esos supuestos se publica como condición comercial.

**Prioridad:** 🔴 bloquea RFC-002 o la publicación · 🟠 bloquea una fase del MVP · 🟢 puede esperar.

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
