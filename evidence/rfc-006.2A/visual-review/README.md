# Revisión visual: refinamientos del Hito 1 y Hito 2

RFC-006.2A, para la revisión de Juanjo. Todas las capturas son de una base local descartable cargada desde cero con el dataset de demostración: activos, personas y empresas son ficticios. Las fotos son de Wikimedia Commons (créditos en [../demo-dataset/media-sources.md](../demo-dataset/media-sources.md)).

Cada comparación tiene «Antes» a la izquierda y «Después» a la derecha.

**Defecto de captura:** en algunas capturas de página completa aparece el enlace amarillo «Saltar al contenido». No es un error de la página. El enlace está fuera de la pantalla hasta que se lo enfoca con el teclado, y sin foco se comprobó en un navegador. Aparece porque la captura de página completa reposiciona los elementos fijos.

- **Hito 1:** las comparaciones del hito ya aprobado de forma provisional están en [../visual-hito-1/](../visual-hito-1/).
- **Skills:** Frontend Design e Impeccable no estuvieron disponibles en este proyecto. Frontend Design está instalado solo para otro proyecto y no se activó. Se aplicaron las reglas de diseño del repositorio y sus tokens.

## 1. Refinamientos aprobados

### A. Tratamiento fotográfico

| Archivo | Qué muestra |
| --- | --- |
| `refinamientos/foto-m10-1.webp` | Desenfoque de borde suave en lugar del rectángulo |
| `refinamientos/foto-v09-1.webp` | Lo mismo, con personas al fondo |
| `refinamientos/foto-v03-1.webp` | Recorte natural: las personas del borde quedan fuera del encuadre |
| `refinamientos/foto-m08-2.webp` | Corrección de privacidad: el logo y el nombre de la empresa dueña se veían |

- **Cómo:** el desenfoque cubre la zona completa, con la misma fuerza que antes, y se desvanece en un margen **por fuera** de ella. Nada que estuviera oculto se vuelve legible.
- **Recortes:** donde la zona tocaba el borde y el recorte no cortaba el activo, se recortó (m07-3, v03-1, v05-3, v09-3, m09-4). En los demás casos el recorte cortaba el vehículo o la máquina, y quedó el desenfoque.
- **Segunda revisión, foto por foto y a mayor tamaño:**
  - el nombre y el logo de la empresa dueña en el cargador Volvo (m08, tres fotos) y en la miniexcavadora (m09-1, m09-4);
  - personas pequeñas sin desenfocar en cinco fotos de centro comercial;
  - la placa de un carro al fondo (v10-4).

  Todo eso quedó corregido.
- **Total:** siguen siendo 83 fotos; 39 llevan desenfoque y 6 recorte. Se rehicieron solo las afectadas: las demás son idénticas byte a byte. Ninguna conserva metadatos.

### B. Inventario de la portada

| Archivo | Qué muestra |
| --- | --- |
| `refinamientos/portada-catalogo-1440.webp` | Antes: los 6 más recientes, todos vehículos. Después: 3 máquinas y 3 vehículos |
| `refinamientos/portada-catalogo-390.webp` | Lo mismo en el teléfono |

- **Criterio:** los 3 activos **disponibles** más recientes de cada tipo. Los reservados siguen en los catálogos, no en la portada.
- **Título:** como el orden ya no es estrictamente cronológico, la sección pasó de «Lo último publicado» a «Explorá nuestro catálogo».
- **Enlaces:** cada grupo tiene su encabezado y el enlace a su catálogo.
- **Con menos de tres:** se muestra lo que hay. Si un tipo no tiene ninguno, queda su encabezado con «Todavía no hay … disponible» y el enlace. Si no hay ninguno de los dos, se muestra el estado vacío de siempre.

### C. Información de las tarjetas

| Archivo | Qué muestra |
| --- | --- |
| `refinamientos/tarjetas-maquinaria-360.webp`, `-430`, `-768` | Tarjetas a 360, 430 y 768 px |
| `refinamientos/tarjetas-vehiculos-1440.webp` | A 1440 px |

- **Composición:** año y horas o kilómetros, lado a lado. La ubicación va en una línea propia, con el departamento («Jamundí, Valle del Cauca»).
- **Sin guiones de corte:** se quitó el corte con guiones. Los nombres solo pasan de línea entre palabras.
- **Comprobación automática** a 360, 390, 430, 768 y 1440 px, en la portada y los dos catálogos:
  - 0 palabras partidas;
  - 0 valores desbordados;
  - 0 desborde horizontal de la página;
  - axe sin problemas serios a 390 y 1440;
  - todas las ubicaciones del dataset entran en una línea.

## 2. Hito 2: espacio de trabajo del equipo

Auditoría previa: se capturaron 12 pantallas a 1440 y 390 px con el dataset completo. Ninguna tenía desborde ni problemas serios de accesibilidad. Los problemas eran de jerarquía y de información faltante:

| Pantalla | Hallazgo | Cambio |
| --- | --- | --- |
| Navegación | 13 enlaces en una fila; avisos, cuenta y cierre de sesión sueltos en una segunda línea | Grupos por área: Compradores, Propietarios, Inventario y Resultados. La cuenta va en su propia fila, arriba. En el teléfono siguen visibles los 4 de uso diario, y «Más» abre los demás con los mismos grupos |
| Panel | No mostraba el ingreso por servicios, las propuestas abiertas ni el estado de los propietarios. El importe vendido aparecía junto a las comisiones | Cuatro bloques: «Para hacer hoy» (lo urgente primero, marcado con texto y no solo con color), «Estado actual» por área, «Resultados del período» y «Actividad reciente» |
| Inventario | Sin foto, ubicación, precio ni propietario. «Aprobada v1» repetido en todas las filas | Columnas de foto, ubicación, precio y propietario. El estado de publicación y la disponibilidad van juntos. La versión solo se destaca si necesita al equipo. Atajos por tipo (Todo, Maquinaria, Carros y camionetas) que conservan los demás filtros. En el teléfono, la foto va al lado de los datos |
| Captación, oportunidades, propuestas, servicios, agenda | Claras y consistentes entre sí | Solo la navegación nueva. Sin cambios de comportamiento |

| Archivo | Qué muestra |
| --- | --- |
| `hito-2/navegacion-1440.webp` | La barra antes y después |
| `hito-2/01-panel-1440.webp`, `-390` | Panel antes y después |
| `hito-2/02-inventario-1440.webp`, `-390` | Inventario antes y después |
| `hito-2/03-activo-1440.webp`, `04-captacion`, `06-oportunidades`, `09-servicios`, `11-reportes` | Las demás pantallas con la navegación nueva |

**De dónde sale cada número del panel:** todo lo calcula la base. No hay indicadores nuevos.

- **«Para hacer hoy»:** de `commercial_today` y las colas de revisión.
- **Inventario:** de `staff_inventory`.
- **Propietarios, propuestas y servicios:** de `acquisition_report`.
- **Oportunidades y comisiones:** de `commercial_report`.

**Ingresos, separados en tres:**

- **Ingresos por servicios:** cobrado y contratado en el período, y saldo por cobrar a hoy. Es el ingreso propio.
- **Comisiones:** cobradas, acordadas y por cobrar. Solo de ventas atribuidas al equipo.
- **Importe vendido:** en «Actividad comercial», con su aclaración de siempre: «Valor de las máquinas, no ingresos propios».

**El propietario en el inventario:** es el cliente de la orden de servicio de esa máquina (`service_item_board`).

- Si el activo es de un propietario con cuenta, lo dice.
- Si no tiene orden, dice «Sin orden de servicio». Es el caso de los vehículos, porque el servicio es solo de maquinaria.

**Lo que se conserva:**

- las acciones, los permisos y las consultas existentes, sin cambios de esquema;
- los `data-testid` que usan las pruebas E2E: `pending-work`, `summary`, `open-pipeline`, `business`, `inventory-table`, `inventory-cards` e `inventory-count`;
- los textos que esas pruebas buscan.

**Comprobaciones:** 12 pantallas × 2 anchos después del cambio, con 0 desborde horizontal y 0 problemas serios de axe.

## 3. Decisiones para Juanjo

1. **Navegación:** confirmar los nombres de los grupos. «Asesorías» quedó en Propietarios porque son pedidos de dueños que quieren vender.
2. **Panel:** confirmar el orden de los bloques. Hoy: tareas, estado, período y actividad.
3. **Inventario:** confirmar que «Propietario» muestre el cliente del servicio. Para los vehículos no hay un dato equivalente sin cambiar el esquema.
4. **Próximo hito:** captación y oportunidades no se rediseñaron. Si se quiere, el Hito 3 puede unificar su encabezado de filtros con el del inventario.
