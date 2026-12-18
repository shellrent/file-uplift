import config from './playwright.config.mjs'

// The built documentation site (npm run docs:build), served by vitepress preview on port 4195.
export default {
  ...config,
  testDir: './tests/site',
  outputDir: 'test-results/site',
  use: { ...config.use, baseURL: 'http://127.0.0.1:4195', locale: 'en-US' },
  webServer: {
    command: 'vitepress preview --port 4195',
    url: 'http://127.0.0.1:4195/',
    reuseExistingServer: false
  }
}
