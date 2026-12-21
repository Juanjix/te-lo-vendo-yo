# Verificación de RFC-005

21 de diciembre de 2026 · Mac del product owner, Node 22.23.3, Google Chrome. Stack oficial de Supabase **local y aislado**, con datos sintéticos. Nada se ejecutó contra el proyecto alojado.

## 1. Resultados

| Control | Resultado |
|---|---|
| Tipos, ESLint, Prettier, build | ✅ |
| Código de Supabase o claves en el navegador | ✅ ninguno, 44 archivos revisados |
| Unitarias | ✅ 245/245 |
| pgTAP | ✅ 331/331, sobre una base recién creada |
| Integración: API reales | ✅ 49/49 |
| Integración: recuperación de publicaciones | ✅ 9/9 |

### E2E con Supabase real

| Prueba | Escritorio | Móvil |
|---|---|---|
| Propietario → equipo → comprador, maquinaria | ✅ 10/10 | ✅ 10/10 |
| Propietario → equipo → comprador, vehículo | ✅ 10/10 | ✅ 10/10 |
| Seguridad RFC-005 e ingreso del equipo | ✅ 13/13 (ver §3) | ✅ 13/13 |
| Inventario del equipo | ✅ 6/6 | ✅ 6/6 |

Después del último cambio de código (vaciar el campo de notas de una consulta) se repitieron vehículo en móvil, inventario en móvil y seguridad en escritorio. Las demás filas son de la versión inmediatamente anterior.

### E2E sin backend

Portada, navegación, catálogo, ficha, `/vender`, prototipos, CSP, accesibilidad y animaciones: pasan en ambos tamaños. Las capturas de RFC anteriores se omiten porque son opcionales.

## 2. Qué se comprobó

- **Conexión:** corte durante la escritura, reconexión, recarga y dos pestañas a la vez.
- **Segundo factor:** con la contraseña sola, las cinco vistas internas probadas devuelven cero filas y las tres funciones probadas responden `42501`, también por la API directa.
- **Aislamiento:** otra cuenta recibe 404 en publicaciones y fotos ajenas; sin sesión, redirección o 401; otro origen, 403.
- **Consultas:** nadie fuera del equipo las lee; reintentos y repetidas no se duplican; un activo sin publicar no las acepta.
- **Fotos:** sin EXIF ni GPS; la placa no se publica.
- **Accesibilidad:** axe sin problemas graves ni críticos en las pantallas nuevas probadas; sin desborde horizontal a 390, 768 y 1440 px.
- **Recuperación:** borrar el factor de una cuenta, activar otro y volver a entrar.

## 3. Fallos encontrados

| Fallo | Resolución |
|---|---|
| Reemplazar una foto dejaba fallando la siguiente | Corregido |
| Lo escrito antes de que la página estuviera lista podía perderse | Los campos se habilitan recién entonces |
| La vista previa se desbordaba 12 px a 1440 px | Corregido |
| Un detalle sin sesión respondía 200 antes de redirigir | Ahora responde 307 |
| Una nota guardada quedaba escrita y podía repetirse | El campo se vacía |
| pgTAP falló al correr después de las E2E | Espera el seed limpio: correr `pnpm db:reset` antes |
| Dos suites con la misma cuenta del equipo se cerraban la sesión | Comportamiento de Auth; las pruebas reintentan |

**Intermitencia sin causa confirmada:** «una cuenta del equipo sin factor…» falló una vez en escritorio, porque el ingreso no terminó en 5 s mientras corría otra suite. No se repitió en tres corridas aisladas ni en la suite completa. Se amplió esa espera a 15 s. Si vuelve a aparecer, hay que investigarla.

## 4. Evidencia

75 capturas a 390, 768 y 1440 px, con datos sintéticos, en [`evidence/rfc-005/screenshots`](../../evidence/rfc-005/screenshots).

| Pantalla pedida | Archivos |
|---|---|
| Registro | `01-registro` |
| Portal, con datos y vacío | `02-portal`, `02-portal-vacio` |
| Selección de activo | `03-seleccion-*` |
| Datos técnicos y estado | `04-datos-*`, `06-estado-*` |
| Asistente fotográfico | `07-fotos-*` |
| Vista previa | `08-vista-previa-*` |
| Envío exitoso | `09-envio-exitoso` |
| Correcciones solicitadas | `11-correcciones-*` |
| Bandeja de moderación | `10-bandeja-moderacion` |
| Publicación aprobada | `12-publicacion-aprobada-*` |
| Ficha pública | `13-ficha-publica-*` |
| Consulta de comprador | `14-consulta-recibida` |
| Bandeja comercial y detalle | `15-bandeja-comercial`, `16-consulta-detalle` |
| Error: sin conexión | `05-sin-conexion` |

## 5. Sin verificar

- **Firefox y WebKit:** no se corrieron; esos navegadores no están instalados en la versión que usa Playwright y el disco tenía 1,3 GB libres. Los cubre el CI. Ahí ya se conocían dos fallas: WebKit no carga `http://localhost` por la regla de la CSP que fuerza HTTPS, y Firefox falla en dos pruebas del prototipo 3D.
- **Dispositivos reales:** iPhone, Android, cámara y app de autenticación.
- **Proyecto alojado:** migraciones, segundo factor, correo, límites y plantillas.
- **Vercel:** tiempo y memoria al procesar fotos.
- **Umbrales de calidad** con fotos reales.
- **Lector de pantalla:** sin prueba manual.
- **Carga:** no se midió con muchos usuarios a la vez.
