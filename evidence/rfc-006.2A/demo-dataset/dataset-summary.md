# Resumen del dataset de demostración V1

RFC-006.2A, Addendum 02. Lo que carga `scripts/demo/seed-showcase.mjs`, tal como quedó en la base local de verificación el 22 de diciembre de 2026. Cómo se usa: [guía del dataset](../../../docs/operations/demo-dataset-guide.md).

> Todo es ficticio: empresas, personas, teléfonos, precios, horas y kilómetros. Las fotos son reales y con licencia libre, pero las máquinas y vehículos que muestran **no** están en venta. Cada publicación lo dice en su descripción.

## Cantidades

| Entidad | Objetivo | Cargado |
| --- | --- | --- |
| Publicaciones | 20 (10 + 10) | 20: 10 de maquinaria y 10 de vehículos |
| Fotos | 3 a 5 por publicación | 83 (de 3 a 5 en cada una) |
| Activos vendidos adicionales | 3 | 3, sin publicar |
| Propietarios | 12 | 12 |
| Prospectos | 20 | 20, en seis etapas |
| Compradores | 15 | 15 |
| Consultas | 30 | 30 (13 nuevas, 15 contactadas, 2 archivadas) |
| Propuestas | 8 | 8 (5 aceptadas, 2 enviadas, 1 rechazada) |
| Órdenes de servicio | 5 | 5 (4 cobradas completas, 1 con saldo) |
| Negociaciones | 6 | 6 (una con reserva vigente) |
| Ventas | 3 | 3 (equipo, propietario, por atribuir) |
| Seguimientos | 15 | 15 pendientes |

## Publicaciones

Precios, horas y kilómetros son de demostración. «A consultar» es una publicación que oculta el precio.

| Clave | Publicación | Ubicación | Uso | Precio (COP) | Propietario ficticio | Fotos | Licencias |
| --- | --- | --- | --- | --- | --- | --- | --- |
| m01 | Excavadora Caterpillar 320 GC 2020 | Bucaramanga, Santander | 4.120 h | $ 485.000.000 | Constructora Andina Demo S.A.S. | 5 | CC0 |
| m02 | Bulldozer Caterpillar D6 antiguo, para restaurar | Barrancabermeja, Santander | Sin informar | $ 48.000.000 | Constructora Andina Demo S.A.S. | 5 | CC BY-SA 4.0 |
| m03 | Motoniveladora Caterpillar 140H 2006 | San Gil, Santander | 16.800 h | $ 380.000.000 | Constructora Andina Demo S.A.S. | 3 | CC0 |
| m04 | Cargador frontal Komatsu WA380-7 2015 | Neiva, Huila | 10.800 h | $ 410.000.000 | Agregados del Río Demo S.A.S. | 5 | CC BY-SA 3.0 |
| m05 | Volqueta articulada Volvo A30D 2006 | Pitalito, Huila | 18.500 h | A consultar | Agregados del Río Demo S.A.S. | 3 | CC BY-SA 3.0 |
| m06 | Vibrocompactador Dynapac CA250 2018 | Pereira, Risaralda | 6.300 h | $ 235.000.000 | Obras Civiles Demo Ltda. | 4 | CC0 |
| m07 | Retroexcavadora JCB 3CX 2017 | Mosquera, Cundinamarca | 7.450 h | $ 205.000.000 | Redes y Acueductos Demo S.A.S. | 3 | CC BY-SA 3.0 |
| m08 | Cargador frontal Volvo L120F 2009 | Funza, Cundinamarca | 15.600 h | $ 330.000.000 | Redes y Acueductos Demo S.A.S. | 3 | CC0 |
| m09 | Miniexcavadora Kubota KX080-3 2016 | Chía, Cundinamarca | 4.300 h | A consultar | Redes y Acueductos Demo S.A.S. | 4 | CC BY-SA 4.0 |
| m10 | Excavadora Komatsu PC200 2014 | Duitama, Boyacá | 14.200 h | $ 315.000.000 | Redes y Acueductos Demo S.A.S. | 4 | CC0 |
| v01 | Toyota Hilux 2.4 doble cabina 4x4 2019 | Rionegro, Antioquia | 98.000 km | $ 152.000.000 | Familia Demo Ospina | 5 | CC BY-SA 4.0 |
| v02 | Mazda CX-5 2.5 2019 | Envigado, Antioquia | 54.000 km | $ 112.000.000 | Familia Demo Ospina | 5 | CC BY-SA 4.0 |
| v03 | Ford Ranger 2.2 XL 4x4 automática 2019 | Villavicencio, Meta | 121.000 km | $ 128.000.000 | Supervisión de Obras Demo S.A.S. | 5 | CC BY-SA 4.0 |
| v04 | Volkswagen Amarok cabina sencilla 2012 | Acacías, Meta | 186.000 km | A consultar | Supervisión de Obras Demo S.A.S. | 4 | CC BY 3.0 |
| v05 | Nissan Frontier NP300 2.5 VL 4x4 2018 | Yopal, Casanare | 132.000 km | $ 118.000.000 | Supervisión de Obras Demo S.A.S. | 5 | CC BY-SA 4.0 |
| v06 | Toyota Fortuner 2.7 SRZ 4x4 2019 | Villavicencio, Meta | 76.000 km | $ 175.000.000 | Supervisión de Obras Demo S.A.S. | 5 | CC BY-SA 4.0 |
| v07 | Renault Duster Intens 1.3 Turbo 4x4 2022 | Cali, Valle del Cauca | 38.000 km | $ 86.000.000 | Rentadora Demo del Valle S.A.S. | 3 | CC BY 3.0 |
| v08 | Chevrolet Onix Plus Premier 1.0 2022 | Palmira, Valle del Cauca | 52.000 km | $ 64.000.000 | Rentadora Demo del Valle S.A.S. | 3 | CC BY 4.0 |
| v09 | Mazda 3 Sedán 2.0 2019 | Cali, Valle del Cauca | 61.000 km | A consultar | Rentadora Demo del Valle S.A.S. | 5 | CC BY-SA 4.0 |
| v10 | Kia Sportage 2.0 EX 2019 | Jamundí, Valle del Cauca | 112.000 km | $ 78.000.000 | Rentadora Demo del Valle S.A.S. | 4 | CC BY-SA 4.0 |

## Activos vendidos (fuera del catálogo)

Existen para mostrar ventas sin vender ninguno de los 20 publicados.

| Clave | Activo | Propietario ficticio |
| --- | --- | --- |
| h01 | Excavadora Hyundai R220 2014 (vendida) | Agregados del Río Demo S.A.S. |
| h02 | Retroexcavadora Case 580N 2016 (vendida) | Obras Civiles Demo Ltda. |
| h03 | Chevrolet D-Max 2017 (vendida) | Familia Demo Ospina |

| Venta | Atribución | Comisión | Fecha |
| --- | --- | --- | --- |
| h01 | TE LO VENDO YO | Acordada y confirmada, con la tasa de `commission_terms` (400 pb) | Día de la carga |
| h02 | Propietario | Ninguna | Día de la carga |
| h03 | Por atribuir | Ninguna hasta que una persona decida | 35 días antes de la carga |

## Modelo comercial que refleja

- **Maquinaria:** siempre con orden de servicio pagada. El precio de cada orden sale del catálogo de la base (`service_packages`). La máquina empieza solo con la orden cobrada completa. La orden 5 tiene saldo y su máquina espera.
- **Vehículos:** inventario gestionado con una autorización comercial de demostración, sin orden de servicio ni comisión, porque las condiciones para vehículos no están definidas.
- **Ventas de máquinas en servicio:** cierran el servicio con el motivo que corresponde a la atribución. La venta por atribuir no lo cierra.

## Cambios frente al plan inicial

Se priorizó la calidad y coherencia de las fotos sobre los modelos sugeridos al principio. Donde no había una serie buena de una sola unidad, se cambió el modelo y se ajustaron título, año y precio:

| Clave | Plan inicial | Publicado | Motivo |
| --- | --- | --- | --- |
| m03 | Motoniveladora Caterpillar 140M 2016 | Caterpillar 140H 2006 | Serie limpia de una 140H en un patio |
| m05 | Volqueta doble troque 2015 | Volqueta articulada Volvo A30D 2006 | Las series de doble troque eran escenas de calle con personas |
| m08 | Minicargador Bobcat S650 2019 | Cargador frontal Volvo L120F 2009 | La única serie del Bobcat tenía personal militar |
| v01 | Toyota Hilux 2.8 4x4 | Hilux 2.4 doble cabina 4x4 | La serie es de la versión 2.4 |
| v03 | Ford Ranger XLT 2020 | Ranger 2.2 XL 4x4 automática 2019 | Las insignias de las fotos lo muestran |
| v08 | Chevrolet Onix LT 2020 | Onix Plus Premier 1.0 2022 | Única serie con licencia |
| v09 | Toyota Corolla 1.8 2021 | Mazda 3 Sedán 2.0 2019 | Serie de mejor calidad |
