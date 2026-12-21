import Link from 'next/link'
import type { InventoryRow } from '@/server/inventory/queries'
import { AvailabilityText, dateTime, ListingStatus, VersionStatus } from './parts'

/** Table from md up; below that, a list of cards with the same data (never a squeezed table). */
export function InventoryTable({
  rows,
  caption,
}: {
  rows: readonly InventoryRow[]
  caption: string
}) {
  const items = rows.flatMap((row) =>
    row.asset_id && row.revision_status && row.availability
      ? [
          {
            id: row.asset_id,
            code: row.reference_code,
            title: row.title || 'Sin título',
            detail: [row.brand, row.model, row.year].filter(Boolean).join(' · '),
            category: row.category_label,
            version: row.revision_number,
            status: row.revision_status,
            listing: row.listing_status,
            availability: row.availability,
            owner: row.managed_by_staff ? null : 'De un propietario con cuenta',
            updated: row.updated_at ? dateTime.format(new Date(row.updated_at)) : '',
          },
        ]
      : [],
  )
  const link = (item: (typeof items)[number]) => (
    <Link
      href={`/admin/inventario/${item.id}`}
      className="font-semibold underline underline-offset-4"
    >
      {item.title}
    </Link>
  )
  return (
    <>
      <table
        className="hidden w-full border-collapse text-left text-sm md:table"
        data-testid="inventory-table"
      >
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-ink border-b-2 align-bottom">
            {['Ref.', 'Activo', 'Versión', 'Publicación', 'Disponibilidad', 'Último cambio'].map(
              (h) => (
                <th key={h} scope="col" className="py-2 pr-4">
                  {h}
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id} className="border-line hover:bg-paper-raised border-b align-top">
              <td className="py-3 pr-4 font-mono whitespace-nowrap">{item.code}</td>
              <td className="py-3 pr-4">
                {link(item)}
                <p className="text-ink-muted">
                  {[item.category, item.detail].filter(Boolean).join(' · ')}
                </p>
                {item.owner ? <p className="text-ink-muted">{item.owner}</p> : null}
              </td>
              <td className="py-3 pr-4">
                <VersionStatus status={item.status} />{' '}
                <span className="text-ink-muted tabular">v{item.version}</span>
              </td>
              <td className="py-3 pr-4">
                <ListingStatus status={item.listing} />
              </td>
              <td className="py-3 pr-4">
                <AvailabilityText value={item.availability} />
              </td>
              <td className="text-ink-muted py-3 whitespace-nowrap">{item.updated}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="flex flex-col md:hidden" data-testid="inventory-cards">
        {items.map((item) => (
          <li key={item.id} className="border-line flex flex-col gap-1.5 border-b py-4 text-sm">
            <p className="text-lg">{link(item)}</p>
            <p className="text-ink-muted">
              <span className="font-mono">{item.code}</span> ·{' '}
              {[item.category, item.detail].filter(Boolean).join(' · ')}
            </p>
            <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <VersionStatus status={item.status} />
              <ListingStatus status={item.listing} />
              <AvailabilityText value={item.availability} />
            </p>
          </li>
        ))}
      </ul>
    </>
  )
}
