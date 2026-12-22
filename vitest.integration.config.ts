import path from 'node:path'
import { defineConfig } from 'vitest/config'

/**
 * Tests against the REAL local Supabase APIs (see tests/integration). Never part of `pnpm test`:
 * they need the local stack with the synthetic seed, and they refuse any other host.
 */
export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src'),
      'server-only': path.resolve(import.meta.dirname, 'tests/integration/support/empty.ts'),
    },
  },
  test: {
    environment: 'node',
    include: ['tests/integration/**/*.test.ts'],
    // The files share the seeded staff account: Auth deadlocks (40P01) when several workers
    // challenge the same second factor at once. One file at a time.
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
})
