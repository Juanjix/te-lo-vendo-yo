# Factibilidad técnica de «El ensamblaje»

**RFC:** RFC-002.1 · Addendum 002 · **Mediciones:** `evidence/rfc-002.1/motion/motion-performance.json` (script `scripts/measure-motion.mjs`) y tamaños de paquete medidos con esbuild en un entorno aparte (no instalados en el repositorio).

## 1. Estrategias evaluadas

### A · 3D en tiempo real (Three.js / React Three Fiber + GLTF/GLB)

- **Requisitos del modelo:** retroexcavadora **segmentada** en grupos animables con pivotes correctos (chasis, ruedas ×4, cabina, capó, escape, brazos y pala del cargador, pluma, brazo y balde de la retro, estabilizadores, cilindros), escala real, normales limpias, ≤ 150 k triángulos en escritorio y una versión LOD ≤ 40 k para móvil, texturas PBR ≤ 2 k (1 k en móvil) en KTX2, compresión Draco o Meshopt, **licencia comercial que permita modificar y animar**, sin marcas ni logotipos de fabricantes. Un modelo de una sola malla no sirve para ensamblar.
- **Costo medido de librería:** `three` 0.187 (núcleo + GLTFLoader + DRACOLoader): **158 KB gzip**; con `@react-three/fiber`: **263 KB gzip**. A eso se suma el modelo (estimado 1,5–4 MB comprimido) y el entorno HDR (0,5–2 MB).
- **CSP:** WebGL no requiere `unsafe-eval`. El decodificador Draco usa WebAssembly y un *worker*: exigiría `'wasm-unsafe-eval'` en `script-src` y `worker-src 'self' blob:` (o servir el *worker* desde el mismo origen). Es una ampliación acotada y explícita, no `unsafe-eval`; **no se aplicó**. Meshopt evita el *worker* Draco.
- **Riesgos:** fallo o pérdida de contexto WebGL (necesita imagen estática de respaldo), calentamiento de móviles, gestión de memoria (liberar geometrías, materiales y texturas al desmontar), costo de producción del modelo.

### B · Secuencia de imágenes prerenderizadas (canvas)

- Fotogramas renderizados offline (por ejemplo, desde el mismo modelo 3D) dibujados en `<canvas>` según el *scroll*.
- **Cantidad inicial práctica (estimación, no medida):** 90 cuadros en escritorio (1600 × 900, WebP/AVIF ≈ 50–90 KB c/u → **4,5–8 MB**) y 48 en móvil (900 × 506 ≈ 20–35 KB → **1–1,7 MB**). Carga progresiva: primero 1 de cada 8 cuadros (≈ 12), luego el resto en segundo plano solo cuando la sección está cerca; caché en memoria de `ImageBitmap`; si la red es lenta (`navigator.connection.saveData`) se queda con los cuadros clave.
- **CSP:** compatible sin cambios (imágenes del mismo origen o de Storage permitido en `img-src`).
- **Riesgos:** peso de descarga, sin interacción real (no se puede girar), cada cambio creativo obliga a renderizar de nuevo.

### C · 2D / 2,5D por capas (SVG + GSAP) — implementada

- SVG original con 12 grupos; GSAP + ScrollTrigger; perspectiva simulada con escala de cámara.
- **Costo medido:** la ruta del laboratorio transfiere **193,9 KB de JS** contra **143,3 KB** de la portada (+50,6 KB, incluye GSAP 28 KB + ScrollTrigger 18 KB gzip y el código de la experiencia). El SVG va dentro del HTML (≈ 15 KB).
- **CSP:** compatible sin cambios (verificado: 0 violaciones).
- **Límites:** calidad visual de ilustración, no fotográfica; sin volumen real.

## 2. Matriz de decisión

Escala 1 (peor) a 5 (mejor). Lo medido está marcado ✓; el resto es estimación razonada.

| Criterio | A · 3D tiempo real | B · Secuencia | C · SVG por capas |
|---|---|---|---|
| Calidad visual | 5 | 5 | 3 |
| Disponibilidad de recursos | 1 (no hay modelo segmentado con licencia) | 1 (necesita el modelo o una sesión de render) | 5 (original, ya existe) |
| Licencias | 2 (modelo y HDR a licenciar) | 2 (igual que A) | 5 |
| Esfuerzo de desarrollo | 2 | 3 | 4 |
| Mantenimiento | 2 | 2 (re-render por cambio) | 4 |
| Tamaño de descarga | 2 (158–263 KB JS ✓ + 2–6 MB recursos) | 1 en escritorio (4,5–8 MB), 3 en móvil | 5 (+50,6 KB JS ✓) |
| Rendimiento móvil | 2 | 3 | 5 (✓ sin tareas largas durante el *scroll* con CPU ×4) |
| Compatibilidad de navegadores | 3 (WebGL2 casi universal, con respaldo) | 5 | 5 |
| Accesibilidad | 3 (necesita alternativa completa) | 4 | 5 (texto real, versión estática ✓) |
| Compatibilidad con la CSP | 3 (`wasm-unsafe-eval` si Draco) | 5 | 5 ✓ |
| Flexibilidad de interacción | 5 | 2 | 3 |

## 3. Recomendación

1. **Validar la narrativa y el ritmo ahora con C** (ya navegable). Es suficiente para decidir si «El ensamblaje» va a la portada.
2. **Producción: B para la escena de portada, generada desde un modelo 3D licenciado (A como herramienta de render, no en el navegador)**, con la variante móvil de pocos cuadros y C como respaldo estático/reducido. Da calidad cinematográfica sin cargar WebGL en la página comercial más visitada.
3. **Reservar A (3D en el navegador)** para una experiencia de producto interactiva futura (girar una máquina), cargada solo bajo demanda y con respaldo, si el negocio lo justifica.

## 4. Recursos necesarios para la calidad de producción

| Recurso | Requisito |
|---|---|
| Modelo de retroexcavadora segmentado | Ver §1.A; genérico, sin marca; licencia comercial con derecho a modificar, animar y renderizar; o encargo a un modelador 3D |
| Texturas de materiales | PBR (pintura, metal, goma, vidrio), licencia comercial |
| Iluminación de entorno | HDRI con licencia CC0 o comercial |
| Fotografía adaptable | Fotos reales del inventario (D-OPS-04) en 3 tamaños para el resto de la portada |
| Imagen estática de respaldo | Un render final 16:9 y uno 4:5 (móvil) |
| Secuencia opcional | 90 + 48 cuadros WebP/AVIF exportados del mismo render |

No se usó ningún recurso sin licencia. La máquina no representa inventario ni sugiere relación con fabricantes.

## 5. Actualización RFC-002.2

Las estrategias A (3D en tiempo real) y B (secuencia) se probaron de verdad con un modelo procedural propio: ver [3d-asset-feasibility](3d-asset-feasibility.md), [image-sequence-experiment](image-sequence-experiment.md) y [rfc-002.2-performance-report](rfc-002.2-performance-report.md). Las estimaciones de esta página para la secuencia resultaron pesimistas: los cuadros oscuros pesan ≈ 16 KB en WebP a 1280 × 720.
