# Seguridad y privacidad

**RFC:** RFC-001 · **Aviso:** este documento identifica riesgos técnicos y puntos que requieren revisión legal. **No afirma cumplimiento** de la Ley 1581 de 2012 ni de ninguna otra norma. Todo lo marcado ⚖️ necesita un abogado colombiano.

> **Estado tras RFC-006** (en local): oportunidades, ventas, comisiones y pedidos de asesoría se leen solo con segundo factor. S21 y S22 tienen las herramientas (`export_person`, `anonymize_person`), pero **no el plazo**, que es una decisión legal. Sigue abierto S17. Riesgo aceptado por ahora: todo el equipo ve los importes, porque hay un solo nivel de acceso.
>
> **Estado tras RFC-005** (en local): S6 y S8 mitigados con límites de envío y segundo factor obligatorio; S13 guarda versión del texto y hora en el servidor, con textos **provisionales**. Siguen abiertos S17 (el repositorio figura público), S21 (retención) y S22 (derechos del titular). Las consultas se guardan en `leads`; las notas y eventos se describen en [lead-management](lead-management.md).

## 1. Datos tratados y su clasificación

| Dato | Titular | Clasificación | Dónde vive hoy (V5) | Dónde viviría |
|---|---|---|---|---|
| Nombre y WhatsApp de quien deja un formulario | Propietario o comprador potencial | Personal | Chat de WhatsApp | `contact` + `lead` |
| Marca, modelo, ubicación aproximada del activo | Propietario | Personal asociado | Chat | `asset` |
| Dirección exacta, número de serie, VIN, placa | Propietario | Personal sensible para la seguridad (no «sensible» en el sentido legal; ⚖️ confirmar) | No se pide | Campos privados |
| Identificación del propietario (documento, NIT), contrato | Propietario | Personal y comercial confidencial | Fuera del sistema | `owner`, `commercial_agreement`, Storage privado |
| Precio real de venta, comisión, pagos | TLV y propietario | Comercial confidencial | Fuera del sistema | `deal`, `commission`, `payment` |
| Fotos y videos del activo | Propietario / TLV | Puede incluir personas, placas, ubicaciones | `inputs/media` | Storage |
| Experiencia laboral de postulantes | Postulante | Personal | Chat | **Diferido** |
| UTM e identificadores de clic | Visitante | Personal (identificadores) | Memoria/`sessionStorage` con consentimiento | `lead.utm` solo con consentimiento |
| Datos del responsable del tratamiento | Mariano Vita | Personal, publicado por obligación | `site.config.json`, `politica.html` | Configuración |

## 2. Riesgos y mitigaciones

| # | Área | Riesgo | Probabilidad / impacto | Mitigación propuesta |
|---|---|---|---|---|
| S1 | Información de propietarios | Exposición pública de identidad, dirección o teléfono del propietario (por ejemplo, en una ficha) | Media / Alto | Vistas públicas con lista blanca de columnas; prueba automatizada que falla si la vista expone columnas no permitidas. |
| S2 | Ubicación del activo | Una ubicación exacta facilita robos de maquinaria | Media / Alto | Solo municipio y departamento en público (DR-06); **eliminar EXIF/GPS** de toda imagen antes de aprobarla; revisar fondos de video. |
| S3 | Placas y números de serie | Fotos con placas visibles permiten clonación o fraude | Media / Medio | Checklist de aprobación de media: placa difuminada; número de serie fuera de cuadro. |
| S4 | Información de compradores | Datos de un comprador visibles para otro comprador o para el propietario sin base legal | Baja / Alto | RLS: solo personal interno; el propietario no tiene acceso en el MVP. ⚖️ Definir si se comparte el contacto del comprador con el propietario y bajo qué autorización. |
| S5 | Acuerdos comerciales | Contratos y montos expuestos | Baja / Alto | Bucket privado; URL firmadas de corta duración; solo rol `admin`. |
| S6 | Formularios | Spam, inyección, abuso de envío | Alta / Medio | Validación Zod en servidor (port de V5); *honeypot*; límite por IP y por teléfono (tabla de intentos con TTL); longitud máxima por campo; sin HTML. Antispam de terceros solo con aprobación (D-TEC-06). |
| S7 | Formularios | Suplantación: alguien deja el teléfono de otra persona | Media / Medio | El primer contacto lo inicia la persona por WhatsApp con el mensaje armado, o se confirma en la primera respuesta; marcar `contact.verified_at`. |
| S8 | Autenticación de administración | Robo de cuenta del administrador | Media / Crítico | Supabase Auth con correo + contraseña robusta **y segundo factor (TOTP) obligatorio** para `admin`; sin registro público; sesión con expiración; aviso de nuevo inicio de sesión. |
| S9 | Autorización | Un usuario `staff` ve o cambia datos que no debe | Media / Alto | RLS por rol en cada tabla; pruebas de políticas con usuarios de prueba por rol; funciones `security definer` mínimas y revisadas. |
| S10 | Storage | Bucket mal configurado expone media no aprobada o documentos | Media / Alto | Dos buckets: `listing-media-public` (solo media aprobada, lectura pública) y `private-documents` (sin lectura pública). La subida va a un área privada y se copia a pública solo al aprobar. |
| S11 | Inventario público | Publicar un activo sin acuerdo o con datos falsos | Baja / Alto | DR-07; estados con transiciones controladas; registro en `activity_log`. |
| S12 | Propiedad de la media | Uso de fotos sin derecho (del propietario o de terceros) | Media / Medio | `media_asset.usage_license`; autorización de imagen para personas (D-LEG-08). |
| S13 | Consentimiento | Prueba de autorización insuficiente | Alta (hoy) / Alto | `consent_record` en servidor con versión de política, finalidades, hora del servidor y *hash* del texto mostrado. ⚖️ D-LEG-03. |
| S14 | Analítica | Eventos del navegador interpretados como conversiones | Alta / Medio | DR-17 a DR-19; tipos que impiden emitir eventos de servidor desde el cliente; conversiones para anuncios solo desde la base. |
| S15 | Analítica | Carga de *trackers* antes del consentimiento | Baja (V5 lo resuelve) / Alto | Portar el módulo de consentimiento de V5 y sus pruebas; CSP que solo admite proveedores activos. |
| S16 | Secretos | Filtración de `service_role` o claves en el cliente o en el repositorio | Media / Crítico | Solo variables de entorno de Netlify; prohibido el prefijo `NEXT_PUBLIC_` para secretos (regla de lint); escaneo de secretos en CI; rotación documentada. |
| S17 | Repositorio | La entrega V5 contiene datos personales del responsable | — / Medio | Repositorio **privado** (D-TEC-05); no subir V5 a repositorios públicos. |
| S18 | Dependencias | Vulnerabilidades en Next.js, adaptador o librerías | Media / Alto | Versiones fijadas, `pnpm audit` en CI, actualización mensual; seguir los avisos de seguridad de Next.js (Netlify publica el impacto de cada CVE en su adaptador). |
| S19 | CSP | Perder la CSP estricta de V5 al pasar a React | Media / Medio | Criterio de aceptación de RFC-002: sin `unsafe-inline` en `script-src`. |
| S20 | Contacto comercial | Contactar en horarios o con frecuencia no permitidos | Media / Medio | ⚖️ D-LEG-06. Registrar en el *lead* el canal y la preferencia de horario; recordatorios de seguimiento dentro de la franja permitida. |
| S21 | Retención | Conservar *leads* indefinidamente | Alta / Medio | ⚖️ D-LEG-14. Proceso de supresión y anonimización programado. |
| S22 | Derechos del titular | No poder responder consultas y reclamos en plazo | Media / Medio | Búsqueda por teléfono o correo en administración; exportación de los datos de un titular; registro de solicitudes. |

## 3. Modelo de autorización (RLS)

| Rol | Alcance |
|---|---|
| `anon` (visitante) | `SELECT` sobre vistas públicas. **Inserción de *leads* solo a través de una Server Action** que valida y escribe con una función de permisos acotados; `anon` no tiene `INSERT` directo sobre tablas. |
| `staff` | Lectura y escritura de *leads*, contactos, activos, publicaciones, media y negociaciones. **Sin acceso** a acuerdos, cargos, ventas, comisiones ni pagos (por definir con D-PRD-04). |
| `admin` | Todo, excepto modificar o borrar `activity_log`. |
| `service_role` | Solo en el servidor, para tareas de sistema (revalidación, procesos programados). Nunca en el navegador. |

## 4. Medición: reglas que se preservan

| Evento | Emisor permitido | Requiere consentimiento | Va a plataformas publicitarias |
|---|---|---|---|
| `whatsapp_click` | Navegador | Sí | Solo como señal, nunca como conversión de venta |
| `contact_intent` | Navegador | Sí | Ídem |
| `lead_received` | Servidor | No para registro propio; sí para enviarlo a terceros | Solo con consentimiento de publicidad y con identificadores de clic guardados con ese consentimiento |
| `qualified_lead` | Servidor (acción humana) | Ídem | Ídem (conversión *offline*, fase posterior) |
| `visit_scheduled` | Servidor (acción humana) | Ídem | Ídem |
| `customer_signed` | Servidor (acción humana) | Ídem | Ídem |
| `machine_sold` | Servidor (acción humana) | Ídem | Ídem |

**Regla:** una interacción del navegador **nunca** se representa como conversión comercial confirmada.

## 5. Gestión de secretos

| Secreto | Ubicación | Expuesto al cliente |
|---|---|---|
| URL de Supabase y clave pública (*anon/publishable*) | Variables de entorno | Sí (es pública por diseño; la seguridad la da RLS) |
| Clave `service_role` / secreta | Variables de entorno del servidor en Netlify | **No** |
| Credenciales de proveedores de analítica | Configuración | IDs públicos, sin secretos |
| Tokens de APIs sociales (futuro) | Bóveda de Supabase o variables de servidor | No |

Ningún secreto en el repositorio, en los registros (*logs*) ni en esta documentación.

## 6. Puntos para revisión legal colombiana — resumen ⚖️

Lista completa en [stakeholder-questions §6](../discovery/stakeholder-questions.md#6-legales-requieren-abogado-colombiano): D-LEG-01 a D-LEG-14. Las de mayor prioridad para el MVP:

1. **D-LEG-02** Política de datos ampliada a todos los flujos y al almacenamiento propio.
2. **D-LEG-03** Constancia de autorización en servidor.
3. **D-LEG-04** Transferencia o transmisión internacional (Netlify, Supabase fuera de Colombia, Meta).
4. **D-LEG-07** Contrato con propietarios, incluida la base de la comisión.
5. **D-LEG-06** Reglas de contacto comercial (Ley 2300 de 2023).
6. **D-LEG-10** Exactitud de afirmaciones publicitarias.
