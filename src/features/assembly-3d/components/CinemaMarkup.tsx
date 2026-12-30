import type { ReactNode, RefObject } from 'react'
import { ButtonLink } from '@/ui/Button'
import { cx } from '@/ui/cx'
import { CINEMA_SCENES } from '../config/timeline'

/** Copy for one scene; timing and ids always come from CINEMA_SCENES. */
export interface SceneCopy {
  label: string
  title: string
  text: string
}

export interface PosterImage {
  src: string
  /** Width descriptors (`… 1280w, … 2560w`): the browser picks by viewport and pixel ratio. */
  srcSet?: string
  width: number
  height: number
  alt: string
}

/**
 * Shared, server-renderable markup for the cinema experiences. The poster image and the canvas
 * occupy the SAME box, so swapping between live rendering and the static fallback never shifts
 * layout. `hero` replaces the first scene's text on the experimental homepage.
 */
export function CinemaMarkup({
  rootRef,
  canvasRef,
  id,
  renderer,
  status,
  poster,
  mobilePoster,
  hero,
  lastAction,
  label,
  backdrop,
  scenes,
  short = false,
}: {
  rootRef: RefObject<HTMLElement | null>
  canvasRef: RefObject<HTMLCanvasElement | null>
  id: string
  renderer: 'webgl' | 'sequence'
  status: 'poster' | 'loading' | 'live' | 'fallback'
  poster: PosterImage
  mobilePoster?: PosterImage
  hero?: ReactNode
  lastAction?: ReactNode
  label: string
  /** Oversized typography layered BEHIND the machine (transparent renderers only). */
  backdrop?: ReactNode
  scenes?: readonly SceneCopy[]
  short?: boolean
}) {
  return (
    <section
      ref={rootRef}
      id={id}
      aria-label={label}
      data-surface="night"
      data-motion="static"
      data-renderer={renderer}
      data-status={status}
      className={cx('cinema', hero ? 'cinema--home' : null, short ? 'cinema--short' : null)}
    >
      <div className="cinema-track">
        <div className="cinema-pin">
          <div className="cinema-stage">
            {backdrop ? (
              <p className="cinema-backdrop" aria-hidden="true">
                {backdrop}
              </p>
            ) : null}
            <picture className="cinema-poster">
              {mobilePoster ? (
                <source
                  media="(max-width: 767.98px)"
                  srcSet={mobilePoster.src}
                  width={mobilePoster.width}
                  height={mobilePoster.height}
                />
              ) : null}
              <img
                src={poster.src}
                {...(poster.srcSet ? { srcSet: poster.srcSet, sizes: '100vw' } : {})}
                width={poster.width}
                height={poster.height}
                alt={poster.alt}
                fetchPriority="high"
                decoding="async"
              />
            </picture>
            <canvas ref={canvasRef} className="cinema-canvas" aria-hidden="true" />
            {status === 'fallback' ? (
              <p className="cinema-note">
                Vista estática: este navegador no puede mostrar la escena 3D.
              </p>
            ) : null}
            <ol className="cinema-markers" aria-hidden="true">
              {CINEMA_SCENES.map((scene, i) => (
                <li key={scene.id} data-marker={scene.id} data-active={i === 0}>
                  {scenes?.[i]?.label ?? scene.label}
                </li>
              ))}
            </ol>
          </div>
          <div className="cinema-panels">
            {CINEMA_SCENES.map((timing, i) => {
              const scene = { ...timing, ...(scenes?.[i] ?? {}) }
              return (
                <article
                  key={scene.id}
                  className="cinema-panel"
                  data-scene={scene.id}
                  data-active={i === 0}
                  aria-labelledby={i === 0 && hero ? undefined : `${id}-${scene.id}`}
                >
                  {i === 0 && hero ? (
                    hero
                  ) : (
                    <>
                      <p className="text-signal text-sm font-semibold">{scene.label}</p>
                      {i === CINEMA_SCENES.length - 1 && !scenes ? (
                        <h2 id={`${id}-${scene.id}`} className="font-poster cinema-title">
                          <span className="block">¿Lo querés vender?</span>
                          <span className="bg-signal text-on-signal box-decoration-clone px-[0.1em]">
                            Te lo vendo yo.
                          </span>
                        </h2>
                      ) : (
                        <h2 id={`${id}-${scene.id}`} className="font-poster cinema-title">
                          {scene.title}
                        </h2>
                      )}
                      <p className="text-on-night-muted max-w-[34ch] text-lg">{scene.text}</p>
                      {i === CINEMA_SCENES.length - 1
                        ? (lastAction ?? (
                            <div className="flex flex-wrap gap-3 pt-2">
                              <ButtonLink href="/vender" size="lg">
                                Quiero vender
                              </ButtonLink>
                              <ButtonLink href="/preview/ficha-activo" size="lg" variant="on-night">
                                Ver una ficha de ejemplo
                              </ButtonLink>
                            </div>
                          ))
                        : null}
                    </>
                  )}
                </article>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
