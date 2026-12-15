# Refinamiento de marca

**RFC:** RFC-002.1 · **Implementación:** `src/features/site-chrome/Logo.tsx` (`Wordmark`, `Logo`), tokens en `app/globals.css` · **Muestra:** `/design-lab` sección «Logotipo provisional y variantes» · **Captura:** `evidence/rfc-002.1/after/1440-desktop/marca-variantes.png` · **Estado:** provisional, logotipo definitivo pendiente (D-DIS-02).

## 1. Nombre y logotipo

Se conserva el nombre **TE LO VENDO YO**. El logotipo sigue siendo tipográfico (sin símbolo dibujado), pero ahora tiene un **sistema**:

| Variante | Uso | Notas |
|---|---|---|
| Horizontal (claro y asfalto) | Encabezado, pie, documentos | «TE LO» y «YO» en tinta; «VENDO» en placa amarilla con texto tinta (11,5:1) |
| Apilado | Avatar de redes, piezas cuadradas | Tres líneas; la placa queda en el centro |
| Monocromo e invertido | Impresión a una tinta, grabado, sellos | La placa se dibuja como contorno: no depende del amarillo |
| Insignia «TLV» | Favicon, espacios < 120 px | Placa amarilla con iniciales |

**Proporciones:** cartel condensado (`font-stretch` 64 %, peso 800, interletrado −0,015 em), placa con margen lateral de 0,22 em y vertical de 0,08 em. Separación entre palabras 0,18 em. **Tamaño mínimo** del horizontal: 120 px de ancho; por debajo, insignia.

**Integración en el encabezado:** 1,6 rem, alineado al centro óptico de la barra de 64 px; el nombre accesible sigue siendo «TE LO VENDO YO, ir al inicio» (WCAG 2.5.3).

## 2. Signo de marca: la placa

La placa amarilla se usa con intención en tres lugares: el logotipo, el titular del hero («Te lo vendo yo.») y la franja de cierre. No se usa como decoración de tarjetas ni de fondos.

## 3. Paleta

| Token | Antes | Ahora | Motivo |
|---|---|---|---|
| `paper` | `#F3F1EC` | `#F2F1EE` «cal» | Menos beige: evita la crema genérica |
| `paper-raised` / `paper-sunken` | `#FBFAF7` / `#E7E3D9` | `#FBFBF9` / `#E6E4DF` | Coherencia con cal |
| `line` | `#CFC9BD` | `#D2CFC8` | Neutro |
| `night-raised` | `#22211F` | `#24272A` «asfalto» | Superficie fotográfica con matiz frío |
| `line-night` | `#6E6A63` | `#6B7075` | Coherente con asfalto (3,68:1 sobre noche) |

Contrastes clave (calculados y cubiertos por `tests/unit/design-tokens.test.ts`): tinta/cal 16,3:1 · `ink-muted`/cal 6,1:1 · `ink-muted`/`paper-sunken` 5,4:1 · `on-night-muted`/asfalto 6,95:1 · amarillo/asfalto 9,4:1 · tinta/amarillo 11,5:1 · `signal-ink`/cal 6,85:1. Prohibidos y probados: blanco sobre amarillo, amarillo sobre papel.

## 4. Legibilidad para personas mayores o con poca experiencia digital

Texto base 17 px; textos de ayuda ≥ 15 px salvo notas legales; objetivos táctiles ≥ 44 px (botones de 48–52 px en Smart Listing); verbos claros en botones («Agregar foto», «Continuar», «Enviar a revisión»); nada se comunica solo con color.

## 5. Pendiente

Logotipo definitivo (D-DIS-02); fotografía y presencia del fundador (D-DIS-03); validación de la placa con Mariano en piezas reales (redes, señalética, calcomanías).
