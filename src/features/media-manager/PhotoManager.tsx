'use client'

import { useRouter } from 'next/navigation'
import { useRef, useState, useTransition, type DragEvent } from 'react'
import { Button } from '@/ui/Button'
import { cx } from '@/ui/cx'
import { Select } from '@/ui/form-controls'
import { Picture } from '@/ui/Picture'
import { ACCEPTED_IMAGES, prepareImage, uploadPhoto } from './prepare-image'

export interface ManagedPhoto {
  readonly id: string
  readonly previewUrl: string
  readonly slotId: string
  readonly width: number
  readonly height: number
}
export interface PhotoSlotOption {
  readonly id: string
  readonly title: string
  readonly internal: boolean
}
export interface PhotoResult {
  readonly ok: boolean
  readonly message: string
}

interface Upload {
  readonly key: number
  readonly file: File
  readonly replaces?: string | undefined
  readonly progress: number
  readonly error?: string
}

/**
 * Photos of an open draft: add, replace, reorder, choose the cover, assign a shot, remove.
 * Knows nothing about inventory or Supabase, so the Smart Listing (RFC-005) can reuse it.
 * The saved list always comes from the server; only uploads in progress live in the client.
 */
export function PhotoManager({
  photos,
  slots,
  uploadUrl,
  onArrange,
  onRemove,
}: {
  photos: readonly ManagedPhoto[]
  slots: readonly PhotoSlotOption[]
  uploadUrl: string
  onArrange: (photos: { id: string; slotId: string }[]) => Promise<PhotoResult>
  onRemove: (id: string) => Promise<PhotoResult>
}) {
  const router = useRouter()
  const [uploads, setUploads] = useState<readonly Upload[]>([])
  const [message, setMessage] = useState<PhotoResult | null>(null)
  const [dragging, setDragging] = useState(false)
  const [busy, startTransition] = useTransition()
  const addInput = useRef<HTMLInputElement>(null)
  const replaceInput = useRef<HTMLInputElement>(null)
  const replacing = useRef<string | undefined>(undefined)
  const nextKey = useRef(1)
  // One at a time: keeps the chosen order and does not saturate a mobile connection.
  const queue = useRef<Promise<void>>(Promise.resolve())

  const change = (key: number, update: Partial<Upload>) =>
    setUploads((list) => list.map((u) => (u.key === key ? { ...u, ...update } : u)))

  const send = (upload: Upload) => {
    queue.current = queue.current.then(async () => {
      try {
        const image = await prepareImage(upload.file)
        const url = upload.replaces ? `${uploadUrl}&reemplaza=${upload.replaces}` : uploadUrl
        await uploadPhoto(url, image, (progress) => change(upload.key, { progress }))
        setUploads((list) => list.filter((u) => u.key !== upload.key))
        router.refresh()
      } catch (error) {
        change(upload.key, {
          error: error instanceof Error ? error.message : 'No pudimos subirla.',
        })
      }
    })
  }

  const add = (files: Iterable<File>, replaces?: string) => {
    setMessage(null)
    const items = [...files].map((file) => ({
      key: nextKey.current++,
      file,
      replaces,
      progress: 0,
    }))
    setUploads((list) => [...list, ...items])
    items.forEach(send)
  }
  const retry = (upload: Upload) => {
    setUploads((list) =>
      list.map((u) =>
        u.key === upload.key ? { key: u.key, file: u.file, replaces: u.replaces, progress: 0 } : u,
      ),
    )
    send(upload)
  }

  const arrange = (next: readonly ManagedPhoto[]) =>
    startTransition(async () => {
      setMessage(await onArrange(next.map(({ id, slotId }) => ({ id, slotId }))))
    })
  const move = (from: number, to: number) => {
    const next = [...photos]
    next.splice(to, 0, ...next.splice(from, 1))
    arrange(next)
  }
  const onDrop = (event: DragEvent) => {
    event.preventDefault()
    setDragging(false)
    add([...event.dataTransfer.files].filter((f) => f.type.startsWith('image/')))
  }
  const small =
    'inline-flex min-h-11 items-center px-1 text-sm font-semibold underline underline-offset-4 disabled:text-ink-muted disabled:no-underline'

  return (
    <div className="flex flex-col gap-5">
      <div
        onDragOver={(event) => {
          event.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cx(
          'flex flex-col items-start gap-3 border-2 border-dashed p-5',
          dragging ? 'border-ink bg-signal' : 'border-line-strong bg-paper-raised',
        )}
      >
        <Button variant="secondary" onClick={() => addInput.current?.click()}>
          Agregar fotos
        </Button>
        <p className={cx('text-sm', dragging ? 'text-on-signal' : 'text-ink-muted')}>
          También podés arrastrarlas acá. JPG, PNG o WebP, de 600 × 400 píxeles o más.
        </p>
        <input
          ref={addInput}
          type="file"
          accept={ACCEPTED_IMAGES}
          multiple
          hidden
          aria-label="Elegir fotos"
          data-testid="photo-input"
          onChange={(event) => {
            add(event.target.files ?? [])
            event.target.value = ''
          }}
        />
        <input
          ref={replaceInput}
          type="file"
          accept={ACCEPTED_IMAGES}
          hidden
          aria-label="Elegir la foto de reemplazo"
          data-testid="photo-replace-input"
          onChange={(event) => {
            add(event.target.files ?? [], replacing.current)
            event.target.value = ''
          }}
        />
      </div>

      {uploads.length > 0 ? (
        <ul className="flex flex-col gap-2" aria-label="Fotos en camino">
          {uploads.map((upload) => (
            <li
              key={upload.key}
              className="border-line flex flex-wrap items-center gap-x-4 border-b py-2 text-sm"
            >
              <span className="min-w-0 flex-1 truncate">{upload.file.name}</span>
              {upload.error ? (
                <>
                  <span role="alert" className="text-danger font-medium">
                    {upload.error}
                  </span>
                  <button type="button" className={small} onClick={() => retry(upload)}>
                    Reintentar
                  </button>
                  <button
                    type="button"
                    className={small}
                    onClick={() => setUploads((list) => list.filter((u) => u.key !== upload.key))}
                  >
                    Descartar
                  </button>
                </>
              ) : (
                <progress
                  max={100}
                  value={upload.progress}
                  aria-label={`Subiendo ${upload.file.name}`}
                />
              )}
            </li>
          ))}
        </ul>
      ) : null}

      <p
        role="status"
        className={cx('text-sm font-semibold', message?.ok === false && 'text-danger')}
      >
        {busy ? 'Guardando…' : (message?.message ?? '')}
      </p>

      {photos.length > 0 ? (
        <ol
          className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3"
          data-testid="photos"
          aria-busy={busy}
        >
          {photos.map((photo, index) => {
            const slot = slots.find((s) => s.id === photo.slotId)
            const name = `foto ${index + 1}${slot ? `, ${slot.title.toLowerCase()}` : ''}`
            return (
              <li key={photo.id} className="flex flex-col gap-2">
                <div className="bg-paper-sunken relative aspect-[4/3] overflow-hidden">
                  <Picture
                    src={photo.previewUrl}
                    alt={`Vista previa: ${name}`}
                    width={photo.width}
                    height={photo.height}
                    className="h-full w-full object-cover"
                  />
                  {index === 0 ? (
                    <p className="bg-signal text-on-signal absolute top-0 left-0 px-2.5 py-1 text-xs font-bold">
                      Portada
                    </p>
                  ) : null}
                  {slot?.internal ? (
                    <p className="bg-ink text-paper absolute right-0 bottom-0 px-2.5 py-1 text-xs font-bold">
                      No se publica
                    </p>
                  ) : null}
                </div>
                <Select
                  aria-label={`Qué muestra la ${name}`}
                  value={photo.slotId}
                  disabled={busy}
                  onChange={(event) =>
                    arrange(
                      photos.map((p) =>
                        p.id === photo.id ? { ...p, slotId: event.target.value } : p,
                      ),
                    )
                  }
                >
                  <option value="">Sin clasificar</option>
                  {slots.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.title}
                      {option.internal ? ' (no se publica)' : ''}
                    </option>
                  ))}
                </Select>
                <div className="flex flex-wrap gap-x-4">
                  <button
                    type="button"
                    className={small}
                    disabled={busy || index === 0}
                    onClick={() => move(index, 0)}
                    aria-label={`Usar como portada la ${name}`}
                  >
                    Portada
                  </button>
                  <button
                    type="button"
                    className={small}
                    disabled={busy || index === 0}
                    onClick={() => move(index, index - 1)}
                    aria-label={`Mover antes la ${name}`}
                  >
                    Antes
                  </button>
                  <button
                    type="button"
                    className={small}
                    disabled={busy || index === photos.length - 1}
                    onClick={() => move(index, index + 1)}
                    aria-label={`Mover después la ${name}`}
                  >
                    Después
                  </button>
                  <button
                    type="button"
                    className={small}
                    disabled={busy}
                    aria-label={`Reemplazar la ${name}`}
                    onClick={() => {
                      replacing.current = photo.id
                      replaceInput.current?.click()
                    }}
                  >
                    Reemplazar
                  </button>
                  <button
                    type="button"
                    className={cx(small, 'text-danger')}
                    disabled={busy}
                    aria-label={`Quitar la ${name}`}
                    onClick={() =>
                      startTransition(async () => setMessage(await onRemove(photo.id)))
                    }
                  >
                    Quitar
                  </button>
                </div>
              </li>
            )
          })}
        </ol>
      ) : (
        <p className="text-ink-muted">Todavía no hay fotos en esta versión.</p>
      )}
    </div>
  )
}
