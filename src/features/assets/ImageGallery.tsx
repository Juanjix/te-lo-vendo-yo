'use client'

import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { Picture } from '@/ui/Picture'
import { cx } from '@/ui/cx'
import type { AssetMedia } from './types'

/**
 * Immersive gallery (RFC-002.1): large stage, previous/next, thumbnails, arrow keys and an expanded
 * view built on the native <dialog> (focus is moved into it and returned on close; Escape closes).
 * Without JavaScript the first image and the thumbnails remain visible.
 */
export function ImageGallery({
  media,
  title,
  tone = 'paper',
}: {
  media: readonly AssetMedia[]
  title: string
  tone?: 'paper' | 'night'
}) {
  const [index, setIndex] = useState(0)
  const [expanded, setExpanded] = useState(false)
  const [failed, setFailed] = useState<ReadonlySet<string>>(new Set())
  const dialogRef = useRef<HTMLDialogElement>(null)
  const openerRef = useRef<HTMLButtonElement>(null)
  const labelId = useId()
  const count = media.length
  const current = media[index]
  const counter = `Foto\u00a0${index + 1}\u00a0de\u00a0${count}` // never split in two lines
  // Unclassified photos are already called «Foto N»: do not say it twice.
  const position =
    !current || current.caption === `Foto ${index + 1}`
      ? counter
      : `${current.caption} · ${counter}`

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (expanded && !dialog.open) dialog.showModal()
    if (!expanded && dialog.open) dialog.close()
  }, [expanded])

  if (!current) {
    return (
      <div className="bg-paper-sunken text-ink-muted grid aspect-[16/10] place-items-center p-6 text-center">
        <p data-testid="no-photos">Todavía no hay fotos de este activo.</p>
      </div>
    )
  }
  const go = (next: number) => setIndex((next + count) % count)
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      go(index + 1)
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault()
      go(index - 1)
    }
  }
  const navButton =
    'grid size-12 place-items-center bg-paper-raised/95 text-ink text-xl transition-standard hover:bg-signal'

  return (
    <section aria-labelledby={labelId} className="flex flex-col gap-3">
      <h2 id={labelId} className="sr-only">
        Fotos de {title}
      </h2>
      <div className="bg-night-raised relative overflow-hidden" onKeyDown={onKeyDown}>
        <figure key={current.src} className="motion-fade">
          <div className="grid aspect-[16/10] place-items-center">
            {failed.has(current.src) ? (
              <p role="status" className="text-on-night p-6 text-center">
                No pudimos cargar esta foto. Probá actualizar la página.
              </p>
            ) : (
              <Picture
                src={current.src}
                srcSet={current.srcSet}
                alt={current.alt}
                width={current.width}
                height={current.height}
                priority={index === 0}
                sizes="(min-width: 1024px) 62vw, 100vw"
                onError={() => setFailed((previous) => new Set(previous).add(current.src))}
                className="h-full w-full object-cover"
              />
            )}
          </div>
          <figcaption className="sr-only">{current.caption}</figcaption>
        </figure>
        {count > 1 ? (
          <>
            <button
              type="button"
              onClick={() => go(index - 1)}
              aria-label="Foto anterior"
              className={cx(navButton, 'absolute top-1/2 left-3 -translate-y-1/2')}
            >
              <span aria-hidden="true">‹</span>
            </button>
            <button
              type="button"
              onClick={() => go(index + 1)}
              aria-label="Foto siguiente"
              className={cx(navButton, 'absolute top-1/2 right-3 -translate-y-1/2')}
            >
              <span aria-hidden="true">›</span>
            </button>
          </>
        ) : null}
        <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-3">
          <p
            className="bg-ink/80 text-paper px-3 py-1.5 text-xs sm:text-sm"
            aria-live="polite"
            aria-atomic="true"
          >
            {position}
          </p>
          <button
            ref={openerRef}
            type="button"
            onClick={() => setExpanded(true)}
            className="bg-paper-raised text-ink hover:bg-signal transition-standard min-h-11 shrink-0 px-4 text-sm font-semibold whitespace-nowrap"
          >
            Ver en grande
          </button>
        </div>
      </div>
      {count > 1 ? (
        <ul className="grid grid-cols-4 gap-2" aria-label="Miniaturas">
          {media.map((item, i) => (
            <li key={item.src}>
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-current={i === index ? 'true' : undefined}
                aria-label={`Ver foto ${i + 1} de ${count}: ${item.caption}`}
                className={cx(
                  'bg-night-raised block aspect-[16/10] w-full overflow-hidden transition-standard',
                  i === index ? 'ring-signal ring-4 ring-inset' : 'opacity-70 hover:opacity-100',
                  tone === 'night' && 'ring-offset-night',
                )}
              >
                <Picture
                  src={item.src}
                  srcSet={item.srcSet}
                  alt=""
                  width={item.width}
                  height={item.height}
                  sizes="25vw"
                  className="h-full w-full object-cover"
                />
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <dialog
        ref={dialogRef}
        aria-label={`Fotos de ${title}, vista ampliada`}
        onClose={() => {
          setExpanded(false)
          openerRef.current?.focus()
        }}
        onKeyDown={onKeyDown}
        className="bg-night text-on-night m-0 h-dvh max-h-none w-screen max-w-none p-0 backdrop:bg-night/80"
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <p aria-live="polite" className="text-sm">
              {position}
            </p>
            <button
              type="button"
              onClick={() => setExpanded(false)}
              className="border-on-night hover:bg-on-night hover:text-night transition-standard min-h-11 border-2 px-4 text-sm font-semibold"
            >
              Cerrar
            </button>
          </div>
          {/* grid-rows-1 is minmax(0, 1fr): the row takes the remaining height, so max-h-full caps the photo to the screen. */}
          <div className="relative grid min-h-0 flex-1 grid-rows-1 place-items-center px-4 pb-4">
            <Picture
              src={current.large ?? current.src}
              {...(current.srcSet ? { srcSet: current.srcSet } : {})}
              sizes="100vw"
              alt={current.alt}
              width={current.width}
              height={current.height}
              className="max-h-full w-auto max-w-full object-contain"
            />
            {count > 1 ? (
              <>
                <button
                  type="button"
                  onClick={() => go(index - 1)}
                  aria-label="Foto anterior"
                  className={cx(navButton, 'absolute top-1/2 left-4 -translate-y-1/2')}
                >
                  <span aria-hidden="true">‹</span>
                </button>
                <button
                  type="button"
                  onClick={() => go(index + 1)}
                  aria-label="Foto siguiente"
                  className={cx(navButton, 'absolute top-1/2 right-4 -translate-y-1/2')}
                >
                  <span aria-hidden="true">›</span>
                </button>
              </>
            ) : null}
          </div>
        </div>
      </dialog>
    </section>
  )
}
