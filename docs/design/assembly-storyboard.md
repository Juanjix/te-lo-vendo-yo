# Storyboard: «El ensamblaje»

**Fuente de verdad:** `src/features/motion-experience/config/storyboard.ts` (escenas) y `config/parts.ts` (coreografía). **Capturas por estado:** `evidence/rfc-002.1/after/1440-desktop/motion-{0,25,50,75,100}.png`, `.../390-mobile/motion-escena-{1..5}.png`, `.../*/motion-reducido.png`. **Video:** `evidence/rfc-002.1/after/video/motion-lab-1440.mp4`.

La línea de tiempo usa unidades abstractas 0–6; ScrollTrigger las reparte en 3 alturas de pantalla (escritorio) o 2 (tableta).

| Escena | Tiempo | Imagen | Texto |
|---|---|---|---|
| 1 · El comienzo | 0–1 | Fondo asfalto, retícula de plano, piezas separadas dibujadas solo en contorno azul punteado; la «cámara» un poco alejada (escala 0,9). Aparecen cotas con nombres (Cabina, Brazo excavador, Pala delantera, Ruedas). | «Toda venta empieza por las piezas.» |
| 2 · La estructura | 1–2,4 | Entra el chasis desde abajo; ruedas giran y encajan; estabilizadores. La cámara se acerca despacio. | «Primero, lo que sostiene todo.» |
| 3 · La potencia | 2,4–4 | Motor, cabina, escape, brazos del cargador, pluma, brazo y balde trasero, en orden coherente (de lo central a los extremos). Las cotas se apagan. | «Después, lo que la hace valiosa.» |
| 4 · El resultado | 4–5,2 | La retícula se desvanece, la pintura amarilla llena el contorno, aparece una luz cálida y el suelo: de plano técnico a presentación de producto. | «Una máquina presentada como se merece.» |
| 5 · La oportunidad | 5,2–6 | La cámara retrocede apenas (0,94) para dar aire. | «¿Tenés una máquina para vender?» + «Quiero vender» / «Ver una ficha de ejemplo». |

Reglas: la máquina es una retroexcavadora **conceptual** (sin marca ni modelo, no es inventario); la animación es reversible y depende solo de la posición; nunca se exige terminarla para navegar o actuar (enlace «Saltar la animación», navegación principal siempre visible, mismas acciones en el resto del sitio).
