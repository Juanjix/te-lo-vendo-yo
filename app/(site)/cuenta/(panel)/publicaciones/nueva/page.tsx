import type { Metadata } from 'next'
import { categoryNoun } from '@/domain/listing/owner-draft'
import { AccountPage, AccountUnavailable } from '@/features/owner-account/AccountPage'
import { StartListingForm } from '@/features/owner-listing/controls'
import { requireOwner } from '@/server/auth/owner'
import { TextLink } from '@/ui/TextLink'

export const metadata: Metadata = { title: 'Publicar un activo' }

export default async function NewListingPage() {
  const session = await requireOwner('/cuenta/publicaciones/nueva')
  const { data } =
    session === 'unavailable'
      ? { data: null }
      : await session.db
          .from('asset_categories')
          .select('code, kind, label')
          .eq('active', true)
          .order('sort_order')
  const group = (kind: 'machinery' | 'vehicle', label: string) => ({
    kind,
    label,
    options: (data ?? [])
      .filter((c) => c.kind === kind)
      .map((c) => ({ code: c.code, label: categoryNoun(c.code, c.label) })),
  })
  return (
    <AccountPage
      title="¿Qué querés vender?"
      lead="Según lo que elijas te pedimos datos y fotos distintos. Se guarda a medida que avanzás: podés parar y seguir después."
    >
      {data ? (
        <StartListingForm
          groups={[
            group('machinery', 'Maquinaria y equipos'),
            group('vehicle', 'Carros y camionetas'),
          ]}
        />
      ) : (
        <AccountUnavailable />
      )}
      <p className="text-ink-muted">
        ¿Preferís que lo hagamos por vos? <TextLink href="/vender#asesoria">Mirá cómo</TextLink>
      </p>
    </AccountPage>
  )
}
