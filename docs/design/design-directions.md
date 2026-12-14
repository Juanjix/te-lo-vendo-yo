# Direcciones de diseño

**RFC:** RFC-001 · **Decisión solicitada:** D-DIS-01 · **Premisas:** ver [visual-audit](visual-audit.md#5-implicaciones-para-las-direcciones-de-diseño).

La plataforma debe transmitir **confianza, profesionalismo, conocimiento industrial, credibilidad comercial, calidad audiovisual y participación personal del fundador**. Las tres direcciones evitan la estética genérica de SaaS, los clasificados sin diferenciación, los degradados excesivos, el *glassmorphism*, las animaciones decorativas, los testimonios inventados, el inventario falso y las promesas de venta garantizada.

Las tipografías propuestas tienen licencias abiertas conocidas (OFL); **verificar la licencia de cada archivo antes de usarlo**.

---

## A. Ficha técnica editorial

### Concepto
La estética de la **hoja de especificaciones** y del **informe de inspección** llevada a una revista: datos técnicos ordenados con precisión, fotografía documental de gran formato y la voz de quien conoce el oficio. Cada activo se presenta como un expediente cuidado.

### Principios visuales
- La información técnica es el adorno: tablas, cotas, referencias (`TLV-014`), sellos de estado.
- Fotografía grande y honesta; nada de recortes decorativos.
- Una retícula visible (líneas finas, columnas) que ordena sin encerrar.
- El amarillo señala estados y acciones, nunca rellena fondos grandes.

### Tipografía
- **Titulares:** grotesca de ancho variable o condensada (por ejemplo, *Archivo* en ancho condensado) para titulares compactos y robustos.
- **Texto:** *Inter* (continuidad con V5).
- **Datos y referencias:** monoespaciada (por ejemplo, *IBM Plex Mono* o *JetBrains Mono*) para códigos, horas, kilómetros y precios.

### Color
- Base clara: «papel» cálido (`#f3f1ec` aprox.) y carbón (`#141414`) para texto.
- Amarillo de seguridad (`#ffc400`, el de V5) como señal: estado «disponible», botón principal, marcadores.
- Un gris industrial para líneas y metadatos.
- Secciones oscuras puntuales (hero con video, bloque del fundador) para el contraste cinematográfico.

### Retícula y composición
- Móvil primero: ficha en una columna con galería a sangre, barra de datos clave fija (precio, año, horas, ubicación) y botón de contacto siempre visible.
- Escritorio: 12 columnas; ficha con galería a la izquierda y especificaciones a la derecha.
- Catálogo como **listado tabular con miniatura** (comparación rápida) con alternativa en tarjetas.

### Fotografía
- Documental, luz natural, máquinas en contexto de obra; detalle de desgaste real (tren de rodaje, horómetro).
- Encuadres consistentes por tipo de activo (guía de toma: frente, 3/4, laterales, tablero, rodaje, placa de serie fuera de cuadro).
- Sin filtros llamativos; corrección de color neutra.

### Movimiento
- Transiciones cortas (150–250 ms) de estado y foco.
- GSAP solo para: revelar la secuencia de etapas del proceso al hacer scroll y la galería de la ficha. Todo desactivado con `prefers-reduced-motion`.

### Ventajas
- Excelente para **catálogos densos** y lectura comparativa.
- Comunica conocimiento técnico sin decirlo.
- La base clara mejora la lectura al sol en el celular.
- Evoluciona V5 sin romper la marca (amarillo, Inter, logotipo).

### Riesgos
- Puede sentirse fría si falta la presencia humana: compensar con el bloque del fundador y fotos de campo.
- Exige disciplina tipográfica para no parecer un formulario.

---

## B. Documental cinematográfico

### Concepto
TLV como **productora**: cada venta es una pequeña pieza audiovisual. La web se organiza como capítulos de un documental, con el video como protagonista y el fundador como narrador.

### Principios visuales
- Formato panorámico, encuadres tipo película, subtítulos como recurso gráfico.
- Ritmo editorial: alternancia de pantalla completa y texto breve.
- Oscuro como base (continuidad con V5), con fotografía muy contrastada.

### Tipografía
- **Titulares:** serif editorial de alto contraste (por ejemplo, *Instrument Serif*) para un tono de cine y prensa.
- **Texto e interfaz:** grotesca neutra (*Inter* o *Inter Tight*).
- Créditos y fichas en mayúsculas espaciadas pequeñas.

### Color
- Negro profundo y grises cálidos; texto blanco hueso.
- Amarillo reservado para la acción principal y el estado «disponible».
- Gradación de color de la fotografía como parte de la identidad (tono cálido de obra).

### Retícula y composición
- Secciones a pantalla completa; texto en columnas estrechas.
- Fichas con video de portada y «escenas» (exterior, operación, detalle).

### Fotografía y video
- Video de operación real, tomas aéreas solo si están en regla (D-LEG-09), detrás de escena del equipo.
- Fotografía con grano y profundidad de campo cinematográfica.

### Movimiento
- GSAP para transiciones de capítulo y textos que acompañan al video; videos que se reproducen solo en pantalla y se pausan fuera.
- Alternativas estáticas para movimiento reducido y conexiones lentas.

### Ventajas
- Muestra el diferencial audiovisual de forma directa.
- Fuerte personalidad y recordación de marca; muy apto para tráfico de Instagram y TikTok.

### Riesgos
- **Depende de producir mucho material de calidad**; sin él, la web se ve vacía.
- Más peso de página y más trabajo de rendimiento en redes móviles.
- El modo oscuro dificulta la lectura de fichas técnicas largas.
- Riesgo de priorizar la estética sobre la información que el comprador necesita.

---

## C. Corredor de confianza

### Concepto
La sobriedad de un **corredor profesional o una notaría moderna**: transparencia de proceso, condiciones claras, números explicados y la firma del fundador. Todo comunica «aquí se hacen las cosas por escrito».

### Principios visuales
- Mucho espacio en blanco, jerarquía tipográfica clara y pocos elementos.
- Elementos de confianza explícitos: proceso numerado, condiciones visibles, línea de tiempo de cada operación.
- Detalles de «documento»: filetes, numeración de cláusulas, sellos.

### Tipografía
- **Titulares:** serif de texto robusta (por ejemplo, *Source Serif 4*).
- **Texto e interfaz:** sans humanista (por ejemplo, *Public Sans*).

### Color
- Blanco hueso, grafito y un ocre o ámbar profundo como acento (derivado del amarillo, más sobrio).
- Verde solo para el estado «disponible»; sin degradados.

### Retícula y composición
- Columnas centradas para lectura; tablas limpias para condiciones y cálculos.
- Catálogo en tarjetas sobrias con datos clave.

### Fotografía
- Retratos del fundador y del equipo; fotos de activos limpias, fondo despejado.

### Movimiento
- Prácticamente nulo: transiciones de estado y nada más.

### Ventajas
- Máxima claridad sobre condiciones y proceso; muy accesible.
- Envejece bien; fácil de mantener.

### Riesgos
- **Puede sentirse genérica o conservadora** y no transmitir el componente industrial ni el audiovisual.
- Se aleja de la marca V5 (amarillo e impacto).
- Menos atractiva para el tráfico que llega desde TikTok o Instagram.

---

## Comparación

| Criterio | A. Ficha técnica editorial | B. Documental cinematográfico | C. Corredor de confianza |
|---|---|---|---|
| Confianza | Alta | Media-alta | **Muy alta** |
| Conocimiento industrial | **Muy alto** | Medio | Bajo-medio |
| Calidad audiovisual | Alta | **Muy alta** | Media |
| Presencia del fundador | Media-alta (bloque dedicado) | **Muy alta** | Alta |
| Lectura de fichas y catálogo | **Muy alta** | Media | Alta |
| Dependencia de material propio | Media | **Muy alta** | Baja |
| Continuidad con V5 | Alta | **Muy alta** | Baja |
| Rendimiento móvil | Alta | Media | **Muy alta** |
| Riesgo de parecer genérica | Bajo | Bajo | **Alto** |

## Recomendación

**Dirección A — Ficha técnica editorial**, incorporando de B el **bloque del fundador y el hero con video** cuando exista material real.

**Motivo:** el producto es, sobre todo, un catálogo de activos de alto valor que se evalúan comparando datos; A sirve a esa tarea mejor que las otras dos, conserva lo reconocible de V5 y no depende de tener mucho material audiovisual desde el primer día. B es la mejor expresión de la marca, pero queda condicionada a la producción de contenido (D-OPS-04); puede entrar por capas a medida que el material exista.

**Próximo paso de diseño (RFC-002):** tokens (color, tipografía, espaciado, radios), retícula móvil, componentes base (botón, ficha, tabla de especificaciones, galería, formulario corto, estado) y dos pantallas clave en alta fidelidad: **ficha de activo** y **«Vender»**, para aprobación de Mariano.
