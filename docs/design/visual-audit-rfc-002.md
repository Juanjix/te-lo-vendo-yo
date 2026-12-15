# Auditoría visual de la implementación RFC-002

**RFC:** RFC-002.1 · **Línea base:** etiqueta git `rfc-002-baseline` · **Capturas «antes»:** `evidence/rfc-002.1/before/{390-mobile,768-tablet,1440-desktop}/` · **Comparaciones:** `evidence/rfc-002.1/comparisons/`

Auditoría hecha en el navegador (Chromium local, compilación de producción) a 390, 768 y 1440 px, sobre la portada, `/vender`, las dos fichas de ejemplo y el Design Lab. Se registra la implementación de RFC-002 como base de comparación: no se borró nada de ella sin dejar constancia.

## 1. Diagnóstico general

La base técnica es sólida (accesibilidad, tokens, honestidad de los marcadores, rendimiento), pero la experiencia se lee como **un catálogo técnico rígido y con mucho texto**. Las decisiones de la Dirección A se aplicaron de forma literal: cada sección parece una ficha técnica, y el resultado es frío, repetitivo y poco memorable para un negocio que vende confianza y personas.

## 2. Hallazgos por área

| Área | Observación (RFC-002) | Impacto | Respuesta en RFC-002.1 |
|---|---|---|---|
| Marca | Logotipo correcto, pero la placa amarilla aparece solo en el encabezado; no hay un gesto de marca que se recuerde. | Baja recordación. | La placa «Te lo vendo yo.» pasa a ser el elemento memorable del hero y de los cierres; variantes del logotipo (brand-refinement). |
| Encabezado | Banda negra de «PROTOTIPO · NO OPERATIVO · DATOS DE EJEMPLO» en mono mayúscula: parece una herramienta interna. | Primera impresión técnica. | Aviso en frase normal sobre amarillo, una sola línea. |
| Navegación | 5 ítems, dos apuntan a secciones de menor valor («Dónde publicamos»). | Carga cognitiva. | 4 ítems: Comprar, Vender, Cómo funciona, Nosotros. |
| Tipografía | Etiquetas mono en mayúsculas espaciadas sobre cada sección («01 · QUÉ COMERCIALIZAMOS»), numeradas aunque no son secuencia. Cadenas con punto medio. | Ruido; rasgo de plantilla genérica. | Se eliminan; el mono queda solo para datos técnicos reales (referencia). Numeración solo en procesos reales. |
| Espaciado y retícula | Retículas de `gap-px` con fondo de tinta repetidas en casi todas las secciones. | Ritmo monótono. | Composición asimétrica (7/5), imágenes grandes, una sola sección con tarjetas. |
| Color | Papel `#F3F1EC` ≈ crema genérica; oscuro casi negro sin matiz. | Aspecto de plantilla. | Papel «cal» `#F2F1EE` más neutro; superficie fotográfica «asfalto» `#24272A`. |
| Botones | Correctos y accesibles. | — | Se conservan. |
| Hero | Titular solo de maquinaria («Tu máquina no necesita otro aviso…») que excluye vehículos; ilustración pequeña dentro de un marco «MARCADOR DE VIDEO» con código de tiempo. | No comunica el alcance ni emociona. | Titular comercial, dos imágenes (maquinaria y vehículo), dos acciones. |
| Ritmo editorial | Secciones de igual peso, todas con texto largo. | Cansancio de lectura. | Alternancia oscuro/claro, una idea por sección, frases cortas. |
| Tarjetas de activo | Densas: muchos datos y etiquetas mono antes de la foto. | La foto pierde. | Tarjeta con foto 4:3 dominante y tres datos. |
| Galerías | Imagen principal pequeña, sin vista ampliada. | Fotografía poco protagonista. | Escenario 16:10 grande, miniaturas, vista ampliada con `<dialog>`. |
| Mensajes | Texto correcto pero largo; tono técnico. | — | Voseo directo, frases cortas, verbos de acción. |
| Formularios | Un solo formulario largo de propietario. | Barrera para quien prefiere autogestionar. | Dos modalidades; el formulario se conserva para la modalidad asistida. |
| Adaptación | Sin desbordes; pero en móvil el hero ocupaba ~3 pantallas. | Acción principal lejos. | Hero móvil con las dos acciones en la primera pantalla. |
| Movimiento | Prácticamente nulo. | Experiencia plana. | Una entrada orquestada del hero en CSS; transiciones de pasos; Motion Lab aislado (Addendum 002). |
| Accesibilidad | 0 violaciones axe; foco visible; reducción de movimiento. | Fortaleza. | Se mantiene y se amplía a las rutas nuevas. |

## 3. Fortalezas que se conservan

Tokens y contraste probados; componentes de formulario accesibles; resumen de errores; estado con texto + forma; barra de contacto móvil que no tapa el foco; marcadores honestos («Ejemplo», «Por verificar», «Prototipo»); CSP estricta; tiempos de carga bajos.
