# Recursos visuales de marca: auditoría

Product Experience V1, hito 1. 29/12/2026. Inventario de `public/prototype-media/` (3,4 MB). **Nada se cambió.**

| Recurso | Dónde se usa | Tamaño servido | Peso | Origen | Estado frente al objetivo |
| --- | --- | --- | --- | --- | --- |
| Secuencia del hero, desktop | Portada (`home/desktop`, 49 cuadros) | 1280 × 720 | ~17 KB por cuadro | Render propio (Blender/Cycles, `scripts/render-sequence.py`) | Por debajo de 2560–3840 px. El pipeline admite otra variante de resolución |
| Secuencia del hero, móvil | Portada (`home/mobile`, 25 cuadros) | 720 × 900 | ~16 KB | Ídem | Por debajo de ~1080 × 1920; la proporción 4:5 no es la vertical 9:16 del brief |
| Ensamblado de la retroexcavadora | `assembly/desktop` (49) y `assembly/mobile` (25) | 1280 × 720 y 720 × 900 | ~16–18 KB | Ídem | Ídem |
| Pósteres y cuadro final | Portada y sección «Dos mundos» (`final-desktop.webp`, rotulado como «render conceptual») | 1280 × 720 | ~15 KB | Ídem | Se muestra a 50 vw: en una pantalla de 1440 px con densidad 2× pide ~1440 px y recibe 1280 |
| Secuencia de vehículo | `vehicle/desktop` (24) y `vehicle/mobile` (12) | 1280 × 720 y 640 × 400 | ~12 KB | Ídem | Ídem |
| Guías de foto (siluetas) | Publicación guiada y prototipos | SVG | — | Vectorial propio | Sin límite de resolución |
| Ejemplos de foto | `slots/ejemplo-*.webp` (6) | — | — | Generados (`scripts/generate-photo-examples.mjs`), marcados «Ejemplo» | Correctos para su uso: ilustran, no venden |

## Lectura

- **La identidad y la secuencia cinemática se conservan.** El hueco está en la resolución de salida: el render se pensó para 1280 px.
- **Subir de resolución es volver a renderizar, no escalar.** Hace falta el modelo de origen (GLB o `.blend`) y el entorno `bpy`. Cycles a 2560 px son ~4 veces los píxeles de hoy: es un trabajo pesado de CPU que no puede correr junto a Playwright ni a un *build* (§16 del brief).
- **Peso:** 49 cuadros de ~17 KB son ~0,8 MB. A 2560 px, en WebP, serían unos 3 MB por secuencia. Se puede compensar con menos cuadros en móvil, o sirviendo la variante grande solo en pantallas anchas.
- **Fotografía real de marca:** hoy no hay. Las secciones editoriales usan renders rotulados como conceptuales. Usar fotos de los activos del dataset como imagen de marca mezclaría inventario ficticio con identidad, así que no se recomienda.
- **Imágenes generadas:** se pueden evaluar solo para composiciones conceptuales, rotuladas como tales, y nunca como foto de un activo en venta. No se generó ninguna.

## Recomendación para el hito 2

1. Volver a renderizar el hero y el ensamblado en una variante de 2560 × 1440, y la variante móvil en 1080 × 1350 o en una vertical 1080 × 1920 si la composición lo admite.
2. Servir la variante grande solo desde 1280 px de ancho (`srcset`/`sizes`), sin tocar la coreografía.
3. Medir el peso y el LCP antes y después.
