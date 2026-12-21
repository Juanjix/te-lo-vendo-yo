'use client'

import { Button } from '@/ui/Button'
import { Container } from '@/ui/Container'

export default function AccountError({ reset }: { reset: () => void }) {
  return (
    <Container className="flex flex-col items-start gap-4 py-10 lg:py-16">
      <h1 className="text-3xl">No pudimos mostrar esta página</h1>
      <p className="text-ink-muted max-w-text">
        Lo que ya estaba guardado sigue en tu cuenta. Probá de nuevo en un momento.
      </p>
      <Button onClick={reset}>Probar de nuevo</Button>
    </Container>
  )
}
