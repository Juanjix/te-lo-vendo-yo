/** Permanent banner until the public launch is approved. */
export function PrototypeNotice() {
  return (
    <aside aria-label="Aviso de prototipo" className="bg-signal text-on-signal">
      <p className="px-gutter max-w-page mx-auto py-1.5 text-xs font-semibold">
        Sitio en preparación: los catálogos muestran solo activos aprobados. Los formularios y las
        fichas de ejemplo todavía no funcionan.
      </p>
    </aside>
  )
}
