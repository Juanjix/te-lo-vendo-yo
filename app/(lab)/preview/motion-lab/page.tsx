import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { arePrototypesEnabled } from '@/config/flags'
import { AssemblyExperience } from '@/features/motion-experience/components/AssemblyExperience'
import { LenisExperiment } from '@/features/motion-experience/components/LenisExperiment'
import { StoryboardFrames } from '@/features/motion-experience/components/StoryboardFrames'
import { Container } from '@/ui/Container'
import { cx } from '@/ui/cx'

export const metadata: Metadata = {
  title: 'Motion Lab: el ensamblaje (prototipo)',
  robots: { index: false, follow: false },
}

type Props = { searchParams: Promise<{ suavizado?: string }> }

/**
 * Isolated proof of concept (RFC-002.1 Addendum 002). Not linked from the public site and not part
 * of the homepage until its creative direction and feasibility are reviewed.
 */
export default async function MotionLabPage({ searchParams }: Props) {
  if (!arePrototypesEnabled()) notFound()
  const { suavizado } = await searchParams
  const lenis = suavizado === 'lenis'

  return (
    <>
      {lenis ? <LenisExperiment /> : null}
      <section data-surface="night" aria-labelledby="lab-title" className="py-12 lg:py-16">
        <Container className="flex flex-col gap-6">
          <p className="bg-signal text-on-signal self-start px-2.5 py-1 text-xs font-semibold">
            Prueba de concepto de movimiento
          </p>
          <h1 id="lab-title" className="font-poster text-poster measure-heading">
            Así se arma una venta.
          </h1>
          <p className="text-on-night-muted max-w-text text-lg">
            Bajá despacio: la retroexcavadora se arma a medida que avanzás. Es una ilustración
            vectorial provisional para validar el ritmo y la narrativa; la versión final necesita un
            modelo 3D con licencia. No representa un equipo en venta ni una marca real.
          </p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
            <a href="#despues" className="font-semibold underline underline-offset-4">
              Saltar la animación
            </a>
            <nav
              aria-label="Experimento de desplazamiento"
              className="flex flex-wrap items-center gap-2"
            >
              <span className="text-on-night-muted">Desplazamiento:</span>
              {(
                [
                  ['/preview/motion-lab', 'Nativo', !lenis],
                  ['/preview/motion-lab?suavizado=lenis', 'Lenis (experimento)', lenis],
                ] as const
              ).map(([href, label, active]) => (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? 'page' : undefined}
                  className={cx(
                    'inline-flex min-h-11 items-center rounded-full border-2 px-4 font-semibold',
                    active
                      ? 'border-signal bg-signal text-on-signal'
                      : 'border-line-night hover:border-on-night',
                  )}
                >
                  {label}
                </Link>
              ))}
            </nav>
          </div>
        </Container>
      </section>

      <AssemblyExperience />

      <section
        id="despues"
        data-surface="night"
        aria-labelledby="frames-title"
        className="scroll-mt-20 py-section"
      >
        <Container className="flex flex-col gap-8">
          <div className="flex flex-col gap-3">
            <h2 id="frames-title" className="text-3xl measure-heading">
              El ensamblaje, cuadro por cuadro
            </h2>
            <p className="text-on-night-muted max-w-text">
              La misma secuencia sin movimiento. Es lo que ve quien prefiere reducir las
              animaciones, y sirve para revisar cada estado.
            </p>
          </div>
          <StoryboardFrames />
        </Container>
      </section>
    </>
  )
}
