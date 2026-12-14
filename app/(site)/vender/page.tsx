import type { Metadata } from 'next'
import { SellerIntakeForm } from '@/features/seller-intake/SellerIntakeForm'
import { Container } from '@/ui/Container'
import { SectionHeading } from '@/ui/SectionHeading'

export const metadata: Metadata = {
  title: 'Vender maquinaria o un vehículo',
  description:
    'Cómo vendemos tu maquinaria pesada o tu vehículo: material propio, compradores filtrados y negociación.',
}

const BENEFITS = [
  [
    'Material que muestra el estado real',
    'Fotos y video de lo que el comprador quiere ver, no solo de lo lindo.',
  ],
  [
    'Menos tiempo con curiosos',
    'Atendemos las consultas y te pasamos interesados con intención real.',
  ],
  [
    'Una negociación acompañada',
    'Defendemos el valor de tu activo y te acompañamos hasta el cierre.',
  ],
] as const

const STEPS = [
  ['Nos contás qué tenés', 'Con este formulario o por WhatsApp. Te toma unos minutos.'],
  [
    'Te llamamos y lo acordamos por escrito',
    'Te explicamos cómo trabajaríamos y cuáles serían las condiciones antes de empezar.',
  ],
  ['Vamos a ver tu activo', 'Registramos su estado real en fotos y video.'],
  ['Publicamos y filtramos', 'Llevamos la ficha a los canales y atendemos a los interesados.'],
  ['Negociamos y cerramos', 'Te acompañamos hasta que la operación se concreta.'],
] as const

export default function SellPage() {
  return (
    <>
      <section data-surface="night" aria-labelledby="vender-title">
        <Container className="grid gap-10 py-14 lg:grid-cols-[1.2fr_1fr] lg:items-end lg:py-20">
          <SectionHeading
            id="vender-title"
            level={1}
            size="display"
            tone="night"
            kicker="Propietarios · maquinaria y vehículos"
            title="Vos tenés el activo. Nosotros nos encargamos de venderlo."
            lead="Intermediación comercial completa: material audiovisual propio, publicación, atención de compradores y negociación."
          />
          <ul className="border-line-night flex flex-col border-t-2">
            {BENEFITS.map(([title, text]) => (
              <li key={title} className="border-line-night flex flex-col gap-1 border-b py-4">
                <h2 className="text-lg">{title}</h2>
                <p className="text-on-night-muted text-sm">{text}</p>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <section aria-labelledby="proceso-title" className="bg-paper-sunken py-section">
        <Container className="flex flex-col gap-10">
          <SectionHeading
            id="proceso-title"
            kicker="Cómo funciona"
            title="El proceso comercial"
            lead="Las condiciones comerciales se informan y se acuerdan por escrito con cada propietario antes de empezar."
          />
          <ol className="grid gap-px bg-ink sm:grid-cols-2 lg:grid-cols-5">
            {STEPS.map(([title, text], index) => (
              <li key={title} className="bg-paper-sunken flex flex-col gap-3 p-5">
                <span className="tabular font-mono text-sm" aria-hidden="true">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <h3 className="text-lg">{title}</h3>
                <p className="text-ink-muted text-sm">{text}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      <section id="formulario" aria-labelledby="formulario-title" className="py-section">
        <Container width="narrow" className="flex flex-col gap-10">
          <div className="flex flex-col gap-4">
            <SectionHeading
              id="formulario-title"
              kicker="Formulario · prototipo no operativo"
              title="Contanos qué querés vender"
              lead="Solo lo básico. El resto lo hablamos con vos. Los campos marcados con * son obligatorios."
            />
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
