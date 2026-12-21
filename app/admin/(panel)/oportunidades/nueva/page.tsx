import type { Metadata } from 'next'
import { SOURCE_LABELS } from '@/domain/commerce/labels'
import { UUID } from '@/domain/commerce/queries'
import { CommerceForm, Field } from '@/features/commerce/forms'
import { BackLink } from '@/features/commerce/parts'
import { LoadError } from '@/features/inventory/parts'
import { requireStaffSession } from '@/server/auth/staff'
import { negotiableAssets } from '@/server/commerce/queries'
import { teamFeatures } from '@/server/features'
import { ButtonLink } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'

export const metadata: Metadata = { title: 'Anotar un interesado' }

export default async function NewOpportunityPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const session = await requireStaffSession('/admin/oportunidades/nueva')
  if (!session) return null
  const { activo } = await searchParams
  const [assets, features] = await Promise.all([
    negotiableAssets(session.db),
    teamFeatures(session.db),
  ])
  if (!assets) return <LoadError />
  const chosen = typeof activo === 'string' && UUID.test(activo) ? activo : ''
  return (
    <div className="flex max-w-2xl flex-col gap-8">
      <header className="flex flex-col gap-2">
        <BackLink href="/admin/oportunidades">Oportunidades</BackLink>
        <h1 className="font-poster text-3xl">Anotar un interesado</h1>
        <p className="text-ink-muted">
          Para alguien que preguntó por fuera del sitio: por teléfono, por WhatsApp o en persona.
        </p>
      </header>
      {!features.manualContacts ? (
        <EmptyState
          headingLevel={2}
          title="Todavía no está habilitado"
          description="Guardar a mano los datos de una persona necesita que se apruebe antes cómo pedirle su autorización. Las consultas del sitio sí se pueden seguir como oportunidades."
        />
      ) : assets.length ? (
        <CommerceForm action="create-opportunity" submit="Abrir la oportunidad" variant="primary">
          <Field
            name="asset"
            label="Por qué activo pregunta"
            required
            defaultValue={chosen}
            options={[
              ['', 'Elegí un activo'],
              ...assets.map(
                (a) => [a.asset_id ?? '', `${a.reference_code} · ${a.title ?? ''}`] as const,
              ),
            ]}
          />
          <Field name="name" label="Nombre" required maxLength={80} />
          <Field name="phone" label="Teléfono" type="tel" inputMode="tel" required maxLength={25} />
          <Field
            name="source"
            label="Cómo llegó"
            required
            options={[
              ['', 'Elegí una opción'],
              ...Object.entries(SOURCE_LABELS).filter(([key]) => key !== 'inquiry'),
            ]}
          />
          <Field
            name="basis"
            label="Cómo autorizó que lo contacten"
            required
            maxLength={200}
            hint="Por ejemplo: llamó hoy y pidió que le escribamos por este activo."
          />
        </CommerceForm>
      ) : (
        <EmptyState
          headingLevel={2}
          title="No hay activos para ofrecer"
          description="Primero hace falta un activo aprobado y disponible."
          action={
            <ButtonLink href="/admin/inventario" variant="secondary">
              Ir al inventario
            </ButtonLink>
          }
        />
      )}
    </div>
  )
}
