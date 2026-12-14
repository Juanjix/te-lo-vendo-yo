# Requisitos de UX del alta guiada de activos (Smart Listing)

**RFC:** RFC-002, Addendum 001 · **Estado:** requisitos para un RFC futuro. **No hay prototipos de esta experiencia en RFC-002.**

## 1. Principios

1. **Un asistente, no un formulario**: una decisión por pantalla, con progreso visible y lenguaje simple.
2. **Divulgación progresiva**: solo lo que aplica a la categoría elegida y al paso actual.
3. **Obligatorio y opcional claros**: siempre se dice qué falta para enviar.
4. **Retomar siempre**: nada se pierde por cerrar el navegador, quedarse sin señal o cambiar de aplicación.
5. **Español sencillo para Colombia**: sin jerga técnica de la web; términos del sector que el propietario conoce (horómetro, tren de rodaje, tarjeta de propiedad).
6. **Seguridad ante todo**: ninguna foto o video exige encender la máquina, acercarse a partes en movimiento o hacer algo riesgoso.
7. **La cámara nunca es el único camino**: siempre se puede elegir una foto existente o seguir desde la computadora.

## 2. Pasos y pantallas

| Paso | Contenido mínimo | Notas |
|---|---|---|
| Categoría | Tarjetas grandes con ilustración | Determina el esquema y las tomas |
| Identificación | Marca, modelo, versión (vehículos), año | Autocompletar cuando haya catálogo |
| Especificaciones | Campos del esquema de la categoría | Público/privado señalado |
| Estado y documentos | Estado general, mantenimiento, defectos conocidos, documentación | Los defectos se piden con naturalidad: generan confianza |
| Preparación de fotos | Lista de tomas, qué tener a mano, luz, seguridad | Estimación de tiempo |
| Captura guiada | Una toma por pantalla: instrucción, ilustración de referencia, capturar o elegir | §3 |
| Video (opcional) | Recorrido exterior sin operar la máquina | Duración y peso máximos |
| Precio y ubicación | Precio pretendido, municipio y departamento | Dirección exacta: privada y opcional |
| Propietario y contacto | Nombre, celular, correo; identificación privada si se requiere | Autenticación sin contraseña aquí o al guardar el primer borrador |
| Vista previa | La ficha como la verá el comprador | Editar por sección |
| Envío | Confirmación, qué pasa ahora y en cuánto tiempo | Sin prometer publicación |
| Corrección | Lista de lo pedido por campo o toma; solo eso se edita | Sin repetir el proceso |

## 3. Tomas de foto

Cada toma es una **definición configurable** por categoría:

```text
photo_slot_definition
  id                 identificador estable (p. ej. vehicle.front_three_quarter)
  category           categoría a la que aplica
  title              «Frente en diagonal»
  instructions       texto simple, 1–3 frases
  reference_image    ilustración propia o fotografía con licencia
  required           obligatoria u opcional
  order              orden de captura
  validation         dimensiones mínimas, orientación esperada, tamaño máximo…
  safety_note        instrucciones de seguridad cuando aplica
  visibility         pública o solo verificación
  version            versión de la definición
```

**Ejemplos (no son la lista definitiva; se configuran por categoría):**

| Vehículos | Maquinaria |
|---|---|
| Frente en diagonal · laterales izquierdo y derecho · trasera en diagonal · interior delantero · interior trasero · tablero con kilometraje · motor (solo si es seguro abrir el capó) · defectos visibles · adicionales | Vista general en diagonal · perfil · trasera · cabina del operador · horómetro · tren de rodaje o llantas · componentes hidráulicos visibles sin riesgo · implementos · defectos visibles · placa de identificación (**privada**, solo verificación) |

## 4. Experiencia de captura: qué evaluar

| Tema | Requisito o pregunta | Opción base propuesta |
|---|---|---|
| Cámara nativa | Abrir la cámara del teléfono | `<input type="file" accept="image/*" capture="environment">` |
| Galería | Elegir fotos ya tomadas | El mismo `input` sin `capture` |
| Vista previa | Ver la foto antes de subirla | URL `blob:` local (la CSP actual lo permite) |
| Repetir y reemplazar | Cambiar una toma en cualquier momento | Por toma, sin perder las demás |
| Orientación | Fotos giradas por EXIF | Normalizar en cliente y servidor |
| Compresión | Ahorrar datos móviles | Redimensionar en el navegador antes de subir; conservar calidad suficiente para moderar |
| Progreso | Saber cuánto falta | Barra por archivo y total |
| Reintento | Fallos de red | Reintento automático con espera creciente + botón manual |
| Recuperación | Cierre del navegador a mitad | Borrador en servidor + cola local (IndexedDB) de subidas pendientes |
| Permiso denegado | Cámara bloqueada | Mensaje claro + elegir desde la galería |
| Compatibilidad | iOS Safari, Android Chrome, escritorio | Pruebas en dispositivos reales obligatorias (WebKit en CI no alcanza) |
| Guías de encuadre | Superpuestas en la cámara | Solo si se adopta `getUserMedia`; requiere cambiar `Permissions-Policy` en el portal |
| App nativa | — | **No** para el MVP |

## 5. Retroalimentación de calidad

- **Nivel 1** (determinista) en el MVP: el propietario ve de inmediato si una foto es demasiado chica, está repetida o falta una obligatoria.
- **Nivel 2** (heurísticas) después: sugerencias como «parece movida, ¿querés repetirla?», nunca un rechazo automático.
- **Nivel 3** (IA) opcional y posterior. Detalle en [smart-listing-architecture-implications §8](../architecture/smart-listing-architecture-implications.md#8-calidad-de-foto-por-niveles).

## 6. Borradores y acceso

Guardado automático por paso; «continuar más tarde» con acceso por correo verificado; estado del envío visible; notificación cuando hay correcciones; ningún enlace permanente sin autenticación. Retención y limpieza de borradores abandonados: decisión D-SL-LEG-04.

## 7. Moderación (administración)

Cola de envíos pendientes con antigüedad; vista estructurada de datos; revisión **toma por toma** con señales de completitud y calidad; edición de campos permitidos; pedidos de corrección por campo o toma; notas internas; aprobar, rechazar con motivo, registrar autorización comercial, publicar; historial completo.

## 8. Accesibilidad y condiciones adversas

WCAG 2.2 AA como en RFC-002; objetivos táctiles ≥ 44 px; sin depender de gestos complejos; funcionamiento con conexiones lentas (subidas reanudables, páginas livianas); textos cortos y concretos; iconografía mínima y siempre con texto.

## 9. Prototipos futuros (no requeridos en RFC-002)

1. Selección de categoría · 2. Información técnica · 3. Preparación de fotos · 4. Captura guiada · 5. Retroalimentación de calidad · 6. Recuperación del borrador · 7. Vista previa · 8. Confirmación de envío · 9. Pedido de corrección · 10. Moderación en administración.
