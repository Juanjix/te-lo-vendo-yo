import { Container } from '@/ui/Container'

export default function Loading() {
  return (
    <Container className="py-10 lg:py-16">
      <p role="status" className="text-ink-muted text-lg">
        Buscando tus publicaciones…
      </p>
    </Container>
  )
}
