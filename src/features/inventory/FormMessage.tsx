import type { ActionState } from './actions'

export function FormMessage({ state }: { state: ActionState }) {
  if (!state.message) return null
  return state.ok ? (
    <p
      role="status"
      className="border-success bg-success-bg border-l-4 px-4 py-3 text-sm font-semibold"
    >
      {state.message}
    </p>
  ) : (
    <p
      role="alert"
      className="border-danger bg-danger-bg border-l-4 px-4 py-3 text-sm font-semibold"
    >
      {state.message}
    </p>
  )
}
