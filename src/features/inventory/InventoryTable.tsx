import Link from 'next/link'
import { formatCop } from '@/domain/validation/money'
import type { InventoryExtras, InventoryRow } from '@/server/inventory/queries'
import { AvailabilityText, dateTime, ListingStatus, VersionStatus } from './parts'

const NO_EXTRAS: ReadonlyMap<string, InventoryExtras> = new Map()

/** 4:3 cover, or a plain box that says there is none: the row height never jumps. */
function Thumb({ src }: { src: string | null }) {
  return (
    <div className="bg-paper-sunken text-ink-muted grid aspect-[4/3] w-full shrink-0 place-items-center overflow-hidden text-xs">
      {src ? (
        // The private preview route already sends a small WebP; no responsive set exists for drafts.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover"
        />
      ) : (
        'Sin fotos'
      )}
    </div>
  )
}

/**
 * Table from lg up; below that, a list with the photo beside the data (never a squeezed table).
 * The version only stands out when it needs the team: an approved one is just its number.
 */
export function InventoryTable({
  rows,
  caption,
  extras = NO_EXTRAS,
}: {
  rows: readonly InventoryRow[]
  caption: string
  extras?: ReadonlyMap<string, InventoryExtras>
}) {
  const showExtras = extras.size > 0
  const items = rows.flatMap((row) =>
    row.asset_id && row.revision_status && row.availability
      ? [
          {
            id: row.asset_id,
            code: row.reference_code,
            title: row.title || 'Sin título',
            detail: [row.category_label, row.brand, row.model, row.year]
              .filter(Boolean)
              .join(' · '),
            version: row.revision_number,
            status: row.revision_status,
            listing: row.listing_status,
            availability: row.availability,
            price: row.asking_price_cop,
            ownerAccount: !row.managed_by_staff,
            extra: extras.get(row.asset_id),
            updated: row.updated_at ? dateTime.format(new Date(row.updated_at)) : '',
          },
        ]
      : [],
  )
  type Item = (typeof items)[number]
  const link = (item: Item) => (
    <Link
      href={`/admin/inventario/${item.id}`}
      className="font-semibold underline underline-offset-4"
    >
      {item.title}
    </Link>
  )
  const price = (item: Item) =>
    item.price == null ? (
      <span className="text-ink-muted">Sin precio</span>
    ) : (
      <span className="tabular font-semibold">$ {formatCop(item.price)}</span>
    )
  const owner = (item: Item) =>
    item.extra?.client ? (
      <Link
        href={`/admin/captacion/${item.extra.client.id}`}
        className="underline underline-offset-4"
      >
        {item.extra.client.name}
      </Link>
    ) : item.ownerAccount ? (
      'Propietario con cuenta'
    ) : (
      <span className="text-ink-muted">Sin orden de servicio</span>
    )
  const version = (item: Item) =>
    item.status === 'approved' ? (
      <span className="text-ink-muted tabular text-xs">Versión {item.version}</span>
    ) : (
      <span>
        <VersionStatus status={item.status} />{' '}
        <span className="text-ink-muted tabular">v{item.version}</span>
      </span>
    )
  const head = showExtras
    ? ['Foto', 'Activo', 'Ubicación', 'Precio', 'Propietario', 'Estado', 'Último cambio']
    : ['Activo', 'Estado', 'Último cambio']
  return (
    <>
      <table
        className="hidden w-full border-collapse text-left text-sm lg:table"
        data-testid="inventory-table"
      >
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-ink border-b-2 align-bottom">
            {head.map((h) => (
              <th
                key={h}
                scope="col"
                className={h === 'Foto' ? 'w-24 py-2 pr-4' : 'py-2 pr-4 font-semibold'}
              >
                {h === 'Foto' ? <span className="sr-only">Foto</span> : h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id} className="border-line hover:bg-paper-raised border-b align-top">
              {showExtras ? (
                <td className="py-3 pr-4">
                  <Thumb src={item.extra?.photo ?? null} />
                </td>
              ) : null}
              <td className="py-3 pr-4">
                {link(item)}
                <p className="text-ink-muted">
                  <span className="font-mono">{item.code}</span> · {item.detail}
                </p>
              </td>
              {showExtras ? (
                <>
                  <td className="py-3 pr-4">{item.extra?.place ?? '—'}</td>
                  <td className="py-3 pr-4 whitespace-nowrap">{price(item)}</td>
                  <td className="py-3 pr-4">{owner(item)}</td>
                </>
              ) : null}
              <td className="py-3 pr-4">
                <div className="flex flex-col gap-0.5">
                  <span>
                    <ListingStatus status={item.listing} />
                  </span>
                  <span>
                    <AvailabilityText value={item.availability} />
                  </span>
                  {version(item)}
                </div>
              </td>
              <td className="text-ink-muted py-3 whitespace-nowrap">{item.updated}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="flex flex-col lg:hidden" data-testid="inventory-cards">
        {items.map((item) => (
          <li key={item.id} className="border-line flex gap-4 border-b py-4 text-sm">
            {showExtras ? (
              <div className="w-24 sm:w-36">
                <Thumb src={item.extra?.photo ?? null} />
              </div>
            ) : null}
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <p className="text-base">{link(item)}</p>
              <p className="text-ink-muted">
                <span className="font-mono">{item.code}</span> · {item.detail}
              </p>
              {showExtras ? (
                <p className="flex flex-wrap gap-x-4 gap-y-1">
                  {price(item)}
                  {item.extra?.place ? <span>{item.extra.place}</span> : null}
                </p>
              ) : null}
              <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <ListingStatus status={item.listing} />
                <AvailabilityText value={item.availability} />
                {version(item)}
              </p>
              {showExtras ? <p>{owner(item)}</p> : null}
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}
