# Rediseño de la portada, la ficha y la captación de propietarios

**RFC:** RFC-002.1 · **Rutas:** `/`, `/preview/ficha-activo` (`?tipo=vehiculo`), `/vender` · **Comparaciones antes/después:** `evidence/rfc-002.1/comparisons/` · **Estado:** experimento implementado, **pendiente de aprobación visual**.

## 1. Portada `/`

### Titular

| Candidato | Evaluación |
|---|---|
| «¿Lo querés vender? Te lo vendo yo.» | **Elegido.** Pregunta + respuesta: convierte el nombre en promesa de servicio sin prometer resultado. Memorable, cabe en dos líneas en móvil. |
| «Vos tenés el producto. Nosotros encontramos al comprador.» | Muy claro para el propietario; se usa como título de la sección de propietarios. |
| «Vender nunca fue tan simple.» | Útil para la modalidad guiada; se usa como H1 de `/vender`. «Nunca» es hiperbólico: aceptable como tono, no como afirmación medible. |

**Adaptación a Colombia:** el voseo es la voz de marca acordada (Medellín). Ninguno de los textos promete venta, plazo, precio ni gratuidad. «Carros y camionetas» y «maquinaria pesada» son los términos locales.

### Estructura

1. **Navegación refinada** (4 ítems + «Quiero vender»).
2. **Hero comercial** en asfalto: H1 con la placa amarilla; bajada que nombra maquinaria, carros y camionetas, intermediación y negociación; acciones «Quiero vender» → `/vender` y «Busco comprar» → `#comprar`; díptico maquinaria + vehículo. Única entrada orquestada de la página (CSS).
3. **Lo que vendemos:** dos categorías en paneles asimétricos 7/5 con imagen grande; cada uno lleva a una ficha de ejemplo.
4. **Propuesta para propietarios:** las dos modalidades (Dirección C).
5. **Activo destacado de ejemplo:** una tarjeta grande y una desplazada (no una grilla repetida), marcadas «Ficha de ejemplo».
6. **Cómo funciona:** 5 pasos numerados (sí es una secuencia).
7. **Canales:** una sola frase tipográfica, sin tarjetas.
8. **Confianza y fundador:** marco vacío «Retrato pendiente», sin retrato inventado; tres compromisos verificables.
9. **Cierre** amarillo y pie.

## 2. Ficha de activo `/preview/ficha-activo`

- Componente compartido `AssetDetail` (lo reutiliza la vista previa de Smart Listing).
- **Galería inmersiva:** escenario 16:10, anterior/siguiente, miniaturas con `aria-current`, flechas del teclado, contador anunciado, **vista ampliada** con `<dialog>` nativo (`showModal`, Escape cierra, el foco vuelve a «Ver en grande»). Se justifica porque la fotografía es el principal argumento de venta.
- **Identidad:** título, marca/modelo/año, destacados cortos, referencia en mono (dato técnico real).
- **Precio:** «$ 385.000.000 **COP**» + «Pesos colombianos»; sin ambigüedad de moneda.
- **Estado y mantenimiento** y **defectos conocidos** visibles (se muestran de entrada, «así nadie se sorprende en la visita»).
- Especificaciones con «Por verificar»; consulta con formulario simulado; WhatsApp desactivado; barra móvil que no tapa el foco (prueba existente).

## 3. Captación `/vender`

H1 «Vender nunca fue tan simple.» y dos modalidades con el mismo peso visual:

| Modalidad | Acción | Destino |
|---|---|---|
| A · Lo preparás vos, con ayuda (Smart Listing) | «Empezar publicación guiada» | `/preview/publicar` |
| B · Lo hacemos por vos (servicio completo) | «Pedir asesoría» | `#formulario` (formulario simulado existente, intacto) |

No se dice que ninguna sea gratis ni se publican condiciones. Se eliminó una frase que sugería poder cambiar de modalidad en cualquier momento (condición no confirmada).

## 4. Imágenes: arquitectura reevaluada

Decisión de revisión: reevaluar imágenes adaptables, `srcset`/`sizes`, optimización, dimensiones explícitas, carga diferida, prioridad del hero, CLS, ancho de banda y compatibilidad con Supabase Storage, **sin** nuevo servicio de imágenes y **sin** debilitar la CSP.

- **Hoy:** `Picture` (`<img>`) con `width`/`height` obligatorios (reserva espacio, CLS 0), `loading="lazy"` por defecto, `priority` → `eager` + `fetchPriority="high"` para el hero y la primera foto de la galería, `decoding="async"`. Acepta `source.loader` + `widths` para generar `srcset` y exige `sizes`: es el mismo contrato que necesitará un servicio de transformación (Supabase Storage *image transformations* o Netlify Image CDN), sin cambiar los componentes.
- **Spike next/image (RFC-002.1):** `next/image` emite atributos `style` en línea que la CSP estricta bloquea. Agregar `style-src-attr 'unsafe-hashes'` con **los dos hashes exactos** que emite (`sha256-zlqnbDt84zf1iSefLU/ImC54isoprH/MRiVZGskwexk=` para `color:transparent` y `sha256-ZDrxqUOB4m/L0JWL/+gS52g1CRH0l/qwMhjTw5Z/Fsc=` para el modo `fill`) dio **0 violaciones** y el modo `fill` quedó bien posicionado. **No se aplicó** al repositorio: es la ruta recomendada para RFC-005 (imágenes), con una prueba que falle si Next cambia esos estilos.
- **Catálogo grande y renderizado dinámico:** el nonce por solicitud obliga a renderizar en cada pedido (sin caché HTML compartida). Para un catálogo público grande eso significa más CPU por visita y sin ISR. Opciones a evaluar en RFC-004/005: (a) hashes por ruta con *buildId* fijo (frágil con ISR, ver spike de CSP), (b) caché en el borde de la respuesta de datos y no del HTML, (c) separar el catálogo en rutas estáticas sin scripts en línea. Se documenta; no se cambia en este RFC.
