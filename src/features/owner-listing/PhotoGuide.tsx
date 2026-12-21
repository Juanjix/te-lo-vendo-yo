'use client'

import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { QUALITY_ADVICE, QUALITY_LABELS, type QualityFlag } from '@/domain/media/quality'
import { CATEGORY_GUIDES } from '@/domain/smart-listing/categories'
import { photoSlotsFor } from '@/domain/smart-listing/photo-slots'
import type { AssetKindCode } from '@/domain/inventory/labels'
import {
  ACCEPTED_IMAGES,
  prepareImage,
  UploadRejected,
  uploadPhoto,
} from '@/features/media-manager/prepare-image'
import type { OwnerPhoto, OwnerSlot } from '@/domain/listing/owner-listing'
import { Button, buttonClasses } from '@/ui/Button'
import { Picture } from '@/ui/Picture'
import { cx } from '@/ui/cx'
import { removeOwnerPhoto } from './actions'
import { ownerPhotoUrl } from './owner-preview'

interface Upload {
  /** Chosen once per photo: retrying cannot create a second one. */
  readonly id: string
  readonly replaces: string | null
  readonly blob: Blob | null
  readonly percent: number
  readonly error: string | null
  readonly canRetry: boolean
}

/**
 * Photo assistant: one photo at a time, with an example, framing, light and safety notes. A photo
 * counts as ready only after the server confirmed it. Observations about light or focus are advice.
 */
export function PhotoGuide({
  kind,
  assetId,
  revisionId,
  slots,
  photos,
  onPhotos,
  current: slotId,
  onSelect,
}: {
  kind: AssetKindCode
  assetId: string
  revisionId: string
  slots: readonly OwnerSlot[]
  photos: readonly OwnerPhoto[]
  onPhotos: (
    update: (photos: readonly OwnerPhoto[]) => readonly OwnerPhoto[],
    slotId: string,
  ) => void
  current: string | null
  onSelect: (slotId: string) => void
}) {
  const [uploads, setUploads] = useState<Readonly<Record<string, Upload>>>({})
  const [announcement, setAnnouncement] = useState('')
  const [removing, setRemoving] = useState<string | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const moved = useRef(false)
  const camera = useRef<HTMLInputElement>(null)
  const gallery = useRef<HTMLInputElement>(null)
  const replacing = useRef<string | null>(null)

  const of = (id: string) => photos.filter((p) => p.slotId === id)
  const firstPending = slots.find((s) => s.required && of(s.id).length === 0) ?? slots[0]
  const [initial] = useState(firstPending?.id ?? '')
  const slot = slots.find((s) => s.id === (slotId ?? initial)) ?? slots[0]

  useEffect(() => {
    if (moved.current) heading.current?.focus()
  }, [slot?.id])
  const uploading = Object.values(uploads).some((u) => !u.error)
  useEffect(() => {
    if (!uploading) return
    const leaving = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', leaving)
    return () => window.removeEventListener('beforeunload', leaving)
  }, [uploading])

  if (!slot) return null
  const guide = photoSlotsFor(kind).find((g) => g.id === slot.id)
  const mine = of(slot.id)
  const upload = uploads[slot.id]
  const index = slots.indexOf(slot)
  const required = slots.filter((s) => s.required)
  const ready = required.filter((s) => of(s.id).length > 0).length

  const select = (next: OwnerSlot | undefined) => {
    if (!next) return
    moved.current = true
    replacing.current = null // a cancelled replacement must not follow to another step
    onSelect(next.id)
  }
  const setUpload = (id: string, update: Upload | null) =>
    setUploads((all) => {
      const next = { ...all }
      if (update) next[id] = update
      else delete next[id]
      return next
    })

  const send = async (target: OwnerSlot, item: Upload) => {
    if (!item.blob) return
    const working = { ...item, error: null, percent: 0 }
    setUpload(target.id, working)
    const query = new URLSearchParams({ version: revisionId, toma: target.id, carga: item.id })
    if (item.replaces) query.set('reemplaza', item.replaces)
    try {
      const saved = await uploadPhoto<{
        id: string
        width: number
        height: number
        flags: QualityFlag[]
      }>(`/cuenta/publicaciones/${assetId}/fotos?${query.toString()}`, item.blob, (percent) =>
        setUpload(target.id, { ...working, percent }),
      )
      onPhotos(
        (all) => [
          ...all.filter((p) => p.id !== item.replaces && p.id !== saved.id),
          { ...saved, slotId: target.id },
        ],
        target.id,
      )
      setUpload(target.id, null)
      setAnnouncement(
        `${target.title}: foto guardada.${saved.flags.length ? ' Tenemos una sugerencia para mejorarla.' : ''}`,
      )
    } catch (error) {
      setUpload(target.id, {
        ...item,
        percent: 0,
        error: error instanceof Error ? error.message : 'No pudimos subir la foto.',
        canRetry: !(error instanceof UploadRejected),
      })
    }
  }

  const choose = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const target = slot
    const replaces = replacing.current
    replacing.current = null
    const item: Upload = {
      id: crypto.randomUUID(),
      replaces,
      blob: null,
      percent: 0,
      error: null,
      canRetry: false,
    }
    setUpload(target.id, item)
    setAnnouncement(`Guardando la foto: ${target.title}.`)
    try {
      await send(target, { ...item, blob: await prepareImage(file) })
    } catch (error) {
      setUpload(target.id, {
        ...item,
        error: error instanceof Error ? error.message : 'No pudimos abrir la foto.',
      })
    }
  }

  const remove = async (photo: OwnerPhoto) => {
    setRemoving(photo.id)
    const result = await removeOwnerPhoto(revisionId, photo.id).catch(() => null)
    setRemoving(null)
    if (result?.ok) onPhotos((all) => all.filter((p) => p.id !== photo.id), slot.id)
    setAnnouncement(result?.message ?? 'No pudimos quitar la foto. Revisá la señal.')
  }

  const busy = Boolean(upload && !upload.error)
  const pick = (replaces: string | null, from: 'camera' | 'gallery') => {
    replacing.current = replaces
    ;(from === 'camera' ? camera : gallery).current?.click()
  }

  return (
    <div className="flex flex-col gap-8">
      <details className="border-line-strong bg-paper-raised border-2 p-4" open={ready === 0}>
        <summary className="min-h-11 cursor-pointer py-2 font-semibold">
          Antes de empezar: preparación y seguridad
        </summary>
        <div className="grid gap-6 pt-3 md:grid-cols-2">
          {(
            [
              ['Para que salgan bien', CATEGORY_GUIDES[kind].preparation],
              ['Para cuidarte', CATEGORY_GUIDES[kind].safety],
            ] as const
          ).map(([title, items]) => (
            <div key={title}>
              <h3 className="pb-2 font-bold">{title}</h3>
              <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
                {items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </details>

      <div className="flex flex-col gap-2">
        <p id="photo-progress-label" className="font-semibold" data-testid="photo-progress">
          {ready} de {required.length} fotos obligatorias listas
        </p>
        <progress
          value={ready}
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
      >
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-semibold">
              Foto {index + 1} de {slots.length}
            </span>
            <span
              className={cx(
                'rounded-full px-2.5 py-0.5 text-xs font-semibold',
                slot.required ? 'bg-ink text-paper' : 'bg-paper-sunken text-ink',
              )}
            >
              {slot.required ? 'Obligatoria' : 'Opcional'}
            </span>
            {slot.isPrivate ? (
              <span className="bg-paper-sunken rounded-full px-2.5 py-0.5 text-xs font-semibold">
                No se publica: la ve solo el equipo
              </span>
            ) : null}
          </div>
          <h3 id="slot-title" ref={heading} tabIndex={-1} className="text-2xl">
            {slot.title}
          </h3>
          {guide ? <p className="text-lg">{guide.instructions}</p> : null}
          {slot.max > 1 ? (
            <p className="text-ink-muted text-sm">Podés sumar hasta {slot.max} fotos.</p>
          ) : null}
          {guide?.safetyNote ? (
            <p className="border-signal bg-paper border-l-4 p-3 text-sm">
              <span className="font-bold">Seguridad:</span> {guide.safetyNote}
            </p>
          ) : null}
          {guide ? (
            <figure className="flex flex-col gap-1">
              <div className={cx(guide.exampleImage && 'grid grid-cols-8 items-end gap-2')}>
                {guide.exampleImage ? (
                  <Picture
                    src={guide.exampleImage}
                    alt={`Ejemplo bien encuadrado: ${slot.title.toLowerCase()}`}
                    width={800}
                    height={500}
                    className="bg-night col-span-5 aspect-[16/10] w-full object-cover"
                  />
                ) : null}
                <Picture
                  src={guide.referenceImage}
                  alt={
                    guide.exampleImage
                      ? 'Plano visto desde arriba: dónde pararte con la cámara'
                      : `Guía de encuadre: ${slot.title.toLowerCase()}`
                  }
                  width={1000}
                  height={1000}
                  className={cx(
                    'border-line aspect-square border object-cover',
                    guide.exampleImage ? 'col-span-3 w-full' : 'max-w-48 md:max-w-64',
                  )}
                />
              </div>
              <figcaption className="text-ink-muted text-xs">
                {guide.exampleImage
                  ? 'Así queda bien encuadrada, y desde dónde sacarla (vista desde arriba).'
                  : 'Así se encuadra (dibujo de referencia).'}
              </figcaption>
            </figure>
          ) : null}
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <div aria-live="polite" className="sr-only">
            {announcement}
          </div>
          {mine.length === 0 && !busy ? (
            <div className="bg-night-raised text-on-night-muted grid aspect-[16/10] place-items-center px-6 text-center text-sm">
              Todavía no hay foto
            </div>
          ) : null}
          {mine.map((photo) => (
            <div key={photo.id} className="flex flex-col gap-2" data-testid="owner-photo">
              <Picture
                src={ownerPhotoUrl(photo.id, true)}
                alt={`Tu foto: ${slot.title.toLowerCase()}`}
                width={photo.width}
                height={photo.height}
                className="bg-night-raised aspect-[16/10] object-contain"
              />
              {photo.flags.length ? (
                <div className="border-signal bg-paper border-l-4 p-3 text-sm" data-testid="advice">
                  <p className="font-bold">La foto quedó guardada. Una sugerencia:</p>
                  {photo.flags.map((flag) => (
                    <p key={flag}>{QUALITY_ADVICE[flag]}</p>
                  ))}
                </div>
              ) : (
                <p className="border-success bg-paper border-l-4 p-3 text-sm font-medium">
                  Foto guardada.
                </p>
              )}
              <div className="flex flex-wrap gap-x-2">
                <Button
                  variant="ghost"
                  disabled={busy}
                  onClick={() => pick(photo.id, 'camera')}
                  className="lg:hidden"
                >
                  Sacarla de nuevo
                </Button>
                <Button variant="ghost" disabled={busy} onClick={() => pick(photo.id, 'gallery')}>
                  Cambiar por otra
                </Button>
                <Button
                  variant="ghost"
                  disabled={busy || removing === photo.id}
                  onClick={() => void remove(photo)}
                >
                  {removing === photo.id ? 'Quitando…' : 'Quitar'}
                </Button>
              </div>
            </div>
          ))}

          {busy && upload ? (
            <div className="flex flex-col gap-2" data-testid="uploading">
              <p id="upload-label" className="text-sm font-semibold">
                {upload.percent < 100 ? `Subiendo la foto: ${upload.percent} %` : 'Guardando…'}
              </p>
              <progress
                value={upload.percent}
                max={100}
                aria-labelledby="upload-label"
                className="h-2 w-full"
              />
            </div>
          ) : null}
          {upload?.error ? (
            <div
              role="alert"
              className="border-danger bg-danger-bg flex flex-col items-start gap-2 border-l-4 p-3 text-sm font-medium"
            >
              <p>{upload.error} La foto todavía no está guardada.</p>
              <div className="flex flex-wrap gap-2">
                {upload.canRetry ? (
                  <Button onClick={() => void send(slot, upload)}>Reintentar</Button>
                ) : null}
                <Button variant="ghost" onClick={() => setUpload(slot.id, null)}>
                  Descartar
                </Button>
              </div>
            </div>
          ) : null}

          <input
            ref={camera}
            type="file"
            accept={ACCEPTED_IMAGES}
            capture="environment"
            onChange={(e) => void choose(e)}
            aria-label={`Tomar foto: ${slot.title}`}
            tabIndex={-1}
            className="sr-only"
          />
          <input
            ref={gallery}
            type="file"
            accept={ACCEPTED_IMAGES}
            onChange={(e) => void choose(e)}
            aria-label={`Elegir foto: ${slot.title}`}
            tabIndex={-1}
            className="sr-only"
          />
          {mine.length < slot.max && !upload ? (
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                className={buttonClasses('primary', 'lg', 'lg:hidden')}
                onClick={() => pick(null, 'camera')}
              >
                Tomar foto
              </button>
              <Button size="lg" variant="secondary" onClick={() => pick(null, 'gallery')}>
                {mine.length ? 'Sumar otra foto' : 'Elegir una foto'}
              </Button>
            </div>
          ) : null}

          <div className="flex justify-between gap-3 pt-2">
            <Button variant="ghost" onClick={() => select(slots[index - 1])} disabled={index === 0}>
              Foto anterior
            </Button>
            <Button
              variant={mine.length ? 'secondary' : 'ghost'}
              onClick={() => select(slots[index + 1])}
              disabled={index === slots.length - 1}
            >
              Foto siguiente
            </Button>
          </div>
        </div>
      </section>

      <section aria-labelledby="all-slots" className="flex flex-col gap-3">
        <h3 id="all-slots" className="text-xl">
          Todas las fotos
        </h3>
        <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {slots.map((item) => {
            const own = of(item.id)
            const state = uploads[item.id]
            const flags = own.flatMap((p) => p.flags)
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => select(item)}
                  aria-current={item === slot ? 'step' : undefined}
                  className={cx(
                    'flex h-full min-h-20 w-full flex-col items-start gap-1 border-2 p-3 text-left text-sm transition-standard',
                    item === slot ? 'border-ink bg-paper-raised' : 'border-line hover:border-ink',
                    state?.error && 'border-danger bg-danger-bg',
                  )}
                >
                  <span className="font-semibold">{item.title}</span>
                  <span className={cx('text-xs', own.length ? 'text-ink' : 'text-ink-muted')}>
                    {state?.error
                      ? 'No se guardó'
                      : state
                        ? 'Subiendo…'
                        : own.length
                          ? `✓ ${own.length > 1 ? `${own.length} fotos` : 'Guardada'}${flags[0] ? `, ${QUALITY_LABELS[flags[0]]}` : ''}`
                          : 'Falta'}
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
