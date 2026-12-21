'use client'

import { useState } from 'react'
import { unsettledNotice } from '@/features/commerce/feedback'
import { Button } from '@/ui/Button'

/** Everything of the staff area that the panel itself cannot catch. */
export default function AdminError({ retry }: { retry: () => void }) {
  // What was already confirmed is said here too: the panel that showed it is gone.
  const [last] = useState(unsettledNotice)
  return (
    <div role="alert" className="flex max-w-text flex-col items-start gap-4">
      {last ? (
        <p
          data-testid="last-operation"
          className="border-ink bg-paper-sunken border-l-4 px-4 py-3 text-sm font-semibold"
        >
          {last}
        </p>
      ) : null}
      <h1 className="text-3xl">No pudimos mostrar los datos</h1>
      <p className="text-ink-muted">
        Lo que ya estaba guardado no cambia. Volvé a pedir los datos antes de repetir una operación.
      </p>
      <Button onClick={() => retry()}>Ver los datos actuales</Button>
    </div>
  )
}
