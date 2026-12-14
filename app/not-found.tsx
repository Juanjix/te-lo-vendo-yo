import { ButtonLink } from '@/ui/Button'
import { Container } from '@/ui/Container'

export default function NotFound() {
  return (
    <main id="contenido" className="py-section">
      <Container width="narrow" className="flex flex-col gap-6">
        <p className="text-ink-muted font-mono text-xs tracking-label uppercase">Error 404</p>
        <h1 className="text-3xl">No encontramos esta página</h1>
        <p className="text-ink-muted text-lg">
          Puede que el enlace haya cambiado o que la página todavía no exista.
        </p>
        <div className="flex flex-wrap gap-3">
          <ButtonLink href="/">Ir al inicio</ButtonLink>
          <ButtonLink href="/vender" variant="secondary">
            Quiero vender
          </ButtonLink>
        </div>
      </Container>
    </main>
  )
}
