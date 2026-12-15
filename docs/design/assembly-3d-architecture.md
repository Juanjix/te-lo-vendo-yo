# Arquitectura del ensamblaje 3D

**RFC:** RFC-002.2 · Fases B y C · **Dependencias nuevas:** `three` 0.187.0 (MIT), `@types/three` 0.187.0 (dev). Sin React Three Fiber.

## 1. Estructura

```text
src/features/assembly-3d/
├── config/
│   ├── parts.ts        # 13 grupos: pivote, transformación de despiece explícita, ventanas de tiempo
│   ├── timeline.ts     # escenas, cámara (claves esféricas), look técnico/producto, stateAt(t)
│   └── sequence.ts     # variantes de secuencia, URLs, orden de carga
├── model/
│   ├── materials.ts    # biblioteca PBR; texturas generadas en canvas
│   └── buildBackhoe.ts # geometría procedural por grupo
├── engine/
│   ├── StudioScene.ts  # renderer, luces, estudio, render bajo demanda, dispose
│   ├── SequencePlayer.ts
│   ├── exportGlb.ts    # GLB animado para el render offline
│   └── webgl.ts        # detección de WebGL y calidad (fuera del paquete de three.js)
└── components/
    ├── useCinemaTimeline.ts      # coreografía de scroll compartida (GSAP)
    ├── CinemaMarkup.tsx          # marcado común, renderizable en servidor
    ├── Assembly3DExperience.tsx  # tiempo real
    ├── SequenceExperience.tsx    # secuencia
    ├── StaticStates.tsx, SequenceDiagnostics.tsx, StudioBench.tsx
src/features/cinematic-home/RevealText.tsx  # revelado enmascarado y parallax
```

## 2. Decisiones

- **three.js directo, no React Three Fiber.** La escena no tiene estado de React: un solo número (`time`) decide todo. Un renderizador imperativo con render bajo demanda es más simple de pausar, medir y liberar, y evita ~105 KB gzip adicionales de R3F medidos en RFC-002.1. R3F sigue siendo razonable si en el futuro hay interacción rica (girar la máquina, seleccionar piezas).
- **Una sola fuente de verdad (`stateAt`).** Pose de cada grupo, cámara y look se calculan en funciones puras con pruebas unitarias. GSAP solo mueve un proxy lineal; no hay lógica de animación repartida en componentes, ni colas, ni transformaciones en conflicto. Lo mismo alimenta la exportación GLB del render offline.
- **Despiece explícito.** Cada grupo tiene `pivot`, `exploded.offset`, `exploded.rotation`, ventana de separación y de regreso. La pose es `offset × separación`, con separación = salida × (1 − regreso): determinista y reversible.
- **Cámara esférica.** Azimut, elevación y radio alrededor de un objetivo, interpolados con seno suave: la órbita nunca cruza la máquina y no hay saltos (prueba: desplazamiento < 0,25 m por centésima de tiempo). En vertical, la cámara se aleja en lugar de recortar; en apaisado, `setViewOffset` corre la máquina a la derecha para dejar lugar al texto.
- **Render bajo demanda.** Solo se dibuja cuando cambia el tiempo, el tamaño o la visibilidad (`IntersectionObserver`). Sin bucle `requestAnimationFrame` propio.
- **Carga diferida.** El paquete con three.js se importa con `import()` solo cuando una variante con movimiento se activa y después de un *idle callback*; el póster ya está en pantalla. Con movimiento reducido no se descarga nunca (prueba E2E).
- **Resolución limitada.** `devicePixelRatio` máximo 1,75 (alta) o 1,25 (media); sombras 2048 o 1024. Calidad media en móvil, ≤ 4 GB de memoria o ≤ 4 núcleos.
- **Liberación.** `dispose()` recorre geometrías, materiales, texturas, entorno PMREM y mapa de sombras, y fuerza la pérdida de contexto. Prueba E2E: al navegar fuera no queda ni `canvas` ni *pin-spacer*; al volver hay exactamente uno.
- **Fallo de WebGL.** Sin WebGL o con `webglcontextlost`, el estado pasa a `fallback`: queda el póster en la misma caja y un aviso breve.
- **Sin desplazamientos de diseño al fijar.** La maquetación de cada variante está en CSS por *media queries*; el JavaScript solo agrega el comportamiento de fijado y cambia póster ↔ canvas dentro de la misma caja.

## 3. CSP

Sin cambios. three.js no usa `eval` ni `new Function`; los *shaders* WebGL no están alcanzados por CSP; las texturas salen de un `canvas` propio; no hay *workers*, WASM ni `blob:`. Las capturas automáticas que intentaron inyectar un `<style>` en línea fueron bloqueadas por la CSP (comprobado), y se resolvieron con CSSOM.

## 4. Variantes por dispositivo

| Variante | Condición | Comportamiento |
|---|---|---|
| Escritorio | ≥ 1024 px, movimiento permitido | Escena fijada, 4 pantallas de recorrido |
| Tableta | 768–1023 px | Escena fijada, 2,5 pantallas |
| Móvil | < 768 px | Sin fijar: escenario `sticky` (CSS) de 4:5, el tiempo avanza a cada escena con el texto |
| Reducido | `prefers-reduced-motion: reduce` | Póster, textos y cuadros fijos; nada se descarga |
| Sin WebGL | — | Póster en la misma caja + aviso |
