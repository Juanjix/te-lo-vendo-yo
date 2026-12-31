import type { Metadata } from 'next'
import { DEMO_PHOTO_CREDITS } from '@/features/demo/photo-credits'
import { Container } from '@/ui/Container'

export const metadata: Metadata = {
  title: 'Créditos de las fotos de ejemplo',
  robots: { index: false, follow: false },
}

export default function CreditsPage() {
  const total = DEMO_PHOTO_CREDITS.reduce((n, c) => n + c.photos.length, 0)
  return (
    <Container width="text" className="py-section flex flex-col gap-6">
      <h1 className="text-3xl">Créditos de las fotos de ejemplo</h1>
      <p>
        Las fichas marcadas «Ficha de ejemplo» muestran cómo se ve una publicación. Sus datos son
        ficticios y las máquinas y vehículos de las fotos no están a la venta. Las {total} fotos son
        de Wikimedia Commons, con licencias que permiten su uso: CC0, CC BY y CC BY-SA. Las
        reescalamos, les quitamos los metadatos y, en algunas, desenfocamos zonas con datos
        identificables; las fotos modificadas siguen bajo la licencia de su original.
      </p>
      {DEMO_PHOTO_CREDITS.map((listing) => (
        <section key={listing.key} id={listing.key} className="flex flex-col gap-2">
          <h2 className="text-xl">{listing.title}</h2>
          <ol className="flex list-decimal flex-col gap-1 pl-5 text-sm">
            {listing.photos.map((photo) => (
              <li key={photo.source}>
                <a href={photo.source} className="underline underline-offset-4" rel="noreferrer">
                  {photo.file}
                </a>
                , de {photo.author}.{' '}
                <a
                  href={photo.licenseUrl}
                  className="underline underline-offset-4"
                  rel="license noreferrer"
                >
                  {photo.license}
                </a>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </Container>
  )
}
