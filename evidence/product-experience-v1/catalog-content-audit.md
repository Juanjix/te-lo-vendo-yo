# Contenido del catálogo: auditoría de los 20 activos

Product Experience V1, hito 1. 29/12/2026. **No se cambió ningún dato:** este documento propone y espera aprobación.

## Qué guarda hoy el esquema

| Categoría | Campos técnicos con columna propia | Campos comunes |
| --- | --- | --- |
| Maquinaria (`machinery_specs`) | `hours_used`, `operating_weight_kg` | Marca, modelo, año, categoría, estado, mantenimiento, ciudad y departamento, precio y su visibilidad, accesorios, defectos conocidos, descripción |
| Vehículos (`vehicle_specs`) | `mileage_km`, `transmission`, `fuel`, `documents_up_to_date` | Ídem |

**No hay campo** para motor, potencia, variante o versión, tracción, color, equipamiento, capacidades ni dimensiones. Escribirlos en la descripción mezclaría datos verificados con texto libre. Si se quieren en la ficha, hace falta una **migración nueva** (propuesta al final), que según el brief **se presenta primero y espera aprobación**. No se tocó el esquema.

## Cómo leer las columnas

1. **Verificado:** dato del fabricante con fuente pública. Cuando depende de la versión o del equipamiento, va como rango.
2. **Observable:** lo que se ve en las fotos.
3. **Ficticio (demo):** precio, horas o kilometraje, ciudad, propietario, defectos y estado. Ya están marcados como de demostración: título «Demo ·» y la frase «Publicación de demostración: no está en venta» en la descripción.
4. **Desconocido:** lo que no se pudo confirmar. No se rellena.

## Maquinaria

| Activo | Ficha actual | Verificado (fuente) | Observable | Desconocido | Problemas |
| --- | --- | --- | --- | --- | --- |
| m01 | Caterpillar 320 GC 2020, 4120 h, 21 500 kg | Motor Cat C4.4; 107–109 kW netos según la norma de emisiones; peso operativo 20 400–22 000 kg según configuración ([cat.com](https://www.cat.com/en_US/products/new/equipment/excavators/medium-excavators/126504.html)) | Rótulo «320 GC», cabina cerrada, zapatas de garra triple | Versión de emisiones de la unidad | El peso de la ficha está dentro del rango, pero no es «del fabricante»: es una configuración posible |
| m02 | Caterpillar D6 1958, sin horas | Serie 9U con motor D318; las cifras de potencia no coinciden entre fuentes | Unidad restaurada o de exhibición | Potencia, peso | **Pieza histórica.** Recomendación: sustituir el activo completo |
| m03 | Caterpillar 140H 2006, 16 800 h | Motor 3176C de seis cilindros; potencia neta escalonada de 165 a 185 hp; peso base ~14 700 kg (fuentes secundarias, no una ficha de Cat) | Escarificador frontal | Ficha oficial de Cat para el año | Las fotos dicen «slightly other config»: no afirmar equipamiento que no se ve |
| m04 | Komatsu WA380-7 2015, 10 800 h | Motor SAA6D107E-2, 143 kW (192 hp); peso operativo 18 510–19 715 kg (catálogo de Komatsu, vía fuentes secundarias) | Balde de uso general | — | Ninguno |
| m05 | Volvo A30D 2006, 18 500 h | Motor D9 desde 2003 (antes D10B, 241 kW netos) ([volvoce.com](https://www.volvoce.com/global/en/product-archive/articulated-haulers/volvo/a30d-with-d10-engine)) | Volco estándar | Carga útil oficial; potencia de la versión D9 | La carga útil no se pudo confirmar: no publicarla |
| m06 | Dynapac CA250 2018, 6300 h | La serie CA250 va de 76 a 82 kW y de 10 a 13 t según la variante ([dynapac.com](https://dynapac.com/en/products/compaction/ca250-ii)) | Rótulo «CA250», tambor liso, techo ROPS | Variante exacta (D, PD, II) | No dar una cifra única |
| m07 | JCB 3CX 2017, 7450 h | 55–74 kW según la versión; peso ~8 t con cabina (fuentes secundarias) | Balde frontal y balde trasero | Versión (3CX, Plus, SM) | Fotos de 2012: coherentes con un modelo 2017 solo si la generación es la misma; por confirmar |
| m08 | Volvo L120F 2009, 15 600 h | Motor Volvo D7E LAE3, 179 kW (240 hp) netos; 19–21 t ([volvoce.com](https://volvoce.com/global/en/products-and-services/past-products/wheel-loaders/volvo-c-d-e-f-series/l120f)) | Balde de uso general | — | Ninguno |
| m09 | Kubota KX080-3 2016, 4300 h | Clase 8 t, ~64 hp con motor V3800-DI (fuentes secundarias) | Rótulo «KX080-3α», enganche rápido | Peso exacto de la variante α | Las fotos son de la variante α: ajustar el modelo a «KX080-3α» |
| m10 | Komatsu PC200 2014, 14 200 h | PC200-8: 110 kW (148 hp) netos, 19 400–20 010 kg; la PC200-8M0 baja a 103 kW (catálogos de Komatsu, vía fuentes secundarias) | Rótulo «PC200», calcomanía «Komatsu» | Serie (-8 o -8M0) | No mezclar las cifras de las dos series |

## Vehículos

| Activo | Ficha actual | Verificado (fuente) | Observable | Desconocido | Problemas |
| --- | --- | --- | --- | --- | --- |
| v01 | Toyota Hilux 2.4 4x4 2019, 98 000 km, manual, diésel | 2GD-FTV de 2393 cm³, ~148–150 hp, 400 Nm (fichas de Toyota de la región) | Doble cabina, 4x4 | Ficha colombiana 2019 | **Fotos de Malasia, volante a la derecha** |
| v02 | Mazda CX-5 2.5 2019, 54 000 km, automática | Skyactiv-G 2.5 | — | Potencia para Colombia 2019; tracción de la versión | **Ídem** |
| v03 | Ford Ranger 2.2 XL 4x4 2019, 121 000 km, automática | 2.2 TDCi, ~118 kW (160 hp), 385 Nm (fichas de otros mercados) | — | Ficha colombiana; en Colombia la XL era frecuente con caja manual | **Ídem**; revisar la caja |
| v04 | VW Amarok cabina sencilla 2012, 186 000 km, manual | 2.0 TDI (122–163 hp según la versión, en Europa) | Cabina sencilla, barra antivuelco | Versión colombiana 2012 | **Sudáfrica, volante a la derecha**; placa legible en v04-1 |
| v05 | Nissan Frontier NP300 2.5 VL 4x4 2018, 132 000 km, automática | 2.5 diésel; caja manual de 6 o automática de 7 (Colombia) | Rótulo «VL», «4WD» | Potencia | **Malasia (Navara)**, volante a la derecha |
| v06 | Toyota Fortuner 2.7 SRZ 4x4 2019, 76 000 km, automática, gasolina | 2TR-FE de 2694 cm³, Dual VVT-i (~164 hp en Malasia) | Selector H2/H4/L4, DAC | Potencia para Colombia | **Malasia**, volante a la derecha |
| v07 | Renault Duster Intens 1.3 Turbo 4x4 2022, 38 000 km, **automática** | 1.3 turbo, 154 hp, 270 Nm; **la Intens 4x4 era manual de 6 velocidades**; la CVT era 4x2 (Portafolio, El Carro Colombiano) | Fotografiada en Colombia | — | **Corregir la caja a manual** |
| v08 | Chevrolet Onix Plus Premier 2022, 52 000 km, automática | 1.0 turbo, ~116 hp, automática de 6 (fichas de Brasil y Argentina) | Fotografiado en Argentina | Ficha colombiana | Ninguno |
| v09 | Mazda 3 Sedán 2.0 2019, 61 000 km, automática | Skyactiv-G 2.0; manual o automática de 6, tracción delantera | — | Potencia para Colombia | **Malasia**, volante a la derecha |
| v10 | Kia Sportage 2.0 EX 2019, 112 000 km, automática | Motor Nu 2.0, 155 hp, 196 Nm (El Carro Colombiano) | — | Tracción de la EX colombiana | **Malasia**, volante a la derecha |

## Correcciones de datos propuestas (sin aplicar)

| Activo | Cambio | Motivo |
| --- | --- | --- |
| v07 | `transmission`: `automatic` → `manual` | La Intens 4x4 de Colombia era manual |
| m09 | Modelo «KX080-3» → «KX080-3α» | Es lo que se lee en la máquina |
| m02 | Sustituir el activo completo | Unidad histórica |
| v01–v06, v09, v10 (menos v07 y v08) | Sustituir fotos y, si cambia la unidad, los datos | Volante a la derecha y unidades nuevas |

El seed es idempotente por clave: **no actualiza** activos que ya existen. Aplicar estas correcciones en una base cargada exige una revisión nueva del activo (el flujo normal del equipo) o volver a cargar sobre una base limpia. En Staging todavía no hay nada cargado, así que alcanza con corregir el JSON antes de la primera carga.

## Propuesta de esquema (necesita aprobación)

Una migración nueva, sin tocar las existentes:

- `vehicle_specs`: `drivetrain` (`4x2`, `4x4`, `awd`), `engine_cc`, `color`.
- `machinery_specs`: `engine_model`, `net_power_kw`.
- Todas opcionales y nulas por defecto. Siguen la misma copia entre revisiones, la misma RLS y el mismo flujo de aprobación que hoy. Con sus pruebas pgTAP positivas y negativas.

Sin esa migración, la ficha muestra solo lo que ya tiene columna, más la descripción. Esa es la opción conservadora, y con la que se hizo todo hasta ahora.
