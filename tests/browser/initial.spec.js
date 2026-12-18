import { expect, test } from '@playwright/test'
import { collectErrors, ESM, open } from './support/page.js'

// The files already on the server (GH-7) in the three engines, against the simulated routes:
// initial files as markup and as data, download, delete accepted, refused and canceled,
// overwriteInitial on and off, counts with the initial files, preview from the upload answer.
const STYLES = '<script type="module">import "/scss/file-uplift.scss"</script>'
const IMAGE = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEklEQVR4nGPgzfvLm/rPwMDAAAAfqgW0XIq7hgAAAABJRU5ErkJggg=='
const STORED = {
  initialPreview: [IMAGE, `<img src="${IMAGE}" alt="Logo">`],
  initialPreviewConfig: [
    { caption: 'photo.png', size: 2048, key: 'photo-1', url: '/examples/api/delete', previewAsData: true, extra: { kind: 'photo' } },
    { caption: 'logo.png', key: 'logo-2', url: '/examples/api/delete-error', downloadUrl: false }
  ],
  initialPreviewDownloadUrl: IMAGE,
  uploadUrl: '/examples/api/upload-preview'
}

let errors
test.beforeEach(({ page }) => {
  errors = collectErrors(page)
})
test.afterEach(() => {
  expect(errors).toEqual([])
})

const field = async (page, config = {}) => {
  await open(page, {
    head: ESM + STYLES,
    body: `<main style="max-width: 48rem; padding: 1rem"><label for="field">Attachments</label>
      <input id="field" type="file" name="docs[]" multiple></main>`
  })
  await page.waitForFunction(() => window.api)
  await page.evaluate(config => {
    const { FileUplift } = window.api
    const input = document.getElementById('field')
    window.events = []
    for (const name of FileUplift.EVENTS) {
      input.addEventListener(FileUplift.eventName(name), event => window.events.push({ name, key: event.key, message: event.message, response: event.response }))
    }
    window.instance = new FileUplift(input, { locale: 'en-US', ...config })
  }, { ...STORED, ...config })
}

const frames = page => page.locator('.file-uplift-frame')
const captions = page => frames(page).locator('.file-uplift-frame-caption')
const events = (page, pattern) => page.evaluate(() => window.events.splice(0)).then(list => list.filter(event => pattern.test(event.name)))
const text = name => ({ name, mimeType: 'text/plain', buffer: Buffer.from(name) })

test('the files on the server show as data and as markup, with download, zoom and size', async ({ page }) => {
  await field(page)
  await expect(captions(page)).toHaveText(['photo.png', 'logo.png'])
  await expect(frames(page).nth(0).locator('img')).toHaveAttribute('src', IMAGE)
  await expect(frames(page).nth(1).getByRole('img', { name: 'Logo' })).toBeVisible()
  await expect(frames(page).nth(0).locator('.file-uplift-frame-size')).toHaveText('2 KB')
  await expect(frames(page).nth(0).getByRole('link', { name: 'Download file' })).toHaveAttribute('href', IMAGE)
  await expect(frames(page).nth(1).getByRole('link', { name: 'Download file' })).toHaveCount(0)
  await expect(page.locator('.file-uplift-caption-name')).toHaveText('2 files selected')
  await frames(page).nth(1).getByRole('button', { name: 'View Details' }).click()
  await expect(page.getByRole('dialog', { name: 'Detailed Preview logo.png' })).toBeVisible()
  await page.keyboard.press('Escape')
})

test('delete accepted, refused and canceled', async ({ page }) => {
  await field(page)
  await page.evaluate(() => {
    document.getElementById('field').addEventListener('filebeforedelete.file-uplift', event => {
      if (window.refuseDelete) {
        event.preventDefault()
        event.message = 'Not this one.'
      }
    })
  })
  await page.evaluate(() => {
    window.refuseDelete = true
  })
  await frames(page).nth(0).getByRole('button', { name: 'Remove file' }).click()
  await expect(page.locator('.file-uplift-error-list li')).toHaveText('Not this one.')
  await page.evaluate(() => {
    window.refuseDelete = false
  })
  await frames(page).nth(1).getByRole('button', { name: 'Remove file' }).click()
  await expect(page.locator('.file-uplift-error-list li')).toHaveText('The file could not be deleted.')
  await expect(captions(page)).toHaveText(['photo.png', 'logo.png'])
  await frames(page).nth(0).getByRole('button', { name: 'Remove file' }).click()
  await expect(captions(page)).toHaveText(['logo.png'])
  const list = await events(page, /delete/)
  expect(list.map(event => event.name)).toEqual(['filebeforedelete', 'filebeforedelete', 'filepredelete', 'filedeleteerror', 'filebeforedelete', 'filepredelete', 'filedeleted'])
  // The simulated server received the key, form-encoded with the extra data.
  expect(list.at(-1)).toMatchObject({ key: 'photo-1', response: { deleted: 'photo-1' } })
  expect(await page.evaluate(() => window.instance.getPreview().config.map(item => item.key))).toEqual(['logo-2'])
})

test('a new choice replaces the files on the server with overwriteInitial, or joins them and counts with them', async ({ page }) => {
  await field(page)
  await page.setInputFiles('#field', [text('new.txt')])
  await expect(captions(page)).toHaveText(['new.txt'])
  await page.evaluate(() => window.instance.reset())
  await expect(captions(page)).toHaveText(['photo.png', 'logo.png'])
  await field(page, { overwriteInitial: false, validateInitialCount: true, maxFileCount: 3 })
  await page.setInputFiles('#field', [text('a.txt')])
  await expect(captions(page)).toHaveText(['photo.png', 'logo.png', 'a.txt'])
  await expect(page.locator('.file-uplift-caption-name')).toHaveText('3 files selected')
  await page.setInputFiles('#field', [text('b.txt')])
  await expect(page.locator('.file-uplift-error-list li')).toHaveText('Number of files selected for upload (4) exceeds maximum allowed limit of 3.')
  await field(page, { overwriteInitial: false, maxTotalFileCount: 3 })
  await page.setInputFiles('#field', [text('a.txt'), text('b.txt')])
  await expect(page.locator('.file-uplift-error-list li')).toHaveText('You can upload a maximum of 3 files (4 files detected).')
})

test('the upload answer turns the uploaded files into files on the server, deletable', async ({ page }) => {
  await field(page, { initialPreview: [], initialPreviewConfig: [], overwriteInitial: false })
  await page.setInputFiles('#field', [text('a.txt'), text('b.txt')])
  await page.getByRole('button', { name: 'Upload', exact: true }).click()
  await page.waitForFunction(() => window.events.some(event => event.name === 'filebatchuploadcomplete'))
  await expect(captions(page)).toHaveText(['a.txt', 'b.txt'])
  await expect(frames(page).nth(0)).toHaveAttribute('data-file-uplift-status', 'initial')
  await expect(frames(page).nth(0).locator('img')).toHaveCount(1)
  expect(await page.evaluate(() => window.instance.getPreview().config.map(item => item.key))).toEqual(['stored-1-a.txt', 'stored-1-b.txt'])
  await frames(page).nth(1).getByRole('button', { name: 'Remove file' }).click()
  await expect(captions(page)).toHaveText(['a.txt'])
})
