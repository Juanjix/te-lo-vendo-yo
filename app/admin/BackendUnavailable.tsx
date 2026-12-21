/** Shown when SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY are missing or the local stack is down. */
export function BackendUnavailable() {
  return (
    <section
      aria-labelledby="backend-off"
      className="border-ink bg-paper-sunken flex max-w-text flex-col gap-3 border-l-4 px-5 py-4"
    >
      <h2 id="backend-off" className="text-xl font-semibold">
        El backend no está disponible
      </h2>
      <p>
        Este entorno necesita <code className="font-mono">SUPABASE_URL</code> y{' '}
        <code className="font-mono">SUPABASE_PUBLISHABLE_KEY</code>. Si ya están definidas, puede
        ser una falla momentánea: actualizá la página en unos minutos (ver README, «Supabase»).
      </p>
    </section>
  )
}
