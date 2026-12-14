# Matriz de migración de validadores V5

**RFC:** RFC-002 · **Origen:** `2-CODIGO-FUENTE/tests/unit_validadores.mjs` y `src/validadores.js` de la entrega V5 (sin modificar) · **Destino:** `src/domain/validation/` y `tests/unit/v5-validators.test.ts`

## 1. Resumen

| Indicador | Resultado |
|---|---|
| Casos originales de V5 | 65 (59 generales + 6 de vehículos) |
| Casos portados con identificador estable | **65/65** (`[V5-U01]` a `[V5-U65]`) |
| Casos nuevos de borde y entradas inválidas | 18 (`[N-01]` a `[N-18]`) |
| Casos de la referencia aislada de comisión | 2 (`[REF-01]`, `[REF-02]`) |
| Cambios de comportamiento | **Ninguno** |
| Comparación diferencial contra el `validadores.js` original | **230.000 comparaciones, 0 diferencias** |

La comparación diferencial ejecuta el archivo original de V5 (desde la copia en solo lectura, fuera del repositorio) y el código nuevo con las mismas entradas generadas al azar con semilla fija: 20.000 cadenas para teléfono, precio en tres rangos, URL de media con y sin hosts autorizados, texto, dominio y correo, y 5.000 registros mutados de maquinaria y de vehículo. El script y su resultado están en `evidence/rfc-002/v5-migration/`.

## 2. Correspondencia de módulos

| Función V5 | Módulo nuevo | Función nueva | Notas |
|---|---|---|---|
| `txt()` | `text.ts` | `sanitizeText()` | Igual: quita controles y marcas bidireccionales, colapsa espacios, recorta. |
| `phone()` | `phone.ts` | `parseColombianPhone()` | Devuelve `{ digits, kind, formatted }` en lugar de `{ n, tipo, fmt }`. La etiqueta en español sale de `phoneKindLabel()`. |
| `price()` + `fmt()` | `money.ts` | `parseCopAmount()`, `formatCop()` | El rango ya no tiene valor por defecto: se pasa explícito (`V5_CALCULATOR_RANGE` o `V5_LISTING_PRICE_RANGE`). El resultado distingue `empty`, `format` y `range`. |
| `mediaUrl()` | `media-url.ts` | `normalizeMediaUrl()` | Igual. |
| `intIn()` | `integers.ts` | `integerInRange()` | Igual. |
| `machine()` | `asset-records.ts` | `validateMachineRecord()` | Campos en inglés (`brand`, `hours`, `priceCop`…); mensajes de error idénticos en español. |
| `vehicle()` | `asset-records.ts` | `validateVehicleRecord()` | Ídem. |
| `testimonial()` | `testimonial.ts` | `validateTestimonial()` | Portado solo por trazabilidad: la funcionalidad está diferida y solo admite testimonios reales con autorización escrita. |
| `esDominio()`, `esCorreo()` | `identifiers.ts` | `isDomainName()`, `isEmailAddress()` | Igual. |
| Listas `CATEGORIAS`, `ESTADOS`, tipos de vehículo, transmisión, combustible | `src/domain/assets/catalog.ts` | Constantes tipadas | Se conserva la lista de categorías **del validador** (no la de los formularios de V5, defecto D4). |

## 3. Cambios intencionales

| Cambio | Tipo | Motivo |
|---|---|---|
| Nombres en inglés y tipos estrictos | Estructural | Convención del proyecto; el comportamiento no cambia (verificado por la comparación diferencial). |
| Rango de precio obligatorio | Estructural | En V5 el rango por defecto era el de la calculadora, lo que mezclaba dos reglas. Ahora cada uso declara su rango. |
| Fecha inyectable en registros | Estructural | V5 usaba `new Date()`; las pruebas fijan `2026-12-14` para ser deterministas. |
| Calculadora del 4% fuera del dominio | De alcance | La base de la comisión no está decidida (D-COM-01). Se conserva solo como **referencia** en `src/domain/reference/v5-seller-estimate.ts`, con prohibición de importación desde la interfaz (regla ESLint). |

No se corrigió ningún comportamiento: la auditoría de RFC-001 no encontró defectos en los validadores. Los defectos de V5 (D3 doble escape, D4 categorías) estaban en el build y en los formularios, no en `validadores.js`; D3 tiene prueba de regresión E2E y D4 queda documentado en `catalog.ts` y en el caso `[N-12]`.

## 4. Matriz caso por caso

| ID | Función V5 | Entrada original | Comportamiento preservado | Prueba nueva |
|---|---|---|---|---|
| V5-U01 | `phone` | `300 123 4567` | Celular con espacios: válido | `parseColombianPhone` acepta |
| V5-U02 | `phone` | `3001234567` | Celular sin separadores: válido | ídem |
| V5-U03 | `phone` | `+57 300 123 4567` | Prefijo `+57`: válido | ídem |
| V5-U04 | `phone` | `573001234567` | Prefijo `57` sin `+`: válido | ídem |
| V5-U05 | `phone` | `0057 300 1234567` | Prefijo `0057`: válido | ídem |
| V5-U06 | `phone` | `604 123 4567` | Fijo con indicativo 60X: válido | ídem |
| V5-U07 | `phone` | `(604) 1234567` | Fijo con paréntesis: válido | ídem |
| V5-U08 | `phone` | `12345` | Muy corto: inválido | rechaza |
| V5-U09 | `phone` | `2001234567` | No empieza por 3 ni 60X: inválido | rechaza |
| V5-U10 | `phone` | `3001234` | Celular incompleto: inválido | rechaza |
| V5-U11 | `phone` | `abc` | Letras: inválido | rechaza |
| V5-U12 | `phone` | `300123456789` | Demasiados dígitos: inválido | rechaza |
| V5-U13 | `phone` | `+1 300 123 4567` | Otro país: inválido | rechaza |
| V5-U14 | `phone` | (vacío) | Vacío: inválido | rechaza |
| V5-U15 | `phone` | `<script>` | Inyección: inválido | rechaza |
| V5-U16 | `phone` | 29 dígitos | Excede 25 caracteres: inválido | rechaza |
| V5-U17 | `price` | `400000000` | Entero sin separadores | `parseCopAmount` = 400.000.000 |
| V5-U18 | `price` | `400.000.000` | Miles con punto | = 400.000.000 |
| V5-U19 | `price` | `$ 400.000.000` | Signo `$` y espacio | = 400.000.000 |
| V5-U20 | `price` | `10.000.000` | Mínimo de la calculadora | = 10.000.000 |
| V5-U21 | `price` | `9999999999` | Máximo de la calculadora | = 9.999.999.999 |
| V5-U22 | `price` | `1e9` | Notación científica: inválido | rechaza |
| V5-U23 | `price` | `-5` | Negativo: inválido | rechaza |
| V5-U24 | `price` | `400000000.5` | Decimal: inválido | rechaza |
| V5-U25 | `price` | `400,000,000` | Separador coma: inválido | rechaza |
| V5-U26 | `price` | `4.0.0` | Grupos mal formados: inválido | rechaza |
| V5-U27 | `price` | `abc` | Letras: inválido | rechaza |
| V5-U28 | `price` | `9999999` | Bajo el mínimo: inválido | rechaza |
| V5-U29 | `price` | `99999999999` | Sobre el máximo: inválido | rechaza |
| V5-U30 | `price` | `NaN` | Texto especial: inválido | rechaza |
| V5-U31 | `price` | `Infinity` | Texto especial: inválido | rechaza |
| V5-U32 | `price` | `0x10` | Hexadecimal: inválido | rechaza |
| V5-U33 | `price` | `400.00.000` | Grupo de 2 dígitos: inválido | rechaza |
| V5-U34 | `price` | `１２３` | Dígitos de ancho completo: inválido | rechaza |
| V5-U35 | `price` | (vacío) | Vacío se informa como vacío, sin mensaje | `reason: 'empty'` |
| V5-U36 | `mediaUrl` | `media/a/b.jpg`, `/media/a.mp4` | Rutas propias, normaliza la barra inicial | dos aserciones |
| V5-U37 | `mediaUrl` | `javascript:alert(1)` | Esquema peligroso | `null` |
| V5-U38 | `mediaUrl` | `//evil.com/a.jpg` | Relativa al protocolo | `null` |
| V5-U39 | `mediaUrl` | `https://evil.com/a.jpg` | Host no autorizado | `null` |
| V5-U40 | `mediaUrl` | `media/../x.jpg` | Recorrido de directorios | `null` |
| V5-U41 | `mediaUrl` | `media/a b.jpg` | Espacio en el nombre | `null` |
| V5-U42 | `mediaUrl` | `data:image/png;base64,…` | URL `data:` | `null` |
| V5-U43 | `mediaUrl` | `http://x.com/a.jpg` | HTTP sin cifrar | `null` |
| V5-U44 | `mediaUrl` | `media/a.svg` | SVG no permitido | `null` |
| V5-U45 | `mediaUrl` | `media/a.jpg?x=1` | Consulta en ruta propia | `null` |
| V5-U46 | `mediaUrl` | `https://cdn.ok.com/a.jpg` + host autorizado | Aceptada | igual a la entrada |
| V5-U47 | `mediaUrl` | `https://cdn.ok.com@evil.com/a.jpg` | Suplantación con credenciales | `null` |
| V5-U48 | `mediaUrl` | `https://otro.com/a.jpg` | Host no autorizado | `null` |
| V5-U49 | `machine` | Registro válido con `tlv-001` y `Disponible` | Válido; id y estado normalizados | `TLV-001`, `disponible` |
| V5-U50 | `machine` | `anio: 2040` | Año futuro | inválido |
| V5-U51 | `machine` | `horas: -1` | Horas negativas | inválido |
| V5-U52 | `machine` | `horas: '1.5'` | Horas decimales | inválido |
| V5-U53 | `machine` | `precio: 'barato'` | Precio de texto | inválido |
| V5-U54 | `machine` | `estado: 'x'` | Estado desconocido | inválido |
| V5-U55 | `machine` | `marca: '<img …>'` | El HTML queda como texto (el escape es tarea de la vista) | contiene `<img` |
| V5-U56 | `txt` | Texto con U+202E y U+2066 | Se eliminan | sin esos caracteres |
| V5-U57 | `testimonial` | Solo nombre | Sin texto: inválido | inválido |
| V5-U58 | `esDominio` | `telovendoyo.com`, `http://x.com`, `x` | Válido / inválido / inválido | tres aserciones |
| V5-U59 | `esCorreo` | `a@b.co`, `a@b`, `a b@c.com` | Válido / inválido / inválido | tres aserciones |
| V5-U60 | `vehicle` | Registro válido | Válido | válido |
| V5-U61 | `vehicle` | `id: 'TLV-001'` | Código de maquinaria en vehículo | inválido |
| V5-U62 | `vehicle` | `tipo: 'Moto'` | Tipo no admitido | inválido |
| V5-U63 | `vehicle` | `km: -1` | Kilometraje negativo | inválido |
| V5-U64 | `vehicle` | `precio: 'x'` | Precio de texto | inválido |
| V5-U65 | `vehicle` | `img: 'https://evil.com/a.jpg'` | Foto de host no autorizado | inválido |

## 5. Casos nuevos

| ID | Qué fija |
|---|---|
| N-01, N-02 | Formato exacto de celular y de fijo |
| N-03 | Indicativos fijos fuera de 601–608 |
| N-04 | Entradas que no son texto no lanzan errores |
| N-05 | Límites exactos del rango, un peso dentro y un peso fuera |
| N-06 | Distinción entre error de formato y de rango |
| N-07 | Formato con puntos de miles |
| N-08 | Año 1950 y año siguiente aceptados; 1949 y dos años adelante rechazados |
| N-09 | Horas 0 y 200.000 aceptadas; 200.001 rechazada |
| N-10 | Precio vacío = «a consultar», no error |
| N-11 | Rango del precio publicado (1.000.000 – 99.999.999.999) |
| N-12 | Categorías fuera de la lista del validador se rechazan (D4) |
| N-13 | Una fila inválida acumula todos los errores, en español |
| N-14 | Entradas que no son objetos |
| N-15 | Colapso de espacios y truncado |
| N-16 | Videos y hosts externos nunca aceptan consultas |
| N-17 | Recorrido y doble barra en hosts autorizados |
| N-18 | `integerInRange` acepta solo dígitos y enteros |

## 6. Regla comercial ambigua: tratamiento

La calculadora de V5 (4% + COP 1.000.000) se reproduce **solo** en `src/domain/reference/v5-seller-estimate.ts`:
- el resultado lleva `referenceOnly: true`;
- ESLint prohíbe importarla desde `app/`, `src/ui/` y `src/features/` (verificado: la regla dispara);
- no aparece en ningún prototipo (prueba E2E: la portada no contiene «4%», «comisión» ni «1.000.000»);
- `[REF-01]` y `[REF-02]` garantizan que reproduce V5 exactamente, para comparar implementaciones futuras.
