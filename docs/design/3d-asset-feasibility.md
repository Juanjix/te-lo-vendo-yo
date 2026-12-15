# Factibilidad de los recursos 3D

**RFC:** RFC-002.2 · Fase A · **Fecha:** 2026-12-14

## 1. Capacidades del entorno (verificadas)

| Herramienta | Resultado |
|---|---|
| Three.js | ✅ `three` 0.187.0 (MIT) instalado y en uso |
| React Three Fiber | ✅ disponible (9.8.2, MIT) pero **no instalado**: se eligió three.js directo (ver [assembly-3d-architecture](assembly-3d-architecture.md)) |
| WebGL en Chromium sin interfaz | ✅ WebGL2 por software: ANGLE sobre Mesa/llvmpipe (Vulkan 1.4), textura máx. 16384. Sirve para pruebas y capturas, **no** para medir rendimiento de GPU real |
| Blender | ✅ No hay Blender de escritorio, pero sí **Blender 5.3.1 como módulo de Python** (`pip install bpy`, 427 MB) en un entorno virtual aparte |
| Render offline | ✅ **Cycles en CPU** con OpenImageDenoise: 1280 × 720, 32 muestras ≈ 24–45 s por cuadro en 2 núcleos (según carga). EEVEE también funciona (software EGL), ≈ 75 s para 960 × 540: más lento que Cycles aquí |
| Generación de GLTF/GLB | ✅ `GLTFExporter` de three.js en el navegador: el modelo, la cámara y la animación completa salen en un GLB de 3,9 MB |
| Texturas | ✅ Generadas en *canvas* en tiempo de ejecución (ruido de pintura, sombra de contacto, pileta de luz); sin descargas |
| Secuencias de imágenes | ✅ PNG de Cycles → WebP con ffmpeg (`libwebp`) |
| ffmpeg | ✅ con `libx264`, `libwebp`, `libaom-av1`, `libsvtav1`, `librav1e` |
| Red | Solo registros de paquetes: no se pueden descargar modelos, HDRI ni navegadores de Playwright |

## 2. Estrategias de adquisición

### A · Modelo procedural (implementada)

Retroexcavadora original modelada por código (`src/features/assembly-3d/model/buildBackhoe.ts`): 13 grupos independientes con pivote propio (chasis, 4 ruedas, estabilizadores, motor y capó, cabina, brazos del cargador, pala, pluma, brazo y balde de la retro) y cilindros hidráulicos simplificados con barril y vástago cromado. ≈ 50 500 triángulos, 186 mallas, construcción en ≈ 330 ms (CPU local). Perfiles extruidos con bisel para que los bordes de chapa atrapen la luz, neumáticos por revolución con taco en V fusionado en una sola geometría, llantas con disco y tuercas.

**Veredicto honesto:** credible como ilustración 3D de presentación y suficiente para validar narrativa, cámara, luz y técnica. **No es calidad de producción** (ver dirección de arte §4).

### B · Modelo externo con licencia (no adquirido)

No se compró ni descargó nada. Requisitos para comprarlo o encargarlo:

| Requisito | Detalle |
|---|---|
| Separación | Mallas separadas por componente con los mismos 13 grupos (o más) y jerarquía limpia |
| Pivotes | Ubicados en los pasadores reales (pluma, brazo, balde, brazos del cargador, ruedas) para animar sin corregir |
| Polígonos | Escritorio ≤ 150 k triángulos; móvil LOD ≤ 40 k; *render* offline sin límite práctico |
| Materiales | PBR metal/rugosidad, nombres por material (pintura, acero, goma, vidrio, cromo); sin logotipos ni calcomanías de fabricante |
| Texturas | ≤ 2 k (1 k móvil), KTX2/Basis para web |
| Tamaño | GLB web ≤ 4 MB comprimido (Meshopt preferido sobre Draco: no necesita *worker* ni `wasm-unsafe-eval`) |
| Formato | GLTF 2.0 / GLB validado con glTF-Validator; fuente en `.blend` para el render |
| Licencia | Uso comercial, **derecho a modificar, animar y renderizar**, uso en web y redes, sin atribución obligatoria visible o con atribución aceptable; que no sea «editorial only»; constancia escrita |
| Marca | Genérico (sin diseño reconocible de un fabricante) para no sugerir relación comercial |

### C · Pipeline de render offline (implementada como prueba)

`exportGlb` (navegador) → GLB animado + `look.json` → `scripts/render-sequence.py` (Blender/Cycles) → PNG → WebP. El mismo modelo y la misma coreografía que el tiempo real; materiales importados del GLB con ajustes para trazado de rayos (vidrio con transmisión real, barniz). Limitación: sin bordes de plano en el render (se usa solo la luz para la fase técnica).

## 3. Comparación y recomendación

| Criterio | A procedural | B con licencia | C render offline |
|---|---|---|---|
| Calidad alcanzable | Media | Alta | Alta (depende del modelo de entrada) |
| Costo | Tiempo de desarrollo | Compra o encargo | Tiempo de render (CPU/GPU) |
| Riesgo legal | Ninguno (original) | Licencia a revisar | El del modelo de entrada |
| Interactividad | Total | Total | Ninguna (cuadros fijos) |
| Peso en el navegador | 0 MB de modelo (se genera) + three.js | 2–4 MB + three.js | 2–7 MB de cuadros, sin three.js |

**Ruta práctica recomendada:** encargar o licenciar un modelo B y renderizarlo con C para la portada (calidad cinematográfica sin WebGL en la página más visitada), conservando el procedural A como herramienta de previsualización y de respaldo para experiencias interactivas futuras.
