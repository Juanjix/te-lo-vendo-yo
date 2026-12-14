# Arquitectura de información

**RFC:** RFC-001 · **Supuesto clave:** el dominio nunca se publicó, así que las URL pueden rediseñarse sin redirecciones (confirmar D-PRD-06).

## 1. Mapa del sitio propuesto

```mermaid
flowchart TD
  HOME["/ Portada<br/>Vender · Comprar · Confianza"]
  HOME --> VENDER["/vender<br/>proceso, condiciones, cuánto recibirías, formulario"]
  VENDER --> VM["/vender/maquinaria"]
  VENDER --> VV["/vender/vehiculos"]
  HOME --> MAQ["/maquinaria<br/>catálogo + filtros"]
  MAQ --> MAQD["/maquinaria/[slug]<br/>ficha"]
  HOME --> VEH["/vehiculos<br/>catálogo + filtros"]
  VEH --> VEHD["/vehiculos/[slug]<br/>ficha"]
  HOME --> COMO["/como-trabajamos<br/>proceso, condiciones vigentes, FAQ"]
  HOME --> NOS["/nosotros<br/>fundador, equipo, cómo producimos"]
  HOME --> GUIAS["/guias"]
  GUIAS --> GI["/guias/inspeccion-maquinaria"]
  GUIAS --> GN["/guias/negociacion"]
  HOME --> CONT["/contacto<br/>WhatsApp + formulario general"]
  HOME --> LEG["/privacidad · /terminos · /cookies"]
  ADMIN["/admin (privado)"]
```

**Navegación principal (móvil y escritorio):** Comprar maquinaria · Comprar vehículos · Vender · Cómo trabajamos · Nosotros. Botón fijo: **Vender**. Acceso a WhatsApp visible pero menos invasivo que en V5.

**Portada, en orden:**
1. Hero con dos acciones de igual peso: **Quiero vender** / **Quiero comprar**.
2. Activos destacados reales (se oculta si no hay).
3. Cómo trabajamos en 6 pasos + condiciones vigentes y calculadora del propietario.
4. Fundador y equipo (se oculta sin material autorizado).
5. Guías gratuitas (inspección, negociación).
6. Preguntas frecuentes y contacto.

## 2. Correspondencia V5 → propuesta

| Ruta V5 | Acción | Ruta propuesta | Motivo |
|---|---|---|---|
| `/` | **Mejorar** | `/` | Reordenar alrededor de vender y comprar; las 10 tarjetas pasan a 2 acciones + guías. |
| `/vender-maquinaria/` | **Consolidar** | `/vender` (+ `/vender/maquinaria`) | Un solo flujo de propietario con selector de tipo de activo. |
| Formulario `#vender` de la portada | **Consolidar** | `/vender` | Evita 4 puntos de entrada con campos distintos. |
| `/herramientas/valorador-maquinaria/` | **Consolidar** | `/vender/maquinaria` (modo «quiero saber cuánto vale») | Es un *lead* de propietario con más campos; se conserva el aviso de que no hay rango automático. |
| `/herramientas/valorador-vehiculos/` | **Consolidar** | `/vender/vehiculos` | Ídem. |
| Calculadora principal y minicalculadoras de la portada | **Preservar** | `/vender` y `/como-trabajamos` | Transparencia para el propietario; solo con condiciones aprobadas (vehículos: D-COM-02). |
| `/maquinaria/` | **Mejorar y migrar** | `/maquinaria` | Datos desde la base; filtros conservados; vista tabular. |
| `/maquinaria/tlv-xxx/` | **Mejorar y migrar** | `/maquinaria/[slug]` (p. ej. `excavadora-caterpillar-320d-2015-tlv-001`) | Galería, datos estructurados, slug descriptivo con el código. |
| `#vehiculos` en la portada | **Migrar** | `/vehiculos` + `/vehiculos/[slug]` | Paridad con maquinaria. |
| `/#comprar-sec` (formulario de búsqueda) | **Migrar** | Bloque «¿No encontrás lo que buscás?» en cada catálogo | *Lead* `buyer_search`. |
| `/guia-inspeccion/` | **Preservar** | `/guias/inspeccion-maquinaria` | Contenido técnico valioso; atrae compradores. |
| `/herramientas/guia-negociacion/` | **Preservar** | `/guias/negociacion` | Contenido útil para ambas partes. |
| `/herramientas/` (hub) | **Consolidar** | `/guias` | Con menos herramientas, un hub no se justifica. |
| `/herramientas/calculadora-comisiones/` | **Diferir** | — | Orientada a vendedores asociados (sin modelo definido). |
| `/herramientas/simulador-operaciones/` | **Diferir** | — | Ídem. |
| `/herramientas/calculadora-rentabilidad/` | **Diferir** | — | Público de revendedores; no es el negocio central. |
| `/herramientas/comparador-maquinaria/` | **Diferir y rediseñar** | Futuro: comparar activos del catálogo | Hoy compara datos tipeados; más útil sobre inventario real. |
| `/herramientas/calculadora-importacion/` | **Diferir** | — | Requiere estructura jurídica (BR-10, D-LEG-12). |
| `/importar-maquinaria/` | **Diferir** | — | Ídem. |
| `/academia/` | **Diferir** | — | Sin producto (D-PRD-02). |
| `/vendedores-asociados/` | **Diferir** | — | Sin modelo ni revisión legal (BR-09, D-LEG-11). |
| `/politica.html` | **Reescribir** | `/privacidad` | Ampliar alcance tras revisión legal (D7, D-LEG-02). |
| `404.html` | **Mejorar** | `not-found` de Next.js | Con navegación y enlaces a catálogos y WhatsApp. |
| — | **Nueva** | `/como-trabajamos` | Proceso + condiciones aprobadas + FAQ en un solo lugar. |
| — | **Nueva** | `/nosotros` | Participación personal del fundador (diferencial declarado). |
| — | **Nueva** | `/contacto` | Contacto general. |
| — | **Nueva** | `/terminos`, `/cookies` | Pendientes de redacción legal (D-LEG-13). |

**Funcionalidad que se retira sin reemplazo en el MVP:** calculadoras orientadas a vendedores e inversores, academia, vendedores asociados, importación. **Motivo:** no sirven a los dos flujos que generan ingresos y tres de ellas dependen de decisiones comerciales y legales abiertas. El código y el contenido quedan disponibles en V5 para retomarlos.

## 3. Administración privada

```mermaid
flowchart LR
  D["/admin<br/>Panel: hoy, pendientes, embudo"]
  D --> L["/admin/leads<br/>bandeja · registro rápido desde WhatsApp"]
  D --> I["/admin/inventario<br/>activos y publicaciones"]
  I --> I1["/admin/inventario/[id]<br/>datos · media · publicación · canales · historial"]
  D --> P["/admin/propietarios"]
  P --> P1["/admin/propietarios/[id]<br/>activos · acuerdos · cargos"]
  D --> N["/admin/negociaciones"]
  D --> V["/admin/ventas"]
  D --> C["/admin/comisiones<br/>causadas · por cobrar · cobradas"]
  D --> PB["/admin/publicaciones<br/>estado por canal"]
  D --> R["/admin/reportes<br/>leads y ventas por canal"]
  D --> S["/admin/ajustes<br/>condiciones aprobadas · usuarios · textos"]
```

**Prioridades de diseño de la administración:** móvil primero para bandeja e inventario; acciones de una sola mano (cambiar estado, registrar contacto); escritorio para acuerdos, ventas y reportes.

## 4. Contenido y confianza

| Elemento | Regla |
|---|---|
| Testimonios | Solo reales, con autorización escrita archivada. Sección oculta si no hay. |
| Cifras («X máquinas vendidas») | Solo calculadas desde ventas confirmadas en la base. Nunca escritas a mano. |
| Afirmaciones de capacidad (drones, gafas, IA, producción cinematográfica) | Solo si Mariano confirma que son exactas (D-OPS-03) y, en el caso de drones, si están en regla. |
| Marcas del sector | Solo en filtros y con el descargo de V5. |
| Condiciones comerciales | Solo las aprobadas en configuración; respuesta neutra en el resto (patrón de V5). |
