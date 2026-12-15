/** Shown when SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY are missing or the local stack is down. */
export function BackendUnavailable() {
  return (
    <section
      aria-labelledby="backend-off"
      className="border-ink bg-paper-sunken flex max-w-text flex-col gap-3 border-l-4 px-5 py-4"
    >
      <h2 id="backend-off" className="text-xl font-semibold">
        El backend local no está disponible
      </h2>
      <p>
        Levantá Supabase con <code className="font-mono">pnpm db:start</code> y definí{' '}
        <code className="font-mono">SUPABASE_URL</code> y{' '}
        <code className="font-mono">SUPABASE_PUBLISHABLE_KEY</code> en{' '}
        <code className="font-mono">.env.local</code> (ver README, «Base de datos local»).
      </p>
    </section>
  )
}
