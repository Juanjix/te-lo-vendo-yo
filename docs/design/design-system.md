# Sistema de diseño

**RFC:** RFC-002, refinado en RFC-002.1 (ver [brand-refinement](brand-refinement.md) y [visual-audit-rfc-002](visual-audit-rfc-002.md)) · **Fuente de verdad:** `app/globals.css` (tokens) y `src/ui/tokens.ts` (espejo para pruebas y Design Lab) · **Inspección visual:** `/design-lab` (solo en desarrollo o con `TLV_ENABLE_DESIGN_LAB=true`).

## 1. Principios

1. **La fotografía es protagonista** (A + B, RFC-002.1): imágenes grandes y composición asimétrica; la monoespaciada queda **solo** para datos técnicos reales (referencias). Sin etiquetas en mayúscula sobre cada título, sin cadenas con punto medio, numeración solo en secuencias reales.
2. **Lo oscuro es narrativo** (Dirección B): secciones `data-surface="night"` para la historia de marca, el servicio audiovisual y el fundador.
3. **El amarillo señala, no decora**: acción principal, estado «reservado», foco sobre oscuro y **la placa de marca** (logotipo, «Te lo vendo yo.», cierre). Nunca fondo de página clara completa ni texto sobre papel.
6. **Captación humana** (Dirección C): en `/vender` y Smart Listing, superficies claras, tarjetas de elección grandes, lenguaje simple.
4. **Casi recto**: radios de 0–4 px, bordes de 2 px, sin sombras salvo capas flotantes, sin degradados ni vidrio.
5. **Honestidad visible**: «Ejemplo», «Por verificar» y «Prototipo» son parte del sistema, no notas al pie.

## 2. Tokens

### Color

| Token | Valor | Uso |
|---|---|---|
| `paper` / `paper-raised` / `paper-sunken` | `#F2F1EE` «cal» / `#FBFBF9` / `#E6E4DF` | Superficies claras (RFC-002.1) |
| `ink` | `#141414` | Texto, bordes, foco en claro |
| `ink-muted` | `#5C5A55` | Texto secundario (≥ 5,3:1) |
| `ink-subtle` | `#737373` | **Solo** texto grande, íconos y decoración (4,2:1 sobre papel) |
| `line` / `line-strong` | `#D2CFC8` / `#7D786E` | Filetes decorativos / bordes de controles (≥ 3:1) |
| `signal` | `#FFC400` | Amarillo de seguridad |
| `signal-ink` | `#6B4E00` | Texto de la familia amarilla sobre papel |
| `on-signal` | `#141414` | Texto sobre amarillo |
| `night` / `night-raised` | `#141414` / `#24272A` «asfalto» | Superficies oscuras; asfalto para fondos fotográficos |
| `studio` | `#0B0D10` | Estudio cinematográfico y header oscuro integrado (RFC-002.3); probado con `on-night`, `on-night-muted` y `signal` |
| `on-night` / `on-night-muted` | `#F3F1EC` / `#B5B0A6` | Texto sobre oscuro |
| `line-night` | `#6B7075` | Bordes en oscuro (≥ 3:1) |
| `success` / `success-bg` | `#1F6B3A` / `#E3EFE5` | Éxito, «Disponible» |
| `danger` / `danger-bg` | `#A3261B` / `#FBE9E6` | Errores |

**Cambios respecto de los valores de partida del RFC:** el gris industrial `#737373` da 4,20:1 sobre papel y **no alcanza AA para texto normal**; se conservó como `ink-subtle` con uso restringido y se agregó `ink-muted` (`#5C5A55`, 6,10:1). Se agregó `signal-ink` porque el amarillo sobre papel da 1,41:1.

**Combinaciones verificadas** (prueba `tests/unit/design-tokens.test.ts`, 20 combinaciones, todas ≥ el umbral AA que corresponde a su uso) y **prohibidas** (también probadas): blanco sobre amarillo (1,60:1), amarillo sobre papel (1,41:1), `#737373` en texto pequeño (4,20:1). La paleta predeterminada de Tailwind está **eliminada**: no existen clases como `bg-gray-500`.

### Tipografía

| Rol | Familia | Detalle |
|---|---|---|
| Títulos | Archivo variable, ancho 78 % (`font-stretch`), peso 800 | Condensada, industrial, con interletrado −0,02 em |
| Texto | Archivo variable, ancho 100 %, 400–600 | Una sola familia para títulos y texto reduce el peso |
| Datos técnicos | IBM Plex Mono 400 | Solo referencias y códigos (RFC-002.1 retiró las etiquetas mono en mayúscula) |
| Cartel (RFC-002.1) | Archivo variable, ancho 64 %, peso 800 | `.font-poster` + `text-poster` (52–152 px, interlineado 0,86): titular del hero y logotipo |

Escala fluida: `display` (44–104 px), `3xl` (36–68), `2xl` (28–44), `xl` (22–28), `lg` 20, `base` 17, `sm` 15, `xs` 13. Medida de títulos: 22 caracteres (`measure-heading`). Peso total de fuentes: **≈ 51 KB** (2 archivos `woff2`).

### Espaciado, anchos, bordes, radios, sombras

| Grupo | Tokens |
|---|---|
| Espaciado | Escala base de 4 px de Tailwind; `--space-section` `clamp(4rem…8rem)`; `--space-gutter` `clamp(1.25rem…2.5rem)` |
| Anchos | `max-w-text` 40 rem · `max-w-narrow` 52 rem · `max-w-page` 84 rem |
| Bordes | 2 px estructural; 1 px para filetes |
| Radios | `none`, `sm` 2 px, `md` 4 px, `full` (solo puntos) |
| Sombras | `shadow-overlay` (barra fija), `shadow-menu` (menú móvil). Nada más. |

### Movimiento, foco, estados, puntos de corte

| Grupo | Tokens |
|---|---|
| Duraciones | `--duration-fast` 120 ms · `--duration-base` 200 ms · `--duration-slow` 320 ms; **0 ms con `prefers-reduced-motion`** (probado) |
| Curva | `--ease-standard` `cubic-bezier(.2,0,0,1)` |
| Movimiento CSS (RFC-002.1) | `.motion-rise`, `.motion-rise-delayed`, `.motion-plate` (revelado con `clip-path`), `.motion-fade`, `.motion-step`; definidos solo dentro de `prefers-reduced-motion: no-preference`. Una sola entrada orquestada por página. |
| Movimiento de *scroll* | Solo con GSAP desde `@/lib/motion/gsap`, solo en experiencias aprobadas ([motion-architecture](motion-architecture.md)). |
| Foco | 3 px sólido, separación 3 px; `ink` sobre claro, `signal` sobre oscuro (cambia solo con `data-surface="night"`) |
| Estados interactivos | *hover* invierte relleno (amarillo → tinta); *disabled* usa `paper-sunken` + `ink-muted` + cursor; error usa `danger` en borde, fondo y mensaje, con `aria-invalid` |
| Puntos de corte | `sm` 640 · `md` 768 · `lg` 1024 · `xl` 1280 (móvil primero) |

## 3. Componentes

Solo los que requieren los prototipos.

| Componente | Archivo | Notas de accesibilidad |
|---|---|---|
| Button / ButtonLink | `src/ui/Button.tsx` | Variantes `primary`, `secondary`, `ghost`, `on-night`; tamaños `md` (44 px) y `lg` (52 px). `ButtonLink` solo para navegación. |
| TextLink | `src/ui/TextLink.tsx` | Externos con `rel="noopener noreferrer"` y aviso para lectores de pantalla |
| Input, Textarea, Select, Checkbox | `src/ui/form-controls.tsx` | Altura mínima 48 px; error por `aria-invalid` |
| FormField | `src/ui/FormField.tsx` | Conecta etiqueta, ayuda y error con `aria-describedby`; marca opcionales en texto |
| SectionHeading | `src/ui/SectionHeading.tsx` | Nivel explícito (h1–h3) |
| Container | `src/ui/Container.tsx` | 3 anchos |
| EmptyState | `src/ui/EmptyState.tsx` | Dice qué falta y ofrece la siguiente acción |
| Picture | `src/ui/Picture.tsx` | `<img>` con dimensiones obligatorias, `lazy` / `priority` (`eager` + `fetchPriority`), `srcset`/`sizes` mediante un *loader*; sin estilos en línea (CSP) |
| Wordmark / Logo | `src/features/site-chrome/Logo.tsx` | Variantes horizontal, apilada, monocroma e insignia; nombre accesible = texto visible |
| AssetDetail | `src/features/assets/AssetDetail.tsx` | Cuerpo de ficha compartido por la ficha pública y la vista previa de Smart Listing; estado, mantenimiento y defectos |
| SmartListingWizard, PhotoStep | `src/features/smart-listing/` | Foco al título de cada paso, resumen de errores, `<progress>` nativo, región viva para el resultado de la foto |
| AssemblyExperience, StoryboardFrames | `src/features/motion-experience/` | Solo en `/preview/motion-lab`; versión estática completa |
| SiteHeader, MobileNav, SiteFooter, PrototypeNotice, Logo | `src/features/site-chrome/` | Menú móvil con patrón de divulgación: `aria-expanded`, Escape cierra y devuelve el foco |
| AssetCard, AssetStatus, SpecList, ImageGallery, MobileContactBar | `src/features/assets/` | Estado con texto + forma (no solo color); galería con anterior/siguiente, miniaturas `aria-current`, flechas, contador anunciado y vista ampliada con `<dialog>` (RFC-002.1); barra móvil que reserva su altura para no tapar el foco (WCAG 2.4.11) |
| ErrorSummary, SimulationControls | `src/features/prototype/` | Resumen enfocable con enlaces a cada campo |

## 4. Reglas de uso

- Ningún valor suelto de color, radio o sombra en componentes. Las pocas clases arbitrarias que quedan son de **retícula** (`grid-cols-[…]`) y se justifican por composición, no por estilo.
- Un componente nuevo entra al sistema solo cuando lo necesita una pantalla aprobada.
- Cualquier par de colores nuevo se agrega a `CONTRAST_PAIRINGS` antes de usarse.

## 5. Header oscuro integrado (RFC-002.3)

Las páginas con `data-dark-hero` muestran el header sobre `studio` con texto `on-night` y foco `signal` (CSS sin JavaScript). `HeaderToneController` lo pasa a claro cuando una sección `data-header-zone="light"` llega al header; la transición de color (320 ms) se desactiva con movimiento reducido.
