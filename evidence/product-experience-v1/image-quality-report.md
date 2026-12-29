# Calidad de imagen: las 83 fotos del dataset de demostración

Product Experience V1, hito 1. 29/12/2026. **Solo lectura:** no se cambió, reemplazó ni volvió a subir ninguna foto.

## Cómo se midió

- **Archivos:** `.demo-media/originals/` (lo que se descargó de Commons) y `.demo-media/showcase/` (la versión con privacidad, sin metadatos). Los dos están fuera de Git.
- **Fuente completa:** tamaño del original en Wikimedia Commons, leído con su API (83 de 83 encontradas).
- **Nitidez¹:** varianza del laplaciano sobre una copia gris de 1024 px. Sirve para comparar fotos, no como nota absoluta: una carrocería lisa de exhibición da valores bajos aunque esté enfocada. Por eso cada caso dudoso se miró a ojo.
- **Metadatos:** ninguna de las 83 optimizadas tiene EXIF, GPS, XMP ni IPTC.
- **No se agrandó nada.** La clase «alcanzable» supone volver a descargar el original de Commons, nunca escalar.

**Clases:** A = apta para galería de alta resolución (lado mayor ≥ 1600 px, nítida, sin difuminados que dominen el encuadre). B = apta para catálogo y ficha. C = necesita sustitución: no corresponde a la unidad documentada o tiene un problema de privacidad.

## Resultado

| Clase | Fotos | Activos |
| --- | --- | --- |
| A | 33 | m01, m03, m04, m05, m07, m08, v08 completos; casi todo m06 y m10 |
| B | 6 | m06-1, m09-3, m09-4, m10-1, v07-1, v07-2 |
| C | 44 | v01, v02, v03, v04, v05, v06, v09, v10 y m02 completos; m09-1 |

Activos sanos: **10 de 20** (m01, m03, m04, m05, m06, m07, m08, m10, v07, v08). m09 necesita una foto nueva o tratar m09-1.

## Hallazgos que cambian el dataset (decisión de Juanjo)

1. **Ocho vehículos no son coherentes con unidades usadas en Colombia.** Siete (v01, v02, v03, v05, v06, v09, v10) son de salas de exhibición en Malasia: unidades **nuevas**, con **volante a la derecha** (se ven carteles en malayo, como «KELUAR»). v04 es de Sudáfrica, también con volante a la derecha. Las fichas los describen como usados, con kilometraje y en ciudades colombianas. Solo v07 (Colombia) y v08 (Argentina) tienen volante a la izquierda.
2. **m02 es un Caterpillar D6 de 1958**, sin horas. Las fotos son las mejores del conjunto (8688 px), pero la unidad es una pieza histórica.
3. **Privacidad:** v04-1 muestra la placa delantera en parte; en m09-1 se leen «S&W» en la pluma y el nombre y la matrícula de un barco.
4. **Resolución servida:** las fuentes se bajaron en 1920 px, y la app publica variantes de 480, 960 y 1600 px (`PUBLIC_WIDTHS`). Ninguna imagen llega hoy al objetivo de 1920–2560 px para la imagen principal. 76 de las 83 tienen en Commons un original de 2560 px o más, así que se puede subir de nivel sin inventar píxeles; hace falta otra variante pública (por ejemplo 2400 px) y volver a preparar las fotos.

## Recomendación

- **Conservar** las 39 fotos A y B de los 10 activos sanos. Volver a descargarlas desde el original completo, con la misma privacidad y los mismos recortes reescalados.
- **Sustituir de forma coherente** los 8 vehículos y m02, con fotos y datos nuevos: cada unidad con 3 a 5 fotos de **la misma** unidad, con volante a la izquierda, idealmente de Latinoamérica, y con licencia libre verificable.
- **Tratar** v04-1 y m09-1 si se conservan, o reemplazarlas.
- **Ordenar** m10 para que la foto principal no sea m10-1.

## Tabla por foto

| Foto | Original local | Optimizada | Proporción | Peso | Fuente completa en Commons | Nitidez¹ | Licencia | Privacidad | Clase | Alcanzable | Observaciones |
|---|---|---|---|---|---|---|---|---|---|---|---|
| m01-1 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 470 KB | 4608×3456 | 723 | CC0 | sin tratamiento | **A** | A con la fuente completa |  |
| m01-2 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 666 KB | 4608×3456 | 2428 | CC0 | sin tratamiento | **A** | A con la fuente completa |  |
| m01-3 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 615 KB | 4608×3456 | 2249 | CC0 | sin tratamiento | **A** | A con la fuente completa |  |
| m01-4 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 554 KB | 4608×3456 | 1695 | CC0 | sin tratamiento | **A** | A con la fuente completa |  |
| m01-5 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 518 KB | 4608×3456 | 1214 | CC0 | sin tratamiento | **A** | A con la fuente completa |  |
| m04-1 | 1920×1280 JPEG | 1920×1280 JPEG | 1.50 | 630 KB | 6000×4000 | 3241 | CC BY-SA 3.0 | sin tratamiento | **A** | A con la fuente completa |  |
| m04-2 | 1920×1280 JPEG | 1920×1280 JPEG | 1.50 | 735 KB | 6000×4000 | 3642 | CC BY-SA 3.0 | sin tratamiento | **A** | A con la fuente completa |  |
| m04-3 | 1920×1280 JPEG | 1920×1280 JPEG | 1.50 | 644 KB | 6000×4000 | 3348 | CC BY-SA 3.0 | sin tratamiento | **A** | A con la fuente completa |  |
| m04-4 | 1920×1920 JPEG | 1920×1920 JPEG | 1.00 | 791 KB | 4000×4000 | 2000 | CC BY-SA 3.0 | sin tratamiento | **A** | A con la fuente completa |  |
| m04-5 | 1920×1920 JPEG | 1920×1920 JPEG | 1.00 | 761 KB | 4000×4000 | 1704 | CC BY-SA 3.0 | sin tratamiento | **A** | A con la fuente completa |  |
| m07-1 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 761 KB | 4000×3000 | 2944 | CC BY-SA 3.0 | 1 difuminado(s), ~1.2 % | **A** | A con la fuente completa |  |
| m07-2 | 1920×1167 JPEG | 1920×1167 JPEG | 1.65 | 572 KB | 3804×2313 | 2211 | CC BY-SA 3.0 | 3 difuminado(s), ~2.7 % | **A** | A con la fuente completa |  |
| m07-3 | 1920×1440 JPEG | 1805×1440 JPEG | 1.25 | 731 KB | 4000×3000 | 2967 | CC BY-SA 3.0 | recorte; 1 difuminado(s), ~0.7 % | **A** | A con la fuente completa |  |
| m02-1 | 1920×1254 JPEG | 1920×1254 JPEG | 1.53 | 766 KB | 8688×5673 | 7320 | CC BY-SA 4.0 | sin tratamiento | **C** | — | Unidad histórica de 1958, sin horas: no encaja en un catálogo comercial |
| m02-2 | 1920×1401 JPEG | 1920×1401 JPEG | 1.37 | 842 KB | 7300×5326 | 6495 | CC BY-SA 4.0 | sin tratamiento | **C** | — | Unidad histórica de 1958, sin horas: no encaja en un catálogo comercial |
| m02-3 | 1920×1280 JPEG | 1920×1280 JPEG | 1.50 | 851 KB | 7703×5135 | 6865 | CC BY-SA 4.0 | sin tratamiento | **C** | — | Unidad histórica de 1958, sin horas: no encaja en un catálogo comercial |
| m02-4 | 1920×1273 JPEG | 1920×1273 JPEG | 1.51 | 769 KB | 8298×5501 | 6681 | CC BY-SA 4.0 | sin tratamiento | **C** | — | Unidad histórica de 1958, sin horas: no encaja en un catálogo comercial |
| m02-5 | 1920×1280 JPEG | 1920×1280 JPEG | 1.50 | 722 KB | 8688×5792 | 1869 | CC BY-SA 4.0 | sin tratamiento | **C** | — | Unidad histórica de 1958, sin horas: no encaja en un catálogo comercial |
| m09-1 | 1920×1138 JPEG | 1920×1138 JPEG | 1.69 | 557 KB | 4792×2841 | 5116 | CC BY-SA 4.0 | 2 difuminado(s), ~1 % | **C** | — | Se leen «S&W» en la pluma y el nombre y la matrícula del barco |
| m09-2 | 1920×1244 JPEG | 1920×1244 JPEG | 1.54 | 544 KB | 5031×3260 | 2983 | CC BY-SA 4.0 | sin tratamiento | **A** | A con la fuente completa |  |
| m09-3 | 1920×700 JPEG | 1920×700 JPEG | 2.74 | 495 KB | 5115×1865 | 4513 | CC BY-SA 4.0 | sin tratamiento | **B** | A con la fuente completa | Panorámica 2,7:1, rompe la proporción de la galería |
| m09-4 | 1920×1280 JPEG | 1258×1280 JPEG | 0.98 | 270 KB | 5184×3456 | 2285 | CC BY-SA 4.0 | recorte | **B** | A con la fuente completa | Recorte de 1258 px; rehacerlo desde el original (5184 px) lo lleva a A |
| m06-1 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 593 KB | 4608×3456 | 1747 | CC0 | 2 difuminado(s), ~1 % | **B** | A con la fuente completa | Difuminados visibles sobre el tambor y el chasis |
| m06-2 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 550 KB | 4608×3456 | 1369 | CC0 | 2 difuminado(s), ~1.3 % | **A** | A con la fuente completa |  |
| m06-3 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 420 KB | 4608×3456 | 783 | CC0 | 1 difuminado(s), ~1.8 % | **A** | A con la fuente completa |  |
| m06-4 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 374 KB | 4608×3456 | 784 | CC0 | sin tratamiento | **A** | A con la fuente completa |  |
| v06-1 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 444 KB | 4608×3456 | 1885 | CC BY-SA 4.0 | sin tratamiento | **C** | — | Sala de exhibición en Malasia: unidad nueva, volante a la derecha |
| v06-2 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 393 KB | 4608×3456 | 1440 | CC BY-SA 4.0 | sin tratamiento | **C** | — | Sala de exhibición en Malasia: unidad nueva, volante a la derecha |
| v06-3 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 386 KB | 4608×3456 | 1284 | CC BY-SA 4.0 | sin tratamiento | **C** | — | Sala de exhibición en Malasia: unidad nueva, volante a la derecha |
| v06-4 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 573 KB | 4608×3456 | 837 | CC BY-SA 4.0 | sin tratamiento | **C** | — | Sala de exhibición en Malasia: unidad nueva, volante a la derecha |
| v06-5 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 581 KB | 4608×3456 | 760 | CC BY-SA 4.0 | sin tratamiento | **C** | — | Sala de exhibición en Malasia: unidad nueva, volante a la derecha |
| v02-1 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 476 KB | 3730×2797 | 813 | CC BY-SA 4.0 | 2 difuminado(s), ~1.3 % | **C** | — | Sala de exhibición en Malasia: unidad nueva, volante a la derecha |
| v02-2 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 460 KB | 3771×2828 | 788 | CC BY-SA 4.0 | 1 difuminado(s), ~0.3 % | **C** | — | Sala de exhibición en Malasia: unidad nueva, volante a la derecha |
| v02-3 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 573 KB | 4000×3000 | 1626 | CC BY-SA 4.0 | 2 difuminado(s), ~4.3 % | **C** | — | Sala de exhibición en Malasia: unidad nueva, volante a la derecha |
| v02-4 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 432 KB | 4000×3000 | 609 | CC BY-SA 4.0 | sin tratamiento | **C** | — | Sala de exhibición en Malasia: unidad nueva, volante a la derecha |
| v02-5 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 366 KB | 4000×3000 | 317 | CC BY-SA 4.0 | sin tratamiento | **C** | — | Sala de exhibición en Malasia: unidad nueva, volante a la derecha |
| v07-1 | 1920×1152 PNG | 1920×1152 JPEG | 1.67 | 172 KB | 1920×1152 | 609 | CC BY 3.0 | sin tratamiento | **B** | B | La fuente completa mide 1920 px: no hay más resolución |
| v07-2 | 1920×1280 PNG | 1920×1280 JPEG | 1.50 | 196 KB | 1920×1280 | 375 | CC BY 3.0 | sin tratamiento | **B** | B | La fuente completa mide 1920 px: no hay más resolución |
| v07-3 | 1920×1080 PNG | 1920×1080 JPEG | 1.78 | 163 KB | 1920×1080 | 788 | CC BY 3.0 | sin tratamiento | **A** | A (galería; no llega a 2400 px) | La fuente completa mide 1920 px: no hay más resolución |
| v10-1 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 500 KB | 3598×2698 | 1373 | CC BY-SA 4.0 | 2 difuminado(s), ~0.5 % | **C** | — | Sala de exhibición en Malasia: unidad nueva, volante a la derecha |
| v10-2 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 543 KB | 4000×3000 | 1404 | CC BY-SA 4.0 | sin tratamiento | **C** | — | Sala de exhibición en Malasia: unidad nueva, volante a la derecha |
| v10-3 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 500 KB | 4000×3000 | 916 | CC BY-SA 4.0 | sin tratamiento | **C** | — | Sala de exhibición en Malasia: unidad nueva, volante a la derecha |
| v10-4 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 451 KB | 4000×3000 | 617 | CC BY-SA 4.0 | 4 difuminado(s), ~0.7 % | **C** | — | Sala de exhibición en Malasia: unidad nueva, volante a la derecha |
| v04-1 | 1920×1280 JPEG | 1920×1280 JPEG | 1.50 | 250 KB | 2048×1365 | 469 | CC BY 3.0 | sin tratamiento | **C** | — | Fotografiada en Sudáfrica: volante a la derecha (por confirmar en una toma de cabina). Placa delantera parcialmente legible, sin difuminar |
| v04-2 | 1920×1280 JPEG | 1920×1280 JPEG | 1.50 | 384 KB | 2048×1365 | 802 | CC BY 3.0 | 1 difuminado(s), ~1.2 % | **C** | — | Fotografiada en Sudáfrica: volante a la derecha (por confirmar en una toma de cabina) |
| v04-3 | 1920×1280 JPEG | 1920×1280 JPEG | 1.50 | 367 KB | 2048×1365 | 909 | CC BY 3.0 | 1 difuminado(s), ~1.3 % | **C** | — | Fotografiada en Sudáfrica: volante a la derecha (por confirmar en una toma de cabina) |
| v04-4 | 1920×1280 JPEG | 1920×1280 JPEG | 1.50 | 398 KB | 2048×1365 | 1093 | CC BY 3.0 | 1 difuminado(s), ~1.1 % | **C** | — | Fotografiada en Sudáfrica: volante a la derecha (por confirmar en una toma de cabina) |
| v05-1 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 237 KB | 3264×2448 | 370 | CC BY-SA 4.0 | 5 difuminado(s), ~5.1 % | **C** | — | Sala de exhibición en Malasia (rotulada Navara): unidad nueva, volante a la derecha |
| v05-2 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 199 KB | 3264×2448 | 255 | CC BY-SA 4.0 | 3 difuminado(s), ~3 % | **C** | — | Sala de exhibición en Malasia (rotulada Navara): unidad nueva, volante a la derecha |
| v05-3 | 1920×1440 JPEG | 1920×1224 JPEG | 1.57 | 194 KB | 3264×2448 | 307 | CC BY-SA 4.0 | recorte | **C** | — | Sala de exhibición en Malasia (rotulada Navara): unidad nueva, volante a la derecha |
| v05-4 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 379 KB | 3264×2448 | 317 | CC BY-SA 4.0 | 1 difuminado(s), ~1.5 % | **C** | — | Sala de exhibición en Malasia (rotulada Navara): unidad nueva, volante a la derecha |
| v05-5 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 371 KB | 3264×2448 | 287 | CC BY-SA 4.0 | sin tratamiento | **C** | — | Sala de exhibición en Malasia (rotulada Navara): unidad nueva, volante a la derecha |
| m03-1 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 561 KB | 3648×2736 | 1763 | CC0 | sin tratamiento | **A** | A con la fuente completa |  |
| m03-2 | 1920×1441 JPEG | 1920×1441 JPEG | 1.33 | 678 KB | 2886×2166 | 3293 | CC0 | sin tratamiento | **A** | A con la fuente completa |  |
| m03-3 | 1920×1443 JPEG | 1920×1443 JPEG | 1.33 | 563 KB | 3373×2535 | 1621 | CC0 | 1 difuminado(s), ~0.8 % | **A** | A con la fuente completa |  |
| m05-1 | 1920×1148 JPEG | 1920×1148 JPEG | 1.67 | 603 KB | 3692×2208 | 4105 | CC BY-SA 3.0 | 1 difuminado(s), ~0.6 % | **A** | A con la fuente completa |  |
| m05-2 | 1920×1303 JPEG | 1920×1303 JPEG | 1.47 | 701 KB | 4000×2715 | 3085 | CC BY-SA 3.0 | 1 difuminado(s), ~0.7 % | **A** | A con la fuente completa |  |
| m05-3 | 1920×1450 JPEG | 1920×1450 JPEG | 1.32 | 622 KB | 3573×2699 | 2103 | CC BY-SA 3.0 | sin tratamiento | **A** | A con la fuente completa |  |
| m08-1 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 462 KB | 3648×2736 | 981 | CC0 | 2 difuminado(s), ~2.1 % | **A** | A con la fuente completa |  |
| m08-2 | 1920×1438 JPEG | 1920×1438 JPEG | 1.34 | 412 KB | 3225×2416 | 865 | CC0 | 2 difuminado(s), ~2.3 % | **A** | A con la fuente completa |  |
| m08-3 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 612 KB | 3648×2736 | 2675 | CC0 | 3 difuminado(s), ~1.5 % | **A** | A con la fuente completa |  |
| m10-1 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 652 KB | 4608×3456 | 1906 | CC0 | 2 difuminado(s), ~2.4 % | **B** | A con la fuente completa | Difuminado grande sobre la cabina y cables cruzando: no sirve como foto principal |
| m10-2 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 780 KB | 4608×3456 | 2476 | CC0 | 2 difuminado(s), ~2.4 % | **A** | A con la fuente completa |  |
| m10-3 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 533 KB | 4608×3456 | 1146 | CC0 | 2 difuminado(s), ~1.8 % | **A** | A con la fuente completa |  |
| m10-4 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 452 KB | 4608×3456 | 749 | CC0 | 1 difuminado(s), ~1.3 % | **A** | A con la fuente completa |  |
| v01-1 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 392 KB | 4608×3456 | 1375 | CC BY-SA 4.0 | 1 difuminado(s), ~0.6 % | **C** | — | Sala de exhibición en Malasia: unidad nueva, volante a la derecha |
| v01-2 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 336 KB | 4608×3456 | 1305 | CC BY-SA 4.0 | sin tratamiento | **C** | — | Sala de exhibición en Malasia: unidad nueva, volante a la derecha |
| v01-3 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 429 KB | 4608×3456 | 1787 | CC BY-SA 4.0 | 2 difuminado(s), ~4.3 % | **C** | — | Sala de exhibición en Malasia: unidad nueva, volante a la derecha |
| v01-4 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 354 KB | 4608×3456 | 1473 | CC BY-SA 4.0 | sin tratamiento | **C** | — | Sala de exhibición en Malasia: unidad nueva, volante a la derecha |
| v01-5 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 390 KB | 4608×3456 | 547 | CC BY-SA 4.0 | sin tratamiento | **C** | — | Sala de exhibición en Malasia: unidad nueva, volante a la derecha |
| v03-1 | 1920×1440 JPEG | 1378×1440 JPEG | 0.96 | 246 KB | 4000×3000 | 425 | CC BY-SA 4.0 | recorte; 1 difuminado(s), ~1.3 % | **C** | — | Sala de exhibición en Malasia: unidad nueva, volante a la derecha. Recorte de 1378 px |
| v03-2 | 1920×1440 JPEG | 1786×1440 JPEG | 1.24 | 306 KB | 3690×2767 | 641 | CC BY-SA 4.0 | recorte | **C** | — | Sala de exhibición en Malasia: unidad nueva, volante a la derecha |
| v03-3 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 372 KB | 4000×3000 | 671 | CC BY-SA 4.0 | sin tratamiento | **C** | — | Sala de exhibición en Malasia: unidad nueva, volante a la derecha |
| v03-4 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 385 KB | 4000×3000 | 431 | CC BY-SA 4.0 | 2 difuminado(s), ~4.2 % | **C** | — | Sala de exhibición en Malasia: unidad nueva, volante a la derecha |
| v03-5 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 273 KB | 4000×3000 | 257 | CC BY-SA 4.0 | sin tratamiento | **C** | — | Sala de exhibición en Malasia: unidad nueva, volante a la derecha |
| v08-1 | 1920×1220 JPEG | 1920×1220 JPEG | 1.57 | 498 KB | 4060×2580 | 2265 | CC BY 4.0 | 1 difuminado(s), ~1.1 % | **A** | A con la fuente completa |  |
| v08-2 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 580 KB | 4080×3060 | 2130 | CC BY 4.0 | 2 difuminado(s), ~1 % | **A** | A con la fuente completa |  |
| v08-3 | 1920×1191 JPEG | 1920×1191 JPEG | 1.61 | 454 KB | 3950×2450 | 1951 | CC BY 4.0 | 2 difuminado(s), ~1.9 % | **A** | A con la fuente completa |  |
| v09-1 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 500 KB | 4000×3000 | 1081 | CC BY-SA 4.0 | 2 difuminado(s), ~6.2 % | **C** | — | Sala de exhibición en Malasia: unidad nueva, volante a la derecha |
| v09-2 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 479 KB | 3320×2490 | 1189 | CC BY-SA 4.0 | 1 difuminado(s), ~1.9 % | **C** | — | Sala de exhibición en Malasia: unidad nueva, volante a la derecha |
| v09-3 | 1920×1440 JPEG | 1632×1440 JPEG | 1.13 | 337 KB | 4000×3000 | 613 | CC BY-SA 4.0 | recorte; 1 difuminado(s), ~4.3 % | **C** | — | Sala de exhibición en Malasia: unidad nueva, volante a la derecha |
| v09-4 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 412 KB | 4000×3000 | 286 | CC BY-SA 4.0 | sin tratamiento | **C** | — | Sala de exhibición en Malasia: unidad nueva, volante a la derecha |
| v09-5 | 1920×1440 JPEG | 1920×1440 JPEG | 1.33 | 421 KB | 4000×3000 | 448 | CC BY-SA 4.0 | 1 difuminado(s), ~1 % | **C** | — | Sala de exhibición en Malasia: unidad nueva, volante a la derecha |
