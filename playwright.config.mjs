import { defineConfig } from '@playwright/test'

// Port 4193 avoids clashing with tick-tock-picker (4173) and super-select (4183)
// when they run locally at the same time.
const reporter = process.env.CI ?
  [['list'], ['junit', { outputFile: process.env.PLAYWRIGHT_JUNIT_OUTPUT_FILE || 'test-results/junit/browser.xml' }]] :
  'list'

export default defineConfig({
  testDir: './tests/browser',
  fullyParallel: true,
  workers: 2,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter,
  use: {
    baseURL: 'http://127.0.0.1:4193',
    locale: 'it-IT',
    timezoneId: 'Europe/Rome',
    viewport: { width: 1280, height: 900 },
    trace: 'retain-on-failure'
  },
  projects: ['chromium', 'firefox', 'webkit'].map(browserName => ({ name: browserName, use: { browserName } })),
  webServer: {
    command: 'vite --host 127.0.0.1 --port 4193 --strictPort',
    url: 'http://127.0.0.1:4193/examples/',
    reuseExistingServer: false
  }
})
