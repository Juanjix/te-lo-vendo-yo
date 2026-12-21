'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition } from 'react'
import { LISTING_DECLARATION } from '@/config/consents'
import { FIELD_TARGETS } from '@/domain/listing/corrections'
import {
  firstIncompleteStep,
  missingItems,
  OWNER_STEPS,
  toOwnerStep,
  type MissingItem,
  type OwnerField,
  type OwnerStep,
} from '@/domain/listing/owner-draft'
import { AssetDetail } from '@/features/assets/AssetDetail'
import type { Correction, EditableListing, OwnerPhoto } from '@/domain/listing/owner-listing'
import { Button } from '@/ui/Button'
import { Checkbox } from '@/ui/form-controls'
import { cx } from '@/ui/cx'
import { completeStep, resolveCorrection, submitListing, type OwnerResult } from './actions'
import { DataStep, PriceStep, StateStep } from './fields'
import { ownerPreview } from './owner-preview'
import { PhotoGuide } from './PhotoGuide'
import { useDraftAutosave, type SaveStatus } from './useDraftAutosave'

const HEADINGS: Record<OwnerStep, { machinery: string; vehicle: string; lead: string }> = {
  datos: {
    machinery: 'Contanos qué máquina es',
    vehicle: 'Contanos qué vehículo es',
    lead: 'Lo básico para identificarlo y saber dónde está.',
  },
  estado: {
    machinery: '¿Cómo está la máquina?',
    vehicle: '¿Cómo está el vehículo?',
    lead: 'Contalo tal como es. Un comprador que llega informado negocia mejor y no se echa atrás.',
  },
  fotos: {
    machinery: 'Sacá las fotos, una por una',
    vehicle: 'Sacá las fotos, una por una',
    lead: 'Te mostramos cómo encuadrar cada una. Todas con el motor apagado.',
  },
  precio: {
    machinery: '¿Cuánto pedís y cómo la contás?',
    vehicle: '¿Cuánto pedís y cómo lo contás?',
    lead: 'El precio es tuyo. Las condiciones con el equipo se acuerdan aparte y por escrito.',
  },
  revision: {
    machinery: 'Así la verían los compradores',
    vehicle: 'Así lo verían los compradores',
    lead: 'Revisá todo. Nada se publica hasta que el equipo lo apruebe y acuerden las condiciones.',
  },
}

/** The guided listing. All content lives in the database; this component only edits it. */
export function OwnerListingWizard({ listing }: { listing: EditableListing }) {
  const { asset, revision, slots, categories, corrections } = listing
  const { kind } = asset
  const router = useRouter()
  const interactive = useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  )
  const search = useSearchParams()
  const draft = useDraftAutosave({
    url: `/cuenta/publicaciones/${asset.id}/borrador`,
    kind,
    revisionId: revision.id,
    initialVersion: revision.version,
    initialValues: listing.values,
  })
  const [photos, setPhotos] = useState<readonly OwnerPhoto[]>(listing.photos)
  const [slotId, setSlotId] = useState<string | null>(null)
  const [declared, setDeclared] = useState(false)
  const [result, setResult] = useState<OwnerResult | null>(null)
  const [submitting, startSubmit] = useTransition()
  const heading = useRef<HTMLHeadingElement>(null)
  const target = useRef<string | null>(null)
  const firstRender = useRef(true)

  const open = corrections.filter((c) => !c.resolved)
  const missing = useMemo(() => {
    const counted = slots.map((s) => ({
      ...s,
      count: photos.filter((p) => p.slotId === s.id).length,
    }))
    const items = missingItems(kind, draft.values, counted, open.length)
    const wrong = Object.entries(draft.errors).map(([field, message]): MissingItem => ({
      step: FIELD_TARGETS[field as OwnerField]?.step ?? 'datos',
      field,
      message,
    }))
    return [...wrong, ...items.filter((i) => !(i.field in draft.errors))]
  }, [slots, photos, kind, draft.values, draft.errors, open.length])

  const [start] = useState<OwnerStep>(() =>
    open.length ? 'revision' : firstIncompleteStep(missing),
  )
  const step = toOwnerStep(search.get('paso')) ?? start
  const index = OWNER_STEPS.findIndex((s) => s.id === step)
  const done = (id: OwnerStep) => !missing.some((m) => m.step === id)

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    const field = target.current ? document.getElementById(target.current) : null
    target.current = null
    ;(field ?? heading.current)?.focus()
    if (!field) window.scrollTo({ top: 0 })
  }, [step])

  // The database marks a correction as done when its field changes: bring that back.
  const pendingTargets = open.filter((c) => c.kind === 'field').length
  useEffect(() => {
    if (draft.savedAt && pendingTargets) router.refresh()
  }, [draft.savedAt, pendingTargets, router])

  const goTo = (next: OwnerStep, field: string | null = null) => {
    setResult(null)
    if (next !== step && done(step) && step !== 'revision') void completeStep(revision.id, step)
    if (next === 'fotos' && field) setSlotId(field)
    if (next === step) return document.getElementById(field ?? '')?.focus()
    target.current = next === 'fotos' ? null : field
    void draft.save()
    window.history.pushState(null, '', `?paso=${next}`)
  }

  const submit = () =>
    startSubmit(async () => {
      setResult(null)
      if (!(await draft.save())) {
        setResult({
          ok: false,
          message:
            'Todavía no pudimos guardar tus últimos cambios. Revisá la señal y probá de nuevo.',
        })
        return
      }
      try {
        setResult(await submitListing(asset.id, revision.id, draft.currentVersion(), declared))
      } catch (error) {
        // Next.js navigates by throwing: only real failures are ours.
        if (error instanceof Error && 'digest' in error) throw error
        setResult({
          ok: false,
          message:
            'No sabemos si llegó. Actualizá la página: si se envió, vas a ver «En revisión».',
        })
      }
    })

  const nav = (
    <ol className="flex flex-col">
      {OWNER_STEPS.map((item, i) => {
        const current = item.id === step
        const complete = item.id !== 'revision' && done(item.id)
        return (
          <li key={item.id} className={cx('border-l-4', current ? 'border-ink' : 'border-line')}>
            <button
              type="button"
              onClick={() => goTo(item.id)}
              aria-current={current ? 'step' : undefined}
              className="flex min-h-11 w-full items-center gap-3 px-3 py-2 text-left text-sm"
            >
              <span
                aria-hidden="true"
                className={cx(
                  'tabular grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold',
                  current
                    ? 'bg-ink text-paper'
                    : complete
                      ? 'bg-signal text-on-signal'
                      : 'bg-paper-sunken',
                )}
              >
                {complete && !current ? '✓' : i + 1}
              </span>
              <span className={cx(current && 'font-bold')}>
                {item.title}
                <span className="sr-only">
                  {complete ? ', completo' : ', con datos por completar'}
                </span>
              </span>
            </button>
          </li>
        )
      })}
    </ol>
  )
  // The preview needs the width of the public page: the steps fold like on a phone.
  const preview = step === 'revision'
  const here = missing.filter((m) => m.step === step)
  const category = categories.find((c) => c.code === draft.values.category_code)?.label

  return (
    <div className={cx('grid gap-8', !preview && 'lg:grid-cols-[16rem_1fr] lg:gap-12')}>
      <aside
        aria-label="Pasos de la publicación"
        className={preview ? 'hidden' : 'hidden lg:block'}
      >
        <div className="sticky top-24 flex flex-col gap-4">
          {nav}
          <SaveState status={draft.status} savedAt={draft.savedAt} />
        </div>
      </aside>

      <div className="flex min-w-0 flex-col gap-8">
        <div className={cx('flex flex-col gap-3', !preview && 'lg:hidden')}>
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-semibold" data-testid="step-counter">
              Paso {index + 1} de {OWNER_STEPS.length}
            </p>
            <SaveState status={draft.status} savedAt={draft.savedAt} className="hidden lg:block" />
          </div>
          <progress
            value={index + 1}
            max={OWNER_STEPS.length}
            aria-label={`Paso ${index + 1} de ${OWNER_STEPS.length}`}
            className="bg-paper-sunken [&::-webkit-progress-bar]:bg-paper-sunken [&::-webkit-progress-value]:bg-signal-ink [&::-moz-progress-bar]:bg-signal-ink h-1.5 w-full appearance-none border-0"
          />
          <details className="text-sm">
            <summary className="min-h-11 cursor-pointer py-2 font-semibold underline underline-offset-4">
              Ver todos los pasos
            </summary>
            <div className="pt-2">{nav}</div>
          </details>
        </div>

        <SaveProblem draft={draft} assetId={asset.id} />
        {corrections.length ? (
          <Corrections
            corrections={corrections}
            slots={slots}
            onGo={goTo}
            onChanged={() => router.refresh()}
          />
        ) : null}

        {/* Until the page is interactive nothing typed could be stored: the fields wait for it. */}
        <fieldset
          key={step}
          disabled={!interactive}
          aria-labelledby="step-title"
          className="motion-step flex min-w-0 flex-col gap-8"
        >
          <div className="flex flex-col gap-2">
            <h2 id="step-title" ref={heading} tabIndex={-1} className="text-3xl measure-heading">
              {HEADINGS[step][kind]}
            </h2>
            <p className="text-ink-muted max-w-text text-lg">{HEADINGS[step].lead}</p>
          </div>

          {step === 'datos' ? <DataStep kind={kind} draft={draft} categories={categories} /> : null}
          {step === 'estado' ? <StateStep kind={kind} draft={draft} /> : null}
          {step === 'precio' ? <PriceStep kind={kind} draft={draft} /> : null}
          {step === 'fotos' ? (
            <PhotoGuide
              kind={kind}
              assetId={asset.id}
              revisionId={revision.id}
              slots={slots}
              photos={photos}
              current={slotId}
              onSelect={setSlotId}
              onPhotos={(update, changed) => {
                setPhotos(update)
                if (open.some((c) => c.kind === 'photo' && c.target === changed)) router.refresh()
              }}
            />
          ) : null}
          {step === 'revision' ? (
            <AssetDetail
              titleAs="h2"
              showStatus={false}
              asset={ownerPreview({
                kind,
                reference: asset.reference,
                categoryLabel: category ?? asset.category,
                values: draft.values,
                photos: [...photos].sort(
                  (a, b) =>
                    slots.findIndex((s) => s.id === a.slotId) -
                    slots.findIndex((s) => s.id === b.slotId),
                ),
                slots,
              })}
              badge={
                <span className="bg-signal text-on-signal px-2.5 py-1 text-xs font-semibold">
                  Vista previa: todavía no es público
                </span>
              }
              sectionAction={(section) => {
                const [to, name] = (
                  {
                    identity: ['datos', 'datos'],
                    specs: ['datos', 'especificaciones'],
                    condition: ['estado', 'estado'],
                    photos: ['fotos', 'fotos'],
                    price: ['precio', 'precio'],
                  } as const
                )[section]
                return (
                  <Button variant="ghost" onClick={() => goTo(to)} aria-label={`Editar ${name}`}>
                    Editar
                  </Button>
                )
              }}
              aside={
                <section
                  aria-labelledby="antes-de-enviar"
                  className="border-ink flex flex-col gap-4 border-2 p-5"
                >
                  <h3 id="antes-de-enviar" className="text-xl">
                    {missing.length ? 'Falta para enviar' : 'Lista para enviar'}
                  </h3>
                  {missing.length ? (
                    <ul className="flex flex-col text-sm" data-testid="missing-list">
                      {missing.map((item) => (
                        <li key={`${item.step}-${item.field}`}>
                          <button
                            type="button"
                            onClick={() => goTo(item.step, item.field)}
                            className="min-h-11 text-left font-medium underline underline-offset-4"
                          >
                            {item.message}
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {listing.hasPhone ? null : (
                    <p className="border-danger border-l-4 pl-3 text-sm">
                      Falta tu celular.{' '}
                      <Link href="/cuenta/perfil" className="font-semibold underline">
                        Agregalo en «Mis datos»
                      </Link>{' '}
                      y volvé: esto queda guardado.
                    </p>
                  )}
                  {missing.length === 0 && listing.hasPhone ? (
                    <>
                      <Checkbox
                        id="declared"
                        label={LISTING_DECLARATION.text}
                        checked={declared}
                        onChange={(e) => setDeclared(e.target.checked)}
                      />
                      <p className="text-ink-muted text-sm">
                        Al enviarla la revisa una persona del equipo. Mientras tanto no la podés
                        editar.
                      </p>
                    </>
                  ) : null}
                  {result?.message ? (
                    <p
                      role="alert"
                      className="border-danger bg-danger-bg border-l-4 px-3 py-2 text-sm font-semibold"
                    >
                      {result.message}
                    </p>
                  ) : null}
                  <p className="text-ink-muted text-sm">
                    Tu nombre, tu celular y tu correo no aparecen en la publicación.
                  </p>
                </section>
              }
            />
          ) : null}
        </fieldset>

        {step !== 'revision' && here.length ? (
          <p className="text-ink-muted text-sm" data-testid="step-missing">
            {here.length === 1 ? 'Falta un dato' : `Faltan ${here.length} datos`} de este paso.
            Podés seguir y completarlo después.
          </p>
        ) : null}

        <div
          data-mobile-cta
          className="border-line bg-paper fixed inset-x-0 bottom-0 z-20 flex items-center justify-between gap-3 border-t-2 px-4 py-3 lg:static lg:px-0 lg:pt-6"
        >
          {index > 0 ? (
            <Button variant="secondary" onClick={() => goTo(OWNER_STEPS[index - 1]!.id)}>
              Atrás
            </Button>
          ) : (
            <span />
          )}
          {/* On a phone the top of the step scrolls away: what is saved stays in sight here. */}
          <SaveState
            status={draft.status}
            savedAt={null}
            className="flex-1 text-center leading-tight lg:hidden"
          />
          {step === 'revision' ? (
            <Button
              size="lg"
              className="shrink-0 whitespace-nowrap"
              disabled={submitting || !declared || missing.length > 0 || !listing.hasPhone}
              onClick={submit}
            >
              {submitting
                ? 'Enviando…'
                : revision.status === 'changes_requested'
                  ? 'Volver a enviar'
                  : 'Enviar a revisión'}
            </Button>
          ) : (
            <Button size="lg" onClick={() => goTo(OWNER_STEPS[index + 1]!.id)}>
              Continuar
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

const time = new Intl.DateTimeFormat('es-CO', { timeStyle: 'short' })
const SAVE_TEXT: Record<SaveStatus, string> = {
  saved: 'Guardado',
  pending: 'Cambios sin guardar',
  saving: 'Guardando…',
  offline: 'Sin guardar: no hay conexión',
  conflict: 'Sin guardar',
  expired: 'Sin guardar',
}
function SaveState({
  status,
  savedAt,
  className,
}: {
  status: SaveStatus
  savedAt: Date | null
  className?: string
}) {
  return (
    <p
      data-testid="save-state"
      data-status={status}
      className={cx(
        'text-sm font-semibold',
        className,
        status === 'saved'
          ? 'text-ink-muted'
          : status === 'pending' || status === 'saving'
            ? ''
            : 'text-danger',
      )}
    >
      {SAVE_TEXT[status]}
      {status === 'saved' && savedAt ? ` a las ${time.format(savedAt)}` : ''}
    </p>
  )
}

function SaveProblem({
  draft,
  assetId,
}: {
  draft: ReturnType<typeof useDraftAutosave>
  assetId: string
}) {
  const { status, recovery } = draft
  const box = 'border-l-4 px-4 py-3 text-sm flex flex-col items-start gap-2'
  return (
    <div aria-live="polite" className="empty:hidden flex flex-col gap-3">
      {status === 'offline' ? (
        <div className={`${box} border-signal bg-paper-raised`}>
          <p>
            <strong>No hay conexión.</strong> Podés seguir escribiendo: lo guardamos en tu cuenta
            apenas vuelva la señal.
          </p>
          <Button variant="secondary" onClick={() => void draft.save()}>
            Probar ahora
          </Button>
        </div>
      ) : null}
      {status === 'conflict' ? (
        <div className={`${box} border-danger bg-danger-bg`}>
          <p>
            <strong>Esta publicación cambió en otra pestaña o en otro teléfono.</strong> Dejamos de
            guardar acá para no pisar esos cambios. Actualizá la página para ver la última versión.
            Lo que escribiste acá queda aparte y podés recuperarlo.
          </p>
          <Button variant="secondary" onClick={() => window.location.reload()}>
            Actualizar la página
          </Button>
        </div>
      ) : null}
      {status === 'expired' ? (
        <div className={`${box} border-danger bg-danger-bg`}>
          <p>
            <strong>Tu sesión terminó.</strong> Ingresá de nuevo en este mismo teléfono o
            computador: lo último que escribiste queda acá y lo recuperamos.
          </p>
          <a
            href={`/cuenta/ingresar?siguiente=/cuenta/publicaciones/${assetId}`}
            className="min-h-11 py-2 font-semibold underline"
          >
            Ingresar
          </a>
        </div>
      ) : null}
      {recovery ? (
        <div
          className={`${box} border-signal bg-paper-raised`}
          data-testid="draft-recovered"
          role="status"
        >
          {recovery.applied ? (
            <>
              <p>Recuperamos lo último que habías escrito y no se había llegado a guardar.</p>
              <Button variant="ghost" className="-ml-5" onClick={() => draft.answerRecovery(true)}>
                Entendido
              </Button>
            </>
          ) : (
            <>
              <p>
                Encontramos cambios que escribiste acá y no se guardaron. La publicación cambió
                después: ¿los ponemos igual?
              </p>
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => draft.answerRecovery(true)}>Poner esos cambios</Button>
                <Button variant="secondary" onClick={() => draft.answerRecovery(false)}>
                  Descartarlos
                </Button>
              </div>
            </>
          )}
        </div>
      ) : null}
    </div>
  )
}

function Corrections({
  corrections,
  slots,
  onGo,
  onChanged,
}: {
  corrections: readonly Correction[]
  slots: readonly { id: string; title: string }[]
  onGo: (step: OwnerStep, field: string | null) => void
  onChanged: () => void
}) {
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState('')
  const open = corrections.filter((c) => !c.resolved).length
  const place = (c: Correction) => {
    if (c.kind === 'photo')
      return {
        label: `Foto: ${slots.find((s) => s.id === c.target)?.title ?? c.target}`,
        step: 'fotos' as const,
      }
    const field = c.kind === 'field' ? FIELD_TARGETS[c.target as OwnerField] : undefined
    return field ? field : { label: 'General', step: null }
  }
  return (
    <section
      id="correcciones"
      tabIndex={-1}
      aria-labelledby="corrections-title"
      className="border-ink bg-paper-raised flex flex-col gap-4 border-2 p-5"
      data-testid="corrections"
    >
      <h2 id="corrections-title" className="text-xl">
        {open === 0
          ? 'Resolviste todo lo que pidió el equipo'
          : open === 1
            ? 'El equipo te pide una corrección'
            : `El equipo te pide ${open} correcciones`}
      </h2>
      {open === 0 ? <p>Revisá la vista previa y volvé a enviarla desde el último paso.</p> : null}
      <ul className="divide-line flex flex-col divide-y">
        {corrections.map((c) => {
          const { label, step } = place(c)
          return (
            <li key={c.id} className="flex flex-col gap-1 py-3" data-resolved={c.resolved}>
              <p className="text-ink-muted text-sm font-semibold">
                {c.resolved ? '✓ ' : ''}
                {label}
                {c.resolved ? ' · resuelta' : ''}
              </p>
              <p className="whitespace-pre-line">{c.message}</p>
              <div className="flex flex-wrap gap-x-5">
                {step && !c.resolved ? (
                  <Button
                    variant="ghost"
                    className="-ml-5"
                    onClick={() => onGo(step, c.target)}
                    aria-label={`Ir a corregir: ${label}`}
                  >
                    Ir a corregir
                  </Button>
                ) : null}
                <Button
                  variant="ghost"
                  className="-ml-5"
                  disabled={busy === c.id}
                  aria-label={`${c.resolved ? 'Marcar como pendiente' : 'Ya lo resolví'}: ${label}`}
                  onClick={async () => {
                    setBusy(c.id)
                    setError('')
                    const result = await resolveCorrection(c.id, !c.resolved).catch(() => null)
                    setBusy(null)
                    if (result?.ok) onChanged()
                    else setError(result?.message ?? 'No pudimos guardarlo. Revisá la señal.')
                  }}
                >
                  {c.resolved ? 'Marcar como pendiente' : 'Ya lo resolví'}
                </Button>
              </div>
            </li>
          )
        })}
      </ul>
      {error ? (
        <p role="alert" className="text-danger text-sm font-semibold">
          {error}
        </p>
      ) : null}
    </section>
  )
}
