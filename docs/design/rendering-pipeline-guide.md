# Guía del pipeline de render

**RFC:** RFC-002.2 (creado), RFC-002.3 (configurable y reproducible) · **Scripts:** `scripts/render-sequence.py` (ensamblaje), `scripts/model-pickup.py` (camioneta) · **Motor:** Blender 5.3 como módulo de Python (`bpy`), Cycles en CPU + OpenImageDenoise

## 1. Preparar el entorno (una vez)

```bash
# Python 3.13 (en macOS: brew install python@3.13; no reemplaza el python3 del sistema)
/opt/homebrew/opt/python@3.13/bin/python3.13 -m venv ~/bpy-venv
~/bpy-venv/bin/pip install bpy==5.3.1      # ≈ 430 MB; requiere Python 3.13
```

Blender es GPL y se usa solo como herramienta local: no se distribuye con el sitio. Sus salidas (imágenes) no quedan alcanzadas por la GPL.

## 2. Exportar la coreografía

```bash
pnpm build && TLV_ENABLE_PROTOTYPES=true pnpm start --port 3500
# en el navegador o con Playwright, en /preview/assembly-3d/estudio:
#   const r = await window.__tlvStudio.exportGlb(16)   // 97 cuadros (6 s × 16 fps + 1)
#   r.base64 → assembly.glb ; r.look → look.json (fov, luz, blueprint, spread por cuadro)
```

El GLB lleva el modelo procedural, la cámara y las transformaciones animadas de los 13 grupos. `look.json` incluye `spread` (cuánto está desarmada la máquina), que el render usa para alejar la cámara y que ninguna pieza salga del cuadro.

## 3. Renderizar

```bash
PY=~/bpy-venv/bin/python
# 1) Validar primero: un cuadro por escena, pocas muestras
$PY scripts/render-sequence.py --model assembly.glb --look look.json --variant desktop --keyframes --samples 16 --out check/desktop
$PY scripts/render-sequence.py --model assembly.glb --look look.json --variant mobile  --keyframes --samples 16 --out check/mobile
# 2) Recién después, las secuencias completas con pósters y manifiesto
$PY scripts/render-sequence.py --model assembly.glb --look look.json --variant mobile  --samples 28 --posters --out v3/mobile
$PY scripts/render-sequence.py --model assembly.glb --look look.json --variant desktop --samples 32 --posters --out v3/desktop
# Modelo de producción (.blend) con la misma coreografía:
$PY scripts/render-sequence.py --model maquina.blend --choreography assembly.glb --look look.json --variant desktop --keyframes --out check/prod
```

| Opción | Uso |
|---|---|
| `--model` | `.glb` animado (procedural) o `.blend` de producción (requiere `--choreography`) |
| `--variant` | `desktop` 1280 × 720, 49 cuadros · `mobile` 720 × 900, 25 cuadros (con encuadre propio) |
| `--lighting` | `studio` (predeterminado) o `dramatic` |
| `--frames`, `--width`, `--height`, `--shift` | Sobrescriben el preset |
| `--samples` | Muestras de Cycles (32 escritorio, 28 móvil) |
| `--quality` | Calidad WebP (72 por defecto) |
| `--keyframes` | Solo 5 cuadros (uno por escena) para validar |
| `--posters` | Escribe `poster.webp` (primer cuadro) y `final.webp` (último) |

Salida: `frame-NNNN.webp` (NNNN = cuadro fuente, el nombre que espera el reproductor), `manifest.json` con dimensiones, cuadros, bytes, hash y segundos de render.

## 3 bis. Tamaños del home (Product Experience V1, hito 2)

| Secuencia | Archivos | Tamaño | Quién la recibe |
|---|---|---|---|
| Hero, `home/wide` | 49 cuadros | 2560 × 1440 | Pantallas donde ancho × densidad (máx. 1,5) supera 1600 px, salvo equipos con ≤ 4 GB |
| Hero, `home/desktop` | 49 cuadros | 1280 × 720 (el render de 2560 reducido) | El resto de escritorio y tableta |
| Hero, `home/mobile` | 25 cuadros | 1080 × 1350 | Teléfonos |
| Camioneta, `vehicle/wide` · `desktop` · `mobile` | 24 · 24 · 12 | 2560 × 1440 · 1280 × 720 · 1080 × 675 | Igual, con el ancho del recuadro |

```bash
$PY scripts/render-sequence.py --model assembly.glb --look look.json --variant desktop --width 2560 --height 1440 --samples 32 --posters --out v4/desktop
$PY scripts/render-sequence.py --model assembly.glb --look look.json --variant mobile --width 1080 --height 1350 --samples 28 --posters --out v4/mobile
$PY scripts/model-pickup.py --out v4/vehicle-wide --width 2560 --height 1440 --frames 24
$PY scripts/model-pickup.py --out v4/vehicle-mobile --width 1080 --height 675 --frames 12
```

La variante de 1280 se obtiene reduciendo la de 2560 (no se renderiza aparte). El presupuesto de memoria de las pruebas no cambia: `wide` guarda 6 cuadros decodificados (88 MB) y móvil 4 (23 MB). `pickVariant` (`src/features/assembly-3d/config/sequence.ts`) decide qué variante recibe cada pantalla.

Para instalar los renders en `public/prototype-media` (copia los de 2560 y móvil, reduce a 1280, arma los pósteres y reescribe cada `manifest.json` con pesos y huellas reales):

```bash
node scripts/install-home-renders.mjs <carpeta-de-renders>
```

### Medición antes y después (30/12/2026)

`node scripts/measure-assembly.mjs <url> hito-2`: build de producción local, Chromium sin interfaz y una corrida por caso. Los datos completos están en `evidence/product-experience-v1/perf/home-{before,after}.json`. «Cuadros» es lo que baja una visita que recorre la página entera.

| Pantalla | Red / CPU | LCP antes → después | CLS | Cuadros antes → después | Scroll p95 |
|---|---|---|---|---|---|
| 1440 × 900 @1x | sin límite | 300 → 280 ms | 0 → 0 | 979 → 941 KB (1280) | 16,7 ms |
| 1440 × 900 @2x | sin límite | 260 → 164 ms | 0 → 0 | 979 → 1940 KB (2560 en el hero) | 16,7 ms |
| 1920 × 1080 @1x | sin límite | 144 → 156 ms | 0 → 0 | 979 → 1940 KB (2560 en el hero) | 16,8 ms |
| 390 × 844 @3x | sin límite | 212 → 168 ms | 0 → 0 | 378 → 631 KB (1080) | 16,7 ms |
| 390 × 844 @3x | 4G lenta, CPU ×4 | 824 → 1004 ms | 0 → 0 | 330 → 534 KB | 16,7 ms |
| 1440 × 900 @1x | 4G rápida, CPU ×4 | 324 → 408 ms | 0 → 0 | 690 → 663 KB | 16,8 ms |

La camioneta usa el ancho de su recuadro (la mitad de la pantalla en escritorio), así que en estas pantallas sigue recibiendo la variante de 1280. El LCP en móvil con 4G lenta sube unos 180 ms por el póster de 1080 px (16 → 28 KB), y sigue lejos de 2,5 s. Son corridas únicas en una máquina local: sirven para comparar, no son datos de campo.

## 4. Publicar

Copiar los WebP, los pósters y `manifest.json` a `public/prototype-media/home/{desktop,mobile}/` y `public/prototype-media/home/poster-*.webp`. Si cambia la cantidad de cuadros, actualizar `HOME_SEQUENCES` en `src/features/assembly-3d/config/sequence.ts` (las pruebas unitarias verifican el presupuesto de memoria). `scripts/generate-prototype-media.mjs` ya no borra estas carpetas.

## 5. Hallazgos de RFC-002.2 resueltos

| Hallazgo | Solución |
|---|---|
| Reflejos excesivos en el vidrio (paneles blancos) | Vidrio tintado sin transmisión, rugosidad 0,18 y especular 0,2; *softbox* principal más alto. Queda un panel claro en la escena «Estructura» cuando la cabina está separada y de canto (visible en el cuadro 52 móvil): aceptado para el candidato, a revisar con el modelo de producción. |
| Recorte de piezas en móvil | Distancia de cámara = base + extra × `spread` por cuadro (móvil 1,3 + 0,42; escritorio 1,0 + 0,18) |
| Encuadre en escenas desarmadas | Igual: la cámara se aleja solo cuando hace falta |
| Diferencias escritorio/móvil | Mismos presets de luz y materiales; el desplazamiento lateral para la columna de texto lo hace el reproductor, no el render |

## 6. Tiempos medidos en este entorno (2 núcleos, compartidos)

| Trabajo | Tiempo |
|---|---|
| 5 cuadros clave escritorio, 16 muestras | 9–14 s por cuadro |
| 25 cuadros móvil 720 × 900, 28 muestras | 391 s en total |
| 49 cuadros escritorio 1280 × 720, 32 muestras | ver `manifest.json` (`renderSeconds`) |
| Camioneta, 24 cuadros escritorio + 12 móvil | ver `public/prototype-media/vehicle/*/manifest.json` |

Con una GPU, Cycles es entre 10 y 50 veces más rápido (estimado, no medido aquí).
