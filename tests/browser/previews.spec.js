import { expect, test } from '@playwright/test'
import { collectErrors, ESM, open } from './support/page.js'

// The previews and the zoom (GH-6) in the three engines: each type of file, limits, icons,
// actions, removal, sorting by mouse and keyboard, zoom with the keyboard, revoked object
// URLs, and HTML or markup in a file name or in a text preview.
const STYLES = '<script type="module">import "/scss/file-uplift.scss"</script>'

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
    body: `<main style="max-width: 48rem; padding: 1rem"><label for="field">Documents</label>
      <input id="field" type="file" name="docs[]" multiple></main>`
  })
  await page.waitForFunction(() => window.api)
  await page.evaluate(config => {
    const { FileUplift } = window.api
    const input = document.getElementById('field')
    window.events = []
    for (const name of FileUplift.EVENTS) {
      input.addEventListener(FileUplift.eventName(name), event => window.events.push([name, event.previewId ?? event.id ?? null]))
    }
    window.instance = new FileUplift(input, { locale: 'en-US', uploadUrl: '/examples/api/upload', ...config })
  }, config)
}

// Files made in the page: a real PNG from a canvas, and the given texts.
const choose = (page, files) => page.evaluate(async files => {
  const transfer = new DataTransfer()
  for (const [name, type, content] of files) {
    let body = content
    if (type === 'image/png') {
      const canvas = Object.assign(document.createElement('canvas'), { width: 40, height: 30 })
      body = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
    }
    transfer.items.add(new File([body], name, { type }))
  }
  const input = document.getElementById('field')
  input.files = transfer.files
  input.dispatchEvent(new Event('change', { bubbles: true }))
}, files)

const frames = page => page.locator('.file-uplift-frame')
const captions = page => frames(page).locator('.file-uplift-frame-caption')
const events = page => page.evaluate(() => window.events.splice(0).map(([name]) => name))

test('each type of file gets its preview, the others an icon', async ({ page }) => {
  await field(page, { maxFilePreviewSize: 1 })
  await choose(page, [
    ['photo.png', 'image/png'],
    ['notes.txt', 'text/plain', 'Hello\nworld'],
    ['page.html', 'text/html', '<h3>Title</h3><p>Text</p>'],
    ['doc.pdf', 'application/pdf', '%PDF-1.4'],
    ['song.mp3', 'audio/mpeg', 'ID3'],
    ['clip.mp4', 'video/mp4', 'x'],
    ['archive.zip', 'application/zip', 'PK'],
    ['big.txt', 'text/plain', 'x'.repeat(2048)]
  ])
  await expect(captions(page)).toHaveText(['photo.png', 'notes.txt', 'page.html', 'doc.pdf', 'song.mp3', 'clip.mp4', 'archive.zip', 'big.txt'])
  await expect(frames(page).nth(0).locator('img')).toHaveJSProperty('complete', true)
  expect(await frames(page).nth(0).locator('img').evaluate(image => image.naturalWidth)).toBe(40)
  await expect(frames(page).nth(1).locator('textarea')).toHaveValue('Hello\nworld')
  await expect(frames(page).nth(2).locator('.file-uplift-preview-html h3')).toHaveText('Title')
  await expect(frames(page).nth(3).locator('object[type="application/pdf"]')).toHaveCount(1)
  await expect(frames(page).nth(4).locator('audio[controls]')).toHaveCount(1)
  await expect(frames(page).nth(5).locator('video[controls]')).toHaveCount(1)
  // An archive, and a text above maxFilePreviewSize (KB), show the icon.
  for (const index of [6, 7]) await expect(frames(page).nth(index).locator('.file-uplift-frame-icon')).toHaveCount(1)
  await expect(page.locator('.file-uplift-preview-status')).toBeHidden()
  const names = await events(page)
  expect(names.filter(name => name === 'fileloaded')).toHaveLength(8)
  expect(names).toContain('fileimageloaded')
  expect(names).toContain('fileimagesloaded')
})

test('markup in a file name or in a preview is text, or passes through the sanitizer', async ({ page }) => {
  await field(page)
  await page.evaluate(() => {
    window.alerted = false
    window.alert = () => {
      window.alerted = true
    }
  })
  await choose(page, [
    ['<img src=x onerror=alert(1)>.txt', 'text/plain', '<script>alert(1)</script>'],
    ['page.html', 'text/html', '<img src=x onerror=alert(1)><p onclick="alert(1)">Safe</p><script>alert(1)</script><a href="javascript:alert(1)">link</a>'],
    ['icon.svg', 'image/svg+xml', '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>']
  ])
  await expect(frames(page).nth(1).locator('.file-uplift-preview-html p')).toHaveText('Safe')
  await page.waitForTimeout(300)
  expect(await page.evaluate(() => window.alerted)).toBe(false)
  await expect(captions(page).first()).toHaveText('_img src_x onerror_alert_1__.txt')
  await expect(frames(page).nth(0).locator('textarea')).toHaveValue('<script>alert(1)</script>')
  expect(await frames(page).nth(1).locator('.file-uplift-preview-html').innerHTML()).not.toMatch(/onerror|onclick|<script|javascript:/)
  // An SVG is shown as an image: its scripts do not run.
  await expect(frames(page).nth(2).locator('img')).toHaveCount(1)
})

test('remove, upload and retry from a frame; the object URL is revoked', async ({ page }) => {
  await field(page, { uploadUrl: '/examples/api/upload-error' })
  await choose(page, [['a.png', 'image/png'], ['b.txt', 'text/plain', 'b'], ['c.txt', 'text/plain', 'c']])
  await expect(frames(page)).toHaveCount(3)
  const url = await frames(page).nth(0).locator('img').getAttribute('src')
  await frames(page).nth(0).getByRole('button', { name: 'Remove file' }).click()
  await expect(captions(page)).toHaveText(['b.txt', 'c.txt'])
  await expect(frames(page).nth(0).getByRole('button', { name: 'Remove file' })).toBeFocused()
  expect(await page.evaluate(url => fetch(url).then(() => 'loaded', () => 'revoked'), url)).toBe('revoked')
  await frames(page).nth(0).getByRole('button', { name: 'Upload file' }).click()
  await expect(frames(page).nth(0)).toHaveAttribute('data-file-uplift-status', 'error')
  await expect(frames(page).nth(0).getByRole('button', { name: 'Retry upload' })).toBeVisible()
  await expect(frames(page).nth(1)).toHaveAttribute('data-file-uplift-status', 'new')
  const names = await events(page)
  expect(names).toEqual(expect.arrayContaining(['filepreremove', 'fileremoved', 'filepreajax', 'filepreupload', 'fileuploaderror']))
  expect(names).not.toContain('filebatchpreupload')
})

test('the frames are sorted by mouse with the handle and by keyboard', async ({ page }) => {
  await field(page, { uploadUrl: null })
  await choose(page, [['a.txt', 'text/plain', 'a'], ['b.txt', 'text/plain', 'b'], ['c.txt', 'text/plain', 'c']])
  await expect(captions(page)).toHaveText(['a.txt', 'b.txt', 'c.txt'])
  await frames(page).nth(0).getByRole('button', { name: 'Move / Rearrange' }).dragTo(frames(page).nth(2), { targetPosition: { x: 200, y: 20 } })
  await expect(captions(page)).toHaveText(['b.txt', 'c.txt', 'a.txt'])
  const handle = frames(page).nth(2).getByRole('button', { name: 'Move / Rearrange' })
  await handle.focus()
  await page.keyboard.press('ArrowLeft')
  await expect(captions(page)).toHaveText(['b.txt', 'a.txt', 'c.txt'])
  await expect(frames(page).nth(1).getByRole('button', { name: 'Move / Rearrange' })).toBeFocused()
  // The form sends the files in the new order.
  expect(await page.evaluate(() => [...document.getElementById('field').files].map(file => file.name))).toEqual(['b.txt', 'a.txt', 'c.txt'])
  expect((await events(page)).filter(name => name === 'filesorted')).toHaveLength(2)
  await expect(page.locator('.file-uplift-live')).toHaveText('"a.txt" moved to position 2 of 3.')
})

test('the zoom opens in a dialog, moves with the arrows and closes with Escape back to the button', async ({ page }) => {
  await field(page)
  await choose(page, [['a.png', 'image/png'], ['b.txt', 'text/plain', 'Text b']])
  const zoomButton = frames(page).nth(0).getByRole('button', { name: 'View Details' })
  await zoomButton.click()
  await expect(page.getByRole('dialog', { name: 'Detailed Preview a.png' })).toBeVisible()
  // The name of the dialog follows the file shown.
  const dialog = page.locator('dialog.file-uplift-zoom')
  await expect(dialog.locator('.file-uplift-zoom-content img')).toHaveCount(1)
  await page.keyboard.press('ArrowRight')
  await expect(dialog.locator('.file-uplift-zoom-title')).toHaveText('b.txt')
  await expect(dialog.locator('.file-uplift-zoom-content textarea')).toHaveValue('Text b')
  await page.keyboard.press('ArrowLeft')
  await expect(dialog.locator('.file-uplift-zoom-title')).toHaveText('a.png')
  await dialog.getByRole('button', { name: 'Toggle borderless mode' }).click()
  await expect(dialog.getByRole('button', { name: 'Toggle borderless mode' })).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(zoomButton).toBeFocused()
  // The browser hides the dialog and moves the focus before its `close` event.
  await page.waitForFunction(() => window.events.some(([name]) => name === 'filezoomhidden'))
  expect((await events(page)).filter(name => name.startsWith('filezoom'))).toEqual(['filezoomshow', 'filezoomshown', 'filezoomnext', 'filezoomprev', 'filezoomhide', 'filezoomhidden'])
})

test('clear and dispose revoke the object URLs and remove the zoom', async ({ page }) => {
  await field(page)
  await choose(page, [['a.png', 'image/png'], ['b.png', 'image/png']])
  await expect(frames(page)).toHaveCount(2)
  const urls = await frames(page).locator('img').evaluateAll(images => images.map(image => image.src))
  await page.getByRole('button', { name: 'Remove', exact: true }).click()
  await expect(frames(page)).toHaveCount(0)
  for (const url of urls) {
    expect(await page.evaluate(url => fetch(url).then(() => 'loaded', () => 'revoked'), url)).toBe('revoked')
  }
  await choose(page, [['c.png', 'image/png']])
  await frames(page).nth(0).getByRole('button', { name: 'View Details' }).click()
  const url = await frames(page).locator('img').getAttribute('src')
  await page.evaluate(() => window.instance.dispose())
  await expect(page.locator('dialog')).toHaveCount(0)
  expect(await page.evaluate(url => fetch(url).then(() => 'loaded', () => 'revoked'), url)).toBe('revoked')
})
