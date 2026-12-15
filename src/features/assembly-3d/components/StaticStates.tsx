/* eslint-disable @next/next/no-img-element -- same CSP reasoning as src/ui/Picture.tsx */
import { CINEMA_SCENES } from '../config/timeline'

/** The five scenes as still frames: no JavaScript, no WebGL. Reduced-motion and review alternative. */
export function StaticStates({ base, label }: { base: string; label: string }) {
  return (
    <ol
      className="grid gap-6 sm:grid-cols-2 lg:grid-cols-5"
      data-testid="static-states"
      aria-label={label}
    >
      {CINEMA_SCENES.map((scene, i) => (
        <li key={scene.id} className="flex flex-col gap-2">
          <img
            src={`${base}/state-${i + 1}.webp`}
            width={640}
            height={360}
            loading="lazy"
            decoding="async"
            alt={`${scene.label}: ${scene.title}`}
            className="bg-night block h-auto w-full"
          />
          <p className="text-sm">
            <span className="font-semibold">{scene.label}.</span>{' '}
            <span className="text-on-night-muted">{scene.text}</span>
          </p>
        </li>
      ))}
    </ol>
  )
}
