# Revisión de prototipos

**RFC:** RFC-002 · **Estado técnico:** completos · **Estado de diseño:** **pendiente de revisión humana**.

Todos los prototipos usan datos sintéticos marcados como «Ejemplo», ilustraciones provisionales propias y envíos simulados en memoria. Ninguno guarda datos, hace solicitudes de red al enviar ni abre WhatsApp.

## 1. Cómo verlos

```bash
pnpm install --frozen-lockfile
pnpm dev                      # http://localhost:3000
```

| Prototipo | URL local |
|---|---|
| 1 · Portada | http://localhost:3000/ |
| 2 · Ficha de maquinaria | http://localhost:3000/preview/ficha-activo |
| 2 · Ficha de vehículo | http://localhost:3000/preview/ficha-activo?tipo=vehiculo |
| 2 · Caso de prueba de escape | http://localhost:3000/preview/ficha-activo?caso=escape |
| 3 · Vender | http://localhost:3000/vender |
| Design Lab | http://localhost:3000/design-lab |

Para ver el build de producción: `pnpm build && TLV_ENABLE_DESIGN_LAB=true TLV_ENABLE_PROTOTYPES=true pnpm start`.

**Capturas:** `evidence/rfc-002/screenshots/{390-mobile,768-tablet,1440-desktop}/` — página completa (`home.png`, `vender.png`, `ficha-maquinaria.png`, `ficha-vehiculo.png`, `design-lab.png`), primera pantalla (`*-viewport.png`) y, en móvil, `vender-errores.png` y `menu-abierto.png`.

## 2. Prototipos

### 1 · Portada (`/`)

Responde, en orden: qué hace TLV (hero: «Tu máquina no necesita otro aviso. Necesita quien la venda.» + «No somos un sitio de clasificados»), qué vende (dos divisiones con las categorías reales del validador), cómo ayuda al propietario (6 etapas preservadas de V5, sin afirmaciones no confirmadas), cómo se presenta un activo (tarjeta de ejemplo + estado vacío honesto), dónde se publica (5 canales, sin logos) y por qué confiar (compromisos verificables + marcador del fundador). Cierra con una franja amarilla para propietarios.

Dos caminos: **Quiero vender** (principal, amarillo) y **Quiero comprar** (secundario, lleva a la sección de activos). La captación de propietarios tiene prioridad (D-PRD-01) sin esconder al comprador.

### 2 · Ficha de activo (`/preview/ficha-activo`)

Galería grande con anterior/siguiente, miniaturas y flechas del teclado; título, marca, modelo, año, precio, disponibilidad, ubicación, horas o kilometraje, especificaciones técnicas con «Por verificar» y descripción. Selector Maquinaria/Vehículo.

- **Móvil:** datos clave en una franja de tres columnas bajo la galería; **barra fija inferior** con precio y «Consultar». La página reserva la altura de la barra y una prueba recorre todos los elementos con Tab para confirmar que ninguno queda tapado (WCAG 2.2, 2.4.11).
- **Escritorio:** columna lateral fija con precio, datos, botón «Consultar por este activo» y el formulario corto.
- Estado **reservado** (vehículo): cambia la acción a «Anotarme por si se libera».

### 3 · Vender (`/vender`)

Introducción en oscuro con tres beneficios, proceso en 5 pasos (las condiciones «se acuerdan por escrito», sin cifras) y un formulario de baja fricción: tipo de activo (dos tarjetas grandes), datos básicos que se adaptan (horas o kilometraje; tipo de máquina o de vehículo), contacto, recuadro de privacidad y autorización. Estados: errores con resumen enfocable y enlaces, error por campo, enviando, **éxito simulado** y **error simulado** (con los datos conservados), seleccionables con un control de prototipo visible.

## 3. Principios de las dos experiencias de contacto (para validar después)

| | Consulta del comprador | Captación del propietario |
|---|---|---|
| Objetivo | Que preguntar sea trivial | Entender qué activo es, dónde está y cómo contactar |
| Datos | Nombre, celular, mensaje opcional, autorización | Tipo de activo, categoría, marca y modelo, año y uso (opcionales), ciudad, nombre, celular, notas, autorización |
| Contexto | Siempre ligada a una publicación (referencia) | Independiente; en el futuro puede derivar a Smart Listing |
| Secuencia futura | **Guardar primero** → confirmar → ofrecer «seguir por WhatsApp» con la referencia | Igual |
| WhatsApp directo | Se mantiene como opción, pero **un clic en WhatsApp nunca es un *lead* recibido ni calificado** | Igual; el administrador registra a mano los contactos que llegan por esa vía |

El flujo exacto queda sujeto a validación (RFC-004).

## 4. Limitaciones conocidas

| # | Limitación | Impacto |
|---|---|---|
| L1 | Ilustraciones en lugar de fotografías | La Dirección B se ve menos potente de lo que será |
| L2 | Sin catálogo real: «Comprar» lleva a una sección de la portada | La navegación de compra es provisional |
| L3 | Probado solo en Chromium (escritorio y móvil emulado) | Firefox, Safari y dispositivos reales pendientes |
| L4 | El menú móvil se superpone al contenido sin bloquear el fondo | Decisión consciente (patrón de divulgación, no diálogo modal); revisar con usuarios |
| L5 | Logotipo tipográfico provisional | D-DIS-02 |
| L6 | Textos redactados para validar la estructura | Requieren revisión de Mariano (tono, voseo de Medellín, términos del sector) |
| L7 | Bloque del fundador sin nombre ni imagen | D-OPS-04, D-DIS-03 |

## 5. Preguntas para los revisores

1. ¿El hero comunica intermediación profesional y no clasificados?
2. ¿La prioridad del propietario es clara sin perder al comprador?
3. ¿La ficha transmite rigor técnico? ¿Falta algún dato que un comprador de maquinaria busque primero?
4. ¿El equilibrio entre claro (A) y oscuro (B) es correcto? ¿Más oscuro en la portada?
5. ¿El formulario de «Vender» pide lo justo? ¿Hay algo que sobra o que falta?
6. ¿El tono (voseo) es el adecuado para el mercado de Medellín y del resto de Colombia?
7. ¿Se mantiene el amarillo de V5 como color de marca?
