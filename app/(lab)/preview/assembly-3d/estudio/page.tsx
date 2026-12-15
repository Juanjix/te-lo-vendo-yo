import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { arePrototypesEnabled } from '@/config/flags'
import { StudioBench } from '@/features/assembly-3d/components/StudioBench'

export const metadata: Metadata = {
  title: 'Banco de estudio 3D (interno)',
  robots: { index: false, follow: false },
}

type Props = { searchParams: Promise<{ t?: string }> }

/** Internal capture bench for RFC-002.2 evidence and the offline render pipeline. */
export default async function StudioBenchPage({ searchParams }: Props) {
  if (!arePrototypesEnabled()) notFound()
  const { t } = await searchParams
  const time = Number.isFinite(Number(t)) ? Number(t) : 0
  return (
    <>
      <h1 className="sr-only">Banco de estudio 3D</h1>
      <StudioBench initialTime={time} />
    </>
  )
}
