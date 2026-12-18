import { expect, test } from '@playwright/test'
import { collectErrors, ESM, open } from './support/page.js'

// The uploads (GH-3) in the three engines, against the simulated routes of
// examples/mock-upload.mjs: asynchronous and batch, extra data and headers, progress,
// cancel, retry, the error conventions, autoUpload, lock, dispose and the case of the
// application that uploads at selection and clears the field on error.
const STYLES = '<script type="module">import "/scss/file-uplift.scss"</script>'
const API = '/examples/api'

let errors
test.beforeEach(({ page }) => {
  errors = collectErrors(page)
})
test.afterEach(() => {
  expect(errors).toEqual([])
})

// A field with the given options; its events are recorded in `window.events`, with the
// properties that a test reads.
const field = async (page, { attributes = 'multiple', config = {} } = {}) => {
  await open(page, {
    head: ESM + STYLES,
    body: `<main style="max-width: 40rem; padding: 1rem"><form id="form">
      <label for="field">Documents</label>
      <input id="field" type="file" name="docs[]" ${attributes}>
    </form></main>`
  })
  await page.waitForFunction(() => window.api)
  await page.evaluate(([config, api]) => {
    const { FileUplift } = window.api
    const input = document.getElementById('field')
    window.events = []
    for (const name of FileUplift.EVENTS) {
      input.addEventListener(FileUplift.eventName(name), event => {
        const { index, message, response, status } = event
        window.events.push(Object.fromEntries(Object.entries({ name, index, message, response, status }).filter(([, value]) => value !== undefined && value !== null)))
      })
    }
    // Functions cannot cross into the page: `parseResponse: 'failFirst'` refuses the first answer.
    if (config.parseResponse === 'failFirst') {
      let calls = 0
      config.parseResponse = () => (calls++ === 0 ? { error: 'First try refused.' } : undefined)
    }
    window.instance = new FileUplift(input, { locale: 'en-US', showPreview: false, ...config, uploadUrl: config.uploadUrl && `${api}${config.uploadUrl}` })
  }, [config, API])
}

const events = (page, filter = () => true) => page.evaluate(() => window.events.splice(0)).then(list => list.filter(filter))
const named = name => event => event.name === name
const text = (name, size = 3) => ({ name, mimeType: 'text/plain', buffer: Buffer.alloc(size, 120) })
const bar = page => page.locator('.file-uplift-progress-bar')
const complete = page => page.waitForFunction(() => window.events.some(event => event.name === 'filebatchuploadcomplete'))

test('one request per file sends the field name, file_id, the extra data and the headers', async ({ page }) => {
  await field(page, { config: { uploadUrl: '/upload-echo', uploadExtraData: { ticket: '42' }, headers: { 'X-File-Uplift-Test': 'yes' } } })
  await page.setInputFiles('#field', [text('a.txt'), text('b.txt', 5)])
  await page.getByRole('button', { name: 'Upload' }).click()
  await complete(page)
  const uploaded = (await events(page, named('fileuploaded'))).sort((a, b) => a.index - b.index)
  expect(uploaded.map(event => event.response)).toEqual([0, 1].map(index => ({
    fields: { file_id: [String(index)], ticket: ['42'] },
    files: [{ field: 'docs[]', name: ['a.txt', 'b.txt'][index], size: [3, 5][index] }],
    headers: { 'x-requested-with': 'XMLHttpRequest', 'x-file-uplift-test': 'yes' }
  })))
  await expect(bar(page)).toHaveText('Done')
  expect(await page.evaluate(() => [window.instance.getFilesCount(), document.getElementById('field').value])).toEqual([0, ''])
})

test('one request for the batch sends every file', async ({ page }) => {
  await field(page, { config: { uploadUrl: '/upload-echo', uploadAsync: false, uploadExtraData: { ticket: '42' } } })
  await page.setInputFiles('#field', [text('a.txt'), text('b.txt')])
  await page.getByRole('button', { name: 'Upload' }).click()
  await complete(page)
  const [success] = await events(page, named('filebatchuploadsuccess'))
  expect(success.response).toEqual({
    fields: { ticket: ['42'] },
    files: [{ field: 'docs[]', name: 'a.txt', size: 3 }, { field: 'docs[]', name: 'b.txt', size: 3 }],
    headers: { 'x-requested-with': 'XMLHttpRequest', 'x-file-uplift-test': null }
  })
})

test('a refused batch keeps the files named by errorkeys', async ({ page }) => {
  await field(page, { config: { uploadUrl: '/upload-batch-error', uploadAsync: false } })
  await page.setInputFiles('#field', [text('a.txt'), text('b.txt'), text('c.txt')])
  await page.getByRole('button', { name: 'Upload' }).click()
  await expect(page.locator('.file-uplift-error-list li')).toHaveText(['The second file was refused.'])
  expect(await page.evaluate(() => window.instance.getFileStack().map(file => file.name))).toEqual(['b.txt'])
  await expect(bar(page)).toHaveText('Error')
})

test('each error convention shows its message', async ({ page }) => {
  const base = 'Something went wrong with the file upload operation. Please try again later!'
  const cases = [
    ['/upload-error', 'The server refused the file.'],
    ['/upload-failure', `${base}\nUpload failed on the server.`],
    ['/upload-invalid', `${base}\nNot JSON`],
    ['/upload-network', base]
  ]
  for (const [uploadUrl, message] of cases) {
    await field(page, { attributes: '', config: { uploadUrl, autoUpload: true } })
    await page.setInputFiles('#field', [text('a.txt')])
    await complete(page)
    await expect(page.locator('.file-uplift-error-list li')).toHaveText(message)
    expect((await events(page, named('fileuploaderror'))).map(event => event.message)).toEqual([message])
    await expect(bar(page)).toHaveText('Error')
    // The file waits for a new upload (`retryErrorUploads`).
    expect(await page.evaluate(() => window.instance.getFilesCount())).toBe(1)
  }
})

test('without the X-Requested-With header the server refuses the request', async ({ page }) => {
  await field(page, { attributes: '', config: { uploadUrl: '/upload', autoUpload: true, headers: { 'X-Requested-With': null } } })
  await page.setInputFiles('#field', [text('a.txt')])
  await expect(page.locator('.file-uplift-error-list li')).toHaveText(/Missing X-Requested-With header\.$/)
})

test('a failed file is uploaded again by a new upload', async ({ page }) => {
  await field(page, { attributes: '', config: { uploadUrl: '/upload-echo', parseResponse: 'failFirst' } })
  await page.setInputFiles('#field', [text('a.txt')])
  await page.getByRole('button', { name: 'Upload' }).click()
  await expect(page.locator('.file-uplift-error-list li')).toHaveText('First try refused.')
  await complete(page)
  await events(page)
  await page.getByRole('button', { name: 'Upload' }).click()
  await complete(page)
  expect((await events(page, event => event.name !== 'fileajaxprogress')).map(event => event.name)).toEqual(['filelock', 'filebatchpreupload', 'filepreajax', 'filepreupload', 'fileuploaded', 'fileunlock', 'filebatchuploadcomplete'])
  await expect(page.locator('.file-uplift-error')).toBeHidden()
})

test('the progress grows during a slow upload; the field is locked and cancel aborts it', async ({ page }) => {
  await field(page, { attributes: '', config: { uploadUrl: '/upload-slow' } })
  await page.setInputFiles('#field', [text('big.bin', 8 * 1024 * 1024)])
  await page.getByRole('button', { name: 'Upload' }).click()
  await page.waitForFunction(() => {
    const value = Number(document.querySelector('.file-uplift-progress-bar').getAttribute('aria-valuenow'))
    return value > 0 && value < 99
  })
  await expect(bar(page)).toHaveAttribute('aria-valuetext', /^\d+%$/)
  // Locked: no new choice, no clear, the cancel button instead.
  await expect(page.locator('#field')).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Remove', exact: true })).toBeHidden()
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(bar(page)).toHaveText('Cancelled')
  await expect(page.locator('#field')).toBeEnabled()
  await expect(page.getByRole('button', { name: 'Cancel' })).toBeHidden()
  const list = await events(page)
  expect(list.filter(named('fileuploaderror')).map(event => event.message)).toEqual(['The file upload was aborted'])
  expect(list.map(event => event.name).slice(-2)).toEqual(['fileunlock', 'filebatchuploadcomplete'])
})

test('the progress of a slow upload ends with Done', async ({ page }) => {
  await field(page, { attributes: '', config: { uploadUrl: '/upload-slow', autoUpload: true } })
  await page.setInputFiles('#field', [text('big.bin', 2 * 1024 * 1024)])
  await complete(page)
  await expect(bar(page)).toHaveText('Done')
  await expect(bar(page)).toHaveAttribute('aria-valuenow', '100')
})

test('dispose during an upload aborts it without errors or events', async ({ page }) => {
  await field(page, { attributes: '', config: { uploadUrl: '/upload-slow' } })
  await page.setInputFiles('#field', [text('big.bin', 4 * 1024 * 1024)])
  await page.getByRole('button', { name: 'Upload' }).click()
  expect(await page.evaluate(() => {
    window.instance.dispose()
    // The events of the progress up to now do not count.
    window.events.splice(0)
    const input = document.getElementById('field')
    return [input.disabled, input.parentElement.id, document.querySelectorAll('.file-uplift').length]
  })).toEqual([false, 'form', 0])
  await page.waitForTimeout(300)
  expect(await events(page)).toEqual([])
})

test('the application case: one file at selection, the field cleared and the message shown on error', async ({ page }) => {
  const config = { uploadUrl: '/upload-failure', autoUpload: true, showUpload: false, showRemove: false, clearOnUploadError: true, maxFileSize: 9000 }
  await field(page, { attributes: '', config })
  await page.setInputFiles('#field', [text('contract.pdf')])
  await expect(page.locator('.file-uplift-error-list li')).toHaveText(/Upload failed on the server\.$/)
  await expect(page.locator('.file-uplift-caption-name')).toHaveText('No files selected')
  expect(await page.evaluate(() => [window.instance.getFilesCount(), document.getElementById('field').files.length])).toEqual([0, 0])
  const [error] = await events(page, named('fileuploaderror'))
  expect([error.status, error.response]).toEqual([500, { message: 'Upload failed on the server.' }])
  // The success route of the same application: the file is uploaded at once.
  await field(page, { attributes: '', config: { ...config, uploadUrl: '/upload' } })
  await page.setInputFiles('#field', [text('contract.pdf')])
  await complete(page)
  expect((await events(page, named('fileuploaded'))).map(event => event.response)).toEqual([{}])
  await expect(page.locator('.file-uplift-caption-name')).toHaveText('contract.pdf')
})

test('an application that uploads at selection: one request per file, extra data, X-Requested-With, { message } clears the field', async ({ page }) => {
  // The fields of the development page (GH-11).
  await page.goto('/examples/')
  const answers = []
  page.on('response', async response => response.url().endsWith('/upload-echo') && answers.push(await response.json()))
  const file = name => ({ name, mimeType: 'text/plain', buffer: Buffer.from(name) })
  await page.setInputFiles('#manager-attachments', [file('a.txt'), file('b.txt')])
  await expect.poll(() => answers.length).toBe(2)
  const received = answers.sort((one, other) => one.files[0].name.localeCompare(other.files[0].name))
  expect(received.map(answer => answer.files)).toEqual([
    [{ field: 'attachments[]', name: 'a.txt', size: 5 }], [{ field: 'attachments[]', name: 'b.txt', size: 5 }]
  ])
  for (const answer of received) {
    expect(answer.fields.ticket).toEqual(['42'])
    expect(answer.headers['x-requested-with']).toBe('XMLHttpRequest')
  }

  const field = page.locator('.file-uplift:has(#manager-file)')
  await page.setInputFiles('#manager-file', file('c.txt'))
  await expect(field.locator('.file-uplift-error')).toContainText('Upload failed on the server.')
  await expect(field.locator('.file-uplift-caption')).not.toContainText('c.txt')
  expect(await page.locator('#manager-file').evaluate(input => [input.files.length, input.disabled])).toEqual([0, false])
})
