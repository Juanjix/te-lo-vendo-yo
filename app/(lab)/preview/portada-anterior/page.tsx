import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { arePrototypesEnabled } from '@/config/flags'
import { AssetCard } from '@/features/assets/AssetCard'
import { exampleMachinery, exampleVehicle } from '@/features/assets/fixtures'
import { ButtonLink } from '@/ui/Button'
import { Container } from '@/ui/Container'
import { Picture } from '@/ui/Picture'
import { TextLink } from '@/ui/TextLink'

export const metadata: Metadata = {
  title: 'Portada anterior (referencia interna, RFC-002.1)',
  robots: { index: false, follow: false },
}

const M = '/prototype-media'

/** Sequence preserved from V5 (now 5 steps); no unverified claims (D-OPS-03), no fees (D-COM-*). */
const PROCESS = [
  ['Nos contás qué tenés', 'Por la web, con la publicación guiada, o por WhatsApp.'],
  ['Acordamos por escrito', 'Cómo vamos a trabajar, antes de empezar.'],
  ['Lo presentamos bien', 'Fotos y video que muestran el estado real.'],
  ['Lo llevamos a los compradores', 'Sitio, redes y Marketplace; filtramos a los curiosos.'],
  ['Negociamos y cerramos', 'Defendemos el valor hasta el final de la operación.'],
] as const

/** RFC-002.1 homepage, kept as an isolated internal reference after RFC-003 replaced `/`. */
export default function PreviousHomePage() {
  if (!arePrototypesEnabled()) notFound()
  return (
    <>
      {/* Hero — the one orchestrated motion moment of the page */}
      <section
        data-surface="night"
        aria-labelledby="hero-title"
        className="relative overflow-hidden"
      >
        <Container className="grid gap-10 pt-12 pb-14 lg:grid-cols-12 lg:items-end lg:gap-8 lg:pt-20 lg:pb-20">
          <div className="flex flex-col gap-7 lg:col-span-6">
            <h1 id="hero-title" className="font-poster text-poster">
              <span className="motion-rise block">¿Lo querés vender?</span>
              <span className="motion-plate mt-2 block">
                <span className="bg-signal text-on-signal box-decoration-clone px-[0.12em]">
                  Te lo vendo yo.
                </span>
              </span>
            </h1>
            <p className="motion-rise-delayed text-on-night-muted max-w-text text-lg">
              Vendemos maquinaria pesada, carros y camionetas de terceros en toda Colombia.
              Presentamos tu activo como se merece, buscamos al comprador y acompañamos la
              negociación.
            </p>
            <div className="motion-rise-delayed flex flex-wrap gap-3">
              <ButtonLink href="/vender" size="lg">
                Quiero vender
              </ButtonLink>
              <ButtonLink href="#comprar" size="lg" variant="on-night">
                Busco comprar
              </ButtonLink>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 lg:col-span-6">
            <figure className="motion-fade">
              <Picture
                src={`${M}/machinery-portrait.svg`}
                alt="Ilustración de una excavadora frente a montañas"
                width={760}
                height={900}
                priority
                sizes="(min-width: 1024px) 25vw, 50vw"
                className="w-full"
              />
              <figcaption className="text-on-night-muted pt-2 text-sm">
                Maquinaria pesada
              </figcaption>
            </figure>
            <figure className="motion-fade translate-y-0 lg:translate-y-10">
              <Picture
                src={`${M}/vehicle-portrait.svg`}
                alt="Ilustración de una camioneta en una carretera de montaña"
                width={760}
                height={720}
                priority
                sizes="(min-width: 1024px) 25vw, 50vw"
                className="w-full"
              />
              <figcaption className="text-on-night-muted pt-2 text-sm">
                Carros y camionetas
              </figcaption>
            </figure>
          </div>
        </Container>
        <p className="px-gutter max-w-page text-on-night-muted mx-auto pb-4 text-xs">
          Las imágenes son ilustraciones provisionales: no muestran inventario real.
        </p>
      </section>

      {/* Two categories — asymmetric, image-led */}
      <section id="comprar" aria-labelledby="categorias-title" className="py-section">
        <Container className="flex flex-col gap-10">
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <h2 id="categorias-title" className="text-3xl measure-heading">
              Lo que vendemos
            </h2>
            <p className="text-ink-muted max-w-text">
              Activos de propietarios reales, cada uno con su información técnica y su estado tal
              como es.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-12 md:items-start">
            <Link
              href="/preview/ficha-activo"
              className="group relative block overflow-hidden md:col-span-7"
            >
              <Picture
                src={`${M}/machinery-scene.svg`}
                alt=""
                width={1600}
                height={1000}
                sizes="(min-width: 768px) 58vw, 100vw"
                className="transition-standard group-hover:scale-[1.02]"
              />
              <span className="bg-paper-raised absolute bottom-0 left-0 flex flex-col gap-1 p-5 pr-8">
                <span className="text-2xl font-black font-condensed">Maquinaria pesada</span>
                <span className="text-ink-muted text-sm">
                  Excavadoras, retroexcavadoras, cargadores, volquetas y más
                </span>
                <span className="pt-1 text-sm font-semibold underline underline-offset-4">
                  Ver una ficha de ejemplo
                </span>
              </span>
            </Link>
            <Link
              href="/preview/ficha-activo?tipo=vehiculo"
              className="group relative block overflow-hidden md:col-span-5"
            >
              <Picture
                src={`${M}/vehicle-portrait.svg`}
                alt=""
                width={760}
                height={720}
                sizes="(min-width: 768px) 42vw, 100vw"
                className="transition-standard group-hover:scale-[1.02]"
              />
              <span className="bg-paper-raised absolute bottom-0 left-0 flex flex-col gap-1 p-5 pr-8">
                <span className="text-2xl font-black font-condensed">Carros y camionetas</span>
                <span className="text-ink-muted text-sm">Particulares y de trabajo</span>
                <span className="pt-1 text-sm font-semibold underline underline-offset-4">
                  Ver una ficha de ejemplo
                </span>
              </span>
            </Link>
          </div>
        </Container>
      </section>

      {/* Owner proposition: the two modalities (Dirección C voice) */}
      <section aria-labelledby="propietarios-title" className="bg-paper-sunken py-section">
        <Container className="grid gap-12 lg:grid-cols-12">
          <div className="flex flex-col gap-5 lg:col-span-5">
            <h2 id="propietarios-title" className="text-3xl measure-heading">
              Vos tenés el producto. Nosotros encontramos al comprador.
            </h2>
            <p className="text-ink-muted max-w-text text-lg">
              Elegí cómo querés empezar. En los dos casos, una persona del equipo revisa todo antes
              de publicar.
            </p>
          </div>
          <div className="grid gap-px bg-line-strong sm:grid-cols-2 lg:col-span-7">
            <div className="bg-paper-raised flex flex-col gap-4 p-6 sm:p-8">
              <h3 className="text-2xl">Lo preparás vos, con ayuda</h3>
              <p className="text-ink-muted">
                Cargás los datos y las fotos desde el celular, paso a paso. Te decimos qué foto
                sacar y cómo.
              </p>
              <div className="mt-auto pt-2">
                <ButtonLink href="/vender#guiada" variant="secondary">
                  Conocer la publicación guiada
                </ButtonLink>
              </div>
            </div>
            <div className="bg-paper-raised flex flex-col gap-4 p-6 sm:p-8">
              <h3 className="text-2xl">Lo hacemos por vos</h3>
              <p className="text-ink-muted">
                Vamos a ver tu activo, preparamos la publicación, atendemos a los compradores y
                negociamos.
              </p>
              <div className="mt-auto pt-2">
                <ButtonLink href="/vender#asesoria" variant="secondary">
                  Pedir asesoría
                </ButtonLink>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* Featured demo asset — editorial, one large card + one small */}
      <section aria-labelledby="destacado-title" className="py-section">
        <Container className="flex flex-col gap-10">
          <div className="flex flex-col gap-3">
            <h2 id="destacado-title" className="text-3xl measure-heading">
              Así se ve un activo publicado
            </h2>
            <p className="text-ink-muted max-w-text">
              Todavía no hay activos publicados. Estas dos fichas son ejemplos del formato: datos
              claros, fotos que importan, defectos a la vista y una persona que responde.
            </p>
          </div>
          <div className="grid gap-10 md:grid-cols-12">
            <div className="md:col-span-7">
              <AssetCard
                asset={exampleMachinery}
                href="/preview/ficha-activo"
                sizes="(min-width: 768px) 58vw, 100vw"
              />
            </div>
            <div className="md:col-span-5 md:pt-24">
              <AssetCard
                asset={exampleVehicle}
                href="/preview/ficha-activo?tipo=vehiculo"
                sizes="(min-width: 768px) 42vw, 100vw"
              />
            </div>
          </div>
        </Container>
      </section>

      {/* Process — a real sequence, so it is numbered */}
      <section
        id="como-funciona"
        data-surface="night"
        aria-labelledby="proceso-title"
        className="py-section"
      >
        <Container className="flex flex-col gap-12">
          <h2 id="proceso-title" className="text-3xl measure-heading">
            Cómo funciona
          </h2>
          <ol className="grid gap-8 sm:grid-cols-2 lg:grid-cols-5 lg:gap-6">
            {PROCESS.map(([title, text], index) => (
              <li key={title} className="border-signal flex flex-col gap-2 border-t-4 pt-4">
                <span
                  className="text-signal tabular text-3xl font-black font-condensed"
                  aria-hidden="true"
                >
                  {index + 1}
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

      {/* Channels — one statement, not another grid */}
      <section aria-labelledby="canales-title" className="py-section">
        <Container width="narrow" className="flex flex-col gap-6">
          <h2 id="canales-title" className="text-2xl">
            Una ficha, todos los lugares donde están los compradores
          </h2>
          <p className="text-3xl leading-tight font-black font-condensed">
            <span>Sitio web</span> <span className="text-ink-subtle">/</span> <span>Instagram</span>{' '}
            <span className="text-ink-subtle">/</span> <span>TikTok</span>{' '}
            <span className="text-ink-subtle">/</span> <span>Facebook Marketplace</span>{' '}
            <span className="text-ink-subtle">/</span> <span>WhatsApp</span>
          </p>
          <p className="text-ink-muted max-w-text">
            El sitio es la referencia: cada publicación en redes lleva a la ficha completa, con su
            número de referencia.
          </p>
        </Container>
      </section>

      {/* Founder / trust — honest placeholder, no fake portrait */}
      <section
        id="nosotros"
        aria-labelledby="nosotros-title"
        className="bg-paper-sunken py-section"
      >
        <Container className="grid gap-10 md:grid-cols-12 md:items-center">
          <figure className="md:col-span-5">
            <Picture
              src={`${M}/founder-placeholder.svg`}
              alt="Espacio reservado para el retrato del fundador"
              width={800}
              height={1000}
              sizes="(min-width: 768px) 40vw, 100vw"
              className="aspect-[4/5] object-cover"
            />
            <figcaption className="text-ink-muted pt-2 text-sm">
              Se usará solo material autorizado.
            </figcaption>
          </figure>
          <div className="flex flex-col gap-6 md:col-span-7">
            <h2 id="nosotros-title" className="text-3xl measure-heading">
              Detrás de cada venta hay una persona que responde
            </h2>
            <p className="text-ink-muted max-w-text text-lg">
              Trabajamos desde Medellín para toda Colombia. No inventamos activos, testimonios ni
              cifras: lo que no está verificado, se dice.
            </p>
            <dl className="grid gap-6 sm:grid-cols-3">
              {[
                ['Por escrito', 'Las condiciones se acuerdan antes de empezar.'],
                ['Sin inventar', 'Solo activos reales, con su estado real.'],
                ['Con nombre', 'Hablás con una persona, no con un sistema.'],
              ].map(([term, text]) => (
                <div key={term} className="border-ink flex flex-col gap-1 border-t-2 pt-3">
                  <dt className="font-bold">{term}</dt>
                  <dd className="text-ink-muted text-sm">{text}</dd>
                </div>
              ))}
            </dl>
          </div>
        </Container>
      </section>

      {/* Seller CTA — yellow with ink text (11.5:1) */}
      <section aria-labelledby="cta-vender" className="bg-signal text-on-signal">
        <Container className="flex flex-col items-start justify-between gap-6 py-14 md:flex-row md:items-center">
          <h2 id="cta-vender" className="font-poster text-display measure-heading">
            ¿Lo querés vender?
          </h2>
          <div className="flex flex-col items-start gap-3">
            <ButtonLink href="/vender" size="lg" variant="secondary">
              Empezar ahora
            </ButtonLink>
            <TextLink href="/vender#asesoria">Prefiero que me contacten</TextLink>
          </div>
        </Container>
      </section>
    </>
  )
}
