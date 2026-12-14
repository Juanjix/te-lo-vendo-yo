/** Permanent banner on every prototype screen. */
export function PrototypeNotice() {
  return (
    <aside aria-label="Aviso de prototipo" className="bg-signal text-on-signal">
      <p className="px-gutter max-w-page mx-auto py-1.5 text-xs font-semibold">
        Prototipo de diseño: los activos, las fotos y los formularios son de ejemplo y no funcionan
        todavía.
      </p>
    </aside>
  )
}
