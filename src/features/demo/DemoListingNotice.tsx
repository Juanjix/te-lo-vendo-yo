import Link from 'next/link'
import type { DemoListingCredits } from './photo-credits'
import { DEMO_CREDITS_PATH } from './demo-listing'

/**
 * Replaces the contact panel of a demonstration listing: the asset is not for sale, so the page
 * offers no form and no WhatsApp link. It names the authors and licenses of the photos (CC BY and
 * CC BY-SA require it where the photo is shown).
 */
export function DemoListingNotice({ credits }: { credits: DemoListingCredits | undefined }) {
  return (
    <section
      id="consultar"
      aria-labelledby="demo-titulo"
      data-testid="demo-notice"
      className="border-ink flex scroll-mt-24 flex-col gap-4 border-2 p-5"
    >
      <h2 id="demo-titulo" className="text-xl">
        Ficha de ejemplo: no está a la venta
      </h2>
      <p className="text-sm">
        Esta publicación muestra cómo se ve una ficha en TE LO VENDO YO. El precio, la ubicación y
        los datos técnicos son ficticios, y la máquina o el vehículo de las fotos no se vende acá.
      </p>
      {credits ? (
        <div className="border-line flex flex-col gap-2 border-t pt-4 text-sm">
          <p className="font-semibold">Fotos de Wikimedia Commons</p>
          <ul className="flex flex-col gap-1">
            {credits.photos.map((photo, index) => (
              <li key={photo.source}>
                {index + 1}.{' '}
                <a href={photo.source} className="underline underline-offset-4" rel="noreferrer">
                  {photo.author}
                </a>
                ,{' '}
                <a
                  href={photo.licenseUrl}
                  className="underline underline-offset-4"
                  rel="license noreferrer"
                >
                  {photo.license}
                </a>
              </li>
            ))}
          </ul>
          <p className="text-ink-muted">
            Reescaladas y sin metadatos; algunas con zonas desenfocadas.{' '}
            <Link href={DEMO_CREDITS_PATH} className="underline underline-offset-4">
              Todos los créditos
            </Link>
          </p>
        </div>
      ) : null}
    </section>
  )
}
