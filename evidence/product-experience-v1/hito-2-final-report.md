# Informe final: Product Experience V1, hito 2 (calidad de producto y revisión interactiva)

31/12/2026. Rama `rfc-006.1-owner-acquisition` @ `a49c7cb`. PR #2 a `main`, en borrador y sin fusionar. No se empezó ningún RFC funcional nuevo.

Cada punto lleva uno de tres estados:

- **Implementado**: está en la rama, con sus pruebas.
- **Desplegado**: está en un entorno en internet. Solo existe la preview de Staging; producción no se tocó.
- **Pendiente de validación**: falta tu revisión, una corrida aprobada o una decisión.

## Resumen

| Punto del hito | Implementado | Desplegado | Pendiente de validación |
| --- | --- | --- | --- |
| Catálogo de 10 vehículos y 10 máquinas con fotos reales | Sí | Preview de Staging | 7 vehículos tienen 2 fotos (el estándar pide 3 a 5) |
| Estándar de fotos (2560 de origen, 2400 público) | Sí | Preview de Staging | — |
| Datos técnicos opcionales | Sí | Preview de Staging | — |
| Refinamiento de catálogo, ficha y galería | Parcial | Preview de Staging | Tu revisión |
| Hero y camioneta a 2560 y 1080 px | Sí | Preview de Staging | Tu revisión visual |
| Admin sobre la misma base del catálogo | Sí | Preview de Staging | — |
| E2E completas por CI | Corrida hecha | — | 3 fallos que ya existían en `main`; las E2E con base real no corren en CI |
| Staging | Creado y cargado | Sí | — |
| Revisión interactiva | Sí | Local y preview | Tu revisión |
| Capturas en 5 anchos | Sí (55) | — | — |

## 1. Catálogo y fotos

- **Dataset:** 20 publicaciones de demostración (10 vehículos y 10 máquinas). Todas llevan el prefijo «Demo ·», cuentas `@tlv.test` y precios ficticios.
- **Cambios en el dataset:**
  - Se reemplazaron 8 vehículos y la máquina m02 por unidades con volante a la izquierda.
  - v07 pasó a caja manual, y m09 es una Kubota KX080-3α.
  - Se descartó una Tucson porque las fotos de frente y de atrás eran de unidades distintas.
- **Fotos:** 62, todas de Wikimedia Commons con licencia libre (CC0, CC BY o CC BY-SA). Ninguna está en Git ni se enlaza a su origen. Los créditos están en `evidence/rfc-006.2A/demo-dataset/media-sources.md`.
- **Estándar de fotos:**
  - Son horizontales y se descargan a 2560 px, o al tamaño original si es menor.
  - La app quita los metadatos y publica 480, 960 y 1600 px, más una variante de 2400 cuando el original supera los 1600.
  - Las placas y los datos personales se difuminan según las regiones del manifiesto.
- **Desviación:** 7 vehículos tienen solo 2 fotos (frente y atrás). No hay más vistas libres de la misma unidad, y prefiero 2 fotos reales a mezclar unidades. Por eso `verify-showcase` da **20 de 22**, en local y en Staging.
- **Nota sobre v09 (Mazda 3 2020):** las fotos son de una unidad nueva en un concesionario, con el plástico de los asientos todavía puesto. Se presenta como usada, como el resto del dataset.

## 2. Datos técnicos

- **Implementado:** la migración `20261229100000_technical_specs` agrega campos opcionales.
  - Vehículos: tracción, cilindrada y color.
  - Maquinaria: modelo de motor y potencia neta.
- **Formularios:** el equipo y el propietario los editan en sus formularios, y el equipo puede pedir correcciones.
- **Ficha:** se ven solo si tienen valor; los vacíos no se muestran.
- **Pruebas:** pgTAP positivas y negativas en `23_technical_specs`, y pruebas unitarias.
- **Datos:** no se inventaron valores. Se cargaron solo los que respaldan el modelo y las fotos.

## 3. Catálogo, ficha y galería

- **Ficha:** muestra los datos técnicos. La galería ampliada usa la variante de 2400 px con `srcset`.
- **Corrección:** en pantallas grandes, la foto ampliada se salía por debajo de la pantalla. Ahora entra entera, sin deformarse (`a49c7cb`).
- **Fuera de este hito:** no hubo un rediseño más amplio del catálogo. Lo dejo para tu revisión con las capturas.

## 4. Hero y camioneta

- **Renders nuevos:**
  - Hero de escritorio: 2560 × 1440.
  - Hero móvil: 1080 × 1350.
  - Camioneta: 2560 × 1440 y 1080 × 675.
- **Variante de 1280:** es el render de 2560 reducido, no un render aparte.
- **Sin cambios:** no hay ampliaciones (*upscaling*), y se conservan la carga por tamaño y `prefers-reduced-motion`.
- **Quién recibe qué:** `pickVariant` da la variante de 2560 solo a pantallas que estirarían la de 1280 y que no tienen poca memoria. La camioneta elige por el ancho de su recuadro, así que en escritorio sigue en 1280.
- **Medición antes y después:** build local, una corrida por caso. La tabla completa está en `docs/design/rendering-pipeline-guide.md` §3 bis, y los datos en `perf/`.
  - CLS 0 en todos los casos, y desplazamiento a 16,7 ms (p95).
  - El LCP mejora o se mantiene, salvo en móvil con 4G lenta: de 824 a 1004 ms, por el póster de 1080 px.
  - Peso de los cuadros en una visita completa: en 1440 px baja de 979 a 941 KB; en 1920 px sube de 979 a 1940 KB; en móvil sube de 378 a 631 KB.
- **Instalación:** `scripts/install-home-renders.mjs`.

## 5. Admin

El admin lee la misma base que el catálogo (`staff_inventory`). En local y en Staging lista los 23 activos: los 20 publicados y 3 vendidos que no se publican. Comprobado con capturas y con la cuenta de equipo de Staging.

## 6. Pruebas

| Prueba | Resultado |
| --- | --- |
| Unitarias | 400 de 400 |
| Typecheck, lint, formato y build | Correctos |
| pgTAP (pila local `tlv-e2e`) | 864 pruebas en 25 archivos, todas correctas |
| CI del PR #2 (run 52975031847): calidad | ✅ |
| CI: Chromium y Chromium móvil | ✅ |
| CI: WebKit | ✅ 106 aprobadas, 1 aprobada al reintentar (catálogo vacío) |
| CI: Firefox | ❌ 2: ensamblaje 3D en tiempo real (sin WebGL en CI). **Ya fallaban en `main`** |
| CI: WebKit móvil | ❌ 1: barra de contacto con el teclado abierto. **Ya fallaba en `main`** |

- **Lo que rompí y corregí:** dos pruebas de la portada en WebKit. Simulan cuadros que no llegan y no bloqueaban la carpeta nueva de 2560 px. Ahora la bloquean también (`7b04f57`), sin tocar ninguna aserción.
- **Alcance de CI:** CI corre Playwright contra el *stub* de Auth. Las E2E que necesitan la base real no corren ahí; la última corrida con base es la del hito 1 (`verification.md`). **No hay todavía una corrida integral aprobada:** faltan esas E2E y los 3 fallos que ya existían.
- **Sin trampas:** no se deshabilitó ni se debilitó ninguna prueba.

## 7. Staging

Lo autorizaste paso a paso. Detalle en `docs/operations/infrastructure-audit.md` §7.

- **Proyecto:** `te-lo-vendo-yo-staging` (`mvvxgvqwxlpuksrvbhnu`, `us-east-2`).
- **Esquema:** 28 de 28 migraciones. RLS en todas las tablas, y todas las funciones `SECURITY DEFINER` con `search_path` fijo.
- **Cuenta de equipo:** sintética, con segundo factor, comprobada contra la API real. Hay rechazos sin el segundo factor y sin sesión.
- **Interruptores:** encendidos solo en Staging.
- **Demo cargada:** 329 operaciones, `verify-showcase` 20 de 22.
- **Preview de Vercel:** usa Staging con dos variables limitadas a Preview de esta rama. Tiene la protección de Vercel.
- **R-1 descartado:** Preview no tenía variables y las previews nunca usaron producción.

## 8. Producción

**No se tocó:** ni la base, ni las migraciones, ni las variables, ni el despliegue. El análisis de por qué la demo no va a producción está en `demo-sync-production-report.md`:

- `AGENTS.md` lo prohíbe.
- Faltan 17 migraciones.
- Hay 43 fotos con licencia CC BY o CC BY-SA sin crédito visible en la interfaz.
- Los historiales de ventas y cobros solo crecen, así que no se pueden limpiar.

## 9. Revisión interactiva

| Dónde | Qué | Base |
| --- | --- | --- |
| http://localhost:3510 | App local de demostración, con todas las funciones | Supabase local `tlv-demo` |
| http://localhost:3520 | Copia local apuntada a Staging | Staging |
| https://te-lo-vendo-ouz0r86do-juan-jose-peraltas-projects.vercel.app | Preview, solo para quien tenga acceso al equipo de Vercel | Staging |

- **Admin de Staging:** se entra con `staff@tlv.test`. La contraseña y el secreto TOTP están en `~/.config/tlv/staging-staff.env`, solo legibles por vos.
- **Recursos que siguen activos:** la pila Docker `tlv-demo` y las apps en :3510 y :3520.

## 10. Capturas

55 capturas en `captures-hito2/`: 11 pantallas en 390, 768, 1024, 1440 y 1920 px.

- **Pantallas:** portada y recorrido, los dos catálogos, ficha de máquina y de vehículo, datos técnicos, galería ampliada, publicación guiada, y panel e inventario del admin.
- **Cómo se generan:** las regenera `scripts/demo/showcase/capture-screens.mjs`, que solo lee.
- **Sobre el «antes»:** no hay capturas de todas las pantallas. Para el hero, la comparación está en las mediciones de `perf/`.

## 11. Pendiente

1. Tu revisión visual: hero, catálogo y fichas, en la preview o en local.
2. Decidir qué hacer con los 7 vehículos de 2 fotos: aceptar la desviación, buscar otras unidades o pagar fotos.
3. Corregir los 3 fallos de E2E que ya existían, como trabajo aparte, y correr las E2E con base real para una corrida integral aprobada.
4. Antes de cualquier publicación pública de la demo, mostrar los créditos de las fotos.
5. **Disco:** queda poco espacio libre (entre 1,6 y 4,6 GB durante el día). Docker tiene unos 12 GB recuperables entre imágenes y caché; limpiarlo requiere tu autorización.
