import { expect, test } from '@playwright/test'
import { ESM, open } from './support/page.js'

// Data API (GH-1, model of Super Select): init(root), initialization at DOMContentLoaded,
// opt-out and the listeners of the library on document and window (the drop guard of GH-2).
const MARKUP = `
  <input id="single" type="file" name="document[]" data-file-uplift>
  <input id="multiple" type="file" name="attachments[]" multiple data-file-uplift data-file-uplift-max-file-count="3">
  <input id="json" type="file" data-file-uplift data-file-uplift-config='{"uploadUrl":"/examples/api/upload","autoUpload":true}'>`
const IDS = ['single', 'multiple', 'json']

const created = page => page.evaluate(ids => ids.map(id => Boolean(window.api.FileUplift.getInstance(`#${id}`))), IDS)

test('init(root) initializes markup added later, root included, without duplicates', async ({ page }) => {
  await open(page, { head: ESM, body: '<main id="app"></main>' })
  await page.waitForFunction(() => window.api)
  const result = await page.evaluate(markup => {
    const { FileUplift, init } = window.api
    const app = document.getElementById('app')
    app.innerHTML = `<form id="form">${markup}</form>`
    // There is no DOM observer: the content added after the load waits for init().
    const before = FileUplift.getInstance('#single')
    init(document.getElementById('form'))
    const first = [...app.querySelectorAll('[data-file-uplift]')].map(element => FileUplift.getInstance(element))
    const html = app.innerHTML
    init(document.getElementById('form'))
    init()
    const second = [...app.querySelectorAll('[data-file-uplift]')].map(element => FileUplift.getInstance(element))
    const single = document.createElement('input')
    single.type = 'file'
    single.setAttribute('data-file-uplift', '')
    app.append(single)
    init(single)
    const fragment = document.createDocumentFragment()
    const inFragment = single.cloneNode()
    fragment.append(inFragment)
    init(fragment)
    let rejected = false
    try {
      init('#form')
    } catch (error) {
      rejected = error instanceof TypeError
    }
    return {
      before,
      created: first.length === 3 && first.every(Boolean),
      same: first.every((instance, index) => instance === second[index]),
      unchanged: app.innerHTML.startsWith(html),
      options: [first[1]._config.maxFileCount, first[2]._config.uploadUrl, first[2]._config.autoUpload],
      root: Boolean(FileUplift.getInstance(single)),
      fragment: Boolean(FileUplift.getInstance(inFragment)),
      rejected
    }
  }, MARKUP)
  expect(result).toEqual({
    before: null, created: true, same: true, unchanged: true, options: [3, '/examples/api/upload', true],
    root: true, fragment: true, rejected: true
  })
})

test('an invalid element does not stop init() from initializing the others', async ({ page }) => {
  await open(page, { head: ESM, body: '<main id="app"></main>' })
  await page.waitForFunction(() => window.api)
  expect(await page.evaluate(() => {
    const app = document.getElementById('app')
    app.innerHTML = `<div id="bad" data-file-uplift></div>
      <input id="text" type="text" data-file-uplift>
      <input id="json" type="file" data-file-uplift data-file-uplift-config="{locale: 'it-IT'}">
      <input id="good" type="file" data-file-uplift>`
    const badHtml = document.getElementById('bad').outerHTML
    let error = null
    try {
      window.api.init(app)
    } catch (caught) {
      error = caught
    }
    return {
      aggregate: error instanceof AggregateError && error.errors.length === 3 && error.errors.every(item => item instanceof TypeError),
      json: error.errors.some(item => /data-file-uplift-config attribute does not contain valid JSON/.test(item.message)),
      good: Boolean(window.api.FileUplift.getInstance('#good')),
      bad: window.api.FileUplift.getInstance('#bad'),
      untouched: document.getElementById('bad').outerHTML === badHtml
    }
  })).toEqual({ aggregate: true, json: true, good: true, bad: null, untouched: true })
})

for (const build of ['esm', 'umd']) {
  test(`the ${build} build initializes the markup at DOMContentLoaded, before a slow image`, async ({ page }) => {
    let release
    const image = new Promise(resolve => {
      release = resolve
    })
    await page.route('**/slow-image.png', async route => {
      await image
      await route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>' })
    })
    const script = build === 'esm' ? ESM :
      '<script src="/dist/js/file-uplift.js"></script><script>window.api = window.fileUplift</script>'
    await open(page, {
      head: `<script>window.loaded = false; addEventListener('load', () => { window.loaded = true })</script>${build === 'umd' ? script : ''}`,
      body: `${MARKUP}<img src="/slow-image.png" alt="">${build === 'esm' ? script : ''}`
    }, { waitUntil: 'domcontentloaded' })
    await page.waitForFunction(() => window.api)
    await expect.poll(() => created(page)).toEqual([true, true, true])
    expect(await page.evaluate(() => window.loaded)).toBe(false)
    release()
    await page.waitForFunction(() => window.loaded)
  })
}

for (const element of ['html', 'body']) {
  test(`data-file-uplift-no-auto-init on <${element}> leaves the markup to init()`, async ({ page }) => {
    await open(page, {
      head: ESM,
      html: element === 'html' ? 'data-file-uplift-no-auto-init' : '',
      bodyAttributes: element === 'body' ? 'data-file-uplift-no-auto-init' : '',
      body: MARKUP
    })
    await page.waitForFunction(() => window.api)
    expect(await created(page)).toEqual([false, false, false])
    await page.evaluate(() => window.api.init())
    expect(await created(page)).toEqual([true, true, true])
  })
}

test('the library adds only the drop guard to document, once, and nothing to window', async ({ page }) => {
  // Records the listeners added to document and window, before any library code runs.
  await page.addInitScript(() => {
    window.globalListeners = []
    const add = EventTarget.prototype.addEventListener
    EventTarget.prototype.addEventListener = function (type, ...rest) {
      if (this === document || this === window) window.globalListeners.push(type)
      return add.call(this, type, ...rest)
    }
  })
  await open(page, { head: '', body: `<main id="app">${MARKUP}</main>` })
  const baseline = await page.evaluate(() => window.globalListeners.length)
  await page.evaluate(async () => {
    window.api = await import('/js/index.esm.js')
  })
  const added = () => page.evaluate(start => window.globalListeners.slice(start), baseline)
  // Imported after the load, the library initializes the markup at once.
  expect(await created(page)).toEqual([true, true, true])
  // The guard of the drop zones (GH-2), shared by every instance.
  expect(await added()).toEqual(['dragover', 'drop'])
  await page.evaluate(() => {
    const { FileUplift, init } = window.api
    FileUplift.getInstance('#single').dispose()
    new FileUplift('#single')
    init()
  })
  expect(await added()).toEqual(['dragover', 'drop'])
})
