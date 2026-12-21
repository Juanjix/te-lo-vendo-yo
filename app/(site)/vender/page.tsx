import type { Metadata } from 'next'
import { whatsappNumber } from '@/config/contact'
import { areSellerRequestsOpen, isOwnerPortalOpen } from '@/server/features'
import { ButtonLink } from '@/ui/Button'
import { Container } from '@/ui/Container'
import { Picture } from '@/ui/Picture'
import { adviceUrl } from './advice'

export const metadata: Metadata = {
  title: 'Vender maquinaria o un vehículo',
  description:
    'Dos formas de vender tu maquinaria pesada, tu carro o tu camioneta: publicación guiada desde el celular o un servicio comercial completo.',
}

/** Two modalities (Addendum 001 + RFC-002.1). No prices or fees: D-COM-01/02 remain open. */
const MODALITIES = [
  {
    id: 'guiada',
    title: 'Lo preparás vos, con ayuda',
    lead: 'Publicación guiada desde el celular.',
    points: [
      'Elegís qué vendés y completás los datos con ejemplos a la vista.',
      'Te mostramos qué foto sacar en cada paso y cómo.',
      'Antes de enviar, ves la ficha tal como la verían los compradores.',
      'El equipo la revisa antes de publicarla.',
    ],
    image: '/prototype-media/slots/machinery-overall-34.svg',
    imageAlt: 'Ilustración de referencia: cómo encuadrar una máquina para la primera foto',
  },
  {
    id: 'asesoria',
    title: 'Lo hacemos por vos',
    lead: 'Servicio comercial completo.',
    points: [
      'Una persona del equipo te contacta y acuerdan por escrito cómo trabajar.',
      'Vamos a ver tu activo y registramos su estado real en fotos y video.',
      'Publicamos, atendemos a los interesados y filtramos a los curiosos.',
      'Negociamos con vos hasta el cierre.',
    ],
    image: '/prototype-media/machinery-03-cab.svg',
    imageAlt: 'Ilustración: cabina de una excavadora',
  },
] as const

export default async function SellPage() {
  const [portal, requests] = await Promise.all([isOwnerPortalOpen(), areSellerRequestsOpen()])
  const number = whatsappNumber()
  // Only actions that work today. Without a channel, the page says so instead of showing a form.
  const actions: Record<string, { href?: string; label?: string; note: string }> = {
    guiada: portal
      ? {
          href: '/cuenta/publicaciones/nueva',
          label: 'Empezar publicación guiada',
          note: 'Creás una cuenta, y se guarda a medida que avanzás.',
        }
      : { note: 'Todavía no está abierta. Cuando lo esté, vas a poder empezar desde acá.' },
    asesoria: requests
      ? {
          href: '/vender/asesoria',
          label: 'Pedir asesoría',
          note: 'Dejás tus datos y una persona del equipo te llama.',
        }
      : number
        ? {
            href: adviceUrl(number),
            label: 'Pedir asesoría por WhatsApp',
            note: 'Se abre WhatsApp con el mensaje escrito. Nos llega recién cuando lo enviás.',
          }
        : { note: 'Todavía no recibimos pedidos de asesoría desde el sitio.' },
  }
  return (
    <>
      <section data-surface="night" aria-labelledby="vender-title">
        <Container className="flex flex-col gap-6 py-14 lg:py-20">
          <h1 id="vender-title" className="font-poster text-display max-w-[14ch]">
            Vender nunca fue tan simple.
          </h1>
          <p className="text-on-night-muted max-w-text text-lg">
            Maquinaria pesada, carros y camionetas. Elegí cómo querés empezar: lo preparás vos con
            nuestra guía, o lo hacemos nosotros por vos. Las condiciones de cada operación se
            acuerdan por escrito antes de empezar.
          </p>
        </Container>
      </section>

      <section aria-labelledby="modalidades-title" className="py-section">
        <Container className="flex flex-col gap-10">
          <h2 id="modalidades-title" className="sr-only">
            Dos formas de vender
          </h2>
          <div className="grid gap-6 lg:grid-cols-2">
            {MODALITIES.map((modality) => (
              <article
                key={modality.id}
                id={modality.id}
                aria-labelledby={`${modality.id}-title`}
                data-testid={`modality-${modality.id}`}
                className="bg-paper-raised flex scroll-mt-24 flex-col"
              >
                <div className="bg-paper-sunken aspect-[16/9] overflow-hidden">
                  <Picture
                    src={modality.image}
                    alt={modality.imageAlt}
                    width={800}
                    height={500}
                    sizes="(min-width: 1024px) 50vw, 100vw"
                    className="h-full w-full object-contain"
                  />
                </div>
                <div className="flex flex-1 flex-col gap-5 p-6 sm:p-8">
                  <div className="flex flex-col gap-1">
                    <h3 id={`${modality.id}-title`} className="text-3xl font-black font-condensed">
                      {modality.title}
                    </h3>
                    <p className="text-ink-muted text-lg">{modality.lead}</p>
                  </div>
                  <ul className="flex flex-col gap-3">
                    {modality.points.map((point) => (
                      <li key={point} className="flex gap-3">
                        <span aria-hidden="true" className="bg-signal mt-2 size-2.5 shrink-0" />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-auto flex flex-col items-start gap-2 pt-2">
                    {actions[modality.id]?.href ? (
                      <ButtonLink
                        href={actions[modality.id]!.href!}
                        size="lg"
                        variant={modality.id === 'guiada' ? 'primary' : 'secondary'}
                      >
                        {actions[modality.id]!.label}
                      </ButtonLink>
                    ) : null}
                    <p className="text-ink-muted text-sm">{actions[modality.id]!.note}</p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </Container>
      </section>
    </>
  )
}
