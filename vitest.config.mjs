import process from 'node:process'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.js'],
    reporters: process.env.CI ?
      ['default', ['junit', { outputFile: 'test-results/junit/unit.xml' }]] :
      ['default'],
    coverage: {
      provider: 'v8',
      include: ['js/src/**/*.js'],
      reporter: ['text-summary', 'html', 'cobertura'],
      reportsDirectory: 'coverage',
      // Unit coverage only, Playwright does not contribute here. The DOM logic is also
      // covered by unit tests in jsdom (`// @vitest-environment jsdom` in the file);
      // layout and real input stay in the browser suites. The thresholds sit just below
      // the values measured with the foundations (GH-1) and are only ever raised (see AGENTS.md).
      thresholds: { statements: 91, branches: 85, functions: 93, lines: 91 }
    }
  }
})
