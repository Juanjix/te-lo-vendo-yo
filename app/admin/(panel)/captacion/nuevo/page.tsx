import type { Metadata } from 'next'
import { PARTY_LABELS, PROSPECT_SOURCE_LABELS } from '@/domain/acquisition/labels'
import { ProspectDetailFields } from '@/features/acquisition/fields'
import { CommerceForm, Field, Panel } from '@/features/commerce/forms'
import { BackLink } from '@/features/commerce/parts'
import { requireStaffSession } from '@/server/auth/staff'
import { teamFeatures } from '@/server/features'
import { EmptyState } from '@/ui/EmptyState'

export const metadata: Metadata = { title: 'Anotar un propietario' }

export default async function NewProspectPage() {
  const session = await requireStaffSession('/admin/captacion/nuevo')
  if (!session) return null
  const features = await teamFeatures(session.db)
  return (
    <div className="flex max-w-2xl flex-col gap-8">
      <header className="flex flex-col gap-2">
        <BackLink href="/admin/captacion">Captación</BackLink>
        <h1 className="font-poster text-3xl">Anotar un propietario</h1>
        <p className="text-ink-muted">
          Lo mínimo para no perderlo: nombre, teléfono, de dónde llegó y cómo aceptó que lo
          contacten. El resto se completa después.
        </p>
      </header>
      {!features.acquisition || !features.manualContacts ? (
        <EmptyState
          headingLevel={2}
          title="Todavía no está habilitado"
          description="Guardar a mano los datos de una persona necesita que se apruebe antes cómo pedirle su autorización. Los pedidos de asesoría del sitio sí se pueden pasar a captación cuando el módulo esté abierto."
        />
      ) : (
        <CommerceForm action="acq-create" submit="Anotar" variant="primary" recover>
          <Field name="name" label="Nombre o razón social" required maxLength={120} />
          <Field
            name="phone"
            label="Teléfono"
            type="tel"
            inputMode="tel"
            required
            maxLength={25}
            hint="Si ya está anotado, te lo vamos a decir: no se crea dos veces."
          />
          <Field
            name="source"
            label="Cómo llegó"
            required
            options={[['', 'Elegí una opción'], ...Object.entries(PROSPECT_SOURCE_LABELS)]}
          />
          <Field
            name="basis"
            label="Cómo aceptó que lo contacten"
            required
            maxLength={200}
            hint="Por ejemplo: respondió a la publicación y pidió que lo llamemos."
          />
          <Panel title="Más datos (opcional)">
            <div className="flex flex-col gap-4">
              <Field
                name="party"
                label="Es"
                options={Object.entries(PARTY_LABELS)}
                defaultValue="person"
              />
              <ProspectDetailFields />
            </div>
          </Panel>
        </CommerceForm>
      )}
    </div>
  )
}
