import { defineConfig, devices } from '@playwright/test'

/**
 * E2E configuration. CI installs the Playwright browsers for all three engines.
 * Locally, if the bundled browsers cannot be downloaded, point PLAYWRIGHT_CHROMIUM_EXECUTABLE
 * to an installed Chrome/Chromium (see README). Firefox and WebKit have no such fallback.
 */
const PORT = Number(process.env.E2E_PORT ?? 3400)
const STUB_PORT = Number(process.env.E2E_AUTH_STUB_PORT ?? 54399)
const TLS_PORT = Number(process.env.E2E_TLS_PORT ?? 3443)
// The app reaches the local Supabase through a proxy that can lose or delay one answer on demand.
const FAULT_PORT = Number(process.env.E2E_FAULT_PORT ?? 54398)
const REAL = process.env.TLV_E2E_SUPABASE === '1'
const chromiumExecutable = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
const chromiumLaunch = chromiumExecutable
  ? { launchOptions: { executablePath: chromiumExecutable } }
  : {}

// WebKit needs HTTPS (see tests/e2e/support/https-proxy.mjs).
const overTls = { baseURL: `https://localhost:${TLS_PORT}`, ignoreHTTPSErrors: true }

// The suite signs in with synthetic accounts and publishes synthetic listings: localhost only.
if (process.env.TLV_E2E_SUPABASE === '1') {
  const target = new URL(process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321')
  if (!['127.0.0.1', 'localhost'].includes(target.hostname))
    throw new Error(`Las pruebas E2E solo corren contra un Supabase local, no ${target.hostname}.`)
}

export default defineConfig({
  // Against the local Supabase, a query of milliseconds can wait seconds when Docker is starved: the
  // same checks, with more patience. Without a database, the default limits stay.
  ...(process.env.TLV_E2E_SUPABASE ? { timeout: 90_000, expect: { timeout: 20_000 } } : {}),
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : 2,
  reporter: [['list'], ['json', { outputFile: 'test-results/e2e-results.json' }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1440, height: 900 },
        ...chromiumLaunch,
      },
    },
    {
      name: 'mobile-chromium',
      use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 }, ...chromiumLaunch },
    },
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'], viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'], viewport: { width: 1440, height: 900 }, ...overTls },
    },
    {
      name: 'mobile-webkit',
      use: { ...devices['iPhone 14'], viewport: { width: 390, height: 844 }, ...overTls },
    },
  ],
  webServer: [
    ...(REAL
      ? [
          {
            command: `node tests/e2e/support/fault-proxy.mjs`,
            url: `http://127.0.0.1:${FAULT_PORT}/__health`,
            reuseExistingServer: !process.env.CI,
            env: {
              FAULT_PORT: String(FAULT_PORT),
              UPSTREAM: process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321',
            },
          },
        ]
      : []),
    {
      // Rejection-only stand-in for Supabase Auth (see tests/e2e/support/supabase-auth-stub.mjs).
      command: `node tests/e2e/support/supabase-auth-stub.mjs`,
      url: `http://127.0.0.1:${STUB_PORT}/health`,
      reuseExistingServer: !process.env.CI,
      env: { STUB_PORT: String(STUB_PORT) },
    },
    {
      command: `pnpm build && pnpm start --port ${PORT}`,
      url: `http://localhost:${PORT}/vender`,
      timeout: 240_000,
      reuseExistingServer: !process.env.CI,
      env: {
        TLV_ENABLE_DESIGN_LAB: 'true',
        TLV_ENABLE_PROTOTYPES: 'true',
        TLV_ENABLE_OWNER_PORTAL: 'true',
        TLV_ENABLE_INQUIRIES: 'true',
        TLV_ENABLE_SELLER_REQUESTS: 'true',
        // Synthetic number: tests read the link, they never open it.
        TLV_CONTACT_WHATSAPP: '573000000000',
        TLV_INDEXING: 'disallow',
        // TLV_E2E_SUPABASE=1 runs against the real local stack (`pnpm db:start`).
        ...(process.env.TLV_E2E_SUPABASE === '1'
          ? {
              SUPABASE_URL: `http://127.0.0.1:${FAULT_PORT}`,
              SUPABASE_PUBLISHABLE_KEY: process.env.SUPABASE_PUBLISHABLE_KEY ?? '',
            }
          : {
              SUPABASE_URL: `http://127.0.0.1:${STUB_PORT}`,
              SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_e2e_negative_stub',
            }),
        TLV_ALLOW_LOCAL_SUPABASE: 'true',
      },
    },
    {
      command: `node tests/e2e/support/https-proxy.mjs`,
      url: `https://localhost:${TLS_PORT}/vender`,
      ignoreHTTPSErrors: true,
      timeout: 240_000,
      reuseExistingServer: !process.env.CI,
      env: { PROXY_PORT: String(TLS_PORT), UPSTREAM_PORT: String(PORT) },
    },
  ],
})
