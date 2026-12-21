import { whatsappInquiryUrl, whatsappNumber } from '@/config/contact'
import type { AssetPreview } from '@/features/assets/types'
import { buttonClasses, ButtonLink } from '@/ui/Button'

/**
 * Contextual inquiry. The visitor always knows how to ask about THIS asset. Opening WhatsApp is not
 * a lead: nothing is recorded here. The persistent inquiry form arrives with RFC-005.
 */
export function InquiryPanel({ asset, catalogHref }: { asset: AssetPreview; catalogHref: string }) {
  const number = whatsappNumber()
  const heading = {
    available: 'Consultar por este activo',
    reserved: 'Está reservado, pero podés consultar',
    sold: 'Este activo ya se vendió',
  }[asset.availability]
  return (
    <section
      id="consultar"
      aria-labelledby="consultar-titulo"
      className="border-ink flex scroll-mt-24 flex-col gap-4 border-2 p-5"
    >
      <h2 id="consultar-titulo" className="text-xl">
        {heading}
      </h2>
      {asset.availability === 'sold' ? (
        <>
          <p className="text-ink-muted text-sm">Mirá qué otras opciones hay publicadas.</p>
          <ButtonLink href={catalogHref} variant="secondary">
            Ver otros activos
          </ButtonLink>
        </>
      ) : (
        <>
          {asset.availability === 'reserved' ? (
            <p className="text-sm">Si la operación no se concreta, vuelve a estar disponible.</p>
          ) : null}
          {number ? (
            <>
              <a
                href={whatsappInquiryUrl(number, asset.title, asset.referenceCode)}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClasses('primary', 'lg')}
              >
                Consultar por WhatsApp
                <span className="sr-only"> (se abre en otra pestaña)</span>
              </a>
              <p className="text-ink-muted text-sm">
                Se abre WhatsApp con el mensaje escrito. Lo podés cambiar, y nos llega recién cuando
                lo enviás.
              </p>
            </>
          ) : (
            <p data-testid="contact-pending">
              Estamos habilitando el canal de consultas. Guardá la referencia para preguntar por
              este activo.
            </p>
          )}
          <p className="border-line border-t pt-4 text-sm">
            Referencia: <strong className="font-mono">{asset.referenceCode}</strong>
          </p>
        </>
      )}
    </section>
  )
}
