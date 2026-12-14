import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { arePrototypesEnabled } from '@/config/flags'
import { BuyerInquiryForm } from '@/features/buyer-inquiry/BuyerInquiryForm'
import { AssetDetail } from '@/features/assets/AssetDetail'
import { MobileContactBar } from '@/features/assets/ContactCta'
import { getExampleAsset } from '@/features/assets/fixtures'
import { Button, buttonClasses } from '@/ui/Button'
import { Container } from '@/ui/Container'
import { cx } from '@/ui/cx'

type Props = { searchParams: Promise<{ tipo?: string; caso?: string }> }

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { tipo, caso } = await searchParams
  const asset = getExampleAsset(tipo, caso)
  // Plain text: React/Next escape it once (regression guard for V5 defect D3).
  return { title: `Ejemplo: ${asset.title}`, description: asset.description.slice(0, 155) }
}

export default async function AssetDetailPrototype({ searchParams }: Props) {
  if (!arePrototypesEnabled()) notFound()
  const { tipo, caso } = await searchParams
  const asset = getExampleAsset(tipo, caso)
  const reserved = asset.availability === 'reserved'

  return (
    <>
      <Container className="flex flex-col gap-6 py-6 lg:py-10">
        <nav aria-label="Ejemplos de ficha" className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-ink-muted">Ver ejemplo de</span>
          {(
            [
              ['maquinaria', 'Maquinaria'],
              ['vehiculo', 'Vehículo'],
            ] as const
          ).map(([value, label]) => {
            const active =
              (asset.kind === 'vehicle' ? 'vehiculo' : 'maquinaria') === value && caso !== 'escape'
            return (
              <Link
                key={value}
                href={`/preview/ficha-activo?tipo=${value}`}
                aria-current={active ? 'page' : undefined}
                className={cx(
                  'inline-flex min-h-11 items-center rounded-full border-2 px-4 font-semibold',
                  active ? 'border-ink bg-ink text-paper' : 'border-line-strong hover:border-ink',
                )}
              >
                {label}
              </Link>
            )
          })}
        </nav>

        <AssetDetail
          asset={asset}
          badge={
            <span className="bg-ink text-paper px-2.5 py-1 text-xs font-semibold">
              Ficha de ejemplo
            </span>
          }
          aside={
            <>
              <a
                href="#consultar"
                className={cx(buttonClasses('primary', 'lg'), 'hidden lg:inline-flex')}
              >
                {reserved ? 'Anotarme en espera' : 'Consultar por este activo'}
              </a>
              <div
                id="consultar"
                className="border-ink flex scroll-mt-24 flex-col gap-4 border-2 p-5"
              >
                <h2 className="text-xl">
                  {reserved ? 'Anotarme por si se libera' : 'Consultar por este activo'}
                </h2>
                <p className="text-ink-muted text-sm">
                  Te responde una persona del equipo. Solo te pedimos lo necesario.
                </p>
                <BuyerInquiryForm referenceCode={asset.referenceCode} />
                <div className="border-line flex flex-col gap-2 border-t pt-4">
                  <Button variant="secondary" disabled aria-describedby="wa-note">
                    Escribir por WhatsApp
                  </Button>
                  <p id="wa-note" className="text-ink-muted text-xs">
                    Desactivado en el prototipo. Un clic en WhatsApp no cuenta como consulta
                    recibida.
                  </p>
                </div>
              </div>
            </>
          }
        />
      </Container>
      <MobileContactBar asset={asset} targetId="consultar" />
    </>
  )
}
