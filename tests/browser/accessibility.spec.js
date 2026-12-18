import { expect, test } from '@playwright/test'
import { axeViolations } from './support/axe.js'
import { collectErrors, ESM, open } from './support/page.js'

// WCAG 2.2 AA with axe (GH-5): both variants, light and dark, with the fields at rest, the
// drop zone while dragging, the errors, the progress, the sizes and a disabled field.
const MARKUP = `
  <form id="form">
    <label for="zone">Attachments</label>
    <input id="zone" type="file" multiple data-file-uplift data-file-uplift-locale="en-US"
      data-file-uplift-upload-url="/examples/api/upload" data-file-uplift-browse-on-zone-click data-file-uplift-max-file-count="1">
    <label for="single">Document</label>
    <input id="single" type="file" required data-file-uplift data-file-uplift-locale="en-US" data-file-uplift-field-size="sm">
    <label for="progress">Contract</label>
    <input id="progress" type="file" data-file-uplift data-file-uplift-locale="en-US" data-file-uplift-field-size="lg"
      data-file-uplift-upload-url="/examples/api/upload" data-file-uplift-show-preview="false">
    <label for="disabled">Disabled</label>
    <input id="disabled" type="file" disabled data-file-uplift data-file-uplift-locale="en-US">
    <button>Send</button>
  </form>`

let errors
test.afterEach(() => {
  expect(errors).toEqual([])
})

for (const theme of ['', 'themes/bootstrap/']) {
  for (const scheme of ['light', 'dark']) {
    test.describe(`${theme || 'default theme'}, ${scheme}`, () => {
      test.beforeEach(async ({ page }) => {
        errors = collectErrors(page)
        // The colors are read at their final value, without transitions.
        await page.emulateMedia({ reducedMotion: 'reduce' })
        await open(page, {
          head: `<link rel="stylesheet" href="/dist/css/${theme}file-uplift.css">${ESM}`,
          html: `data-file-uplift-theme="${scheme}"`,
          // The page follows the scheme too, as an application with a dark theme does.
          body: `<main id="app" style="color-scheme: ${scheme}; background: Canvas; color: CanvasText; padding: 1rem">${MARKUP}</main>`
        })
        await page.waitForFunction(() => window.api && document.querySelectorAll('.file-uplift').length === 4)
      })

      test('the fields at rest and the drop zone while dragging', async ({ page }) => {
        expect(await axeViolations(page, '.file-uplift')).toEqual([])
        await page.evaluate(() => document.querySelector('.file-uplift-drop-zone').classList.add('file-uplift-highlighted'))
        expect(await axeViolations(page, '.file-uplift')).toEqual([])
      })

      test('the errors, the required field and the files chosen', async ({ page }) => {
        const text = name => ({ name, mimeType: 'text/plain', buffer: Buffer.from(name) })
        await page.setInputFiles('#zone', [text('a.txt'), text('b.txt')])
        await page.getByRole('button', { name: 'Send' }).click()
        await expect(page.locator('.file-uplift:has(#single) .file-uplift-error')).toBeVisible()
        await expect(page.locator('.file-uplift:has(#zone) .file-uplift-error')).toBeVisible()
        expect(await axeViolations(page, '.file-uplift')).toEqual([])
      })

      test('the progress while uploading, at the end and on error', async ({ page }) => {
        await page.setInputFiles('#progress', [{ name: 'contract.pdf', mimeType: 'application/pdf', buffer: Buffer.from('x') }])
        for (const state of ['active', 'complete', 'error']) {
          await page.evaluate(state => {
            const field = window.api.FileUplift.getInstance('#progress')
            field._showProgress(state === 'active' ? 40 : 100, { active: null, complete: 'Done', error: 'Error' }[state], state)
          }, state)
          expect(await axeViolations(page, '.file-uplift'), state).toEqual([])
        }
      })
    })
  }
}
