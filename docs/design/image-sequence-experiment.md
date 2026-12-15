# Experimento de secuencia de imágenes

**RFC:** RFC-002.2 · Fase D · **Ruta:** `/preview/assembly-sequence` · **Código:** `src/features/assembly-3d/engine/SequencePlayer.ts`, `config/sequence.ts`, `scripts/render-sequence.py` · **Video:** `evidence/rfc-002.2/video/secuencia-1440.mp4`

## 1. Qué se hizo (real, no estimado)

1. El modelo procedural, la cámara y toda la coreografía se exportaron desde el navegador a un **GLB animado** (3,9 MB, 97 cuadros a 16 fps) con `GLTFExporter`.
2. **Blender 5.3 (módulo `bpy`) con Cycles en CPU** lo importó, reemplazó el vidrio por vidrio con transmisión, puso un estudio (piso oscuro brillante, *softbox* principal, contraluces frío y cálido) y animó las luces con el mismo `look` del tiempo real.
3. Se renderizaron **49 cuadros de escritorio** (1280 × 720, cada 2 cuadros fuente, 32 muestras + OpenImageDenoise) y **25 cuadros móviles** (720 × 900, cada 4). Tiempo: ≈ 24–45 s por cuadro en 2 núcleos compartidos; ≈ 50 min en total.
4. Conversión a WebP (`libwebp`, calidad 72): **escritorio 791 KB en total (16 KB promedio, 19 KB máximo); móvil 338 KB**. Las imágenes son oscuras y comprimen muy bien.

## 2. Reproductor

- `<canvas>` con dibujo tipo `object-fit: cover`; un desplazamiento horizontal de 16 % en apaisado deja la columna de texto libre (el render se hizo centrado).
- **Carga progresiva:** primero el cuadro inicial y el final, después uno de cada 8, luego los huecos (4, 2, 1). Cuatro descargas en paralelo, con dos reintentos.
- **Memoria:** los cuadros comprimidos quedan como `Blob`; solo se decodifican con `createImageBitmap` (fuera del hilo principal) y se guardan en una LRU de 24 (escritorio) o 12 (móvil). Medido: 24 decodificados = 88,5 MB en escritorio; en móvil 1–3 decodificados = 2,6–7,8 MB durante el recorrido medido.
- **Siempre hay algo que mostrar:** si el cuadro pedido no llegó o se está decodificando, se dibuja el más cercano.
- **Ahorro de datos:** con `saveData` o conexión 2G solo se descargan los cuadros clave.
- **Cortes de red:** probado abortando 20 cuadros: el reproductor muestra el más cercano y el diagnóstico informa los fallidos (prueba E2E).
- **Respaldo estático:** con movimiento reducido no se descarga nada; queda el póster en la misma caja.
- **Sin cambios de CSP:** imágenes del mismo origen con `fetch` (`connect-src 'self'`).

## 3. Resultados medidos (Chromium sin interfaz, servidor local)

| Métrica | Escritorio 1440 | Móvil 390 |
|---|---|---|
| JS inicial / diferido | 193,7 KB / 2,2 KB | 193,7 KB / 2,2 KB |
| Cuadros transferidos | 49 · 791 KB | 25 · 338 KB |
| Primer cuadro dibujado | 89–117 ms | 32–70 ms |
| Todos descargados | 276 ms (CPU ×1), 659 ms (CPU ×4) | 99–200 ms |
| Tareas largas durante el *scroll* | 0 (×1), 1 de 56 ms (×4) | 0 |
| Cuadros > 50 ms durante el *scroll* | 0 % | 0 % |
| CLS | 0 | 0 |

La red local no representa 4G: en producción el «todo descargado» será mayor; la carga progresiva cubre ese caso.

## 4. Comparación con el tiempo real

| | Secuencia (Cycles) | Tiempo real (WebGL) |
|---|---|---|
| Calidad de luz | Mejor: sombras suaves, reflejos en el piso, vidrio real | Buena, más plana; bordes técnicos visibles |
| Peso | 0,8 MB de imágenes, sin three.js | 155 KB de JS diferido, 0 MB de modelo (procedural) |
| Costo de CPU en el navegador | Mínimo (decodificar y dibujar) | Alto en este entorno (WebGL por software): tareas largas que suman 1,4–3,2 s al cargar y cuadros de hasta 200–317 ms al desplazar |
| Fluidez | 24 o 12 posiciones de pausa visibles si se desplaza muy lento (49 / 25 cuadros) | Continua |
| Interacción | Ninguna | Posible (girar, elegir piezas) |
| Cambios creativos | Volver a renderizar (≈ 50 min aquí; minutos con GPU) | Inmediatos |

## 5. Limitaciones encontradas

- El encuadre móvil (4:5) recorta piezas cuando la máquina está desarmada: la cámara del render necesita una coreografía propia para vertical.
- El paño de vidrio lateral sale blanco por el reflejo del *softbox*: ajuste de luces o de material pendiente.
- Para producción conviene 90–120 cuadros en escritorio y 48 en móvil; con los tamaños medidos serían ≈ 1,5–2 MB y ≈ 0,7 MB.

## 6. Actualización RFC-002.3

El reproductor ahora decodifica con `createImageBitmap` o, si falta, con `HTMLImageElement` + `decode()`; libera todo lo decodificado; respeta `deviceMemory`; extiende los bordes del cuadro para que el estudio no muestre costuras cuando el cuadro no cubre la caja, y acepta `zoom` y anclaje vertical por variante. Ver [rfc-002.3-visual-performance-review](rfc-002.3-visual-performance-review.md) §5.
