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
      // the values measured with forms and lifecycle (GH-4) and are only ever raised (see AGENTS.md).
      thresholds: { statements: 95, branches: 91, functions: 97, lines: 96 }
    }
  }
})
