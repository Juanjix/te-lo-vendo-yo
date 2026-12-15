import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { arePrototypesEnabled } from '@/config/flags'
import { AssetCard } from '@/features/assets/AssetCard'
import { exampleMachinery, exampleVehicle } from '@/features/assets/fixtures'
import { Assembly3DExperience } from '@/features/assembly-3d/components/Assembly3DExperience'
import { SequenceExperience } from '@/features/assembly-3d/components/SequenceExperience'
import { POSTERS } from '@/features/assembly-3d/config/sequence'
import { ParallaxFrame, RevealText } from '@/features/cinematic-home/RevealText'
import { ButtonLink } from '@/ui/Button'
import { Container } from '@/ui/Container'
import { Picture } from '@/ui/Picture'

export const metadata: Metadata = {
  title: 'Portada cinematográfica (experimento)',
  robots: { index: false, follow: false },
}

const A = '/prototype-media/assembly'

function Hero({ id }: { id: string }) {
  return (
    <div className="flex flex-col gap-5">
      <p className="text-signal text-sm font-semibold">Intermediación comercial en Colombia</p>
      <h1 id={id} className="font-poster cinema-title">
        <span className="block">¿Lo querés vender?</span>
        <span className="bg-signal text-on-signal box-decoration-clone px-[0.1em]">
          Te lo vendo yo.
        </span>
      </h1>
      <p className="text-on-night-muted max-w-[32ch] text-lg">
        Maquinaria pesada, carros y camionetas: lo presentamos como se merece y lo llevamos a los
        compradores correctos.
      </p>
      <div className="flex flex-wrap gap-3">
        <ButtonLink href="/vender" size="lg">
          Quiero vender
        </ButtonLink>
        <ButtonLink href="#comprar" size="lg" variant="on-night">
          Busco comprar
        </ButtonLink>
      </div>
      <p className="text-on-night-muted text-sm">Bajá para ver cómo armamos una venta.</p>
    </div>
  )
}

const STEPS = [
  ['Nos contás qué tenés', 'Con la publicación guiada o por WhatsApp.'],
  ['Acordamos por escrito', 'Cómo vamos a trabajar, antes de empezar.'],
  ['Lo presentamos bien', 'Fotos y video que muestran el estado real.'],
  ['Lo llevamos a los compradores', 'Sitio, redes y Marketplace.'],
  ['Negociamos y cerramos', 'Te acompañamos hasta el final.'],
] as const

/**
 * RFC-002.2 Phase E: experimental cinematic homepage. The production homepage (/) is untouched.
 * Desktop/tablet: real-time 3D (lazy). Mobile: offline-rendered image sequence. Both fall back to a
 * poster in the same box.
 */
export default function CinematicHomePage() {
  if (!arePrototypesEnabled()) notFound()
  return (
    <div className="cinema-intro">
      <div className="hidden md:block">
        <Assembly3DExperience
          id="cine-3d"
          scope="(min-width: 768px)"
          transparent
          backdrop="VENDO"
          hero={<Hero id="cine-hero-desktop" />}
          poster={{
            src: `${A}/poster-home-desktop.webp`,
            width: 1600,
            height: 900,
            alt: 'Retroexcavadora conceptual en un estudio oscuro',
          }}
        />
      </div>
      <div className="md:hidden">
        <SequenceExperience
          id="cine-secuencia"
          scope="(max-width: 767.98px)"
          hero={<Hero id="cine-hero-mobile" />}
          poster={{
            ...POSTERS.mobile,
            alt: 'Retroexcavadora conceptual renderizada en un estudio oscuro',
          }}
          mobilePoster={{
            ...POSTERS.mobile,
            alt: 'Retroexcavadora conceptual renderizada en un estudio oscuro',
          }}
        />
      </div>

      <section
        id="comprar"
        data-surface="night"
        aria-labelledby="cine-cat"
        className="py-section scroll-mt-20"
      >
        <Container className="flex flex-col gap-12">
          <RevealText
            id="cine-cat"
            className="font-poster text-display measure-heading"
            lines={['Dos mundos.', 'Un mismo cuidado.']}
          />
          <div className="grid gap-10 md:grid-cols-12">
            <Link href="/preview/ficha-activo" className="group flex flex-col gap-4 md:col-span-7">
              <ParallaxFrame className="bg-night-raised aspect-[16/10]">
                <Picture
                  src={`${A}/final-desktop.webp`}
                  alt="Render de la retroexcavadora conceptual terminada"
                  width={1280}
                  height={720}
                  sizes="(min-width: 768px) 58vw, 100vw"
                  className="h-[112%] w-full object-cover"
                />
              </ParallaxFrame>
              <span className="flex items-baseline justify-between gap-4">
                <span className="font-poster text-3xl">Maquinaria pesada</span>
                <span className="text-sm font-semibold underline underline-offset-4">
                  Ver ficha de ejemplo
                </span>
              </span>
              <span className="text-on-night-muted">
                Excavadoras, retroexcavadoras, cargadores, volquetas y más.
              </span>
            </Link>
            <Link
              href="/preview/ficha-activo?tipo=vehiculo"
              className="group flex flex-col gap-4 md:col-span-5 md:pt-24"
            >
              <ParallaxFrame className="bg-night-raised aspect-[4/5]">
                <Picture
                  src="/prototype-media/vehicle-portrait.svg"
                  alt="Ilustración provisional de una camioneta"
                  width={760}
                  height={720}
                  sizes="(min-width: 768px) 42vw, 100vw"
                  className="h-[112%] w-full object-cover"
                />
              </ParallaxFrame>
              <span className="flex items-baseline justify-between gap-4">
                <span className="font-poster text-3xl">Carros y camionetas</span>
                <span className="text-sm font-semibold underline underline-offset-4">
                  Ver ficha de ejemplo
                </span>
              </span>
              <span className="text-on-night-muted">
                Particulares y de trabajo. Ilustración provisional: no hay render 3D de vehículos
                todavía.
              </span>
            </Link>
          </div>
        </Container>
      </section>

      <section
        data-surface="night"
        aria-labelledby="cine-prop"
        className="border-line-night border-t py-section"
      >
        <Container className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <RevealText
              id="cine-prop"
              className="font-poster text-display measure-heading"
              lines={['Vos tenés el producto.', 'Nosotros, al comprador.']}
            />
          </div>
          <div className="flex flex-col gap-10 lg:col-span-7">
            {[
              [
                'Lo preparás vos, con ayuda',
                'Publicación guiada desde el celular: te decimos qué foto sacar y cómo. El equipo revisa todo antes de publicar.',
                '/preview/publicar',
                'Empezar publicación guiada',
              ],
              [
                'Lo hacemos por vos',
                'Vamos a ver tu activo, registramos su estado real, atendemos a los compradores y negociamos.',
                '/vender#formulario',
                'Pedir asesoría',
              ],
            ].map(([title, text, href, cta]) => (
              <div key={title} className="border-signal flex flex-col gap-3 border-l-4 pl-6">
                <h3 className="text-3xl">{title}</h3>
                <p className="text-on-night-muted max-w-text text-lg">{text}</p>
                <div>
                  <ButtonLink href={href!} variant="on-night">
                    {cta}
                  </ButtonLink>
                </div>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <section
        data-surface="night"
        aria-labelledby="cine-proceso"
        className="border-line-night border-t py-section"
      >
        <Container className="flex flex-col gap-12">
          <RevealText
            id="cine-proceso"
            className="font-poster text-display measure-heading"
            lines={['Cómo trabajamos']}
          />
          <ol className="grid gap-8 sm:grid-cols-2 lg:grid-cols-5">
            {STEPS.map(([title, text], i) => (
              <li key={title} className="border-signal flex flex-col gap-2 border-t-2 pt-4">
                <span className="text-signal tabular font-poster text-4xl" aria-hidden="true">
                  {i + 1}
                </span>
                <h3 className="text-xl">{title}</h3>
                <p className="text-on-night-muted text-sm">{text}</p>
              </li>
            ))}
          </ol>
          <p className="text-on-night-muted max-w-text">
            Las condiciones de cada operación se acuerdan por escrito antes de empezar.
          </p>
        </Container>
      </section>

      <section
        data-surface="night"
        aria-labelledby="cine-ejemplos"
        className="border-line-night border-t py-section"
      >
        <Container className="flex flex-col gap-10">
          <RevealText
            id="cine-ejemplos"
            className="font-poster text-display measure-heading"
            lines={['Así se ve una ficha.']}
          />
          <div className="bg-paper text-ink grid gap-10 p-6 md:grid-cols-2 md:p-10">
            <AssetCard
              asset={exampleMachinery}
              href="/preview/ficha-activo"
              sizes="(min-width: 768px) 45vw, 100vw"
            />
            <AssetCard
              asset={exampleVehicle}
              href="/preview/ficha-activo?tipo=vehiculo"
              sizes="(min-width: 768px) 45vw, 100vw"
            />
          </div>
        </Container>
      </section>

      <section aria-labelledby="cine-cierre" className="bg-signal text-on-signal">
        <Container className="flex flex-col items-start justify-between gap-6 py-16 md:flex-row md:items-center">
          <h2 id="cine-cierre" className="font-poster text-display measure-heading">
            ¿Lo querés vender?
          </h2>
          <ButtonLink href="/vender" size="lg" variant="secondary">
            Empezar ahora
          </ButtonLink>
        </Container>
      </section>
    </div>
  )
}
