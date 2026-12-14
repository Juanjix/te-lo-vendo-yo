import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { arePrototypesEnabled } from '@/config/flags'
import { SmartListingWizard } from '@/features/smart-listing/SmartListingWizard'
import { Container } from '@/ui/Container'

export const metadata: Metadata = {
  title: 'Publicación guiada (prototipo)',
  robots: { index: false, follow: false },
}

/**
 * Smart Listing high-fidelity prototype (RFC-002.1, Addendum 001). Not operational: no database,
 * no uploads, no camera, no authentication, no AI. State lives in memory and is lost on reload.
 */
export default function SmartListingPrototypePage() {
  if (!arePrototypesEnabled()) notFound()
  return (
    <Container className="flex flex-col gap-8 py-8 lg:py-12">
      <div className="flex flex-col gap-2">
        <h1 className="text-ink-muted text-base font-semibold">Publicación guiada</h1>
        <p className="border-ink-subtle text-ink-muted border-l-4 pl-3 text-sm">
          Prototipo no operativo: no usa la cámara, no sube fotos y no guarda ni envía datos. Si
          recargás la página, se borra todo.
        </p>
      </div>
      <SmartListingWizard />
    </Container>
  )
}
