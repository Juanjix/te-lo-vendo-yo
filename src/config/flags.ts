/**
 * Feature flags for internal, non-public routes.
 * Development: always enabled. Production builds: disabled unless explicitly enabled.
 * Flags are read at request time (pages are dynamically rendered because of the nonce CSP).
 */
type Env = Readonly<Record<string, string | undefined>>

function enabledOutsideDevelopment(env: Env, key: string): boolean {
  if (env.NODE_ENV !== 'production') return true
  return env[key] === 'true'
}

export function isDesignLabEnabled(env: Env = process.env): boolean {
  return enabledOutsideDevelopment(env, 'TLV_ENABLE_DESIGN_LAB')
}

export function arePrototypesEnabled(env: Env = process.env): boolean {
  return enabledOutsideDevelopment(env, 'TLV_ENABLE_PROTOTYPES')
}

/** Indexing is allowed only when explicitly set to "allow" (approved production). */
export function isIndexingAllowed(env: Env = process.env): boolean {
  return env.TLV_INDEXING === 'allow'
}
