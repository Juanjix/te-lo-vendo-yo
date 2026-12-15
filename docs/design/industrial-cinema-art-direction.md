# TLV — Industrial Cinema: dirección de arte

**RFC:** RFC-002.2 · **Estado:** exploración aislada; la portada de producción (`/`) no cambió · **Rutas:** `/preview/assembly-3d`, `/preview/assembly-sequence`, `/preview/cinematic-home`

## 1. Idea

Presentar una máquina como se presenta un auto en un lanzamiento: **estudio oscuro, una sola protagonista, luz que dibuja la silueta, cámara lenta y con intención**. En la mitad del relato, la escena pasa a ser una **visualización técnica** (piezas separadas, retícula de plano, pintura enfriada hacia acero), y vuelve a la presentación de producto para cerrar con la llamada a la acción. Metáfora de marca: armar una venta es poner cada parte en su lugar.

Se estudiaron principios de los lanzamientos de autos y equipos industriales y de los relatos de producto guiados por el *scroll* (incluida la filosofía de Lucky Losers). **No se copió** ningún diseño, recurso, encuadre ni identidad: el modelo, la luz, la tipografía y el texto son originales.

## 2. Lenguaje

| Elemento | Decisión |
|---|---|
| Fondo | Estudio casi negro `#0B0D10` con una pileta de luz fría bajo la máquina; sin horizonte visible (niebla). |
| Luz | Principal cálida y alta (sombras de contacto), contraluz frío a la izquierda y cálido a la derecha para recortar la silueta; relleno mínimo. |
| Materiales | Pintura amarilla con barniz (*clearcoat*) y microtextura, acero gris, cromo en vástagos hidráulicos, goma mate con taco en V, vidrio oscuro reflectante. |
| Fase técnica | Retícula azul, bordes de las piezas, pintura enfriada 60 % hacia acero, luz principal al 45 %. |
| Tipografía | Cartel condensado de la marca; titulares de 2–3 líneas; el titular del hero queda **detrás** de la máquina en la versión transparente (capa «VENDO» en contorno amarillo). |
| Amarillo | Solo en la máquina, la placa «Te lo vendo yo.», el escenario activo y la acción principal. |
| Cámara | 6 posiciones clave en órbita (nunca atraviesa la máquina); tres cuartos frontal → cenital técnica → tres cuartos trasera → frontal alta → perfil puro. Interpolación suave con pausas en cada escena. |
| Movimiento | Uno solo: la secuencia ligada al *scroll*. Además, revelado enmascarado de titulares y un *parallax* sutil en las imágenes de categoría (solo escritorio). Nada de partículas ni movimientos de cámara sin motivo. |

## 3. Evaluación lingüística del titular

«¿Lo querés vender? Te lo vendo yo.» funciona en Colombia: «vender» y «te lo vendo» son de uso general, y el voseo es la voz acordada para la marca (Medellín y Antioquia lo usan; en otras regiones se entiende sin problema, aunque predomine el tuteo o el «usted»). Si la marca apunta fuerte a Bogotá o a la costa, conviene probar «¿Lo quieres vender?» o «¿Lo quiere vender?» con usuarios. No promete resultado: dice quién hace el trabajo, no que la venta esté asegurada.

## 4. Calidad visual: lo que hay y lo que falta

Con franqueza: el modelo procedural tiene **volumen, materiales y luz creíbles a distancia media**, y el render de Cycles mejora sombras y reflejos. Pero **no alcanza calidad de producción**: geometría de formas simples, sin soldaduras, bisagras, cableado, desgaste ni calcomanías; neumáticos y pala correctos pero genéricos; cabina simplificada. De cerca se nota que es un modelo hecho por código. Para producción hace falta un modelo profesional (ver [3d-asset-feasibility](3d-asset-feasibility.md)).
