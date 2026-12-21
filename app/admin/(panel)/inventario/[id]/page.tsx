import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { today as businessToday } from '@/domain/commerce/dates'
import { STAGE_LABELS } from '@/domain/commerce/labels'
import { REVISION_STATUS_LABELS } from '@/domain/inventory/labels'
import { correctionLabel, missingLabels } from '@/domain/listing/corrections'
import { QUALITY_LABELS, toQualityFlags } from '@/domain/media/quality'
import { CommerceForm, CommerceNotice, Field, Panel } from '@/features/commerce/forms'
import { MoneyFields } from '@/features/commerce/parts'
import { AssetForm } from '@/features/inventory/AssetForm'
import { ActivityList, dateOnly, dateTime, LoadError } from '@/features/inventory/parts'
import { PhotoSection } from '@/features/inventory/PhotoSection'
import { CorrectionsForm } from '@/features/inventory/OwnerSide'
import { formValues, summaryRows } from '@/features/inventory/view-model'
import { WorkflowPanel } from '@/features/inventory/WorkflowPanel'
import { requireStaffSession } from '@/server/auth/staff'
import { loadAsset, loadOwnerSide, recentActivity } from '@/server/inventory/queries'
import { assetOpportunities } from '@/server/commerce/queries'
import { Picture } from '@/ui/Picture'
import { TextLink } from '@/ui/TextLink'

export const metadata: Metadata = { title: 'Activo' }
/** Publishing prepares every photo within this request. */
export const maxDuration = 60

export default async function AssetPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const session = await requireStaffSession(`/admin/inventario/${id}`)
  if (!session) return null
  const loaded = await loadAsset(session.db, id)
  if (loaded.kind === 'missing') notFound()
  if (loaded.kind === 'error') return <LoadError />
  const { asset, latest, listing, authorization, slots } = loaded

  const mediaIds = latest.revision_media.map((m) => m.media_id)
  const managed = asset.owner_id === null
  const [media, stale, activity, owner, buyers] = await Promise.all([
    mediaIds.length
      ? session.db.from('asset_media').select('id, width, height, quality_flags').in('id', mediaIds)
      : { data: [], error: null },
    session.db.rpc('stale_public_files', { p_asset_id: id }),
    recentActivity(session.db, id, 12),
    managed ? null : loadOwnerSide(session.db, id, latest.id),
    assetOpportunities(session.db, id),
  ])
  if (media.error || !activity || !buyers || (!managed && !owner)) return <LoadError />
  const sizes = new Map(media.data.map((m) => [m.id, m]))
  const photos = [...latest.revision_media]
    .sort((a, b) => a.position - b.position)
    .map((m) => ({
      id: m.media_id,
      previewUrl: `/admin/fotos/${m.media_id}`,
      slotId: m.slot_id ?? '',
      width: sizes.get(m.media_id)?.width ?? 4,
      height: sizes.get(m.media_id)?.height ?? 3,
      flags: toQualityFlags(sizes.get(m.media_id)?.quality_flags),
      slot: slots.find((s) => s.id === m.slot_id),
    }))
  const open = latest.status === 'draft' || latest.status === 'changes_requested'
  const editable = managed && open && ['available', 'reserved'].includes(asset.availability)
  const published = listing?.status === 'published'
  const today = new Date().toISOString().slice(0, 10)
  const feedback = loaded.messages.find((m) => m.revision_id === latest.id)?.message_to_owner

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <Link
          href="/admin/inventario"
          className="inline-flex min-h-11 items-center self-start text-sm underline underline-offset-4"
        >
          Inventario
        </Link>
        <h1 className="text-3xl measure-heading">{latest.title || 'Sin título'}</h1>
        <p className="text-ink-muted flex flex-wrap gap-x-4">
          <span className="font-mono">{asset.reference_code}</span>
          <span>{asset.asset_categories?.label}</span>
          <span>
            Versión {latest.revision_number}: {REVISION_STATUS_LABELS[latest.status].toLowerCase()}
          </span>
          {published ? (
            <Link
              href={`/${asset.kind === 'machinery' ? 'maquinaria' : 'vehiculos'}/${listing.slug}`}
              className="text-ink font-semibold underline underline-offset-4"
            >
              Ver la ficha pública
            </Link>
          ) : null}
        </p>
      </header>

      {feedback && latest.status !== 'approved' ? (
        <div className="border-signal bg-paper-raised border-l-4 p-4">
          <h2 className="text-base font-bold">
            {latest.status === 'rejected' ? 'Por qué se rechazó' : 'Qué hay que corregir'}
          </h2>
          <p className="whitespace-pre-line">{feedback}</p>
        </div>
      ) : null}
      {published && listing.published_revision_id !== latest.id ? (
        <p className="border-ink border-l-4 pl-4 text-sm">
          El público sigue viendo la versión anterior hasta que publiques esta.
        </p>
      ) : null}

      <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
        <div className="flex flex-col gap-12 lg:col-span-8">
          <section aria-labelledby="fotos" className="flex flex-col gap-4">
            <h2 id="fotos" className="text-2xl">
              Fotos
            </h2>
            {editable ? (
              <PhotoSection
                assetId={id}
                revisionId={latest.id}
                photos={photos}
                slots={slots.map((s) => ({
                  id: s.id,
                  title: s.title,
                  internal: s.visibility !== 'public',
                }))}
              />
            ) : photos.length ? (
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {photos.map((photo, index) => (
                  <li key={photo.id} className="flex flex-col gap-1 text-sm">
                    <a
                      href={`${photo.previewUrl}?t=g`}
                      target="_blank"
                      rel="noreferrer"
                      className="bg-paper-sunken aspect-[4/3] overflow-hidden"
                    >
                      <Picture
                        src={photo.previewUrl}
                        alt={photo.slot?.title ?? `Foto ${index + 1}`}
                        width={photo.width}
                        height={photo.height}
                        className="h-full w-full object-cover"
                      />
                      <span className="sr-only"> (abrir más grande en otra pestaña)</span>
                    </a>
                    <span className="font-semibold">{photo.slot?.title ?? 'Sin clasificar'}</span>
                    {photo.slot && photo.slot.visibility !== 'public' ? (
                      <span className="bg-signal text-on-signal self-start px-1.5 text-xs font-semibold">
                        Privada: no se publica
                      </span>
                    ) : null}
                    {photo.flags.length ? (
                      <span className="text-ink-muted text-xs">
                        Aviso automático: {photo.flags.map((f) => QUALITY_LABELS[f]).join(', ')}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-ink-muted">Esta versión no tiene fotos.</p>
            )}
          </section>
          {editable ? (
            <AssetForm
              key={latest.id}
              assetId={id}
              revisionId={latest.id}
              version={latest.updated_at}
              kind={asset.kind}
              values={formValues(loaded)}
            />
          ) : (
            <section aria-labelledby="datos" className="flex flex-col gap-4">
              <h2 id="datos" className="text-2xl">
                Datos de la versión {latest.revision_number}
              </h2>
              <dl className="border-ink border-t-2">
                {summaryRows(latest).map(([label, value]) => (
                  <div
                    key={label}
                    className="border-line grid gap-1 border-b py-3 sm:grid-cols-3 sm:gap-4"
                  >
                    <dt className="text-ink-muted text-sm">{label}</dt>
                    <dd className="whitespace-pre-line sm:col-span-2">{value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
          {owner ? (
            <section
              id="correcciones"
              aria-labelledby="correcciones-titulo"
              className="flex scroll-mt-24 flex-col gap-4"
            >
              <h2 id="correcciones-titulo" className="text-2xl">
                {latest.status === 'submitted' ? 'Pedir correcciones' : 'Correcciones'}
              </h2>
              {owner.missing.length && latest.status !== 'approved' ? (
                <p className="border-signal border-l-4 pl-4 text-sm" data-testid="staff-missing">
                  <strong>Falta completar:</strong> {missingLabels(owner.missing, slots).join(', ')}
                  .
                </p>
              ) : null}
              {owner.corrections.length ? (
                <ul className="border-line divide-line flex flex-col divide-y border-y text-sm">
                  {owner.corrections.map((c) => (
                    <li key={c.id} className="py-3">
                      <p className="font-semibold">
                        {correctionLabel(c.target_kind, c.target, slots)}:{' '}
                        {c.resolved_at ? 'resuelta' : 'pendiente'}
                      </p>
                      <p className="whitespace-pre-line">{c.message}</p>
                    </li>
                  ))}
                </ul>
              ) : null}
              {latest.status === 'submitted' ? (
                <CorrectionsForm
                  assetId={id}
                  revisionId={latest.id}
                  kind={asset.kind}
                  slots={slots.map((s) => ({ id: s.id, title: s.title }))}
                />
              ) : owner.corrections.length ? null : (
                <p className="text-ink-muted">Esta versión no tiene correcciones pedidas.</p>
              )}
            </section>
          ) : null}
        </div>
        <aside aria-label="Estado del activo" className="flex flex-col gap-10 lg:col-span-4">
          {owner ? (
            <section aria-labelledby="propietario" className="flex flex-col gap-2 text-sm">
              <h2 id="propietario" className="text-xl">
                Propietario
              </h2>
              {owner.contact ? (
                <>
                  <p className="font-semibold">
                    {[owner.contact.display_name, owner.contact.surname].filter(Boolean).join(' ')}
                  </p>
                  {owner.contact.phone_e164 ? (
                    <a href={`tel:${owner.contact.phone_e164}`} className="py-1 underline">
                      {owner.contact.phone_e164}
                    </a>
                  ) : (
                    <p>No cargó un celular.</p>
                  )}
                  <a href={`mailto:${owner.contact.email}`} className="py-1 break-all underline">
                    {owner.contact.email}
                  </a>
                </>
              ) : null}
              {latest.owner_note ? (
                <p className="border-line mt-2 border-l-4 pl-3 whitespace-pre-line">
                  <span className="text-ink-muted block">Nota para el equipo (privada)</span>
                  {latest.owner_note}
                </p>
              ) : null}
            </section>
          ) : null}
          {buyers.length ? (
            <section
              aria-labelledby="interesados"
              className="flex flex-col gap-2 text-sm"
              data-testid="asset-buyers"
            >
              <h2 id="interesados" className="text-xl">
                Interesados
              </h2>
              <ul className="flex flex-col gap-1">
                {buyers.map((b) => (
                  <li key={b.id} className="flex flex-wrap items-center gap-x-3">
                    <TextLink
                      href={`/admin/oportunidades/${b.id}`}
                      className="inline-flex min-h-11 items-center"
                    >
                      {b.buyer_name}
                    </TextLink>
                    {b.stage ? STAGE_LABELS[b.stage] : ''}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          <CommerceNotice>
            <WorkflowPanel
              view={{
                assetId: id,
                revisionId: latest.id,
                revisionStatus: latest.status,
                availability: asset.availability,
                managedByStaff: managed,
                authorization: authorization
                  ? {
                      reference: authorization.agreement_reference,
                      detail: authorization.valid_until
                        ? `Vence el ${dateOnly.format(new Date(authorization.valid_until))}`
                        : 'Sin fecha de vencimiento',
                      current: !authorization.valid_until || authorization.valid_until >= today,
                    }
                  : null,
                published,
                latestIsPublished: published && listing.published_revision_id === latest.id,
                hasStalePhotos: (stale.data ?? []).length > 0,
              }}
            />
            {asset.availability === 'available' || asset.availability === 'reserved' ? (
              <Panel title="La vendió el propietario">
                <CommerceForm
                  action="owner-sale"
                  id={id}
                  submit="Registrar la venta"
                  confirm="El activo queda vendido y se cierran las oportunidades abiertas. ¿Registramos la venta?"
                >
                  <p className="text-sm">
                    Solo si la cerró el propietario por su cuenta. Si el comprador pasó por el
                    equipo, confirmá la venta desde su oportunidad.
                  </p>
                  <Field
                    name="date"
                    label="Fecha de la venta"
                    type="date"
                    required
                    max={businessToday()}
                    defaultValue={businessToday()}
                  />
                  <MoneyFields name="amount" label="Precio, si lo contó" required={false} />
                  <Field name="note" label="Nota interna" rows maxLength={1000} />
                </CommerceForm>
              </Panel>
            ) : null}
          </CommerceNotice>
          <section aria-labelledby="versiones" className="flex flex-col gap-3">
            <h2 id="versiones" className="text-xl">
              Versiones
            </h2>
            <ol className="flex flex-col text-sm" data-testid="revisions">
              {loaded.revisions.map((r) => (
                <li key={r.id} className="border-line border-b py-2.5">
                  <details>
                    <summary className="cursor-pointer">
                      <span className="font-semibold">Versión {r.revision_number}</span>:{' '}
                      {REVISION_STATUS_LABELS[r.status].toLowerCase()}
                      {published && listing.published_revision_id === r.id
                        ? ' (la que ve el público)'
                        : ''}
                    </summary>
                    <p className="text-ink-muted pt-2">
                      {dateTime.format(new Date(r.decided_at ?? r.updated_at))}
                    </p>
                    <p className="pt-2 font-semibold">{r.title}</p>
                    <dl className="flex flex-col gap-1 pt-2">
                      {summaryRows(r).map(([label, value]) => (
                        <div key={label} className="grid grid-cols-2 gap-2">
                          <dt className="text-ink-muted">{label}</dt>
                          <dd className="line-clamp-3">{value}</dd>
                        </div>
                      ))}
                    </dl>
                  </details>
                </li>
              ))}
            </ol>
          </section>
          <section aria-labelledby="historial" className="flex flex-col gap-3">
            <h2 id="historial" className="text-xl">
              Historial
            </h2>
            <ActivityList events={activity} />
          </section>
        </aside>
      </div>
    </div>
  )
}
