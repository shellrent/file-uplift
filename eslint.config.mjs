import js from '@eslint/js'
import globals from 'globals'

export default [
  { ignores: ['dist/**', '.cache/**', '.npm/**', 'coverage/**', 'playwright-report/**', 'test-results/**', '.vitepress/dist/**', '.vitepress/cache/**'] },
  js.configs.recommended,
  {
    files: ['**/*.{js,mjs}'],
    languageOptions: { ecmaVersion: 'latest' },
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    rules: {
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }]
    }
  },
  {
    files: ['js/**/*.js', 'examples/**/*.js', 'tests/browser/**/*.js', 'tests/integrations/browser.spec.js', 'tests/site/**/*.js', 'site/**/*.js', '.vitepress/theme/**/*.js'],
    languageOptions: { globals: globals.browser }
  },
  {
    files: ['build/**/*.mjs', '*.config.mjs', '.vitepress/*.mjs', 'examples/**/*.mjs', 'tests/**/*.{js,mjs}'],
    languageOptions: { globals: globals.node }
  },
  {
    // Unit tests of the DOM logic, in jsdom.
    files: ['tests/unit/**/*-dom.test.js'],
    languageOptions: { globals: globals.browser }
  }
]
