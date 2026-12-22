import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { isLiveProspect } from '@/domain/acquisition/labels'
import { packageOn } from '@/domain/acquisition/service'
import { today } from '@/domain/commerce/dates'
import { UUID } from '@/domain/commerce/queries'
import { ProposalFields } from '@/features/acquisition/parts'
import { CommerceForm } from '@/features/commerce/forms'
import { BackLink } from '@/features/commerce/parts'
import { LoadError } from '@/features/inventory/parts'
import { listPackages, loadProspect } from '@/server/acquisition/queries'
import { requireStaffSession } from '@/server/auth/staff'
import { teamFeatures } from '@/server/features'
import { Button } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'
import { FormField } from '@/ui/FormField'
import { Input } from '@/ui/form-controls'

export const metadata: Metadata = { title: 'Preparar una propuesta' }

export default async function NewProposalPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const prospectId = typeof params.prospecto === 'string' ? params.prospecto : ''
  if (!UUID.test(prospectId)) notFound()
  const session = await requireStaffSession(`/admin/propuestas/nueva?prospecto=${prospectId}`)
  if (!session) return null
  const [loaded, packages, features] = await Promise.all([
    loadProspect(session.db, prospectId),
    listPackages(session.db),
    teamFeatures(session.db),
  ])
  if (loaded.kind === 'missing') notFound()
  if (loaded.kind === 'error' || !packages) return <LoadError />
  const p = loaded.prospect
  const now = today()
  const asked = Number(params.maquinas)
  const count = Number.isInteger(asked) && asked >= 1 && asked <= 50 ? asked : null
  const pkg = count ? packageOn(packages, count, now) : null
  const back = `/admin/captacion/${prospectId}`

  return (
    <div className="flex max-w-2xl flex-col gap-8">
      <header className="flex flex-col gap-2">
        <BackLink href={back}>{p.name}</BackLink>
        <h1 className="font-poster text-3xl">Preparar una propuesta</h1>
        <p className="text-ink-muted">
          Queda como borrador hasta que la marques como enviada. El sistema no se la manda a nadie.
        </p>
      </header>
      {!features.acquisition || !isLiveProspect(p.stage) || p.stage === 'new' ? (
        <EmptyState
          headingLevel={2}
          title="No se puede preparar ahora"
          description={
            !features.acquisition
              ? 'La captación está cerrada.'
              : p.stage === 'new'
                ? 'Primero anotá el contacto con la persona.'
                : 'El prospecto está cerrado: reabrilo para seguir.'
          }
        />
      ) : !count ? (
        <form className="flex flex-col gap-4" method="get">
          <input type="hidden" name="prospecto" value={prospectId} />
          <FormField
            id="maquinas"
            label="¿Cuántas máquinas incluye?"
            required
            hint={`Paquetes del catálogo: ${packages.map((k) => k.machine_count).join(', ')} máquinas. Otra cantidad se cotiza aparte.`}
          >
            <Input
              name="maquinas"
              type="number"
              min={1}
              max={50}
              required
              defaultValue={String(p.machine_count ?? 1)}
              className="max-w-32"
            />
          </FormField>
          <div>
            <Button type="submit" variant="primary">
              Seguir
            </Button>
          </div>
        </form>
      ) : (
        <CommerceForm
          action="acq-proposal-create"
          values={{ prospect: prospectId }}
          submit="Guardar el borrador"
          variant="primary"
          recover
        >
          <p className="text-sm">
            {count} {count === 1 ? 'máquina' : 'máquinas'}.{' '}
            <Link
              href={`/admin/propuestas/nueva?prospecto=${prospectId}`}
              className="underline underline-offset-4"
            >
              Cambiar la cantidad
            </Link>
          </p>
          <ProposalFields
            defaults={{ machineCount: count, custom: !pkg }}
            packagePrice={pkg?.price ?? null}
            now={now}
          />
        </CommerceForm>
      )}
    </div>
  )
}
