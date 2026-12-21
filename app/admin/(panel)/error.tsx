'use client'

import { Button } from '@/ui/Button'

/** Inside the panel: the notice above keeps saying what happened with the last operation. */
export default function PanelError({ retry }: { retry: () => void }) {
  return (
    <div role="alert" className="flex max-w-text flex-col items-start gap-4">
      <h1 className="text-3xl">No pudimos mostrar los datos</h1>
      <p className="text-ink-muted">
        Lo que ya estaba guardado no cambia. Volvé a pedir los datos antes de repetir una operación.
      </p>
      <Button onClick={() => retry()}>Ver los datos actuales</Button>
    </div>
  )
}
