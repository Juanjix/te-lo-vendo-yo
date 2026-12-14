import type { Metadata } from 'next'
import { Container } from '@/ui/Container'

export const metadata: Metadata = { title: 'Tratamiento de datos (en revisión)' }

export default function PrivacyPage() {
  return (
    <Container width="text" className="py-section flex flex-col gap-6">
      <p className="text-ink-muted font-mono text-xs tracking-label uppercase">
        Estado del documento
      </p>
      <h1 className="text-3xl">Política de tratamiento de datos: en revisión legal</h1>
      <p>
        La política definitiva se publicará después de la revisión de un abogado colombiano
        (decisiones D-LEG-02 y D-LEG-03). Mientras tanto, este sitio es un prototipo:{' '}
        <strong>no recolecta, guarda ni envía datos personales</strong>.
      </p>
      <p className="text-ink-muted">
        Este texto es provisional y no constituye una política de tratamiento de datos.
      </p>
    </Container>
  )
}
