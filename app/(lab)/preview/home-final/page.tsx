import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { arePrototypesEnabled } from '@/config/flags'
import { AssetCard } from '@/features/assets/AssetCard'
import { exampleMachinery, exampleVehicle } from '@/features/assets/fixtures'
import { SequenceExperience } from '@/features/assembly-3d/components/SequenceExperience'
import type { SceneCopy } from '@/features/assembly-3d/components/CinemaMarkup'
import { HOME_POSTERS, HOME_SEQUENCES } from '@/features/assembly-3d/config/sequence'
import { RevealImage, RevealText } from '@/features/cinematic-home/RevealText'
import { HeaderToneController } from '@/features/home-final/HeaderToneController'
import { VehicleTurntable } from '@/features/home-final/VehicleTurntable'
import { ButtonLink } from '@/ui/Button'
import { Container } from '@/ui/Container'
import { Picture } from '@/ui/Picture'

export const metadata: Metadata = {
  title: 'Portada candidata (RFC-002.3)',
  robots: { index: false, follow: false },
}

/**
 * The commercial process told by the assembly (RFC-002.3): information → presentation →
 * publication/distribution → buyers and negotiation. No mechanical jargon.
 */
const SCENES: readonly SceneCopy[] = [
  { label: 'Tu activo', title: '¿Lo querés vender? Te lo vendo yo.', text: '' },
  {
    label: 'Información',
    title: 'Primero, lo conocemos a fondo.',
    text: 'Datos, estado, mantenimiento y papeles: todo lo que un comprador va a preguntar, ordenado antes de publicar.',
  },
  {
    label: 'Presentación',
    title: 'Después, lo mostramos tal como es.',
    text: 'Fotos y video profesionales que muestran el estado real. Sin trucos: así nadie se echa atrás en la visita.',
  },
  {
    label: 'Publicación',
    title: 'Lo llevamos a donde están los compradores.',
    text: 'Sitio web, redes y Marketplace, con una ficha completa y su número de referencia.',
  },
  {
    label: 'Venta',
    title: 'Filtramos, acompañamos y negociamos por vos.',
    text: 'Atendemos a los interesados, coordinamos visitas y defendemos el valor hasta el cierre.',
  },
]

const A = '/prototype-media/home'

function Hero({ id }: { id: string }) {
  return (
    <div className="flex flex-col gap-4 md:gap-5">
      <p className="text-signal text-sm font-semibold">Maquinaria pesada, carros y camionetas</p>
      <h1 id={id} className="font-poster cinema-title">
        <span className="block">¿Lo querés vender?</span>
        <span className="bg-signal text-on-signal box-decoration-clone px-[0.1em]">
          Te lo vendo yo.
        </span>
      </h1>
      <div className="flex flex-wrap gap-3">
        <ButtonLink href="/vender" size="lg">
          Quiero vender
        </ButtonLink>
        <ButtonLink href="#comprar" size="lg" variant="on-night">
          Busco comprar
        </ButtonLink>
      </div>
      <p className="text-on-night-muted max-w-[34ch]">
        Intermediación comercial en toda Colombia: lo presentamos como se merece y lo llevamos a los
        compradores correctos.
      </p>
    </div>
  )
}

/** RFC-002.3 homepage candidate. Image sequence only: no three.js on this route. `/` is unchanged. */
export default function HomeFinalPage() {
  if (!arePrototypesEnabled()) notFound()
  return (
    <div data-dark-hero className="bg-studio">
      <HeaderToneController />
      <SequenceExperience
        id="inicio-secuencia"
        short
        sequences={HOME_SEQUENCES}
        scenes={SCENES}
        hero={<Hero id="inicio-titulo" />}
        label="Cómo vendemos un activo, contado con el armado de una retroexcavadora"
        poster={{ ...HOME_POSTERS.desktop, alt: 'Retroexcavadora conceptual en un estudio oscuro' }}
        mobilePoster={{
          ...HOME_POSTERS.mobile,
          alt: 'Retroexcavadora conceptual en un estudio oscuro',
        }}
      />
      <div className="bg-studio">
        <Container className="flex flex-wrap items-center justify-between gap-4 pb-10">
          <p className="text-on-night-muted text-sm">
            La retroexcavadora es un render conceptual: no es un equipo en venta.
          </p>
          <a
            href="#comprar"
            className="text-on-night text-sm font-semibold underline underline-offset-4"
          >
            Saltar a lo que vendemos
          </a>
        </Container>
      </div>

      <div data-header-zone="light" className="bg-paper text-ink">
        <section id="comprar" aria-labelledby="hf-cat" className="py-section scroll-mt-20">
          <Container className="flex flex-col gap-12">
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <RevealText
                id="hf-cat"
                className="font-poster text-display measure-heading"
                lines={['Dos mundos.', 'Un mismo cuidado.']}
              />
              <p className="text-ink-muted max-w-text">
                Vendemos maquinaria pesada y vehículos de terceros, cada uno con su información y su
                estado real.
              </p>
            </div>
            <div className="grid gap-10 md:grid-cols-2">
              <article aria-labelledby="hf-maq" className="flex flex-col gap-4">
                <RevealImage className="bg-studio aspect-[16/10] overflow-hidden">
                  <Picture
                    src={`${A}/final-desktop.webp`}
                    alt="Render conceptual de una retroexcavadora terminada"
                    width={1280}
                    height={720}
                    sizes="(min-width: 768px) 50vw, 100vw"
                    className="h-full w-full object-cover"
                  />
                </RevealImage>
                <h3 id="hf-maq" className="font-poster text-3xl">
                  Maquinaria pesada
                </h3>
                <p className="text-ink-muted">
                  Excavadoras, retroexcavadoras, cargadores, volquetas y más.
                </p>
                <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold">
                  <Link href="/preview/ficha-activo" className="underline underline-offset-4">
                    Ver una ficha de maquinaria
                  </Link>
                  <Link href="/vender" className="underline underline-offset-4">
                    Vender mi máquina
                  </Link>
                </div>
              </article>
              <article aria-labelledby="hf-veh" className="flex flex-col gap-4">
                <VehicleTurntable className="aspect-[16/10]" />
                <h3 id="hf-veh" className="font-poster text-3xl">
                  Carros y camionetas
                </h3>
                <p className="text-ink-muted">
                  Particulares y de trabajo: sedanes, camionetas y pick-ups.
                </p>
                <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold">
                  <Link
                    href="/preview/ficha-activo?tipo=vehiculo"
                    className="underline underline-offset-4"
                  >
                    Ver una ficha de vehículo
                  </Link>
                  <Link href="/vender" className="underline underline-offset-4">
                    Vender mi vehículo
                  </Link>
                </div>
              </article>
            </div>
          </Container>
        </section>

        <section aria-labelledby="hf-modos" className="bg-paper-sunken py-section">
          <Container className="grid gap-12 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <RevealText
                id="hf-modos"
                className="font-poster text-display measure-heading"
                lines={['Vos tenés el producto.', 'Nosotros, al comprador.']}
              />
            </div>
            <div className="flex flex-col gap-10 lg:col-span-7">
              {(
                [
                  [
                    'Lo preparás vos, con ayuda',
                    'Publicación guiada desde el celular: te decimos qué foto sacar y cómo. El equipo revisa todo antes de publicar.',
                    '/preview/publicar',
                    'Empezar publicación guiada',
                    'primary',
                  ],
                  [
                    'Lo hacemos por vos',
                    'Vamos a ver tu activo, registramos su estado real, atendemos a los compradores y negociamos.',
                    '/vender#formulario',
                    'Pedir asesoría',
                    'secondary',
                  ],
                ] as const
              ).map(([title, text, href, cta, variant]) => (
                <div key={title} className="border-ink flex flex-col gap-3 border-l-4 pl-6">
                  <h3 className="text-3xl">{title}</h3>
                  <p className="text-ink-muted max-w-text text-lg">{text}</p>
                  <div>
                    <ButtonLink href={href} variant={variant}>
                      {cta}
                    </ButtonLink>
                  </div>
                </div>
              ))}
            </div>
          </Container>
        </section>

        <section aria-labelledby="hf-ejemplos" className="py-section">
          <Container className="flex flex-col gap-10">
            <div className="flex flex-col gap-3">
              <RevealText
                id="hf-ejemplos"
                className="font-poster text-display measure-heading"
                lines={['Así se ve una ficha.']}
              />
              <p className="text-ink-muted max-w-text">
                Todavía no hay activos publicados: estas dos fichas son ejemplos del formato.
              </p>
            </div>
            <div className="grid gap-10 md:grid-cols-2">
              <AssetCard
                asset={exampleMachinery}
                href="/preview/ficha-activo"
                sizes="(min-width: 768px) 50vw, 100vw"
              />
              <AssetCard
                asset={exampleVehicle}
                href="/preview/ficha-activo?tipo=vehiculo"
                sizes="(min-width: 768px) 50vw, 100vw"
              />
            </div>
          </Container>
        </section>

        <section aria-labelledby="hf-cierre" className="bg-signal text-on-signal">
          <Container className="flex flex-col items-start justify-between gap-6 py-16 md:flex-row md:items-center">
            <h2 id="hf-cierre" className="font-poster text-display measure-heading">
              ¿Lo querés vender?
            </h2>
            <div className="flex flex-wrap gap-3">
              <ButtonLink href="/vender" size="lg" variant="secondary">
                Empezar ahora
              </ButtonLink>
            </div>
          </Container>
        </section>
      </div>
    </div>
  )
}
