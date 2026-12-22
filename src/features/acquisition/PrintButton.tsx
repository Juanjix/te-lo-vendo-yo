'use client'

import { Button } from '@/ui/Button'

export function PrintButton() {
  return (
    <Button variant="primary" onClick={() => window.print()}>
      Imprimir o guardar como PDF
    </Button>
  )
}
