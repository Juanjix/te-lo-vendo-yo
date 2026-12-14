'use client'

export type SimulatedOutcome = 'success' | 'error'

/** Visible prototype-only control to demonstrate success and error states. Never part of the product. */
export function SimulationControls({
  name,
  value,
  onChange,
}: {
  name: string
  value: SimulatedOutcome
  onChange: (value: SimulatedOutcome) => void
}) {
  return (
    <fieldset className="border-ink-subtle flex flex-col gap-2 border-2 border-dashed p-4">
      <legend className="text-ink-muted px-1 font-mono text-xs tracking-label uppercase">
        Control del prototipo · resultado del envío simulado
      </legend>
      <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
        {(
          [
            ['success', 'Simular envío correcto'],
            ['error', 'Simular error del servidor'],
          ] as const
        ).map(([option, label]) => (
          <label key={option} className="flex cursor-pointer items-center gap-2">
            <input
              type="radio"
              name={name}
              value={option}
              checked={value === option}
              onChange={() => onChange(option)}
              className="accent-ink size-5"
            />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
