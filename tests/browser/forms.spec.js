import { expect, test } from '@playwright/test'
import { collectErrors, ESM, open } from './support/page.js'

// Forms, methods and lifecycle (GH-4) in the three engines: the files of the submit,
// reset, required, disabled and fieldset, label, tabindex and autofocus, every method,
// refresh, dispose, recreation and content loaded again.
const STYLES = '<script type="module">import "/scss/file-uplift.scss"</script>'

let errors
test.beforeEach(({ page }) => {
  errors = collectErrors(page)
})
test.afterEach(() => {
  expect(errors).toEqual([])
})

// A form with one field; the submit is stopped and its FormData kept in `window.submitted`.
const form = async (page, { attributes = 'multiple', config = {}, before = '', after = '' } = {}) => {
  await open(page, {
    head: ESM + STYLES,
    body: `<main id="app" style="max-width: 40rem; padding: 1rem"><form id="form">
      ${before}
      <label for="field">Documents</label>
      <input id="field" type="file" name="docs[]" ${attributes}>
      ${after}
      <button id="submit" type="submit">Send</button>
      <button id="reset-button" type="reset">Reset</button>
    </form></main>`
  })
  await page.waitForFunction(() => window.api)
  await page.evaluate(config => {
    const { FileUplift } = window.api
    const input = document.getElementById('field')
    window.events = []
    for (const name of FileUplift.EVENTS) {
      input.addEventListener(FileUplift.eventName(name), () => window.events.push(name))
    }
    window.submitted = null
    document.getElementById('form').addEventListener('submit', event => {
      event.preventDefault()
      window.submitted = new FormData(event.target).getAll('docs[]').map(file => file.name)
    })
    // Functions cannot cross into the page: `slugCallback: 'skip'` skips the names starting with "skip".
    if (config.slugCallback === 'skip') config.slugCallback = name => (name.startsWith('skip') ? false : name)
    window.instance = new FileUplift(input, { locale: 'en-US', ...config })
  }, config)
}

const text = name => ({ name, mimeType: 'text/plain', buffer: Buffer.from(name) })
const submit = async page => {
  await page.evaluate(() => {
    window.submitted = null
  })
  await page.locator('#submit').click()
  return page.evaluate(() => window.submitted)
}
// The events of the reading of the previews (GH-6) are tested in previews.spec.js.
const PREVIEW_EVENTS = ['fileloaded', 'fileimageloaded', 'fileimagesloaded', 'fileimageloaderror']
const events = page => page.evaluate(() => window.events.splice(0))
  .then(list => list.filter(event => !PREVIEW_EVENTS.includes(typeof event === 'string' ? event : event.name)))
const caption = page => page.locator('.file-uplift-caption-name')

test('without an upload route the submit sends exactly the files waiting', async ({ page }) => {
  await form(page, { config: { slugCallback: 'skip' } })
  await page.setInputFiles('#field', [text('a.txt'), text('skip.txt'), text('b.txt')])
  // The file skipped by slugCallback leaves the input too.
  expect(await submit(page)).toEqual(['a.txt', 'b.txt'])
  // Files removed or added by the methods of the stack follow in the input.
  await page.evaluate(() => {
    window.instance.updateStack(0, null)
    window.instance.addToStack(new File(['c'], 'c.txt', { type: 'text/plain' }))
  })
  expect(await submit(page)).toEqual(['b.txt', 'c.txt'])
  await expect(caption(page)).toHaveText('2 files selected')
  await page.evaluate(() => window.instance.updateStack(1, new File(['d'], 'd.txt')))
  expect(await submit(page)).toEqual(['b.txt', 'd.txt'])
  // An empty file input still sends an empty part, as a native field.
  await page.evaluate(() => window.instance.clearStack())
  expect(await submit(page)).toEqual([''])
})

test('a single field keeps only the first file of a drop on the native input', async ({ page }) => {
  await form(page, { attributes: '' })
  await page.setInputFiles('#field', [text('a.txt')])
  expect(await submit(page)).toEqual(['a.txt'])
})

test('the reset of the form clears the field with filereset, unless it is canceled', async ({ page }) => {
  await form(page)
  await page.setInputFiles('#field', [text('a.txt'), text('b.txt')])
  await events(page)
  await page.locator('#reset-button').click()
  await expect(caption(page)).toHaveText('Select files...')
  expect(await events(page)).toEqual(['filereset'])
  expect(await page.evaluate(() => [window.instance.getFilesCount(), document.getElementById('field').files.length])).toEqual([0, 0])
  // A canceled filereset keeps the files, in the stack and in the input.
  await page.setInputFiles('#field', [text('c.txt')])
  await page.evaluate(() => document.getElementById('field').addEventListener('filereset.file-uplift', event => event.preventDefault(), { once: true }))
  await page.evaluate(() => document.getElementById('form').reset())
  await expect(caption(page)).toHaveText('c.txt')
  expect(await submit(page)).toEqual(['c.txt'])
  // A reset canceled on the form changes nothing.
  await page.evaluate(() => {
    const element = document.getElementById('form')
    element.addEventListener('reset', event => event.preventDefault(), { once: true })
    element.reset()
  })
  await page.waitForTimeout(50)
  expect(await submit(page)).toEqual(['c.txt'])
})

test('required blocks the submit with msgFileRequired and focuses the browse button', async ({ page }) => {
  await form(page, { attributes: 'multiple required' })
  const input = page.locator('#field')
  await expect(input).not.toHaveAttribute('required', '')
  await expect(input).toHaveAttribute('aria-required', 'true')
  expect(await submit(page)).toBeNull()
  await expect(input).toBeFocused()
  expect(await input.evaluate(element => element.validationMessage)).toBe('You must select a file to upload.')
  await expect(page.locator('.file-uplift-error-message')).toHaveText('You must select a file to upload.')
  await page.setInputFiles('#field', [text('a.txt')])
  expect(await submit(page)).toEqual(['a.txt'])
  await page.evaluate(() => window.instance.dispose())
  await expect(input).toHaveAttribute('required', '')
  expect(await input.evaluate(element => [element.hasAttribute('aria-required'), element.validity.customError])).toEqual([false, false])
})

test('minFileCount blocks the submit without an upload route', async ({ page }) => {
  await form(page, { config: { minFileCount: 2 } })
  await page.setInputFiles('#field', [text('a.txt')])
  expect(await submit(page)).toBeNull()
  await expect(page.locator('.file-uplift-error-message')).toHaveText('You must select at least 2 files to upload.')
  await page.setInputFiles('#field', [text('a.txt'), text('b.txt')])
  expect(await submit(page)).toEqual(['a.txt', 'b.txt'])
})

test('with an upload route the files uploaded count for required', async ({ page }) => {
  await form(page, { attributes: 'required', config: { uploadUrl: '/examples/api/upload', autoUpload: true, showPreview: false } })
  expect(await submit(page)).toBeNull()
  await page.setInputFiles('#field', [text('a.txt')])
  await page.waitForFunction(() => window.events.includes('filebatchuploadcomplete'))
  // The input is empty after the upload (an empty file part), and the form can be sent.
  expect(await submit(page)).toEqual([''])
  await page.evaluate(() => window.instance.clear())
  expect(await submit(page)).toBeNull()
})

test('disabled from the input, from a fieldset and from the methods', async ({ page }) => {
  await form(page, { attributes: 'multiple disabled' })
  const host = page.locator('.file-uplift')
  await expect(host).toHaveClass(/file-uplift-disabled/)
  await expect(page.locator('#field')).toBeDisabled()
  await page.evaluate(() => window.instance.enable())
  await expect(host).not.toHaveClass(/file-uplift-disabled/)
  await page.setInputFiles('#field', [text('a.txt')])
  await expect(page.getByRole('button', { name: 'Remove', exact: true })).toBeEnabled()
  await page.evaluate(() => window.instance.disable())
  await expect(page.getByRole('button', { name: 'Remove', exact: true })).toBeDisabled()
  expect(await events(page)).toEqual(['fileenabled', 'fileselect', 'filebatchselected', 'filedisabled'])
  // A disabled field is not sent.
  expect(await submit(page)).toEqual([])
  await form(page, { before: '<fieldset id="group" disabled>', after: '</fieldset>' })
  await expect(page.locator('.file-uplift')).toHaveClass(/file-uplift-disabled/)
  await page.evaluate(() => {
    document.getElementById('group').disabled = false
    window.instance.refresh()
  })
  await expect(page.locator('.file-uplift')).not.toHaveClass(/file-uplift-disabled/)
})

test('label, tabindex and autofocus of the input stay with the browse button', async ({ page }) => {
  await open(page, {
    head: ESM + STYLES,
    body: `<form><button id="first" type="button">First</button><label for="field">Documents</label>
      <input id="field" type="file" tabindex="0" autofocus data-file-uplift data-file-uplift-locale="en-US"></form>`
  })
  await page.waitForFunction(() => window.api && document.querySelector('.file-uplift'))
  await expect(page.locator('#field')).toBeFocused()
  await expect(page.locator('#field')).toHaveAttribute('tabindex', '0')
  await page.locator('#first').focus()
  await page.keyboard.press('Tab')
  await expect(page.getByLabel('Documents')).toBeFocused()
})

test('refresh rebuilds with new options and keeps the files; an invalid one changes nothing', async ({ page }) => {
  await form(page, { config: { showPreview: false } })
  await page.setInputFiles('#field', [text('a.txt'), text('b.txt')])
  await page.locator('#field').focus()
  const before = await page.locator('#app').innerHTML()
  for (const invalid of [{ maxFileCount: 'three' }, { labels: { unknown: 'x' } }]) {
    expect(await page.evaluate(options => {
      try {
        window.instance.refresh(options)
        return 'no error'
      } catch (error) {
        return error.name
      }
    }, invalid)).toMatch(/TypeError|RangeError/)
  }
  expect(await page.locator('#app').innerHTML()).toBe(before)
  expect(await page.evaluate(() => window.instance.refresh({ labels: { browseLabel: 'Choose' }, showRemove: false }))).toBe(true)
  await expect(page.locator('.file-uplift-browse')).toContainText('Choose')
  await expect(page.locator('.file-uplift-remove')).toHaveCount(0)
  await expect(caption(page)).toHaveText('2 files selected')
  await expect(page.locator('#field')).toBeFocused()
  expect(await submit(page)).toEqual(['a.txt', 'b.txt'])
  // From an upload route to the form: the files waiting go into the input.
  await form(page, { config: { uploadUrl: '/examples/api/upload', showPreview: false } })
  await page.setInputFiles('#field', [text('a.txt')])
  await page.setInputFiles('#field', [text('b.txt')])
  await page.evaluate(() => window.instance.refresh({ uploadUrl: null }))
  expect(await submit(page)).toEqual(['a.txt', 'b.txt'])
})

test('clear, reset, the stack, destroy and the recreation', async ({ page }) => {
  await form(page)
  await page.setInputFiles('#field', [text('a.txt')])
  await events(page)
  expect(await page.evaluate(() => {
    const { instance, api } = window
    const results = []
    instance.reset()
    results.push(instance.getFilesCount())
    instance.addToStack(new File(['b'], 'b.txt'))
    instance.addToStack('not a file')
    instance.updateStack(5, null)
    results.push(instance.getFileStack().map(file => file.name))
    instance.clear()
    results.push(instance.getFilesCount())
    instance.destroy()
    results.push(api.FileUplift.getInstance('#field'))
    const again = api.FileUplift.getOrCreateInstance('#field', { locale: 'en-US' })
    results.push(again === api.FileUplift.getOrCreateInstance('#field'), document.querySelectorAll('.file-uplift').length)
    return results
  })).toEqual([0, ['b.txt'], 0, null, true, 1])
  expect(await events(page)).toEqual(['filereset', 'fileclear', 'filecleared'])
})

test('content loaded again: init() builds the new fields, the removed ones leave no listener', async ({ page }) => {
  await page.addInitScript(() => {
    window.globalListeners = []
    const add = EventTarget.prototype.addEventListener
    EventTarget.prototype.addEventListener = function (type, ...rest) {
      if (this === document || this === window) window.globalListeners.push(type)
      return add.call(this, type, ...rest)
    }
  })
  await open(page, { head: ESM + STYLES, body: '<main id="app"><div id="part"></div></main>' })
  await page.waitForFunction(() => window.api)
  const markup = '<label for="loaded">Loaded</label><input id="loaded" type="file" data-file-uplift data-file-uplift-upload-url="/examples/api/upload">'
  const result = await page.evaluate(markup => {
    const part = document.getElementById('part')
    const baseline = window.globalListeners.length
    for (let round = 0; round < 3; round++) {
      part.innerHTML = markup
      window.api.init(part)
    }
    const field = document.getElementById('loaded')
    const instances = Boolean(window.api.FileUplift.getInstance(field)) && document.querySelectorAll('.file-uplift').length
    part.innerHTML = ''
    // The guard of the drop zones does not act for a zone removed from the page.
    const transfer = new DataTransfer()
    transfer.items.add(new File(['x'], 'x.txt'))
    const drop = new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: transfer })
    document.body.dispatchEvent(drop)
    return { instances, added: window.globalListeners.slice(baseline), prevented: drop.defaultPrevented }
  }, markup)
  // The shared guard was added once, by the import; the fields add nothing to document or window.
  expect(result).toEqual({ instances: 1, added: [], prevented: false })
})
