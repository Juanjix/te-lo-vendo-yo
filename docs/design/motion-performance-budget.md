# Presupuesto de rendimiento del movimiento

**RFC:** RFC-002.1 · Addendum 002 · **Medición:** `scripts/measure-motion.mjs` contra la compilación de producción local, Chromium sin interfaz (Chrome for Testing 158), 14-12-2026. Resultado: `evidence/rfc-002.1/motion/motion-performance.json`.

> Son mediciones sintéticas en una máquina de desarrollo sin GPU. No equivalen a un teléfono real; no se afirma una tasa de cuadros en dispositivos.

## 1. Presupuesto propuesto

| Métrica | Presupuesto | Medido (laboratorio) |
|---|---|---|
| JS adicional por experiencia de movimiento en una página | ≤ 60 KB transferidos | +50,6 KB (193,9 vs 143,3 KB de la portada) |
| JS de movimiento en páginas operativas (ficha, vender, Smart Listing) | 0 KB de GSAP | 0 (GSAP solo se importa en el laboratorio) |
| Tareas largas durante el *scroll*, CPU ×4 | 0 | 0 (escritorio y móvil, *scroll* nativo) |
| Tareas largas en la carga, CPU ×4 | ≤ portada + 2 | 3–4 (≈ 300–410 ms) vs 1 (185 ms) en la portada |
| Cuadros > 33 ms durante el *scroll*, CPU ×4 | < 2 % | 0 % (p95 16,8 ms) |
| Escenas fijadas en escritorio | ≤ 2 | 1 |
| Escenas fijadas en móvil | 0 | 0 |
| Descarga de recursos de la escena (producción, opción B) | ≤ 2 MB móvil / ≤ 6 MB escritorio, cargados solo cerca de la sección | n/a (estimación en factibilidad) |
| CLS atribuible a la escena | 0 (mismo tamaño en todas las variantes) | Cambia la maquetación al pasar de estático a fijado tras hidratar, debajo del pliegue |

## 2. Resultados completos

| Ruta | CPU | Vista | Motor de *scroll* | JS KB | Tareas largas en carga | p95 cuadro | Máx. cuadro | Tareas largas en *scroll* |
|---|---|---|---|---|---|---|---|---|
| `/` | ×1 | 1440 | `scrollTo` por cuadro | 143,3 | 0 | 16,7 | 16,8 | 0 |
| `/` | ×4 | 1440 | `scrollTo` | 143,3 | 1 (185 ms) | 16,7 | 33,3 | 0 |
| motion-lab | ×1 | 1440 | `scrollTo` | 193,9 | 0 | 16,7 | 16,8 | 0 |
| motion-lab | ×1 | 390 | `scrollTo` | 193,9 | 0 | 16,8 | 16,8 | 0 |
| motion-lab | ×4 | 1440 | `scrollTo` | 193,9 | 4 (359 ms) | 16,7 | 16,8 | 0 |
| motion-lab | ×4 | 390 | `scrollTo` | 193,9 | 3 (300 ms) | 16,8 | 16,8 | 0 |
| motion-lab | ×4 | 1440 | rueda del mouse | 193,9 | 4 (410 ms) | 16,8 | 33,4 | 0 |
| motion-lab + Lenis | ×4 | 1440 | rueda del mouse | 200,7 | 5 (383 ms) | 16,7 | 50,1 | 1 (54 ms) |

## 3. Límites conocidos

- El navegador sin interfaz limita los cuadros a 60 Hz y no compone con GPU real: las cifras de cuadros son optimistas.
- No se pudo medir en Safari/WebKit ni en Firefox (navegadores no descargables en este entorno) ni en teléfonos reales.
- Las tareas largas en carga incluyen la hidratación de React; con CPU ×4 la experiencia suma 2–3 tareas a la portada. Si la escena llega a la portada, cargar su código con `next/dynamic` cuando la sección esté cerca.
- Pausar fuera de la vista: la estrategia C no tiene bucle de render (solo actualiza al desplazarse). Las estrategias A/B deberán detener `requestAnimationFrame` con `IntersectionObserver`, limitar `devicePixelRatio` a 1,5 en móvil y liberar recursos al desmontar.
