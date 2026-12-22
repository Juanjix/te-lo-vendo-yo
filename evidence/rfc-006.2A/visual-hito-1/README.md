# Addendum 03 · Hito visual 1: catálogos, fichas y portada

22 de diciembre de 2026. Para revisión antes de empezar el hito 2. Con el dataset de demostración V1 (fotos reales con licencia) sobre la base local aislada.

Cada imagen pone **antes** a la izquierda y **después** a la derecha, a 390 px (teléfono) y a 1440 px (escritorio).

## Qué cambió

| Pantalla | Cambio | Por qué |
| --- | --- | --- |
| Tarjeta de activo (catálogos y portada) | Fila de datos con etiqueta: año, horas o kilómetros y ciudad, iguales a los de la ficha | Se comparan activos de un vistazo, con las mismas palabras que la ficha |
| Tarjeta de activo | Cantidad de fotos sobre la imagen («5 fotos») | Dice cuánto material hay antes de entrar |
| Tarjeta de activo | Precio más grande y «COP» más chico; «Precio a consultar» en un peso menor | El número es lo que se busca; la moneda acompaña |
| Catálogos | Atajos de categoría arriba de los resultados (Todas, Excavadoras sobre orugas, Volquetas…) | Un toque en vez de abrir el filtro. Conservan los demás filtros y vuelven a la página 1. En el teléfono se desplazan de lado |
| Ficha (teléfono y tableta) | El precio aparece debajo del título | Antes quedaba después de la descripción; en escritorio sigue en el panel lateral |
| Portada, «Lo último publicado» | 6 activos en tres columnas, en vez de 4 en dos, y botones a los dos catálogos | Muestra más inventario sin alargar la página |

**Sin cambios a propósito:** la secuencia cinematográfica de la portada (ver `inicio-portada-*.webp`, igual antes y después), los colores, la tipografía, los textos, los formularios y la barra de consulta del teléfono.

## Archivos

| Archivo | Qué muestra |
| --- | --- |
| `inicio-portada-390.webp`, `inicio-portada-1440.webp` | Primera pantalla de la portada (sin cambios) |
| `inicio-publicados-390.webp`, `inicio-publicados-1440.webp` | Sección «Lo último publicado» |
| `catalogo-maquinaria-*.webp`, `catalogo-vehiculos-*.webp` | Catálogos completos |
| `detalle-maquina-*.webp`, `detalle-vehiculo-*.webp` | Fichas completas (Caterpillar 320 GC y Toyota Fortuner) |

## Reglas que se respetaron

- Solo tokens de `app/globals.css`. Se agregó una utilidad, `bleed-gutter`, para que los atajos lleguen al borde del teléfono; usa `--space-gutter`.
- Server Components: no se agregó JavaScript al navegador. Los atajos son enlaces.
- Sin dependencias nuevas. CSP intacta.
- Los `data-testid` existentes se conservan; el precio nuevo del teléfono no repite `asset-price`.
- Ningún valor se corta: un dato largo se parte con guion en español («Barrancaber-meja») en vez de ocultarse.

## Comprobaciones

| Comprobación | Resultado |
| --- | --- |
| typecheck, lint, format:check | Pasan |
| Pruebas unitarias | 386/386 |
| `pnpm build` | Pasa |
| E2E (Playwright) | **No corridas**: necesitan el stack local principal y el navegador de la versión instalada de Playwright, que no está descargado |

## Para decidir antes del hito 2

1. **Desenfoques de privacidad:** son rectángulos con borde duro y se notan en algunas fotos (la cabina de la Komatsu PC200, el fondo del Mazda 3). Se pueden suavizar con borde difuminado; eso exige volver a preparar y subir esas fotos.
2. **«Lo último publicado»** muestra lo más reciente sin importar el tipo, así que hoy salen solo vehículos. Se puede alternar maquinaria y vehículos.
3. **Ancho de la columna «Ciudad»** en la tarjeta: con nombres largos se parte en dos líneas. Darle más ancho exige una plantilla de columnas propia.
