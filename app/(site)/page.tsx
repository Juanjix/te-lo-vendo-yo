import type { Metadata } from 'next'
import { MACHINERY_CATEGORIES } from '@/domain/assets/catalog'
import { AssetCard } from '@/features/assets/AssetCard'
import { exampleMachinery } from '@/features/assets/fixtures'
import { ButtonLink } from '@/ui/Button'
import { Container } from '@/ui/Container'
import { EmptyState } from '@/ui/EmptyState'
import { Picture } from '@/ui/Picture'
import { SectionHeading } from '@/ui/SectionHeading'
import { TextLink } from '@/ui/TextLink'

export const metadata: Metadata = {
  title: { absolute: 'TE LO VENDO YO · Vendemos maquinaria y vehículos de terceros' },
}

/** Content preserved from V5 (6-step process), without unverified claims (D-OPS-03). */
const PROCESS = [
  [
    'Conocemos tu activo',
    'Recopilamos modelo, año, horas o kilometraje, ubicación y documentación.',
  ],
  ['Acordamos por escrito', 'Antes de empezar, dejamos por escrito cómo vamos a trabajar.'],
  [
    'Producimos el material',
    'Vamos hasta el activo y registramos su estado real en fotos y video.',
  ],
  ['Lo publicamos', 'Preparamos la ficha y la llevamos a los canales donde están los compradores.'],
  [
    'Filtramos compradores',
    'Atendemos las consultas, separamos curiosos de interesados y coordinamos visitas.',
  ],
  [
    'Negociamos y acompañamos el cierre',
    'Defendemos el valor de tu activo hasta el final de la operación.',
  ],
] as const

const CHANNELS = [
  ['Sitio web', 'La fuente de verdad: cada ficha completa, con su referencia.'],
  ['Instagram', 'Fotos y videos del activo para compradores que siguen el sector.'],
  ['TikTok', 'Video corto del activo funcionando y del detalle que importa.'],
  ['Facebook Marketplace', 'Donde muchos compradores buscan primero.'],
  ['WhatsApp', 'La conversación directa con cada interesado.'],
] as const

export default function HomePage() {
  return (
    <>
      {/* Hero — Dirección B: documental, cinematográfico */}
      <section data-surface="night" aria-labelledby="hero-title" className="overflow-hidden">
        <Container className="grid items-end gap-10 py-14 lg:grid-cols-[1.05fr_1fr] lg:gap-14 lg:py-24">
          <div className="flex flex-col gap-7">
            <p className="text-signal font-mono text-xs tracking-label uppercase">
              Maquinaria pesada · Equipos de construcción · Carros y camionetas · Colombia
            </p>
            <h1 id="hero-title" className="text-display measure-heading">
              Tu máquina no necesita otro aviso. Necesita quien la venda.
            </h1>
            <p className="text-on-night-muted max-w-text text-lg">
              Somos intermediarios comerciales: producimos el material de tu activo, lo llevamos a
              compradores reales y negociamos por vos. No somos un sitio de clasificados.
            </p>
            <div className="flex flex-wrap gap-3">
              <ButtonLink href="/vender" size="lg">
                Quiero vender
              </ButtonLink>
              <ButtonLink href="#activos" size="lg" variant="on-night">
                Quiero comprar
              </ButtonLink>
            </div>
          </div>
          <figure className="border-line-night border-2">
            <Picture
              src="/prototype-media/hero-frame.svg"
              alt="Marcador de video: aquí iría un plano real de una máquina trabajando"
              width={1600}
              height={900}
              priority
            />
            <figcaption className="text-on-night-muted border-line-night border-t-2 px-4 py-2 font-mono text-xs">
              Marcador provisional · el video real depende del material audiovisual propio
              (D-OPS-04)
            </figcaption>
          </figure>
        </Container>
      </section>

      {/* Qué vendemos — Dirección A */}
      <section aria-labelledby="que-vendemos" className="py-section">
        <Container className="flex flex-col gap-12">
          <SectionHeading
            id="que-vendemos"
            kicker="01 · Qué comercializamos"
            title="Activos de alto valor, de propietarios reales"
            lead="Trabajamos con activos de terceros. Cada uno se presenta con su información técnica y su estado real."
          />
          <div className="grid gap-px bg-ink md:grid-cols-2">
            <div className="bg-paper flex flex-col gap-5 p-6 sm:p-8">
              <p className="text-ink-muted font-mono text-xs tracking-label uppercase">
                División A
              </p>
              <h3 className="text-2xl">Maquinaria pesada y equipos de construcción</h3>
              <ul className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                {MACHINERY_CATEGORIES.map((category) => (
                  <li key={category} className="border-line border-b py-1.5">
                    {category}
                  </li>
                ))}
              </ul>
            </div>
            <div className="bg-paper flex flex-col gap-5 p-6 sm:p-8">
              <p className="text-ink-muted font-mono text-xs tracking-label uppercase">
                División B
              </p>
              <h3 className="text-2xl">Carros y camionetas</h3>
              <ul className="grid gap-y-2 text-sm">
                <li className="border-line border-b py-1.5">Carros particulares</li>
                <li className="border-line border-b py-1.5">
                  Camionetas de trabajo y doble cabina
                </li>
              </ul>
              <p className="text-ink-muted text-sm">
                Mismo método: material propio, compradores filtrados y negociación acompañada.
              </p>
            </div>
          </div>
        </Container>
      </section>

      {/* Cómo trabajamos — tabla técnica */}
      <section
        id="como-trabajamos"
        aria-labelledby="como-trabajamos-title"
        className="bg-paper-sunken py-section"
      >
        <Container className="grid gap-12 lg:grid-cols-[1fr_1.6fr]">
          <div className="flex flex-col gap-6 lg:sticky lg:top-24 lg:self-start">
            <SectionHeading
              id="como-trabajamos-title"
              kicker="02 · Método"
              title="Seis etapas, de la primera llamada al cierre"
              lead="Las condiciones de cada operación se acuerdan por escrito antes de empezar."
            />
            <div>
              <ButtonLink href="/vender" variant="secondary">
                Ver cómo vender con nosotros
              </ButtonLink>
            </div>
          </div>
          <ol className="border-ink border-t-2">
            {PROCESS.map(([title, description], index) => (
              <li
                key={title}
                className="border-line grid grid-cols-[3.5rem_1fr] gap-4 border-b py-6"
              >
                <span className="tabular font-mono text-sm" aria-hidden="true">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <div className="flex flex-col gap-1">
                  <h3 className="text-xl">{title}</h3>
                  <p className="text-ink-muted">{description}</p>
                </div>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      {/* Presentación de un activo + estado vacío honesto */}
      <section id="activos" aria-labelledby="activos-title" className="py-section">
        <Container className="flex flex-col gap-12">
          <SectionHeading
            id="activos-title"
            kicker="03 · Para compradores"
            title="Fichas completas, con el estado real de cada activo"
            lead="Así vas a ver cada máquina o vehículo: datos técnicos, fotos de lo que importa y una persona que responde."
          />
          <div className="grid gap-8 lg:grid-cols-[1fr_1.1fr] lg:items-start">
            <div className="max-w-md">
              <AssetCard asset={exampleMachinery} href="/preview/ficha-activo" />
            </div>
            <div className="flex flex-col gap-6">
              <EmptyState
                title="Todavía no hay activos publicados"
                description={
                  <p>
                    Publicamos solo activos reales con ficha completa. No mostramos inventario de
                    ejemplo como si fuera real: la ficha de la izquierda es una demostración del
                    formato.
                  </p>
                }
                action={
                  <TextLink href="/preview/ficha-activo?tipo=vehiculo">
                    Ver también una ficha de vehículo de ejemplo
                  </TextLink>
                }
              />
            </div>
          </div>
        </Container>
      </section>

      {/* Canales — Dirección B */}
      <section
        id="canales"
        data-surface="night"
        aria-labelledby="canales-title"
        className="py-section"
      >
        <Container className="flex flex-col gap-12">
          <SectionHeading
            id="canales-title"
            tone="night"
            kicker="04 · Distribución"
            title="Tu activo, donde están los compradores"
            lead="Una sola ficha, adaptada a cada canal. El sitio es la referencia; las redes llevan a la gente hasta ella."
          />
          <ul className="border-line-night grid border-t-2 sm:grid-cols-2 lg:grid-cols-5">
            {CHANNELS.map(([name, description], index) => (
              <li
                key={name}
                className="border-line-night flex flex-col gap-3 border-b py-6 sm:pr-5 lg:border-r lg:border-b-0 lg:px-5 lg:first:pl-0 lg:last:border-r-0"
              >
                <span className="text-signal tabular font-mono text-xs">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <h3 className="text-xl">{name}</h3>
                <p className="text-on-night-muted text-sm">{description}</p>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {/* Confianza / fundador — Dirección B, con marcador documentado */}
      <section id="confianza" aria-labelledby="confianza-title" className="py-section">
        <Container className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
          <figure className="border-ink max-w-sm border-2">
            <Picture
              src="/prototype-media/founder-placeholder.svg"
              alt="Espacio reservado para el retrato del fundador"
              width={800}
              height={1000}
            />
            <figcaption className="text-ink-muted border-ink border-t-2 px-4 py-2 font-mono text-xs">
              Retrato pendiente de material autorizado (D-OPS-04)
            </figcaption>
          </figure>
          <div className="flex flex-col gap-8">
            <SectionHeading
              id="confianza-title"
              kicker="05 · Quiénes somos"
              title="Una persona que se involucra en cada venta"
              lead="Desde Medellín, trabajamos para que vender un activo de alto valor no dependa de un aviso y de la suerte."
            />
            <ul className="border-ink grid border-t-2 sm:grid-cols-3">
              {[
                ['Por escrito', 'Las condiciones se acuerdan antes de empezar.'],
                ['Sin inventar', 'No publicamos activos, testimonios ni cifras que no existan.'],
                ['Información verificable', 'Lo que no está verificado se marca como tal.'],
              ].map(([title, text]) => (
                <li
                  key={title}
                  className="border-line flex flex-col gap-2 border-b py-5 sm:border-r sm:border-b-0 sm:px-4 sm:first:pl-0 sm:last:border-r-0"
                >
                  <h3 className="text-lg">{title}</h3>
                  <p className="text-ink-muted text-sm">{text}</p>
                </li>
              ))}
            </ul>
          </div>
        </Container>
      </section>

      {/* CTA propietarios — amarillo con texto tinta (11,5:1) */}
      <section aria-labelledby="cta-vender" className="bg-signal text-on-signal">
        <Container className="flex flex-col items-start justify-between gap-6 py-14 md:flex-row md:items-end">
          <div className="flex flex-col gap-3">
            <p className="font-mono text-xs tracking-label uppercase">Propietarios</p>
            <h2 id="cta-vender" className="text-3xl measure-heading">
              ¿Tenés una máquina o un vehículo para vender?
            </h2>
            <p className="max-w-text">
              Contanos qué es y dónde está. Te explicamos cómo trabajaríamos antes de cualquier
              compromiso.
            </p>
          </div>
          <ButtonLink href="/vender" size="lg" variant="secondary" className="shrink-0">
            Empezar ahora
          </ButtonLink>
        </Container>
      </section>
    </>
  )
}
