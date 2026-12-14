'use client'

import { useId, useState, type KeyboardEvent } from 'react'
import { Picture } from '@/ui/Picture'
import { cx } from '@/ui/cx'
import type { AssetMedia } from './types'

/**
 * Accessible gallery: large main image, previous/next buttons, thumbnail buttons and
 * arrow-key navigation. The current position is announced politely.
 * Without JavaScript the first image and the thumbnails (as images) remain visible.
 */
export function ImageGallery({ media, title }: { media: readonly AssetMedia[]; title: string }) {
  const [index, setIndex] = useState(0)
  const labelId = useId()
  const count = media.length
  const current = media[index]
  if (!current) return null

  const go = (next: number) => setIndex((next + count) % count)
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      go(index + 1)
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault()
      go(index - 1)
    }
  }

  return (
    <section aria-labelledby={labelId} className="flex flex-col gap-3">
      <h2 id={labelId} className="sr-only">
        Galería de imágenes de {title}
      </h2>
      <div className="border-ink bg-paper-sunken relative border-2" onKeyDown={onKeyDown}>
        <figure>
          <Picture
            src={current.src}
            alt={current.alt}
            width={current.width}
            height={current.height}
            priority
          />
          <figcaption className="border-ink bg-paper-raised flex items-center justify-between gap-4 border-t-2 px-4 py-2 text-sm">
            <span>{current.caption}</span>
            <span
              className="tabular text-ink-muted font-mono text-xs"
              aria-live="polite"
              aria-atomic="true"
            >
              Imagen {index + 1} de {count}
            </span>
          </figcaption>
        </figure>
        {count > 1 ? (
          <div className="absolute top-1/2 flex w-full -translate-y-1/2 justify-between px-2">
            <button
              type="button"
              onClick={() => go(index - 1)}
              aria-label="Imagen anterior"
              className="border-ink bg-paper-raised text-ink transition-standard hover:bg-ink hover:text-paper grid size-11 place-items-center border-2 text-lg"
            >
              <span aria-hidden="true">←</span>
            </button>
            <button
              type="button"
              onClick={() => go(index + 1)}
              aria-label="Imagen siguiente"
              className="border-ink bg-paper-raised text-ink transition-standard hover:bg-ink hover:text-paper grid size-11 place-items-center border-2 text-lg"
            >
              <span aria-hidden="true">→</span>
            </button>
          </div>
        ) : null}
      </div>
      {count > 1 ? (
        <ul className="grid grid-cols-4 gap-2" aria-label="Miniaturas">
          {media.map((item, i) => (
            <li key={item.src}>
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-current={i === index ? 'true' : undefined}
                aria-label={`Ver imagen ${i + 1} de ${count}: ${item.caption}`}
                className={cx(
                  'bg-paper-sunken block w-full border-2 transition-standard',
                  i === index ? 'border-ink' : 'border-line hover:border-ink-subtle',
                )}
              >
                <Picture src={item.src} alt="" width={item.width} height={item.height} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}
