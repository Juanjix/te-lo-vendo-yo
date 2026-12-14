/** Permanent banner on every prototype screen. */
export function PrototypeNotice() {
  return (
    <div role="note" aria-label="Aviso de prototipo" className="bg-ink text-paper">
      <p className="px-gutter max-w-page mx-auto py-2 font-mono text-xs tracking-label uppercase">
        Prototipo · no operativo · datos de ejemplo
      </p>
    </div>
  )
}
