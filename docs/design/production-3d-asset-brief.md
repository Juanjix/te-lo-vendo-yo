# Brief de adquisición del modelo 3D de producción

**RFC:** RFC-002.3 · **Estado:** listo para pedir cotizaciones; **no se compró ni descargó nada** · **Reemplaza a:** el modelo procedural (recurso creativo temporal)

## 1. Qué se pide

Una **retroexcavadora genérica y profesional**, con proporciones reconocibles y correctas para su clase (≈ 7,5 m de largo con la retro extendida, ≈ 2,3 m de ancho y ≈ 3 m de alto hasta el techo de la cabina), preparada para animar el armado y el desarmado y para renderizarla en Blender/Cycles.

**Sin marca:** ningún logotipo, calcomanía, combinación de colores, parrilla ni forma de cabina que identifique a un fabricante real. El amarillo puede ser genérico de maquinaria. Esto evita sugerir una relación comercial que no existe.

## 2. Requisitos comunes

| Tema | Requisito |
|---|---|
| Grupos | Al menos los 13 del contrato (§4), cada uno en su propio objeto o colección, con jerarquía limpia |
| Pivotes | Origen de cada grupo en su eje real (pasador de la pluma, del brazo, del balde, de los brazos del cargador, centro de cada rueda) |
| Escala y ejes | Metros, Z arriba en Blender, la máquina mirando a +X (−Y del lado izquierdo de la cámara por defecto) |
| Materiales | PBR metal/rugosidad con nombres claros: pintura, pintura oscura, acero, cromo, goma, vidrio, plástico, luces |
| Estado | Nuevo o con desgaste leve opcional en una variante aparte; nunca daños que sugieran el estado de un equipo real |
| Entrega | `.blend` fuente (Blender 4.2 o superior) + texturas empaquetadas + GLB derivado |
| Validación | GLB sin errores en glTF-Validator; `.blend` abre sin rutas rotas |

## 3. Requisitos por destino

| | Render offline (portada, recomendado) | Tiempo real WebGL (opcional) |
|---|---|---|
| Polígonos | Sin tope práctico (2–5 M de triángulos está bien) | ≤ 150 k escritorio; LOD ≤ 40 k móvil |
| Texturas | 4 k donde haga falta, PNG/EXR | ≤ 2 k (1 k móvil), KTX2/Basis |
| Detalle | Soldaduras, tornillos, mangueras, cableado, sellos, desgaste fino, interior de cabina | Normales horneadas desde el modelo de alta |
| Compresión | No aplica | Meshopt (evita *worker* y `wasm-unsafe-eval` que exigiría Draco) |
| Peso | No aplica | GLB ≤ 4 MB |
| Rigging | Opcional: constraints para que los cilindros sigan a los brazos | Igual, horneado a transformaciones |

## 4. Contrato de nombres (para no reescribir la línea de tiempo)

Los objetos raíz de cada grupo deben llamarse exactamente como en `src/features/assembly-3d/config/parts.ts`:

`chassis`, `rearWheelLeft`, `rearWheelRight`, `frontWheelLeft`, `frontWheelRight`, `stabilizers`, `engineHousing`, `cab`, `loaderArms`, `loaderBucket`, `backhoeBoom`, `backhoeStick`, `backhoeBucket`.

Con eso, la coreografía (`stateAt`), la exportación de animación y el reproductor de secuencias **no cambian**.

## 5. Licencia (obligatorio, por escrito)

- Uso comercial en web, redes sociales y piezas publicitarias, sin límite de impresiones.
- **Derecho a modificar** (cortar en grupos, reubicar pivotes, cambiar materiales).
- **Derecho a animar y renderizar** y a publicar las imágenes y videos resultantes.
- No exclusiva aceptable; «solo editorial» **no** sirve; atribución visible no deseada (aceptable en créditos del sitio).
- Sin marcas de terceros incluidas; el vendedor garantiza que el diseño no reproduce un modelo comercial protegido.
- Factura o contrato a nombre del titular del negocio. Lo revisa el abogado antes de comprar (pendiente legal de RFC-001).

Opciones: compra en un mercado de modelos con licencia comercial estándar que cumpla lo anterior, o **encargo a un modelador 3D** (recomendado: garantiza grupos, pivotes y ausencia de marca).

## 6. Proceso de adaptación (sin reescribir narrativa ni reproductor)

1. Abrir el `.blend`, aplicar escala, verificar Z arriba y frente a +X.
2. Renombrar los objetos raíz según §4 y ubicar sus orígenes en los pivotes; las posiciones de `pivot` en `parts.ts` se actualizan **solo si** el modelo real tiene otras medidas (las transformaciones de despiece son relativas al pivote y se mantienen).
3. Si las medidas difieren mucho, ajustar `exploded.offset` (metros) y las claves de cámara (`radius`, `target`) en `timeline.ts`; las pruebas unitarias de continuidad y orden siguen valiendo.
4. Exportar la coreografía como hoy (`/preview/assembly-3d/estudio` → `exportGlb`) **solo para la cámara, las transformaciones y `look.json`**; en `render-sequence.py`, `--model modelo.blend` carga los objetos del modelo real y la animación se aplica por nombre de grupo (ver la guía del pipeline).
5. Validar 5 cuadros clave (`--keyframes`) en escritorio y móvil; ajustar luz o encuadre; recién entonces renderizar las secuencias completas.
6. Copiar los WebP y `manifest.json` a `public/prototype-media/home/` (o la ruta definitiva); el reproductor no cambia.

**Estimación de esfuerzo (no medida):** 1–2 días de preparación del modelo + 1 día de ajuste de cámara/luz + render (minutos con GPU; ≈ 25–50 min en este entorno de 2 núcleos).

## 7. Vehículos

Mismo criterio para la camioneta: modelo genérico sin marca, o mejor **fotografía real** de un vehículo del inventario cuando exista (con permiso del propietario). La camioneta procedural de RFC-002.3 es un recurso temporal.
