import { readFileSync } from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { collectErrors, ESM, open } from './support/page.js'

// Identity, instances, configuration from the markup, events and the base code taken
// from Super Select (GH-1).
const { version } = JSON.parse(readFileSync(path.resolve('package.json'), 'utf8'))

let errors
test.beforeEach(async ({ page }) => {
  errors = collectErrors(page)
  await open(page, {
    head: ESM,
    body: `<main id="app">
      <input id="field" type="file" name="document[]"
        data-file-uplift
        data-file-uplift-config='{"locale":"en-US","labels":{"browseLabel":"From JSON","removeLabel":"From JSON"}}'
        data-file-uplift-locale="it-IT">
      <input id="plain" type="file">
      <input id="text" value="uno">
      <div id="other"></div>
    </main>`
  })
  await page.waitForFunction(() => window.api)
})
test.afterEach(() => {
  expect(errors).toEqual([])
})

test('one identity for initialization, instances and events; dispose frees the element', async ({ page }) => {
  expect(await page.evaluate(() => {
    const { FileUplift } = window.api
    const field = document.getElementById('field')
    const html = document.getElementById('app').innerHTML
    const instance = FileUplift.getInstance(field)
    const identity = { name: FileUplift.NAME, key: FileUplift.DATA_KEY, event: FileUplift.eventName('fileuploaded'), version: FileUplift.VERSION }
    const same = FileUplift.getOrCreateInstance('#field', { locale: 'fr-FR' }) === instance && FileUplift.getInstance('#field') === instance
    const config = { locale: instance._config.locale, labels: instance._config.labels }
    instance.dispose()
    instance.dispose()
    // The field (GH-2) gives the input back in its place, with its own attributes.
    const removed = FileUplift.getInstance(field) === null && instance._element === null &&
      field.parentElement.id === 'app' && !document.querySelector('.file-uplift') &&
      !field.hasAttribute('class') && !field.hasAttribute('aria-describedby') && html.includes('file-uplift-browse')
    const next = FileUplift.getOrCreateInstance(field)
    const recreated = next !== instance && FileUplift.getInstance(field) === next
    // The constructor called directly replaces the instance of the same class.
    const replacement = new FileUplift(field)
    const replaced = FileUplift.getInstance(field) === replacement && next._element === null
    return { identity, same, config, removed, recreated, replaced, missing: new FileUplift('#missing')._element ?? null }
  })).toEqual({
    identity: { name: 'file-uplift', key: 'file-uplift', event: 'fileuploaded.file-uplift', version },
    same: true,
    config: { locale: 'it-IT', labels: { browseLabel: 'From JSON', removeLabel: 'From JSON' } },
    removed: true,
    recreated: true,
    replaced: true,
    missing: null
  })
})

test('JavaScript options win over the markup, and events bubble from the input', async ({ page }) => {
  expect(await page.evaluate(() => {
    const { FileUplift } = window.api
    const instance = new FileUplift('#plain', { uploadUrl: '/examples/api/upload', labels: { msgFileTypes: { image: 'foto' } } })
    const seen = []
    document.getElementById('app').addEventListener(FileUplift.eventName('filepreupload'), event => {
      seen.push([event.target.id, event.index, event.bubbles])
      event.preventDefault()
      event.message = 'Closed'
    })
    const result = instance._triggerBefore('filepreupload', { index: 1 })
    return { url: instance._config.uploadUrl, labels: instance._config.labels, seen, allowed: result.allowed, message: result.message }
  })).toEqual({
    url: '/examples/api/upload',
    labels: { msgFileTypes: { image: 'foto' } },
    seen: [['plain', 1, true]],
    allowed: false,
    message: 'Closed'
  })
})

test('unsupported elements and options throw before touching the DOM', async ({ page }) => {
  expect(await page.evaluate(() => {
    const { FileUplift } = window.api
    const app = document.getElementById('app')
    const html = app.innerHTML
    const attempts = [
      () => new FileUplift('#other'),
      () => new FileUplift('#text'),
      () => new FileUplift('#plain', { maxFileSize: '9000' }),
      () => new FileUplift('#plain', { locale: 42 }),
      () => new FileUplift('#plain', { labels: { unknown: 'x' } })
    ].map(attempt => {
      try {
        attempt()
        return 'created'
      } catch (error) {
        return error.constructor.name
      }
    })
    const instances = ['#other', '#text', '#plain'].map(selector => FileUplift.getInstance(selector))
    return { attempts, instances, unchanged: app.innerHTML === html }
  })).toEqual({
    attempts: ['TypeError', 'TypeError', 'TypeError', 'TypeError', 'RangeError'],
    instances: [null, null, null],
    unchanged: true
  })
})

test('an element accepts one component only', async ({ page }) => {
  expect(await page.evaluate(() => {
    const { FileUplift } = window.api
    class Other extends FileUplift {
      static get NAME() { return 'other-uplift' }
    }
    const field = document.getElementById('field')
    const html = field.outerHTML
    let error = null
    try {
      new Other(field)
    } catch (caught) {
      error = caught
    }
    return {
      error: error instanceof TypeError && /only one component per element/.test(error.message),
      kept: FileUplift.getInstance(field) !== null && Other.getInstance(field) === null,
      unchanged: field.outerHTML === html
    }
  })).toEqual({ error: true, kept: true, unchanged: true })
})

test('the base code finds the visible focusable controls', async ({ page }) => {
  expect(await page.evaluate(async () => {
    const { default: SelectorEngine } = await import('/js/src/dom/selector-engine.js')
    const host = document.createElement('div')
    host.innerHTML = `<button type="button">A</button><span tabindex="0">B</span><button type="button" disabled>C</button>
      <input id="keep"><button type="button" hidden>D</button><button type="button" tabindex="-1">E</button>
      <details><summary>F</summary><button type="button">G</button></details>`
    document.getElementById('app').append(host)
    return SelectorEngine.focusableChildren(host).map(element => element.textContent || element.id)
    // Disabled, hidden and negative tabindex are left out, and so is a button in a closed <details>.
  })).toEqual(['A', 'B', 'keep', 'FG'])
})
