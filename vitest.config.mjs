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
      reportsDirectory: 'coverage'
      // Thresholds are introduced with the first component, just below the measured
      // values, and are only ever raised (see AGENTS.md).
    }
  }
})
