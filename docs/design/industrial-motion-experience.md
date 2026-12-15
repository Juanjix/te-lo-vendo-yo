# Industrial Motion Experience

**RFC:** RFC-002.1 · Addendum 002 · **Prueba de concepto:** `/preview/motion-lab` (aislada, no enlazada desde el sitio público) · **Estado:** dirección creativa propuesta; **integración en la portada pendiente de revisión** (no se integró).

## 1. Qué es

Una capa narrativa e inmersiva para la marca, inspirada en la filosofía de movimiento de Lucky Losers (*scroll* como relato, escenas fijadas, tipografía editorial) pero con una identidad propia del mundo de la maquinaria y los vehículos: **plano técnico que se convierte en producto terminado**. No reutiliza la estética *underground* de Lucky Losers ni copia diseños, recursos o identidades de Apple, Porsche, Volvo CE o Caterpillar: de ellos se estudiaron principios (el producto como héroe, la cámara contenida, la luz que revela, el dato técnico como textura).

## 2. Manifiesto aplicado

| Principio | Cómo se traduce |
|---|---|
| El scroll es relato | Cinco escenas: piezas → estructura → potencia → resultado → oportunidad. Metáfora: así se arma una venta. |
| El producto es el héroe | La máquina ocupa 2/3 del escenario; el texto acompaña. |
| Movimiento con propósito | Cada movimiento cuenta algo: piezas que encajan = información que se ordena. Nada gira por girar. |
| La tipografía es arquitectura | Titulares de cartel condensados, una idea por escena. |
| Industrial, no genérico | Retícula de plano, líneas de cota punteadas, amarillo de seguridad, asfalto. |
| El rendimiento es diseño | SVG + transformaciones; GSAP solo en la ruta que lo usa; sin bucle de render continuo. |
| El móvil no es secundario | Variante propia: *scroll* nativo, ilustración fija arriba, pasos discretos. |
| Conversión sobre decoración | La escena final es una llamada a la acción real; las acciones existen antes y sin la animación. |

## 3. Dónde aplicar movimiento (y dónde no)

| Zona | Recomendación |
|---|---|
| Portada (narrativa de marca) | Hero con entrada orquestada (ya en CSS); **una** escena fijada «El ensamblaje» si se aprueba; resto editorial y quieto. Máximo 2 escenas fijadas en escritorio. |
| Categorías | Opción futura de recorrido horizontal con alternativa accesible (lista navegable). No implementada. |
| Fichas, catálogo, `/vender`, Smart Listing, administración | **Sin** movimiento de *scroll*. Solo microinteracciones de respuesta (abrir galería, cambiar de paso, confirmar). Deben ser rápidas y operativas. |

## 4. Estado de la prueba

Implementada con la **estrategia C** (SVG por capas + GSAP/ScrollTrigger) porque no hay un modelo 3D segmentado con licencia. Es una ilustración vectorial provisional, rotulada como tal; **no** es el resultado creativo final. La recomendación de producción está en [assembly-technical-feasibility](assembly-technical-feasibility.md).
