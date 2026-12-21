# Portal de propietarios y segundo factor (RFC-005)

## 1. Cuentas de propietarios

| Tema | Decisión |
|---|---|
| Ingreso | Correo y contraseña de 12 caracteres o más, con mayúscula, minúscula y número |
| Confirmación | Obligatoria. El enlace abre una página con un botón, para que los antivirus de correo que visitan enlaces no lo gasten |
| Otro dispositivo | Funciona: el enlace lleva `token_hash` y no depende del navegador donde empezó el registro |
| Recuperación | Mismo mecanismo; responde igual exista o no la cuenta |
| Enumeración | Registro, ingreso y recuperación dan la misma respuesta para correos conocidos y desconocidos |

RFC-003 recomendaba un código por correo. Se eligió contraseña porque cada ingreso con código gasta un correo y el límite de envíos es bajo.

**Configuración delicada:** en la versión probada de Auth, si la confirmación de teléfono está apagada, registrar un correo existente responde «ya registrado». Hay que mantenerla encendida aunque no se usen SMS. `supabase/config.jsonc` y una prueba de integración lo fijan en local; en el proyecto alojado se revisa a mano.

## 2. Aislamiento

- Todas las lecturas usan la sesión de quien ingresó y RLS. `my_listings` devuelve solo lo propio.
- Escribir contenido pasa por funciones que verifican dueño, estado y versión. El propietario no puede cambiar el estado, aprobarse ni publicar.
- Las fotos privadas se sirven por `/cuenta/fotos/[id]`, que valida la sesión en cada pedido. La de otra cuenta da 404.
- Los pedidos que modifican datos rechazan otro origen.
- Topes: 15 publicaciones sin terminar por cuenta y 80 archivos por versión.

## 3. Estados que ve el propietario

| Estado | Qué puede hacer |
|---|---|
| Borrador | Editar, enviar, descartar |
| En revisión | Leer. Una versión enviada no se edita |
| Con correcciones | Ver cada pedido junto al campo o la foto, corregir y reenviar |
| Aprobada | Leer. Falta la autorización comercial para publicar |
| Publicada | Abrir la ficha; los cambios van en una versión nueva y la pública no se toca |

## 4. Segundo factor del equipo

Una sesión es del equipo solo si cumple todo:

1. membresía activa en `staff_members`;
2. nivel `aal2`, emitido por Auth tras un código TOTP;
3. ese código se ingresó en las últimas 12 horas.

Como la regla está en `private.is_staff()`, con la contraseña sola no se lee ni se cambia nada, tampoco por la API.

### Activarlo en una cuenta existente

**Antes de migrar** (lo recomendado, RFC-005.1): `node scripts/ops/enrol-staff-factor.mjs`. Usa la API pública de Auth con la contraseña propia y funciona con la base de RFC-004, así que nadie queda afuera cuando la regla empieza a regir.

Desde la app, con la base ya migrada:

1. Ingresar en `/admin/ingresar` con la contraseña de siempre.
2. La app lleva a `/admin/verificacion`: tocar **Configurar el autenticador** y escanear el código.
3. Escribir los 6 números.
4. En `/admin/seguridad`, agregar un **segundo autenticador** en otro dispositivo.

**Riesgo del segundo camino:** hasta que se activa, quien tenga la contraseña podría registrar su propio factor. Por eso el primero va antes, como indica el [runbook](../operations/rfc-005-deployment-runbook.md).

### Recuperar el acceso

- **Con un segundo autenticador:** ingresar con ese y quitar el perdido. La app no permite quitar el último.
- **Sin ninguno:** quien administra el proyecto verifica la identidad por un canal conocido (no por correo) y quita los factores con la API administrativa oficial (`scripts/ops/remove-staff-factors.mjs`), según el runbook. El borrado por SQL queda como último recurso. Después se activa de nuevo.
- La membresía no se pierde en ningún caso.

Al verificar un código, Auth cierra las demás sesiones de esa cuenta que solo tenían contraseña. Es esperable tener que ingresar otra vez en otro dispositivo.

## 5. Cierre del portal (RFC-005.1)

Hay dos llaves independientes. La variable `TLV_ENABLE_OWNER_PORTAL` muestra u oculta las pantallas. El interruptor `owner_portal` de la base **rechaza las operaciones**, aunque lleguen directo a la API o a Storage.

| Con el interruptor cerrado | Resultado |
|---|---|
| Crear un activo, guardar un borrador, enviar, cambiar datos de contacto | `TLV08` |
| Subir o borrar un archivo propio en Storage | Rechazado por la política |
| Leer lo propio | Sigue permitido: cerrar no le quita a nadie el acceso a sus datos |
| Trabajo del equipo | Sin cambios |

Nace cerrado. Lo cambia solo quien administra la base, con `select private.set_feature('owner_portal', true, 'motivo');`, y queda auditado. Crear una cuenta depende de otra cosa: *Allow new users to sign up*, en Supabase Auth.
