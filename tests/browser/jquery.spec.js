import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { collectErrors, open } from './support/page.js'

// jQuery is optional (GH-9, the model of Super Select): the core ignores it; the adapter
// registers `$.fn.fileUplift` and mirrors the events, with jQuery 4 and 3.7.
const VERSIONS = ['jquery', 'jquery3']
const BODY = '<main id="app"><div id="errors"></div><input id="field" type="file" name="docs[]" multiple><input id="second" type="file"></main>'
const BUNDLE = '<script src="/dist/js/file-uplift.jquery.js"></script>'
const text = (name, content = name) => ({ name, mimeType: 'text/plain', buffer: Buffer.from(content) })

let errors
test.beforeEach(({ page }) => {
  errors = collectErrors(page)
})
test.afterEach(() => {
  expect(errors).toEqual([])
})

test('the core bundles contain nothing jQuery', () => {
  const directory = path.resolve('dist/js')
  const read = file => readFileSync(path.join(directory, file), 'utf8')
  // The modules of the core with the chunks they import, and the UMD bundle.
  const seen = new Set()
  const visit = file => {
    if (seen.has(file)) return
    seen.add(file)
    for (const [, chunk] of read(file).matchAll(/['"]\.\/((?:chunks\/)?[\w.-]+\.(?:mjs|cjs))['"]/g)) {
      visit(chunk.startsWith('chunks/') || !file.startsWith('chunks/') ? chunk : `chunks/${chunk}`)
    }
  }
  const entries = readdirSync(directory).filter(file => /\.(?:js|mjs|cjs)$/.test(file) && !file.includes('.jquery.'))
  expect(entries).toHaveLength(6)
  entries.forEach(visit)
  expect([...seen].some(file => file.startsWith('chunks/'))).toBe(true)
  expect([...seen].filter(file => /jquery/i.test(read(file)))).toEqual([])
})

for (const version of VERSIONS) {
  test.describe(version, () => {
    const script = `<script src="/node_modules/${version}/dist/jquery.js"></script>`

    test('the core ignores jQuery even when it is in the page', async ({ page }) => {
      await open(page, { head: script, body: BODY })
      expect(await page.evaluate(async () => {
        const { FileUplift } = await import('/dist/js/file-uplift.esm.mjs')
        const $ = window.jQuery
        const field = document.getElementById('field')
        const calls = { jQuery: 0, native: 0 }
        $(field).on('filecleared.file-uplift', () => calls.jQuery++)
        field.addEventListener('filecleared.file-uplift', () => calls.native++)
        new FileUplift(field).clear()
        return { plugin: 'fileUplift' in $.fn, ...calls }
      })).toEqual({ plugin: false, jQuery: 0, native: 1 })
    })

    test('the adapter registers the plugin once, creates and chains, and refuses private and unknown methods', async ({ page }) => {
      await open(page, { head: script, body: BODY })
      expect(await page.evaluate(async () => {
        const { FileUplift } = await import('/dist/js/file-uplift.esm.mjs')
        const { registerJQuery } = await import('/dist/js/file-uplift.jquery.esm.mjs')
        const $ = window.jQuery
        const plugin = $.fn.fileUplift
        registerJQuery($)
        const fields = $('input')
        const chained = fields.fileUplift({ maxFileCount: 2, elErrorContainer: $('#errors') }) === fields
        const instances = fields.toArray().map(element => FileUplift.getInstance(element))
        const refused = ['_select', 'constructor', 'toString', 'missing'].filter(method => {
          try {
            fields.fileUplift(method)
            return false
          } catch (error) {
            return error instanceof TypeError
          }
        })
        let argument = null
        try {
          registerJQuery({})
        } catch (error) {
          argument = error.name
        }
        return {
          stable: $.fn.fileUplift === plugin,
          constructor: plugin.Constructor === FileUplift,
          chained,
          created: instances.map(instance => [instance._config.maxFileCount, instance._config.elErrorContainer.id]),
          // As the original, the options of a second call are not applied.
          again: fields.fileUplift({ maxFileCount: 5 }) && instances[0]._config.maxFileCount,
          refused: refused.length,
          argument,
          disposed: fields.fileUplift('dispose') === fields && fields.toArray().every(element => !FileUplift.getInstance(element)),
          // Nothing is created to be destroyed.
          idle: fields.fileUplift('destroy') === fields && !FileUplift.getInstance(fields[0])
        }
      })).toEqual({
        stable: true, constructor: true, chained: true, created: [[2, 'errors'], [2, 'errors']], again: 2, refused: 4,
        argument: 'TypeError', disposed: true, idle: true
      })
    })

    test('the texts of bootstrap-fileinput among the options go in the labels, at the creation and with refresh', async ({ page }) => {
      await open(page, { head: script + BUNDLE, body: BODY })
      expect(await page.evaluate(() => {
        const field = window.jQuery('#field')
        const { FileUplift } = window.fileUpliftJQuery
        field.fileUplift({
          browseLabel: 'Pick', msgPlaceholder: 'Nothing', labels: { msgPlaceholder: 'Explicit' },
          fileActionSettings: { showZoom: false, removeTitle: 'Drop it' }
        })
        const config = () => FileUplift.getInstance(field[0])._config
        const created = { labels: config().labels, actions: config().fileActionSettings }
        field.fileUplift('refresh', { browseLabel: 'Choose' })
        return { created, refreshed: config().labels.browseLabel, kept: config().labels.msgPlaceholder }
      })).toEqual({
        created: { labels: { browseLabel: 'Pick', msgPlaceholder: 'Explicit', fileActionSettings: { removeTitle: 'Drop it' } }, actions: { showZoom: false } },
        refreshed: 'Choose',
        kept: 'Explicit'
      })
      await expect(page.locator('.file-uplift').first()).toContainText('Choose')
    })

    test('the bundle registers at DOMContentLoaded when jQuery comes after it', async ({ page }) => {
      await open(page, { head: BUNDLE + script, body: BODY.replace('id="field"', 'id="field" data-file-uplift') })
      expect(await page.evaluate(() => [
        Object.keys(window.fileUpliftJQuery).sort(), typeof window.jQuery.fn.fileUplift, window.jQuery('#field').fileUplift('getFilesCount')
      ])).toEqual([['FileUplift', 'VERSION', 'init', 'registerJQuery'], 'function', 0])
    })

    test('registerJQuery($) registers on an instance that is not global, and noConflict() gives the previous plugin back', async ({ page }) => {
      await open(page, { head: script, body: BODY })
      expect(await page.evaluate(async () => {
        const $ = window.jQuery.noConflict(true)
        const previous = () => 'previous'
        $.fn.fileUplift = previous
        const { registerJQuery } = await import('/dist/js/file-uplift.jquery.esm.mjs')
        const untouched = $.fn.fileUplift === previous && !window.jQuery
        registerJQuery($)
        const plugin = $.fn.fileUplift
        const created = $('#field').fileUplift().fileUplift('getFilesCount')
        const returned = plugin.noConflict() === plugin && $.fn.fileUplift === previous
        registerJQuery($)
        return { untouched, created, returned, again: $.fn.fileUplift !== previous }
      })).toEqual({ untouched: true, created: 0, returned: true, again: true })
    })

    for (const [where, head] of [['in the head', script + BUNDLE], ['before jQuery', BUNDLE + script]]) {
      test(`data-file-uplift-no-jquery prevents the plugin and the bridge, with the bundle ${where}`, async ({ page }) => {
        await open(page, { head, body: BODY, bodyAttributes: 'data-file-uplift-no-jquery' })
        expect(await page.evaluate(() => {
          const { FileUplift, registerJQuery } = window.fileUpliftJQuery
          const $ = window.jQuery
          const before = 'fileUplift' in $.fn
          registerJQuery($)
          let calls = 0
          $('#field').on('filecleared.file-uplift', () => calls++)
          new FileUplift('#field').clear()
          return { before, plugin: 'fileUplift' in $.fn, calls }
        })).toEqual({ before: false, plugin: false, calls: 0 })
      })
    }

    test('every public method works through the plugin: the readers return, the others chain', async ({ page }) => {
      await open(page, { head: script + BUNDLE, body: BODY })
      const result = await page.evaluate(async () => {
        const { FileUplift } = window.fileUpliftJQuery
        const $ = window.jQuery
        const field = $('#field')
        const frame = () => field.fileUplift('getFrames')[0].id
        const file = name => new File([name], name, { type: 'text/plain' })
        const until = async test => {
          while (!test()) await new Promise(resolve => setTimeout(resolve, 10))
        }
        field.fileUplift({ uploadUrl: '/examples/api/upload', locale: 'en-US', initialPreview: ['<p>Stored</p>'], overwriteInitial: false })
        const called = new Set()
        const call = (method, ...args) => {
          called.add(method)
          return field.fileUplift(method, ...args)
        }
        const chained = []
        const chain = (method, ...args) => chained.push(call(method, ...args) === field)
        const stack = () => call('getFileStack').map(item => item.name)
        const out = {}
        out.preview = call('getPreview').content
        out.exif = call('getExif', frame())
        chain('readFiles', [file('a.txt'), file('b.txt')])
        await until(() => stack().length === 2)
        out.read = [stack(), call('getFrames').length, call('getFrames', '.file-uplift-frame-initial').length]
        chain('addToStack', file('c.txt'))
        chain('updateStack', 0, null)
        out.updated = [stack(), call('getFilesCount')]
        chain('zoom', call('getFrames')[0].id)
        out.zoom = document.querySelectorAll('dialog[open]').length
        document.querySelector('dialog[open]').close()
        chain('disable')
        out.disabled = field[0].disabled
        chain('enable')
        chain('lock')
        out.locked = field[0].disabled
        chain('unlock')
        out.enabled = field[0].disabled
        chain('refresh', { maxFileCount: 7 })
        out.refreshed = FileUplift.getInstance(field[0])._config.maxFileCount
        let completed = 0
        field.on('filebatchuploadcomplete.file-uplift', () => completed++)
        chain('upload')
        await until(() => completed === 1)
        out.uploaded = stack()
        chain('addToStack', file('d.txt'))
        chain('upload')
        chain('cancel')
        await until(() => completed === 2)
        // Without a resumable upload they have nothing to do.
        chain('pause')
        chain('resume')
        out.canceled = stack()
        chain('clearStack')
        out.cleared = call('getFilesCount')
        chain('clear')
        chain('reset')
        chain('dispose')
        field.fileUplift()
        chain('destroy')
        out.destroyed = FileUplift.getInstance(field[0])
        out.chained = chained.every(Boolean)
        out.empty = [$('#none').fileUplift('getFilesCount'), $('#none').fileUplift('clear').length]
        const methods = Object.getOwnPropertyNames(FileUplift.prototype).filter(name => !name.startsWith('_') && name !== 'constructor')
        out.missing = methods.filter(name => !called.has(name))
        return out
      })
      expect(result).toEqual({
        preview: ['<p>Stored</p>'], exif: null, read: [['a.txt', 'b.txt'], 3, 1], updated: [['b.txt', 'c.txt'], 2], zoom: 1,
        disabled: true, locked: true, enabled: false, refreshed: 7, uploaded: [], canceled: ['d.txt'], cleared: 0, destroyed: null,
        chained: true, empty: [undefined, 0], missing: []
      })
    })

    test('every event reaches the jQuery and the native listeners once, with its payload', async ({ page }) => {
      await open(page, { head: script, body: BODY })
      const result = await page.evaluate(async () => {
        // The sources, so that the adapter and the test share the dispatch of the component.
        await import('/js/jquery.js')
        const { EVENTS, triggerEvent } = await import('/js/src/events.js')
        const $ = window.jQuery
        const field = document.getElementById('field')
        const seen = []
        for (const name of EVENTS) {
          const type = `${name}.file-uplift`
          const note = (side, event, payload) => seen.push([name, side, event.index, payload?.data])
          $(field).on(type, (event, payload) => note('jquery', event, payload))
          $('#app').on(type, 'input', (event, payload) => note('delegated', event, payload))
          field.addEventListener(type, event => note('native', event, event))
        }
        for (const name of EVENTS) triggerEvent(field, '.file-uplift', name, { index: 3, data: 'body' })
        return { seen, expected: EVENTS.flatMap(name => ['jquery', 'delegated', 'native'].map(side => [name, side, 3, 'body'])) }
      })
      expect(result.seen).toEqual(result.expected)
    })

    test('cancelation and propagation are the same on the two sides, and a handler that throws stops nothing', async ({ page }) => {
      await open(page, { head: script, body: BODY })
      expect(await page.evaluate(async () => {
        await import('/js/jquery.js')
        const { BEFORE_EVENTS, triggerBefore } = await import('/js/src/events.js')
        const $ = window.jQuery
        const field = document.getElementById('field')
        const fire = name => triggerBefore(field, '.file-uplift', name)
        const jQueryCancels = BEFORE_EVENTS.filter(name => {
          $(field).one(`${name}.file-uplift`, event => {
            event.preventDefault()
            event.message = `No ${name}`
          })
          const { allowed, message } = fire(name)
          return !allowed && message === `No ${name}`
        })
        const type = 'fileclear.file-uplift'
        let native = null
        field.addEventListener(type, event => { native = [event.defaultPrevented, event.message] }, { once: true })
        $(field).one(type, event => {
          event.message = 'Why'
          return false
        })
        const returned = fire('fileclear').allowed
        let kept = null
        $(field).one(type, event => { kept = event })
        field.addEventListener(type, event => event.preventDefault(), { once: true })
        const nativeCancels = fire('fileclear').allowed
        let ancestor = 0
        document.getElementById('app').addEventListener(type, () => ancestor++)
        $(field).one(type, event => event.stopPropagation())
        fire('fileclear')
        const stopped = ancestor
        let after = 0
        field.addEventListener(type, () => after++, { once: true })
        const reported = []
        window.addEventListener('error', event => {
          event.preventDefault()
          reported.push(event.error.message)
        }, { once: true })
        $(field).one(type, () => { throw new Error('Broken handler') })
        const thrown = fire('fileclear').allowed
        await new Promise(resolve => setTimeout(resolve))
        return {
          jQueryCancels: jQueryCancels.length === BEFORE_EVENTS.length, native, returned, nativeCancels,
          jQueryKnows: kept.isDefaultPrevented(), stopped, thrown, after, reported
        }
      })).toEqual({
        jQueryCancels: true, native: [true, 'Why'], returned: false, nativeCancels: false, jQueryKnows: true, stopped: 0,
        thrown: true, after: 1, reported: ['Broken handler']
      })
      errors.length = 0
    })

    test('a real field: upload at the selection, message of a canceled upload, delete with a confirmation', async ({ page }) => {
      await open(page, { head: script + BUNDLE, body: BODY })
      await page.evaluate(() => {
        window.log = []
        const field = window.jQuery('#field')
        field.fileUplift({
          uploadUrl: '/examples/api/upload-echo', uploadExtraData: { ticket: '42' }, locale: 'en-US', overwriteInitial: false,
          initialPreview: ['<p>Stored</p>'], initialPreviewConfig: [{ caption: 'stored.txt', key: 7, url: '/examples/api/delete' }]
        })
        // As the pages that use bootstrap-fileinput.
        field.on('filebatchselected.file-uplift', function () { window.jQuery(this).fileUplift('upload') })
        field.on('filepreupload.file-uplift', event => {
          if (event.file.name !== 'secret.txt') return
          event.preventDefault()
          event.message = 'Secrets stay here.'
        })
        field.on('fileuploaded.file-uplift', (event, payload) => window.log.push([event.type, payload.response.files[0].name, payload.response.fields]))
        field.on('filecustomerror.file-uplift', event => window.log.push([event.type, event.message]))
        field.on('filebeforedelete.file-uplift', event => event.waitUntil(Promise.resolve(true)))
        field.on('filepredelete.file-uplift', (event, payload) => window.log.push([event.type, String(payload.data)]))
        field.on('filedeleted.file-uplift', event => window.log.push([event.type, event.key]))
      })
      const log = () => page.evaluate(() => window.log)
      await page.setInputFiles('#field', text('a.txt'))
      await expect.poll(log).toEqual([['fileuploaded', 'a.txt', { file_id: ['0'], ticket: ['42'] }]])
      await page.setInputFiles('#field', text('secret.txt'))
      await expect(page.locator('.file-uplift-error-list li')).toHaveText('Secrets stay here.')
      await page.locator('.file-uplift-frame-initial').getByRole('button', { name: 'Remove file' }).click()
      await expect.poll(log).toEqual([
        ['fileuploaded', 'a.txt', { file_id: ['0'], ticket: ['42'] }],
        ['filecustomerror', 'Secrets stay here.'],
        ['filepredelete', 'key=7'],
        ['filedeleted', 7]
      ])
    })

    test('the field of docs/manager-migration.md: options in the attribute, the message of the server, delegated handlers', async ({ page }) => {
      // As FileField writes it after the migration, with `(object)` on empty extra data.
      const config = {
        uploadUrl: '/examples/api/upload', maxFileCount: 1, maxFileSize: 9000, allowedFileExtensions: null, dropZoneEnabled: true,
        uploadExtraData: {}, browseClass: 'btn btn-default', showUploadedThumbs: false, showPreview: false, showRemove: false,
        showUpload: false, autoUpload: true, clearOnUploadError: true
      }
      const field = (id, options) => `<input id="${id}" type="file" name="docs[]" data-file-uplift-config='${JSON.stringify({ ...config, ...options })}'>`
      await open(page, { head: script + BUNDLE, body: `<form id="form">${field('good')}${field('bad', { uploadUrl: '/examples/api/upload-failure' })}</form>` })
      await page.evaluate(() => {
        const $ = window.jQuery
        window.log = []
        $('#form').on('filebatchuploadcomplete.file-uplift', 'input[data-file-uplift-config]', event => window.log.push(['complete', event.target.id]))
        $('#form').find('input[data-file-uplift-config]').fileUplift({
          locale: 'it', msgSizeTooLarge: 'Troppo grande: {name}',
          parseResponse: answer => (answer.status >= 400 && answer.response?.message ? { error: answer.response.message } : null)
        }).on('fileuploaderror.file-uplift', event => window.log.push(['toast', event.message]))
      })
      const log = () => page.evaluate(() => window.log.splice(0))
      await page.setInputFiles('#good', text('a.txt'))
      await expect.poll(log).toEqual([['complete', 'good']])
      await page.setInputFiles('#bad', text('b.txt'))
      await expect.poll(log).toEqual([['toast', 'Upload failed on the server.'], ['complete', 'bad']])
      await expect(page.locator('.file-uplift-error-list li')).toHaveText('Upload failed on the server.')
      expect(await page.evaluate(() => window.jQuery('#bad').fileUplift('getFilesCount'))).toBe(0)
      await page.setInputFiles('#good', text('big.txt', 'x'.repeat(9001 * 1024)))
      await expect.poll(log).toEqual([['toast', 'Troppo grande: big.txt']])
      await page.evaluate(() => window.jQuery('#form').find('input[data-file-uplift-config]').fileUplift('clear'))
      await expect(page.locator('.file-uplift-error-list li')).toHaveCount(0)
    })

    test('after dispose nothing is mirrored; the handlers of the page stay for a new instance', async ({ page }) => {
      await open(page, { head: script + BUNDLE, body: BODY })
      expect(await page.evaluate(async () => {
        const field = window.jQuery('#field')
        const { FileUplift } = window.fileUpliftJQuery
        const seen = []
        field.on(FileUplift.EVENTS.map(name => `${name}.file-uplift`).join(' '), event => seen.push(event.type))
        field.fileUplift({ uploadUrl: '/examples/api/upload?delay=200' })
        const old = FileUplift.getInstance(field[0])
        field.fileUplift('addToStack', new File(['a'], 'a.txt')).fileUplift('upload')
        const before = seen.length
        field.fileUplift('dispose')
        old.clear()
        field.trigger('change')
        await new Promise(resolve => setTimeout(resolve, 400))
        const silent = seen.length === before
        seen.length = 0
        field.fileUplift().fileUplift('clear')
        return { started: before > 0, silent, again: seen }
      })).toEqual({ started: true, silent: true, again: ['fileclear', 'filecleared'] })
    })
  })
}
