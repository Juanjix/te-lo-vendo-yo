# Prototipo de Smart Listing (publicación guiada)

**RFC:** RFC-002.1 · **Ruta:** `/preview/publicar` (solo con prototipos habilitados) · **Código:** `src/domain/smart-listing/` (datos y validación puros), `src/features/smart-listing/` (interfaz) · **Pruebas:** `tests/unit/smart-listing-*.test.ts`, `tests/e2e/smart-listing.spec.ts` · **Recorrido grabado:** `evidence/rfc-002.1/after/video/smart-listing-390.mp4`

## 1. Qué es y qué no es

Prototipo de alta fidelidad **no operativo**: todo vive en el estado del componente. **No** hay base de datos, subida de archivos, autenticación, cámara, solicitud de permisos, IA, moderación ni red: la prueba E2E verifica que no sale ninguna solicitud que no sea GET y que no existe `input[type=file]` ni `<video>`. Recargar borra todo. Los resultados de foto se marcan «(Resultado simulado.)»; el envío, «Envío simulado».

## 2. Flujo

| Paso | Contenido | Validación obligatoria |
|---|---|---|
| Inicio | Qué vas a necesitar; «Empezar»; «Prefiero que lo hagan por mí»; control de prototipo «Simular borrador guardado» | — |
| 1 Qué vendés | Dos tarjetas con imagen: carro o camioneta / maquinaria pesada | Elegir una |
| 2 Datos básicos | Se adapta: tipo de máquina (lista V5) o tipo de vehículo + transmisión + combustible; marca, modelo, año con ejemplos | Todo; año entero 1970–año siguiente (validador V5) |
| 3 Estado | Estado general, kilometraje u horas (según categoría), registros de mantenimiento (opcional, marcado), defectos conocidos o «No conozco ningún defecto» | Estado, uso, defectos o declaración |
| 4 Antes de las fotos | Lista de preparación (luz, limpieza, lente, fondo, estado real) + seguridad específica por categoría | Confirmar lectura de seguridad |
| 5 Fotos | Ver §3 | Todas las obligatorias utilizables |
| 6 Precio y ubicación | Precio en COP (validador V5), departamento (33), municipio; «No calculamos precios ni valoraciones» | Todo |
| 7 Tus datos | Nombre, celular (validador V5), consentimiento; aviso de que no se guarda | Todo |
| 8 Revisión | **Mismo `AssetDetail` que la ficha pública**, con «Borrador: todavía no es público», botones «Editar» por sección, lista de completitud, control de envío simulado (correcto/error) | — |
| 9 Confirmación | «Recibimos tu publicación para revisión», referencia `SIM-XXXXXX`, próximos pasos **sin plazos** | — |

Interacciones: anterior/siguiente; índice de pasos (lateral en escritorio, desplegable en móvil) con pasos completos editables; edición desde la revisión con «Guardar y volver a la revisión»; foco al título de cada paso; resumen de errores enfocable con enlaces a cada campo; barra de acciones fija en móvil que reserva su altura (no tapa el foco).

## 3. Fotografía guiada (el paso más importante)

- Requisitos **distintos por categoría** (configuración como datos, `photo-slots.ts`): vehículo 9 tomas (6 obligatorias), maquinaria 10 (7 obligatorias). La placa de identificación de la máquina es «No se publica» (solo verificación).
- Una toma a la vez: dibujo de encuadre de referencia, título, instrucción, nota de seguridad cuando corresponde, «Foto N de M», obligatoria/opcional, progreso nativo `<progress>` de obligatorias.
- Captura **simulada** con temporizador; vista previa con ilustración sellada «Foto simulada».
- Estados: correcta; poca luz y movida (utilizables, con consejo concreto y opción «Repetir» o «Usar esta foto»); archivo no válido y carga interrumpida (no cuentan; «Elegir otra foto» / «Reintentar carga»); faltan obligatorias (bloquea «Continuar» con un error por toma).
- Un control de prototipo con borde punteado elige el resultado de la próxima foto; nunca forma parte del producto.

## 4. Decisiones de diseño

- Dirección C: superficies claras, tarjetas de elección grandes, lenguaje simple y voseo.
- La revisión reutiliza los componentes públicos: el propietario ve lo mismo que verá el comprador.
- La honestidad sobre defectos es obligatoria (o se declaran o se dice que no se conocen).
- Sin promesa de tiempo de revisión ni de resultado.

## 5. Pendiente de validación con usuarios

Cantidad de tomas obligatorias por categoría; textos de seguridad (revisar con quien opera maquinaria); si el kilometraje u horas debe pedir foto del tablero como prueba; el título generado («Retroexcavadoras Marca X…») usa el nombre de la categoría en plural y debe pasar a singular cuando exista el modelo de datos (RFC-003); persistencia real de borradores y revisiones versionadas (aprobadas conceptualmente, sin esquemas en este RFC).
