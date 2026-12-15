# Arquitectura de movimiento

**RFC:** RFC-002.1 · Addendum 002 · **Dependencias nuevas:** `gsap` 3.15.1, `@gsap/react` 2.1.2, `lenis` 1.3.30 (versiones exactas).

## 1. Estructura

```text
src/lib/motion/
├── gsap.ts          # único punto de entrada: registra ScrollTrigger y useGSAP una vez, solo en el navegador
├── presets.ts       # curvas, duraciones, suavizado de scrub; easeInOutQuad idéntica a power2.inOut
├── preferences.ts   # condiciones de gsap.matchMedia (escritorio, tableta, móvil, reducido); presupuesto de escenas fijadas
└── scroll.ts        # experimento Lenis (import dinámico) y desplazamiento del encabezado
src/features/motion-experience/
├── config/          # storyboard.ts (escenas), parts.ts (coreografía pura, testeada)
├── scenes/          # BackhoeLoader.tsx (SVG por capas, renderizable en servidor)
├── timelines/       # assembly.ts (construye la línea de tiempo)
└── components/      # AssemblyExperience, StoryboardFrames, LenisExperiment
```

Se adaptó la estructura sugerida sin crear `hooks/` ni `ui/motion/` porque no había contenido para ellos.

## 2. Decisiones

- **Una sola fuente de verdad.** `sceneStateAt(t)` calcula posición, rotación, opacidades y cámara para cualquier tiempo. El servidor la usa para los cuadros estáticos; GSAP anima **un objeto proxy** de 0 a 6 y en cada cuadro escribe ese estado en atributos SVG. Una primera versión animaba cada pieza con `svgOrigin` de GSAP y acumulaba desplazamientos en cada *refresh* (las piezas no volvían a su lugar); el proxy lo elimina por diseño.
- **Atributos, no estilos.** Las transformaciones y opacidades de la máquina son atributos SVG (`transform`, `opacity`), compatibles con la CSP estricta también en el HTML del servidor. Los paneles de texto se animan por CSSOM (`element.style`), que `style-src` no bloquea. Resultado: **0 violaciones de CSP** (prueba E2E), sin cambiar la política.
- **Variantes por dispositivo con `gsap.matchMedia`:** escritorio (escena fijada, 3 pantallas), tableta (fijada, 2 pantallas), móvil (sin fijar: ilustración `sticky` por CSS y un `tweenTo` por escena), reducido (nada: versión estática). La variante se escribe en `data-motion` y el CSS decide la maquetación; React no se vuelve a renderizar.
- **Mejora progresiva:** sin JavaScript o con movimiento reducido se ve la máquina armada y todos los textos en orden, más la sección «cuadro por cuadro».
- **Ciclo de vida:** `useGSAP` con `scope` limita los selectores al componente; `mm.revert()` deshace ScrollTriggers, *pin-spacers* y estilos al desmontar o cambiar de variante. Prueba E2E: navegar a `/vender` y volver deja exactamente un *pin-spacer*. Sin oyentes globales de *scroll* propios (solo los de ScrollTrigger). `ignoreMobileResize` evita recalcular al mostrar/ocultar barras del navegador móvil.
- **Texto accesible:** los paneles cambian solo opacidad (nunca `visibility`), así el lector de pantalla los lee todos; un panel con foco se fuerza visible (`:focus-within`), y solo el panel activo recibe clics.
- **Sin hidratación conflictiva:** el HTML del servidor es el estado final; GSAP cambia atributos después de montar.

## 3. Lenis (experimento aislado)

`/preview/motion-lab?suavizado=lenis`. Se carga con `import()` solo en ese caso, se sincroniza con `gsap.ticker` y `ScrollTrigger.update`, y se destruye al salir. No se activa con movimiento reducido.

**Recomendación: no adoptar Lenis.** Agrega ~10 KB gzip, reemplaza el desplazamiento nativo (inercia, teclado, accesibilidad del sistema), y en la medición con CPU ×4 mostró un cuadro máximo de 50 ms y una tarea larga durante el *scroll* que la versión nativa no tuvo. El suavizado de `scrub` (0,6 s) ya da la sensación de continuidad sin secuestrar el *scroll*.

## 4. Licencias

- **GSAP y @gsap/react:** «Standard No Charge License» de Webflow (no es una licencia de código abierto). Desde 2025 cubre uso comercial y todos los complementos sin costo; prohíbe usar GSAP en herramientas visuales sin código que compitan con Webflow, que no es el caso. Debe revisarse con el abogado junto con las demás licencias antes de producción.
- **Lenis:** MIT. **three / @react-three/fiber** (evaluados, no instalados): MIT.

## 5. Reglas para quien siga

Importar GSAP solo desde `@/lib/motion/gsap`. Toda experiencia nueva declara variantes de `MOTION_QUERIES` y una versión estática. Respetar el presupuesto de [motion-performance-budget](motion-performance-budget.md) y el límite de 2 escenas fijadas en escritorio.

## 6. Actualización RFC-002.2

El patrón se extendió a `src/features/assembly-3d/` con `useCinemaTimeline` (escenario `sticky` por CSS en lugar del *pin* de ScrollTrigger, para CLS 0) y renderizadores intercambiables (WebGL y secuencia). Ver [assembly-3d-architecture](assembly-3d-architecture.md). Lenis sigue disponible solo en el Motion Lab como experimento.
