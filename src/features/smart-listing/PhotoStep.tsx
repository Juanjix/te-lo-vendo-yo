'use client'

import { useEffect, useRef, useState } from 'react'
import { isPhotoUsable, type PhotoStatus } from '@/domain/smart-listing/draft'
import { photoSlotsFor, type ListingCategory } from '@/domain/smart-listing/photo-slots'
import { Button } from '@/ui/Button'
import { Picture } from '@/ui/Picture'
import { cx } from '@/ui/cx'
import { simulatedPhotoSrc } from './to-preview'

/** Outcomes the reviewer can force for the next simulated photo. */
const OUTCOMES = [
  ['accepted', 'Foto correcta'],
  ['warning-light', 'Poca luz'],
  ['warning-blur', 'Foto movida'],
  ['invalid', 'Archivo no válido'],
  ['interrupted', 'Carga interrumpida'],
] as const
type Outcome = (typeof OUTCOMES)[number][0]

const STATUS_TEXT: Record<PhotoStatus, string> = {
  empty: 'Falta',
  uploading: 'Cargando',
  accepted: 'Lista',
  'warning-light': 'Lista, con poca luz',
  'warning-blur': 'Lista, algo movida',
  invalid: 'No válida',
  interrupted: 'Carga cortada',
}

const SIMULATED_UPLOAD_MS = 700

/**
 * Guided photography (simulated). No camera, no file picker, no permission request, no network:
 * "taking" a photo swaps in a stamped illustration after a short timer.
 */
export function PhotoStep({
  category,
  photos,
  onChange,
  missingIds,
}: {
  category: ListingCategory
  photos: Record<string, PhotoStatus>
  onChange: (slotId: string, status: PhotoStatus) => void
  /** Slot ids flagged by the last validation attempt. */
  missingIds: ReadonlySet<string>
}) {
  const slots = photoSlotsFor(category)
  const [current, setCurrent] = useState(() => {
    const firstPending = slots.findIndex((slot) => slot.required && !isPhotoUsable(photos[slot.id]))
    return Math.max(firstPending, 0)
  })
  const [nextOutcome, setNextOutcome] = useState<Outcome>('accepted')
  const [announcement, setAnnouncement] = useState('')
  const timers = useRef<number[]>([])
  const slotHeadingRef = useRef<HTMLHeadingElement>(null)
  const moved = useRef(false)

  useEffect(() => {
    const pending = timers.current
    return () => pending.forEach((timer) => window.clearTimeout(timer))
  }, [])
  useEffect(() => {
    if (moved.current) slotHeadingRef.current?.focus()
  }, [current])

  const slot = slots[current] ?? slots[0]
  if (!slot) return null
  const status: PhotoStatus = photos[slot.id] ?? 'empty'
  const required = slots.filter((s) => s.required)
  const readyRequired = required.filter((s) => isPhotoUsable(photos[s.id])).length

  const goTo = (index: number) => {
    moved.current = true
    setCurrent(Math.min(Math.max(index, 0), slots.length - 1))
  }

  const capture = (outcome: Outcome) => {
    const slotId = slot.id
    const title = slot.title
    onChange(slotId, 'uploading')
    setAnnouncement(`Cargando la foto: ${title}.`)
    timers.current.push(
      window.setTimeout(() => {
        onChange(slotId, outcome)
        setAnnouncement(`${title}: ${STATUS_TEXT[outcome].toLowerCase()}.`)
      }, SIMULATED_UPLOAD_MS),
    )
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <p id="photo-progress-label" className="font-semibold" data-testid="photo-progress">
          {readyRequired} de {required.length} fotos obligatorias listas
        </p>
        {/* Native <progress>: no inline style attribute, so it stays compatible with the strict CSP. */}
        <progress
          value={readyRequired}
          max={required.length}
          aria-labelledby="photo-progress-label"
          className="bg-paper-sunken [&::-webkit-progress-bar]:bg-paper-sunken [&::-webkit-progress-value]:bg-ink [&::-moz-progress-bar]:bg-ink h-2 w-full appearance-none border-0"
        />
      </div>

      <section
        aria-labelledby="slot-title"
        className="bg-paper-raised grid gap-6 p-4 sm:p-6 md:grid-cols-2"
        data-testid="photo-slot"
        data-slot={slot.id}
        data-status={status}
      >
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-semibold">
              Foto {current + 1} de {slots.length}
            </span>
            <span
              className={cx(
                'rounded-full px-2.5 py-0.5 text-xs font-semibold',
                slot.required ? 'bg-ink text-paper' : 'bg-paper-sunken text-ink',
              )}
            >
              {slot.required ? 'Obligatoria' : 'Opcional'}
            </span>
            {slot.visibility === 'verification-only' ? (
              <span className="bg-paper-sunken rounded-full px-2.5 py-0.5 text-xs font-semibold">
                No se publica
              </span>
            ) : null}
          </div>
          <h3 id="slot-title" ref={slotHeadingRef} tabIndex={-1} className="text-2xl">
            {slot.title}
          </h3>
          <p className="text-lg">{slot.instructions}</p>
          {slot.safetyNote ? (
            <p className="border-signal bg-paper flex gap-2 border-l-4 p-3 text-sm">
              <span className="font-bold">Seguridad:</span> {slot.safetyNote}
            </p>
          ) : null}
          <figure className="flex flex-col gap-1">
            <Picture
              src={slot.referenceImage}
              alt={`Guía de encuadre: ${slot.title.toLowerCase()}`}
              width={1000}
              height={1000}
              sizes="(min-width: 768px) 25vw, 60vw"
              className="border-line aspect-square max-w-64 border object-cover"
            />
            <figcaption className="text-ink-muted text-xs">
              Así se encuadra (dibujo de referencia).
            </figcaption>
          </figure>
        </div>

        <div className="flex flex-col gap-4">
          <div className="bg-night-raised relative grid aspect-[16/10] place-items-center overflow-hidden">
            {isPhotoUsable(status) ? (
              <Picture
                src={simulatedPhotoSrc(category, status)}
                alt={`Foto simulada de ${slot.title.toLowerCase()}`}
                width={1200}
                height={750}
                className="motion-fade h-full w-full object-cover"
              />
            ) : (
              <p className="text-on-night-muted px-6 text-center text-sm">
                {status === 'uploading' ? 'Cargando foto…' : 'Todavía no hay foto'}
              </p>
            )}
          </div>

          <div aria-live="polite" className="sr-only">
            {announcement}
          </div>
          <PhotoFeedback status={status} />

          <div className="flex flex-wrap gap-3">
            {status === 'uploading' ? (
              <Button disabled>Cargando…</Button>
            ) : status === 'interrupted' ? (
              <Button onClick={() => capture('accepted')}>Reintentar carga</Button>
            ) : status === 'empty' ? (
              <Button onClick={() => capture(nextOutcome)}>Agregar foto (simulado)</Button>
            ) : status === 'invalid' ? (
              <Button onClick={() => capture(nextOutcome)}>Elegir otra foto (simulado)</Button>
            ) : (
              <>
                {status !== 'accepted' ? (
                  <Button onClick={() => capture(nextOutcome)}>Repetir foto (simulado)</Button>
                ) : null}
                {status === 'accepted' ? (
                  <Button variant="secondary" onClick={() => capture(nextOutcome)}>
                    Reemplazar foto (simulado)
                  </Button>
                ) : (
                  <Button variant="secondary" onClick={() => onChange(slot.id, 'accepted')}>
                    Usar esta foto
                  </Button>
                )}
              </>
            )}
          </div>

          <div className="flex justify-between gap-3 pt-2">
            <Button variant="ghost" onClick={() => goTo(current - 1)} disabled={current === 0}>
              Foto anterior
            </Button>
            <Button
              variant="ghost"
              onClick={() => goTo(current + 1)}
              disabled={current === slots.length - 1}
            >
              Foto siguiente
            </Button>
          </div>
        </div>
      </section>

      <fieldset className="border-ink-subtle flex flex-col gap-2 border-2 border-dashed p-4">
        <legend className="text-ink-muted px-1 text-sm font-semibold">
          Control del prototipo: resultado de la próxima foto simulada
        </legend>
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
          {OUTCOMES.map(([value, label]) => (
            <label key={value} className="flex min-h-11 cursor-pointer items-center gap-2">
              <input
                type="radio"
                name="sl-photo-outcome"
                value={value}
                checked={nextOutcome === value}
                onChange={() => setNextOutcome(value)}
                className="accent-ink size-5"
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      <section aria-labelledby="all-slots" className="flex flex-col gap-3">
        <h3 id="all-slots" className="text-xl">
          Todas las fotos
        </h3>
        <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {slots.map((item, index) => {
            const itemStatus = photos[item.id] ?? 'empty'
            const missing = missingIds.has(item.id)
            return (
              <li key={item.id}>
                <button
                  type="button"
                  id={`slot-${item.id}`}
                  onClick={() => goTo(index)}
                  aria-current={index === current ? 'step' : undefined}
                  className={cx(
                    'flex h-full min-h-20 w-full flex-col items-start gap-1 border-2 p-3 text-left text-sm transition-standard',
                    index === current
                      ? 'border-ink bg-paper-raised'
                      : 'border-line hover:border-ink',
                    missing && 'border-danger bg-danger-bg',
                  )}
                >
                  <span className="font-semibold">{item.title}</span>
                  <span
                    className={cx(
                      'text-xs',
                      isPhotoUsable(itemStatus) ? 'text-ink' : 'text-ink-muted',
                    )}
                  >
                    {isPhotoUsable(itemStatus) ? '✓ ' : ''}
                    {STATUS_TEXT[itemStatus]}
                    {item.required ? ' · obligatoria' : ' · opcional'}
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
      </section>
    </div>
  )
}

function PhotoFeedback({ status }: { status: PhotoStatus }) {
  const messages: Partial<Record<PhotoStatus, { tone: 'ok' | 'warn' | 'error'; text: string }>> = {
    accepted: { tone: 'ok', text: 'Foto lista. Se ve bien.' },
    'warning-light': {
      tone: 'warn',
      text: 'Se ve oscura. Si podés, repetila con luz de día o girá para no tener el sol de frente.',
    },
    'warning-blur': {
      tone: 'warn',
      text: 'Parece movida. Apoyá los codos y esperá a que enfoque antes de tomarla.',
    },
    invalid: {
      tone: 'error',
      text: 'Ese archivo no es una foto que podamos usar. Elegí una foto JPG o PNG.',
    },
    interrupted: { tone: 'error', text: 'Se cortó la carga. Revisá la señal y reintentá.' },
  }
  const message = messages[status]
  if (!message) return null
  return (
    <p
      data-testid="photo-feedback"
      className={cx(
        'border-l-4 p-3 text-sm font-medium',
        message.tone === 'ok' && 'border-success bg-paper',
        message.tone === 'warn' && 'border-signal bg-paper',
        message.tone === 'error' && 'border-danger bg-danger-bg text-danger',
      )}
    >
      {message.text} <span className="text-ink-muted font-normal">(Resultado simulado.)</span>
    </p>
  )
}
