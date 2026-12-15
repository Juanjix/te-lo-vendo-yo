import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { arePrototypesEnabled } from '@/config/flags'
import { createAnonymousClient } from '@/lib/supabase/server'
import { Container } from '@/ui/Container'

export const metadata: Metadata = {
  title: 'Verificación: proyección pública (RFC-003)',
  robots: { index: false, follow: false },
}

const cop = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
})

/**
 * Technical verification screen: reads `public_listings` exactly as an anonymous visitor
 * (no session cookies). It is NOT the marketplace; it only proves the public projection.
 */
export default async function PublicProjectionPage() {
  if (!arePrototypesEnabled()) notFound()

  let client = null
  try {
    client = createAnonymousClient()
  } catch {
    client = null
  }
  const result = client
    ? await client
        .from('public_listings')
        .select(
          'slug, reference_code, kind, category_label, title, year, location_city, price_visibility, price_cop',
        )
        .order('reference_code')
    : null

  return (
    <Container className="py-section flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <h1 className="font-poster text-display">Proyección pública</h1>
        <p className="text-ink-muted max-w-text">
          Verificación técnica de RFC-003: lo que un visitante anónimo puede leer de la base de
          datos local. Datos sintéticos; no es el catálogo.
        </p>
      </div>
      {!result ? (
        <p data-testid="projection-unavailable" className="border-ink border-l-4 px-4 py-3">
          El backend local no está configurado en este entorno.
        </p>
      ) : result.error ? (
        <p
          role="alert"
          data-testid="projection-error"
          className="border-danger border-l-4 px-4 py-3"
        >
          No pudimos leer la proyección pública.
        </p>
      ) : (
        <ul data-testid="projection" className="flex flex-col gap-3">
          {result.data.map((l) => (
            <li key={l.slug} className="border-line border-b pb-3">
              <p className="font-semibold">{l.title}</p>
              <p className="text-ink-muted text-sm">
                {l.reference_code} · {l.category_label} · {l.year} · {l.location_city} ·{' '}
                {l.price_visibility === 'shown' && l.price_cop !== null
                  ? cop.format(l.price_cop)
                  : 'Precio a consultar'}
              </p>
            </li>
          ))}
        </ul>
      )}
    </Container>
  )
}
