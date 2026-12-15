import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { arePrototypesEnabled } from '@/config/flags'
import { SequenceDiagnostics } from '@/features/assembly-3d/components/SequenceDiagnostics'
import { SequenceExperience } from '@/features/assembly-3d/components/SequenceExperience'
import { StaticStates } from '@/features/assembly-3d/components/StaticStates'
import { POSTERS } from '@/features/assembly-3d/config/sequence'
import { Container } from '@/ui/Container'

export const metadata: Metadata = {
  title: 'Ensamblaje en secuencia de imágenes (prototipo)',
  robots: { index: false, follow: false },
}

const BASE = '/prototype-media/assembly'

/** RFC-002.2 Phase D: offline-rendered (Blender/Cycles) frames played on a canvas. */
export default function AssemblySequencePage() {
  if (!arePrototypesEnabled()) notFound()
  return (
    <>
      <section
        data-surface="night"
        aria-labelledby="seq-title"
        className="cinema-intro py-10 lg:py-14"
      >
        <Container className="flex flex-col gap-4">
          <p className="bg-signal text-on-signal self-start px-2.5 py-1 text-xs font-semibold">
            Experimento: secuencia renderizada
          </p>
          <h1 id="seq-title" className="font-poster text-display measure-heading">
            El mismo ensamblaje, renderizado fuera del navegador
          </h1>
          <p className="text-on-night-muted max-w-text">
            Cuadros generados con Blender (Cycles) a partir del mismo modelo y la misma coreografía
            que la versión 3D en tiempo real. Es un render de prueba: modelo procedural, iluminación
            de estudio, sin texturas fotográficas.
          </p>
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <a href="#estados-secuencia" className="font-semibold underline underline-offset-4">
              Saltar la animación
            </a>
            <Link href="/preview/assembly-3d" className="underline underline-offset-4">
              Ver la versión en tiempo real
            </Link>
          </div>
        </Container>
      </section>

      <SequenceExperience
        poster={{
          ...POSTERS.desktop,
          alt: 'Retroexcavadora conceptual renderizada en un estudio oscuro',
        }}
        mobilePoster={{
          ...POSTERS.mobile,
          alt: 'Retroexcavadora conceptual renderizada en un estudio oscuro',
        }}
      />

      <section
        id="estados-secuencia"
        data-surface="night"
        aria-labelledby="seq-estados"
        className="cinema-intro py-section scroll-mt-20"
      >
        <Container className="flex flex-col gap-8">
          <h2 id="seq-estados" className="text-3xl measure-heading">
            Diagnóstico de carga
          </h2>
          <SequenceDiagnostics />
          <h2 className="text-3xl measure-heading">Las cinco escenas, renderizadas</h2>
          <StaticStates base={`${BASE}/cycles`} label="Escenas del ensamblaje renderizadas" />
        </Container>
      </section>
    </>
  )
}
