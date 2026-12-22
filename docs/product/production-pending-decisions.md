# Production Operations — decisiones pendientes de Mariano

Al 22 de diciembre de 2026. Siguen la numeración de [pending-decisions.md](pending-decisions.md) (de la 28 en adelante). Ninguna se convierte en regla hasta que Mariano responda; la «Recomendación técnica» es lo que se construye mientras tanto **si** Juanjo autoriza RFC-006.2B.

Clases: **A** bloquea la implementación (cambia el modelo de datos) · **B** bloquea la salida a producción · **C** configurable después · **D** mejora futura.

También vuelven a importar dos decisiones ya registradas: **1** (cuándo empiezan los 180 días: si es con el pago, cada día de producción le resta servicio al cliente) y **2** (producir antes del pago).

## A. Bloquean la implementación

| # | Pregunta | Impacto | Alternativas | Recomendación técnica | Si se asume mal |
|---|---|---|---|---|---|
| 28 | ¿Una visita puede incluir **varias máquinas**? ¿Y de lugares distintos el mismo día? | Forma de la tabla de visitas | (a) una visita, una máquina; (b) varias máquinas en un lugar; (c) una ruta con varios lugares | (b): relación muchos a muchos con un solo lugar por visita. Una ruta son varias visitas el mismo día | Con (a), un paquete de 5 en el mismo patio son 5 visitas falsas; pasar de (a) a (b) después obliga a migrar datos |
| 29 | ¿Cuándo está **terminada** la producción: al aprobar el material o al publicarse? | Qué cuenta como «producción completada» y para la meta | (a) material aprobado; (b) ficha publicada | (a), y la publicación como cifra aparte. Una ficha puede esperar la autorización comercial sin que sea culpa de producción | Con (b), una autorización demorada se ve como producción atrasada |
| 30 | ¿Quién hace el **control de calidad**? ¿Puede ser quien produjo? | Permisos y lista de control | (a) cualquiera del equipo; (b) siempre otra persona; (c) solo Mariano | (a), registrando quién; (b) se activa con un ajuste cuando haya más de una persona | Con (b) obligatorio y una sola persona en el equipo, nada se puede entregar |
| 31 | ¿Qué **entregables** incluye cada máquina? (tomas obligatorias, video, ficha técnica, texto) | Lista de control y tareas | (a) las tomas obligatorias de hoy; (b) más un video por máquina; (c) depende del paquete | (a) como mínimo exigido; video y otros, como tareas opcionales | Exigir video sin decidir dónde se aloja (43) frena toda entrega |
| 32 | ¿Los colaboradores (fotógrafos, editores) **usan la plataforma**? ¿Qué ven? Amplía la 22 | Roles y RLS | (a) solo el equipo de hoy; (b) rol «producción» sin dinero ni compradores | (a) en 006.2B, con el modelo ya separado; (b) en 006.2C cuando se defina quién | Dar acceso hoy a un colaborador le muestra dinero, compradores y comisiones |

## B. Bloquean la salida a producción

| # | Pregunta | Impacto | Alternativas | Recomendación técnica | Si se asume mal |
|---|---|---|---|---|---|
| 33 | ¿Qué **autorización de imagen** firma el propietario para fotografiar y publicar? Con abogado (D-SL-LEG-03, D-LEG-08) | Publicar material producido | (a) cláusula del contrato del servicio; (b) autorización aparte por máquina | Registrar la referencia del documento en la autorización comercial, como hoy | Publicar sin autorización expone a reclamos por imagen, placas o personas |
| 34 | ¿Dónde se guardan los **originales** y por cuánto tiempo? | Costos y datos personales | (a) almacenamiento del equipo, enlazado; (b) Supabase; (c) servicio de video pago | (a) en 006.2B; sin borrado automático hasta decidir el plazo (D-SL-LEG-04) | Guardar originales en Supabase sin presupuesto puede generar costos no previstos |
| 35 | ¿La **orden aceptada** sirve como autorización comercial para publicar? (D-OPS-02, D-SL-LEG-02) | Paso previo a publicar | (a) sí, citando la orden; (b) documento aparte | Mantener la autorización aparte; la pantalla sugiere la referencia de la orden | Con (a) sin revisión legal, se publica con un mandato que quizá no alcance |
| 36 | **Dron:** ¿está registrado ante la Aerocivil? ¿Hay seguro? (D-OPS-03, decisión 21) | Uso y mención pública | — | Registrar el material de dron solo como enlace interno; nunca mencionarlo en público | Mencionarlo sin registro es publicidad engañosa y riesgo legal |
| 37 | ¿Qué ve el **propietario**: importes, ofertas, nombres de responsables? ¿Quién vincula su cuenta? | `my_services()` y textos | (a) solo etapa, vigencia y cantidad de consultas; (b) además importes y ofertas | (a) para empezar; ofertas, solo si Mariano lo pide | Mostrar ofertas puede debilitar la negociación; ocultar el estado genera llamadas |

## C. Configurables después

| # | Pregunta | Impacto | Alternativas | Recomendación técnica | Si se asume mal |
|---|---|---|---|---|---|
| 38 | ¿Cuántos días hay entre el cobro y la publicación como objetivo? | «Atrasada» | (a) sin plazo; (b) N días hábiles | (a): el atraso solo usa la fecha límite que escribe una persona | Un plazo inventado marca atrasos falsos y presiona mal |
| 39 | Capacidad por persona y por día (la meta es 2 por día, 10 por semana, 40 por mes) | Avisos de sobrecarga | (a) solo la meta global; (b) por persona | (a), con aviso de superposición de horarios | Un tope automático frena trabajo que sí se puede hacer |
| 40 | Motivos de espera e incidencia | Reportes | Catálogo del §4 de la arquitectura | Ese catálogo, editable con una migración | Motivos que no sirven dejan todo en «otro» |
| 41 | Canales de difusión y texto base de cada uno | Distribución | — | Los siete del flujo | Sin efecto sobre datos: se cambia sin migrar |
| 42 | Horario y días hábiles para la agenda | Avisos | — | Lunes a sábado, sin restricción dura | Solo afecta avisos |

## D. Mejoras futuras

| # | Tema | Por qué se posterga |
|---|---|---|
| 43 | Video alojado en la plataforma (subida directa a Storage o un servicio de video) | Costo de almacenamiento y de transferencia sin evaluar; hoy alcanza con un enlace |
| 44 | Publicación automática en redes o marketplaces | Excluida del alcance; exige APIs y cuentas de terceros |
| 45 | Avisar al propietario por WhatsApp o correo cuando cambia la etapa | Prohibido enviar mensajes sin autorización; D-OPS-01 |
| 46 | Trabajo sin conexión del fotógrafo en terreno | La carga actual ya tolera mala señal; *offline* completo es otro proyecto |
| 47 | Costos operativos por producción (traslados, pauta) | Decisión 23; nada de dinero en las tablas de producción |
