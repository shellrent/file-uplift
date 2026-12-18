import { expect, test } from '@playwright/test'
import { collectErrors, ESM, open } from './support/page.js'

// The field (GH-2) in the three engines: selection with the dialog of the browser, drag and
// drop, validation messages, folders, keyboard, events, focus and dispose.
const STYLES = '<script type="module">import "/scss/file-uplift.scss"</script>'

let errors
test.beforeEach(({ page }) => {
  errors = collectErrors(page)
})
test.afterEach(() => {
  expect(errors).toEqual([])
})

// A form with one field, created with the given attributes and options; its events are
// recorded in `window.events`.
const field = async (page, { attributes = '', config = {} } = {}) => {
  await open(page, {
    head: ESM + STYLES,
    body: `<main id="app" style="max-width: 40rem; padding: 1rem"><form id="form">
      <button id="before" type="button">Before</button>
      <label for="field">Attachments</label>
      <input id="field" type="file" name="files[]" ${attributes}>
      <button id="after" type="button">After</button>
    </form></main>`
  })
  await page.waitForFunction(() => window.api)
  await page.evaluate(config => {
    const { FileUplift } = window.api
    const input = document.getElementById('field')
    window.events = []
    for (const name of FileUplift.EVENTS) {
      input.addEventListener(FileUplift.eventName(name), event => {
        const { numFiles, label, message, folders, index } = event
        window.events.push(Object.fromEntries(Object.entries({ name, numFiles, label, message, folders, index, files: event.files?.length })
          .filter(([, value]) => value !== undefined && value !== null)))
      })
    }
    window.instance = new FileUplift(input, { locale: 'en-US', ...config })
  }, config)
}

// The events of the reading of the previews (GH-6) are tested in previews.spec.js.
const PREVIEW_EVENTS = ['fileloaded', 'fileimageloaded', 'fileimagesloaded', 'fileimageloaderror']
const events = page => page.evaluate(() => window.events.splice(0))
  .then(list => list.filter(event => !PREVIEW_EVENTS.includes(typeof event === 'string' ? event : event.name)))
const names = page => page.evaluate(() => window.instance.getFileStack().map(file => file.name))
const caption = page => page.locator('.file-uplift-caption-name')
const text = (name, content = 'x', mimeType = 'text/plain') => ({ name, mimeType, buffer: Buffer.from(content) })

// Files dropped on the zone with a DataTransfer of the browser.
const dropFiles = (page, files) => page.evaluate(files => {
  const transfer = new DataTransfer()
  for (const [name, content, type] of files) transfer.items.add(new File([content], name, { type }))
  const zone = document.querySelector('.file-uplift-drop-zone')
  const dragover = new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: transfer })
  zone.dispatchEvent(new DragEvent('dragenter', { bubbles: true, cancelable: true, dataTransfer: transfer }))
  zone.dispatchEvent(dragover)
  const highlighted = zone.classList.contains('file-uplift-highlighted')
  const drop = new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: transfer })
  zone.dispatchEvent(drop)
  return { accepted: dragover.defaultPrevented, highlighted, dropped: drop.defaultPrevented, after: zone.classList.contains('file-uplift-highlighted') }
}, files)

// A PNG of the given size, chosen as from the dialog.
const chooseImage = (page, width, height) => page.evaluate(async ([width, height]) => {
  const canvas = Object.assign(document.createElement('canvas'), { width, height })
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
  const transfer = new DataTransfer()
  transfer.items.add(new File([blob], `image-${width}x${height}.png`, { type: 'image/png' }))
  const input = document.getElementById('field')
  input.files = transfer.files
  input.dispatchEvent(new Event('change', { bubbles: true }))
}, [width, height])

test('the browse button opens the dialog; a choice fills the caption and the form', async ({ page }) => {
  await field(page, { attributes: 'multiple' })
  await expect(caption(page)).toHaveText('Select files...')
  await expect(page.getByRole('button', { name: 'Remove', exact: true })).toBeHidden()
  const chooser = page.waitForEvent('filechooser')
  await page.locator('.file-uplift-browse').click()
  await (await chooser).setFiles([text('a.txt'), text('b.txt')])
  await expect(caption(page)).toHaveText('2 files selected')
  expect(await names(page)).toEqual(['a.txt', 'b.txt'])
  expect(await events(page)).toEqual([
    { name: 'filebrowse' }, { name: 'fileselect', numFiles: 2, label: 'a.txt' }, { name: 'filebatchselected', files: 2 }
  ])
  // Without an upload route the files stay in the input and go with the form.
  expect(await page.evaluate(() => new FormData(document.getElementById('form')).getAll('files[]').map(file => file.name))).toEqual(['a.txt', 'b.txt'])
  await page.setInputFiles('#field', [text('c.txt')])
  await expect(caption(page)).toHaveText('c.txt')
  await page.getByRole('button', { name: 'Remove', exact: true }).click()
  await expect(caption(page)).toHaveText('Select files...')
  expect(await page.evaluate(() => document.getElementById('field').files.length)).toBe(0)
  await expect(page.locator('#field')).toBeFocused()
  expect((await events(page)).map(event => event.name)).toEqual(['fileselect', 'filebatchselected', 'fileclear', 'filecleared'])
})

test('the input keeps its label, is described by the caption and shows the focus on the browse button', async ({ page }) => {
  await field(page)
  const input = page.getByLabel('Attachments')
  await expect(input).toHaveAttribute('aria-describedby', /-caption /)
  await page.locator('#before').focus()
  await page.keyboard.press('Tab')
  await expect(input).toBeFocused()
  const shadow = await page.locator('.file-uplift-browse').evaluate(node => getComputedStyle(node).boxShadow)
  expect(shadow).not.toBe('none')
  // The label of the page opens the dialog too.
  const chooser = page.waitForEvent('filechooser')
  await page.locator('label').click()
  await (await chooser).setFiles([text('label.txt')])
  await expect(caption(page)).toHaveText('label.txt')
})

test('each rule shows the message of the original, in the error box and in the live region', async ({ page }) => {
  const cases = [
    [{ allowedFileExtensions: ['pdf'] }, [text('a.txt')], 'Invalid extension for file "a.txt". Only "pdf" files are supported.'],
    [{ allowedFileTypes: ['image', 'video'] }, [text('a.txt')], 'Invalid type for file "a.txt". Only "image, video" files are supported.'],
    [{ maxFileSize: 1 }, [text('big.bin', 'x'.repeat(1536))], 'File "big.bin" (1.5 KB) exceeds maximum allowed upload size of 1 KB.'],
    [{ minFileSize: 1 }, [text('small.bin')], 'File "small.bin" (0 KB) is too small and must be larger than 1 KB.'],
    [{ maxFileCount: 1 }, [text('a.txt'), text('b.txt')], 'Number of files selected for upload (2) exceeds maximum allowed limit of 1.']
  ]
  for (const [config, files, message] of cases) {
    await field(page, { attributes: 'multiple', config })
    await page.setInputFiles('#field', files)
    await expect(page.locator('.file-uplift-error-message')).toHaveText(message)
    await expect(page.locator('.file-uplift-live')).toHaveText(message)
    await expect(caption(page)).toHaveText('No files selected')
    await expect(page.locator('#field')).toHaveAttribute('aria-invalid', 'true')
    expect(await page.evaluate(() => document.getElementById('field').files.length)).toBe(0)
    expect((await events(page)).find(event => event.name === 'fileerror')).toMatchObject({ message })
  }
})

test('image dimensions are read without a preview', async ({ page }) => {
  await field(page, { config: { minImageWidth: 20, minImageHeight: 20, maxImageWidth: 60, maxImageHeight: 60 } })
  await chooseImage(page, 40, 40)
  await expect(caption(page)).toHaveText('image-40x40.png')
  await chooseImage(page, 10, 40)
  await expect(page.locator('.file-uplift-error-message')).toHaveText('Width of image file "image-10x40.png" must be at least 20 px.')
  await chooseImage(page, 40, 80)
  await expect(page.locator('.file-uplift-error-message')).toHaveText('Height of image file "image-40x80.png" cannot exceed 60 px.')
  // An image without a limit on its dimensions is not decoded at all.
  await field(page, { config: { allowedFileTypes: ['image'] } })
  await chooseImage(page, 5000, 1)
  await expect(caption(page)).toHaveText('image-5000x1.png')
})

test('with an upload route the choices add up and refused files are listed', async ({ page }) => {
  await field(page, { attributes: 'multiple', config: { uploadUrl: '/examples/api/upload', maxFileSize: 1, maxFileCount: 3 } })
  await page.setInputFiles('#field', [text('a.txt'), text('big.bin', 'x'.repeat(2048))])
  await page.setInputFiles('#field', [text('a.txt'), text('b.txt')])
  expect(await names(page)).toEqual(['a.txt', 'b.txt'])
  await expect(caption(page)).toHaveText('2 files selected')
  await page.setInputFiles('#field', [text('c.txt'), text('d.txt')])
  await expect(page.locator('.file-uplift-error-list li')).toHaveText(['Number of files selected for upload (4) exceeds maximum allowed limit of 3.'])
  expect(await events(page)).toEqual([
    { name: 'fileuploaderror', index: 1, files: 2, message: 'File "big.bin" (2 KB) exceeds maximum allowed upload size of 1 KB.' },
    { name: 'fileselect', numFiles: 1, label: 'a.txt' }, { name: 'filebatchselected', files: 1 },
    { name: 'fileselect', numFiles: 1, label: 'a.txt' }, { name: 'filebatchselected', files: 2 },
    { name: 'fileuploaderror', files: 2, message: 'Number of files selected for upload (4) exceeds maximum allowed limit of 3.' }
  ])
  // The close button of the errors keeps the files waiting.
  await page.getByRole('button', { name: 'Close' }).click()
  await expect(page.locator('.file-uplift-error')).toBeHidden()
  expect(await names(page)).toEqual(['a.txt', 'b.txt'])
})

test('the drop zone takes dropped files and highlights itself while dragging', async ({ page }) => {
  await field(page, { attributes: 'multiple', config: { uploadUrl: '/examples/api/upload' } })
  await expect(page.locator('.file-uplift-drop-zone-title')).toHaveText('Drag & drop files here …')
  expect(await dropFiles(page, [['a.txt', 'a', 'text/plain'], ['b.txt', 'bb', 'text/plain']]))
    .toEqual({ accepted: true, highlighted: true, dropped: true, after: false })
  await expect(caption(page)).toHaveText('2 files selected')
  await expect(page.locator('.file-uplift-drop-zone-title')).toBeHidden()
  expect(await names(page)).toEqual(['a.txt', 'b.txt'])
  // A file dropped next to the zone is not opened by the browser.
  expect(await page.evaluate(() => {
    const transfer = new DataTransfer()
    transfer.items.add(new File(['x'], 'x.txt', { type: 'text/plain' }))
    const drop = new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: transfer })
    document.getElementById('after').dispatchEvent(drop)
    return drop.defaultPrevented
  })).toBe(true)
})

test('dropped folders are refused with their message', async ({ page }) => {
  await field(page, { attributes: 'multiple', config: { uploadUrl: '/examples/api/upload' } })
  await page.evaluate(() => {
    const file = new File(['a'], 'a.txt', { type: 'text/plain' })
    const items = [
      { kind: 'file', getAsFile: () => file, webkitGetAsEntry: () => ({ isDirectory: false }) },
      { kind: 'file', getAsFile: () => null, webkitGetAsEntry: () => ({ isDirectory: true }) }
    ]
    const drop = new Event('drop', { bubbles: true, cancelable: true })
    Object.defineProperty(drop, 'dataTransfer', { value: { types: ['Files'], items, files: [file] } })
    document.querySelector('.file-uplift-drop-zone').dispatchEvent(drop)
  })
  await expect(page.locator('.file-uplift-error-list li')).toHaveText(['Drag & drop files only! 1 folder(s) dropped were skipped.'])
  expect(await names(page)).toEqual(['a.txt'])
  expect((await events(page)).map(event => event.name)).toEqual(['filefoldererror', 'fileselect', 'filebatchselected'])
})

test('the drop zone opens the dialog with a click, Enter and Space', async ({ page }) => {
  await field(page, { attributes: 'multiple', config: { uploadUrl: '/examples/api/upload', browseOnZoneClick: true } })
  const title = page.getByRole('button', { name: 'Drag & drop files here … (or click to select files)' })
  for (const key of ['Enter', ' ']) {
    await title.focus()
    const chooser = page.waitForEvent('filechooser')
    await page.keyboard.press(key)
    await chooser
  }
  const chooser = page.waitForEvent('filechooser')
  await page.locator('.file-uplift-drop-zone').click({ position: { x: 10, y: 10 } })
  await (await chooser).setFiles([text('zone.txt')])
  await expect(caption(page)).toHaveText('zone.txt')
  // The title is gone with the files: the focus stays in the field.
  expect(await page.evaluate(() => document.querySelector('.file-uplift').contains(document.activeElement) || document.activeElement === document.body)).toBe(true)
})

test('a handler cancels the clear and explains why; dispose gives the markup back', async ({ page }) => {
  await field(page)
  await page.setInputFiles('#field', [text('a.txt')])
  await page.evaluate(() => {
    document.getElementById('field').addEventListener('fileclear.file-uplift', event => {
      event.preventDefault()
      event.message = 'The file is needed.'
    }, { once: true })
  })
  await page.getByRole('button', { name: 'Remove', exact: true }).click()
  await expect(page.locator('.file-uplift-error-message')).toHaveText('The file is needed.')
  await expect(caption(page)).toHaveText('a.txt')
  await page.getByRole('button', { name: 'Remove', exact: true }).click()
  await expect(caption(page)).toHaveText('Select file...')
  expect(await page.evaluate(() => {
    window.instance.dispose()
    const input = document.getElementById('field')
    return [input.parentElement.id, document.querySelectorAll('.file-uplift').length, input.getAttributeNames().sort()]
  })).toEqual(['form', 0, ['id', 'name', 'type']])
})

test('the examples page builds every field without errors', async ({ page }) => {
  await page.goto('/examples/')
  await expect(page.locator('.file-uplift')).toHaveCount(await page.locator('input[type="file"][data-file-uplift]').count())
  await expect(page.locator('#rule-extensions')).toHaveAttribute('accept', '.jpg,.jpeg,.png')
  await expect(page.locator('[data-example="classes"] .file-uplift-browse')).toHaveClass(/demo-button-accent/)
})
