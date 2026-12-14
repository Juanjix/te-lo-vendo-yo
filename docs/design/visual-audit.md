# Auditoría visual — identidad V5

**RFC:** RFC-001 · **Método:** lectura de `styles.css` y plantillas; capturas del build de staging a 390 y 1280 px en Chromium; axe-core.

## 1. Identidad actual

| Elemento | V5 |
|---|---|
| Modo | Solo oscuro (`color-scheme: dark`) |
| Colores | Fondo `#0a0a0b`; superficies `#131416` y `#1b1d20`; texto `#f4f4f1`; gris `#a9b0b7`; líneas `#2e3135`; **acento amarillo `#ffc400`**; WhatsApp con degradado verde `#2ee66f → #18b857` |
| Tipografía | Inter (400, 600–800) para texto; Inter Display 800 para titulares, con interletrado negativo. Alojadas localmente, licencia OFL. |
| Logotipo | Tipográfico: «TE LO **VENDO** YO» con «VENDO» en amarillo |
| Recursos gráficos | Antetítulo en mayúsculas espaciadas con línea amarilla; énfasis de titulares en amarillo (`<em>`); tarjetas oscuras con borde fino y radio de 12 px; botones con radio de 12 px |
| Fotografía | Ninguna real todavía; el hero usa un degradado radial amarillo sobre negro |
| Movimiento | Aparición al hacer scroll (`.rv`), respetando `prefers-reduced-motion`; videos que se pausan fuera de pantalla |

## 2. Fortalezas

1. **Coherencia y disciplina:** 8 variables de color, una familia tipográfica, una escala de espaciado consistente.
2. **Accesibilidad de base:** foco visible, saltar al contenido, objetivos táctiles ≥ 44 px, sin desborde horizontal de 320 a 1440 px.
3. **Honestidad visual:** las secciones sin material se ocultan; no hay cajas vacías ni imágenes de archivo.
4. **Rendimiento:** ~165 KB por página del portal sin media; fuentes locales, sin servicios externos.
5. **El amarillo** remite a la maquinaria amarilla (lenguaje del sector) y es reconocible.

## 3. Debilidades

| # | Debilidad | Efecto |
|---|---|---|
| V1 | Estética de «SaaS oscuro» genérica: degradado radial, tarjetas oscuras iguales, titulares gigantes con palabras en amarillo | Poco diferencial; se parece a muchas *landing* de productos digitales, no a un negocio de maquinaria con presencia en campo. |
| V2 | Sin fotografía real | Todo el peso recae en el texto; el diferencial audiovisual no se ve. |
| V3 | Amarillo usado en exceso (titulares, antetítulos, enlaces, botones, números) | Pierde capacidad de señalar lo importante. |
| V4 | Grilla de 10 tarjetas de igual peso | Sin jerarquía; la acción principal compite con herramientas secundarias. |
| V5 | Modo oscuro único | Fichas técnicas largas y tablas se leen peor en exteriores, con el celular al sol (uso típico de contratistas). |
| V6 | Sin menú en móvil (D2) | Navegación imposible en el dispositivo principal. |
| V7 | Contraste insuficiente en la columna «Por cuenta propia» | Falla de accesibilidad *serious* (axe). |
| V8 | Botón flotante verde muy prominente (degradado, sombra, halo) | Compite con el contenido y tapa la franja de datos del hero en móvil. |
| V9 | Fichas de producto con una sola imagen y datos en lista | No aprovecha la galería ni la lectura comparativa de especificaciones. |
| V10 | `og.jpg` provisional y sin la tipografía actual | Cada enlace compartido en WhatsApp o redes se ve genérico. |

## 4. Qué conservar

- El amarillo como **color de señal** (no de decoración).
- El logotipo tipográfico, a revisar si Mariano tiene un logo definitivo (D-DIS-02).
- La regla «si no hay material real, no se muestra nada».
- La escala de accesibilidad (tamaños táctiles, foco, movimiento reducido).
- La carga de fuentes locales con licencia abierta.

## 5. Implicaciones para las direcciones de diseño

Las tres direcciones en [design-directions](design-directions.md) parten de estas premisas: **fotografía editorial real como protagonista**, jerarquía clara entre vender y comprar, fichas con estructura de especificación técnica y un uso medido del amarillo.
