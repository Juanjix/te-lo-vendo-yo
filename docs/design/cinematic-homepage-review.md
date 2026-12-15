# Revisión de la portada cinematográfica

**RFC:** RFC-002.2 · Fase E y F · **Ruta:** `/preview/cinematic-home` · **Estado:** experimento; **la portada `/` no cambió** (prueba E2E) · **Video:** `evidence/rfc-002.2/video/cinematic-home-1440.mp4`

## 1. Estructura

1. **Hero = primera escena del ensamblaje.** No hay una animación insertada entre secciones sin relación: el hero *es* el estudio. La máquina completa (Presencia) está a la derecha; a la izquierda, el titular de cartel «¿Lo querés vender? / Te lo vendo yo.» (con la placa amarilla), una línea de apoyo y las dos acciones. Detrás de la máquina, una palabra «VENDO» en contorno amarillo: la máquina queda **delante** de la tipografía (lienzo transparente).
2. **Al bajar**, el texto del hero se va y la misma máquina se desarma (fase técnica), se rearma y cierra con la escena «Completa», que repite el titular como cierre y lleva a vender o a ver una ficha.
3. **Continuidad comercial:** «Dos mundos. Un mismo cuidado.» (maquinaria con el render final; vehículos con la ilustración provisional, rotulada), las dos modalidades para propietarios, «Cómo trabajamos» (5 pasos), dos fichas de ejemplo reutilizando `AssetCard`, y el cierre amarillo.

## 2. Movimiento usado (y no usado)

| Efecto | Uso |
|---|---|
| Escena ligada al *scroll* | Uno solo, el ensamblaje (escritorio y tableta: escenario *sticky*; móvil: por pasos) |
| Revelado enmascarado de titulares | En los títulos de sección, una vez, con escalonamiento |
| *Parallax* | Sutil (±6 %) en las dos imágenes de categoría, solo escritorio |
| Capas producto/tipografía | Máquina delante de «VENDO» |
| Transición a plano técnico | Dentro de la escena (retícula, bordes, pintura enfriada) |
| No usado | Lenis, partículas, *scroll* horizontal, cámaras sin motivo, entradas largas que retrasen las acciones |

## 3. Escritorio, tableta y móvil

- **Escritorio (≥ 1024 px):** WebGL en tiempo real (diferido), 4 pantallas de recorrido.
- **Tableta (768–1023 px):** el mismo WebGL, 2,5 pantallas.
- **Móvil (< 768 px):** **secuencia renderizada** (25 cuadros, 338 KB), sin escenario fijado; escenario corto (40 % de la pantalla) para que el titular entre en la primera pantalla; la máquina avanza a cada escena con el texto. Se eligió la secuencia porque no carga three.js ni usa la GPU (memoria y batería).
- **Movimiento reducido o sin JavaScript:** póster + textos en orden; sin descargas pesadas.
- **Sin WebGL:** póster en la misma caja.

Toda la navegación y el contenido comercial funcionan sin WebGL (pruebas E2E y axe).

## 4. Evaluación honesta

- La composición del hero y la transición a la escena técnica logran una presencia mucho mayor que RFC-002.1, y la máquina es la protagonista.
- **La calidad del modelo limita el resultado:** de cerca se ve que es procedural (formas simples, sin detalle de fabricación ni desgaste). Para lanzarla al público hace falta un modelo profesional (ver [3d-asset-feasibility](3d-asset-feasibility.md)).
- La sección de vehículos no tiene un recurso 3D equivalente; usa la ilustración plana provisional, rotulada.
- En móvil, las acciones del hero quedan justo debajo de la primera pantalla en 390 × 844; el titular sí entra. Hay que decidir si se acorta el texto de apoyo.
- En escritorio, la escena tiene 4 pantallas de recorrido: a validar con usuarios si resulta larga.

## 5. Recomendación

No reemplazar `/` todavía. Aprobar (o ajustar) la dirección Industrial Cinema; licenciar o encargar el modelo; producir la escena de portada como **secuencia renderizada** (escritorio y móvil) y reservar el 3D en tiempo real para una experiencia interactiva opcional.
