import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { arePrototypesEnabled } from '@/config/flags'
import { Assembly3DExperience } from '@/features/assembly-3d/components/Assembly3DExperience'
import { StaticStates } from '@/features/assembly-3d/components/StaticStates'
import { Container } from '@/ui/Container'

export const metadata: Metadata = {
  title: 'Ensamblaje 3D en tiempo real (prototipo)',
  robots: { index: false, follow: false },
}

const BASE = '/prototype-media/assembly'

/** RFC-002.2 Phase B/C: isolated real-time 3D experiment. Not linked from the public site. */
export default function Assembly3DPage() {
  if (!arePrototypesEnabled()) notFound()
  return (
    <>
      <section
        data-surface="night"
        aria-labelledby="a3d-title"
        className="cinema-intro py-10 lg:py-14"
      >
        <Container className="flex flex-col gap-4">
          <p className="bg-signal text-on-signal self-start px-2.5 py-1 text-xs font-semibold">
            Experimento 3D en tiempo real
          </p>
          <h1 id="a3d-title" className="font-poster text-display measure-heading">
            Industrial Cinema: el ensamblaje en 3D
          </h1>
          <p className="text-on-night-muted max-w-text">
            Retroexcavadora conceptual modelada por código: no es un equipo en venta ni una marca
            real. Se dibuja en tu navegador con WebGL; sin WebGL o con movimiento reducido ves
            imágenes fijas.
          </p>
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <a href="#estados-3d" className="font-semibold underline underline-offset-4">
              Saltar la animación
            </a>
            <Link href="/preview/assembly-sequence" className="underline underline-offset-4">
              Ver la versión con secuencia de imágenes
            </Link>
            <Link href="/preview/motion-lab" className="underline underline-offset-4">
              Comparar con el prototipo SVG
            </Link>
          </div>
        </Container>
      </section>

      <Assembly3DExperience
        poster={{
          src: `${BASE}/poster-webgl-desktop.webp`,
          width: 1600,
          height: 900,
          alt: 'Retroexcavadora conceptual en un estudio oscuro',
        }}
        mobilePoster={{
          src: `${BASE}/poster-webgl-mobile.webp`,
          width: 720,
          height: 900,
          alt: 'Retroexcavadora conceptual en un estudio oscuro',
        }}
      />

      <section
        id="estados-3d"
        data-surface="night"
        aria-labelledby="estados-3d-title"
        className="cinema-intro py-section scroll-mt-20"
      >
        <Container className="flex flex-col gap-8">
          <h2 id="estados-3d-title" className="text-3xl measure-heading">
            Las cinco escenas, cuadro por cuadro
          </h2>
          <StaticStates base={`${BASE}/webgl`} label="Escenas del ensamblaje en 3D" />
        </Container>
      </section>
    </>
  )
}
