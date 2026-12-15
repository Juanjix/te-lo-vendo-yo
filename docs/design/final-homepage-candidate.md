# Portada candidata (RFC-002.3)

**Ruta:** `/preview/home-final` · **Estado:** candidata para aprobación; `/` no cambió · **Motor:** secuencia renderizada (sin three.js) · **Videos:** `evidence/rfc-002.3/video/`

## 1. Decisiones técnicas aceptadas que aplica

- **Secuencia pre-renderizada** como enfoque de producción propuesto para la portada; three.js queda para experimentación, previsualización de coreografía y una futura experiencia interactiva. Una prueba E2E verifica que la ruta no descarga three.js en todo el recorrido.
- **GSAP + ScrollTrigger** solo para sincronizar el relato (`useCinemaTimeline`, compartido con las rutas de RFC-002.2: no se duplicó lógica) y para dos transiciones editoriales.
- **Scroll nativo**; el escenario se sostiene con `position: sticky` (CLS 0).

## 2. Composición

| Sección | Qué cambió respecto de RFC-002.2 |
|---|---|
| Header | **Oscuro e integrado** con el hero (mismo `#0B0D10`, borde casi invisible, logotipo y menú en claro, foco amarillo). Pasa a **claro** cuando una sección clara llega al header (`IntersectionObserver` → `data-header-tone`), con transición de color de 320 ms (sin transición con movimiento reducido). Sin JavaScript queda oscuro. |
| Hero | Es la primera escena. Titular de cartel en dos líneas con la placa amarilla; **las dos acciones van inmediatamente debajo del titular** (antes estaban después de un párrafo); la línea de apoyo va al final y es más corta. Máquina a la derecha con aire a su alrededor. |
| Relato | 5 escenas con texto comercial nuevo (§3). **Recorrido de 2 pantallas** en escritorio (antes 4) y 1,5 en tableta. |
| Salida del relato | Nota «render conceptual» y enlace «Saltar a lo que vendemos». |
| Lo que vendemos | **Maquinaria y vehículos con el mismo peso**: dos columnas iguales. Maquinaria: render final con revelado por máscara. Vehículos: camioneta original que **gira con el scroll** (24 cuadros). Cada una con ficha de ejemplo y «Vender mi…». |
| Modalidades | Dos opciones en texto editorial con filete, sin tarjetas. |
| Fichas de ejemplo | `AssetCard` reutilizado, rotuladas como ejemplo. |
| Cierre | Placa amarilla «¿Lo querés vender?» + «Empezar ahora». |

Se quitó la sección «Cómo trabajamos» de la portada: el relato del ensamblaje ya cuenta el proceso y repetirlo cansaba.

## 3. Relato del ensamblaje (texto)

| Escena | Etiqueta | Título | Lo que cuenta |
|---|---|---|---|
| Presencia | Tu activo | ¿Lo querés vender? Te lo vendo yo. | Hero y acciones |
| Deconstrucción | Información | Primero, lo conocemos a fondo. | Datos, estado, mantenimiento y papeles |
| Estructura | Presentación | Después, lo mostramos tal como es. | Fotos y video profesionales del estado real |
| Potencia | Publicación | Lo llevamos a donde están los compradores. | Sitio, redes, Marketplace, ficha con referencia |
| Completa | Venta | Filtramos, acompañamos y negociamos por vos. | Interesados, visitas, negociación + acciones |

Sin terminología mecánica, sin promesas de resultado ni de plazo. Las etiquetas de la parte inferior del escenario usan los mismos nombres.

## 4. Movimiento

- **Momento firma:** el ensamblaje ligado al scroll.
- **Apoyo (2):** revelado enmascarado de los títulos de sección (una vez) e imagen de maquinaria que se abre con máscara; la camioneta que gira es parte del contenido, no decoración.
- **Header:** transición de color oscuro → claro.
- No hay *parallax* en esta versión: se probó en RFC-002.2 y con dos columnas iguales competía con el giro de la camioneta.

## 5. Móvil

- Escenario corto (31 % de la pantalla), recortado sobre la máquina (ancla 78 %), y el hero inmediatamente debajo: **titular, «Quiero vender» y «Busco comprar» visibles sin desplazarse a 390 × 844** (prueba E2E).
- 25 cuadros (298 KB) en lugar de 49; caché de 8 cuadros decodificados (≈ 20,7 MB); se reduce a la mitad en equipos que informan ≤ 4 GB.
- Sin escena fijada: el escenario es `sticky` y la máquina avanza a cada escena cuando llega su texto.

## 6. Pendiente de aprobación

Header oscuro integrado; texto de las cinco escenas; recorrido de 2 pantallas; camioneta conceptual como representante de vehículos hasta tener fotos reales; reemplazo de `/` por esta candidata.
