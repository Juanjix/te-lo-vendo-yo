import type { Metadata } from 'next'
import { isOwnerPortalEnabled } from '@/config/flags'
import { SellerIntakeForm } from '@/features/seller-intake/SellerIntakeForm'
import { ButtonLink } from '@/ui/Button'
import { Container } from '@/ui/Container'
import { Picture } from '@/ui/Picture'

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
    cta: { href: '/preview/publicar', label: 'Empezar publicación guiada' },
    note: 'Prototipo navegable: no guarda datos ni sube fotos.',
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
    cta: { href: '#formulario', label: 'Pedir asesoría' },
    note: 'Te pedimos solo lo básico para contactarte.',
  },
] as const

export default function SellPage() {
  const portal = isOwnerPortalEnabled()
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
                    <ButtonLink
                      href={
                        portal && modality.id === 'guiada'
                          ? '/cuenta/publicaciones/nueva'
                          : modality.cta.href
                      }
                      size="lg"
                      variant={modality.id === 'guiada' ? 'primary' : 'secondary'}
                    >
                      {modality.cta.label}
                    </ButtonLink>
                    <p className="text-ink-muted text-sm">
                      {portal && modality.id === 'guiada'
                        ? 'Creás una cuenta, y se guarda a medida que avanzás.'
                        : modality.note}
                    </p>
                  </div>
                </div>
              </article>
            ))}
          </div>
          <p className="text-ink-muted max-w-text">
            ¿No sabés cuál elegir? Pedí asesoría y lo vemos juntos.
          </p>
        </Container>
      </section>

      <section
        id="formulario"
        aria-labelledby="formulario-title"
        className="bg-paper-sunken py-section scroll-mt-16"
      >
        <Container width="narrow" className="flex flex-col gap-8">
          <div className="flex flex-col gap-3">
            <h2 id="formulario-title" className="text-3xl measure-heading">
              Contanos qué querés vender
            </h2>
            <p className="text-ink-muted text-lg">
              Solo lo básico: una persona del equipo te contacta para el resto. Los campos marcados
              con * son obligatorios.
            </p>
            <p className="border-signal-ink text-signal-ink border-l-4 pl-3 text-sm font-semibold">
              Este formulario es una demostración: no guarda ni envía ningún dato y no abre
              WhatsApp.
            </p>
          </div>
          <SellerIntakeForm />
        </Container>
      </section>
    </>
  )
}
