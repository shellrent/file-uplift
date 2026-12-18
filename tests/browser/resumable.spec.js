import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { axeViolations } from './support/axe.js'
import { collectErrors, ESM, open } from './support/page.js'

// Parallel and resumable uploads (GH-12) in the three engines, against the simulated routes
// that keep the chunks in memory. The names of the files are unique: the server is shared.
const STYLES = '<script type="module">import "/scss/file-uplift.scss"</script>'
const API = '/examples/api'
const KB = 1024

let errors
test.beforeEach(({ page }) => {
  errors = collectErrors(page)
})
test.afterEach(() => {
  expect(errors).toEqual([])
})

const field = async (page, config) => {
  await open(page, {
    head: ESM + STYLES,
    body: '<main style="max-width: 48rem; padding: 1rem"><label for="field">Documents</label><input id="field" type="file" name="docs[]" multiple></main>'
  })
  await page.waitForFunction(() => window.api)
  await page.evaluate(config => {
    const { FileUplift } = window.api
    const input = document.getElementById('field')
    window.events = []
    for (const name of FileUplift.EVENTS) {
      input.addEventListener(FileUplift.eventName(name), event => window.events.push({ name, chunk: event.chunkIndex, retry: event.retry, response: event.response, percent: event.percent, message: event.message }))
    }
    window.instance = new FileUplift(input, { locale: 'en-US', ...config })
  }, config)
}
const resumable = (page, query = '', options = {}, config = {}) => field(page, {
  uploadUrl: `${API}/upload-chunk${query}`, enableResumableUpload: true,
  resumableUploadOptions: { testUrl: `${API}/upload-chunk-test`, chunkSize: 64, maxThreads: 2, showErrorLog: false, ...options }, ...config
})
const large = (size = 300 * KB) => ({ name: `${randomUUID()}.bin`, mimeType: 'application/octet-stream', buffer: Buffer.alloc(size, 7) })
const recorded = (page, name) => page.evaluate(name => window.events.filter(event => event.name === name), name)
const button = (page, name) => page.getByRole('button', { name, exact: true })
const bar = page => page.locator('.file-uplift > .file-uplift-progress .file-uplift-progress-bar')

test('a large file arrives whole in chunks', async ({ page }) => {
  await resumable(page)
  const file = large()
  await page.setInputFiles('#field', file)
  await button(page, 'Upload').click()
  await expect(bar(page)).toHaveText('Done')
  const [uploaded] = await recorded(page, 'fileuploaded')
  expect(uploaded.response).toMatchObject({ complete: true, received: 5, size: file.buffer.length })
  expect((await recorded(page, 'filechunksuccess')).map(event => event.chunk).sort()).toEqual([0, 1, 2, 3, 4])
  await expect(page.locator('.file-uplift-frame')).toHaveAttribute('data-file-uplift-status', 'success')
})

test('pause keeps what was sent, resume sends the rest', async ({ page }) => {
  await resumable(page, '?delay=900', { maxThreads: 1, testUrl: null })
  const file = large(4 * 64 * KB)
  await page.setInputFiles('#field', file)
  await button(page, 'Upload').click()
  await page.waitForFunction(() => window.events.filter(event => event.name === 'filechunksuccess').length === 1)
  await button(page, 'Pause').click()
  await expect(bar(page)).toHaveText('Paused')
  // The text is readable whatever the percent.
  expect(await bar(page).evaluate(node => {
    node.style.setProperty('--file-uplift-progress', '1%')
    node.style.transition = 'none'
    return node.scrollWidth <= node.clientWidth
  })).toBe(true)
  await expect(button(page, 'Upload')).toBeHidden()
  await expect(button(page, 'Resume')).toBeFocused()
  expect(await page.locator('#field').isDisabled()).toBe(false)
  expect((await axeViolations(page, '.file-uplift')).map(({ id, nodes }) => [id, nodes.length])).toEqual([])
  const [paused] = await recorded(page, 'fileuploadpaused')
  expect(paused.percent).toBeGreaterThanOrEqual(25)
  const received = (await recorded(page, 'filechunksuccess')).map(event => event.chunk)
  await page.evaluate(() => window.events.splice(0))
  await button(page, 'Resume').click()
  await expect(bar(page)).toHaveText('Done', { timeout: 15_000 })
  expect((await recorded(page, 'fileuploaded'))[0].response).toMatchObject({ complete: true, size: file.buffer.length })
  const again = (await recorded(page, 'filechunkbeforesend')).map(event => event.chunk)
  // The chunk in progress at the pause is sent again, those received are not.
  expect(received.length).toBeLessThan(4)
  expect(again).toEqual([0, 1, 2, 3].filter(index => !received.includes(index)))
})

test('a failed chunk is sent again; one that always fails stops the upload with its message', async ({ page }) => {
  await resumable(page, '?fail=2')
  await page.setInputFiles('#field', large())
  await button(page, 'Upload').click()
  await expect(bar(page)).toHaveText('Done')
  expect((await recorded(page, 'filechunkerror')).map(({ chunk, retry, message }) => [chunk, retry, message])).toEqual([[2, 0, 'The chunk was lost.']])

  await resumable(page, '?broken=1', { maxRetries: 1 })
  await page.setInputFiles('#field', large())
  await button(page, 'Upload').click()
  await expect(page.locator('.file-uplift-error-list li')).toContainText('Upload aborted beyond 1 retries')
  await expect(page.locator('.file-uplift-error-list li')).toContainText('The disk of the server is full.')
  expect((await recorded(page, 'filemaxretries')).length).toBe(1)
  await expect(button(page, 'Upload')).toBeVisible()
})

test('an upload interrupted by a reload goes on from the chunks on the server', async ({ page }) => {
  const file = large()
  await resumable(page, '?delay=200', { maxThreads: 1 })
  await page.setInputFiles('#field', file)
  await button(page, 'Upload').click()
  await page.waitForFunction(() => window.events.filter(event => event.name === 'filechunksuccess').length === 2)
  await resumable(page)
  await page.setInputFiles('#field', file)
  await button(page, 'Upload').click()
  await expect(bar(page)).toHaveText('Done')
  const known = (await recorded(page, 'filetestsuccess'))[0].response.chunksUploaded
  expect(known).toEqual(expect.arrayContaining([0, 1]))
  const sent = (await recorded(page, 'filechunkbeforesend')).map(event => event.chunk)
  expect(sent.filter(index => known.includes(index))).toEqual([])
  expect((await recorded(page, 'fileuploaded'))[0].response).toMatchObject({ complete: true, size: file.buffer.length })
})

test('maxAjaxThreads limits the requests at the same time', async ({ page }) => {
  let active = 0
  let most = 0
  await page.route('**/limited', async route => {
    most = Math.max(most, ++active)
    await new Promise(resolve => setTimeout(resolve, 100))
    active--
    await route.fulfill({ json: {} })
  })
  await field(page, { uploadUrl: '/limited', maxAjaxThreads: 2, showPreview: false })
  await page.setInputFiles('#field', [1, 2, 3, 4, 5].map(() => large(KB)))
  await button(page, 'Upload').click()
  await expect(bar(page)).toHaveText('Done')
  expect((await recorded(page, 'fileuploaded')).length).toBe(5)
  expect(most).toBe(2)
})

test('the statistics show the remaining time and the speed', async ({ page }) => {
  await resumable(page, '?delay=200', { maxThreads: 1 }, { bitrateUpdateDelay: 100, showPreview: false })
  await page.setInputFiles('#field', large(640 * KB))
  await button(page, 'Upload').click()
  const stats = page.locator('.file-uplift-stats')
  await expect(stats.locator('.file-uplift-stats-time')).toHaveText(/^\d+s remaining$/)
  await expect(stats.locator('.file-uplift-stats-speed')).toHaveText(/^[\d.,]+ [KM]?B\/s$/)
  await expect(bar(page)).toHaveText('Done', { timeout: 15_000 })
  await expect(stats).toBeHidden()
})
