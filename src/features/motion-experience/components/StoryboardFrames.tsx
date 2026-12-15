import { sceneStateAt } from '../config/parts'
import { SCENES, TIMELINE_END } from '../config/storyboard'
import { BackhoeLoader } from '../scenes/BackhoeLoader'

/**
 * Static storyboard: the assembly at fixed points, rendered on the server without JavaScript.
 * It is the meaningful static alternative for reduced motion, and review evidence for 0–100 %.
 */
export function StoryboardFrames() {
  const frames = [0, 0.25, 0.5, 0.75, 1].map((ratio) => {
    const time = ratio * TIMELINE_END
    return { ratio, time, scene: SCENES.filter((s) => s.at <= time + 1e-9).at(-1)! }
  })
  return (
    <ol className="grid gap-6 sm:grid-cols-2 lg:grid-cols-5" data-testid="storyboard-frames">
      {frames.map(({ ratio, time, scene }) => (
        <li key={ratio} className="flex flex-col gap-2">
          <BackhoeLoader
            state={sceneStateAt(time)}
            idPrefix={`frame-${ratio * 100}`}
            className="block w-full"
          />
          <p className="text-sm">
            <span className="tabular font-semibold">{Math.round(ratio * 100)} %</span>{' '}
            <span className="text-on-night-muted">{scene.label}</span>
          </p>
        </li>
      ))}
    </ol>
  )
}
