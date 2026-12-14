import { defineConfig, devices } from '@playwright/test'

/**
 * E2E configuration. CI installs the Playwright browsers for all three engines.
 * Locally, if the bundled browsers cannot be downloaded, point PLAYWRIGHT_CHROMIUM_EXECUTABLE
 * to an installed Chrome/Chromium (see README). Firefox and WebKit have no such fallback.
 */
const PORT = Number(process.env.E2E_PORT ?? 3400)
const chromiumExecutable = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
const chromiumLaunch = chromiumExecutable
  ? { launchOptions: { executablePath: chromiumExecutable } }
  : {}

export default defineConfig({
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
      use: { ...devices['Desktop Safari'], viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'mobile-webkit',
      use: { ...devices['iPhone 14'], viewport: { width: 390, height: 844 } },
    },
  ],
  webServer: {
    command: `pnpm build && pnpm start --port ${PORT}`,
    url: `http://localhost:${PORT}/vender`,
    timeout: 240_000,
    reuseExistingServer: !process.env.CI,
    env: { TLV_ENABLE_DESIGN_LAB: 'true', TLV_ENABLE_PROTOTYPES: 'true', TLV_INDEXING: 'disallow' },
  },
})
