// @vitest-environment jsdom
// The component and the data API without a browser (GH-1): instances, registry,
// configuration from the markup, init(root) and the automatic initialization. The three
// browser engines repeat the main cases in tests/browser/identity.spec.js and
// tests/browser/data-api.spec.js.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FileUplift, init, VERSION } from '../../js/index.esm.js'
import { startAutoInit } from '../../js/src/data-api.js'

const fileInput = () => Object.assign(document.createElement('input'), { type: 'file' })

const render = html => {
  document.body.innerHTML = `<main id="app">${html}</main>`
  return document.getElementById('app')
}

afterEach(() => {
  for (const element of document.querySelectorAll('input')) {
    FileUplift.getInstance(element)?.dispose()
  }
  document.body.innerHTML = ''
  document.documentElement.removeAttribute('data-file-uplift-no-auto-init')
})

describe('instances', () => {
  it('creates one instance per element, reads the markup and frees the element on dispose', () => {
    const app = render(`<input id="field" type="file" data-file-uplift
      data-file-uplift-config='{"locale":"en-US","maxFileCount":3}' data-file-uplift-locale="it-IT">`)
    const field = app.querySelector('#field')
    const html = app.innerHTML
    const instance = new FileUplift(field, { uploadUrl: '/upload' })
    expect(FileUplift.getInstance(field)).toBe(instance)
    expect(FileUplift.getInstance('#field')).toBe(instance)
    expect(FileUplift.getOrCreateInstance('#field', { locale: 'fr-FR' })).toBe(instance)
    expect(instance._config).toMatchObject({ locale: 'it-IT', maxFileCount: 3, uploadUrl: '/upload' })
    // The field (GH-2) takes the place of the input and contains it.
    expect(app.firstElementChild.classList.contains('file-uplift')).toBe(true)
    expect(field.closest('.file-uplift')).toBe(app.firstElementChild)
    instance.dispose()
    instance.dispose()
    expect(FileUplift.getInstance(field)).toBeNull()
    expect(instance._element).toBeNull()
    expect(app.innerHTML).toBe(html)
    const next = FileUplift.getOrCreateInstance(field, 'ignored')
    expect(next).not.toBe(instance)
    expect(next._config.uploadUrl).toBeNull()
  })

  it('replaces the instance when the constructor is called again on the same element', () => {
    const field = render('<input id="field" type="file">').querySelector('#field')
    const first = new FileUplift(field)
    const second = new FileUplift(field, { autoUpload: true })
    expect(FileUplift.getInstance(field)).toBe(second)
    expect(first._element).toBeNull()
    expect(second._config.autoUpload).toBe(true)
  })

  it('throws before touching the DOM for other elements and invalid options', () => {
    const app = render(`<input id="text" type="text" data-file-uplift><div id="div"></div><select id="select"></select>
      <input id="file" type="file" data-file-uplift-config="{broken}">`)
    const html = app.innerHTML
    const attempts = [
      () => new FileUplift('#text'),
      () => new FileUplift('#div'),
      () => new FileUplift(app.querySelector('#select')),
      () => new FileUplift('#file'),
      () => new FileUplift('#file', { maxFileCount: 'many' }),
      () => new FileUplift(fileInput(), { labels: { unknown: 'x' } })
    ].map(attempt => {
      try {
        attempt()
        return 'created'
      } catch (error) {
        return error.constructor.name
      }
    })
    expect(attempts).toEqual(['TypeError', 'TypeError', 'TypeError', 'TypeError', 'TypeError', 'RangeError'])
    expect(['#text', '#div', '#select', '#file'].map(selector => FileUplift.getInstance(selector))).toEqual([null, null, null, null])
    expect(app.innerHTML).toBe(html)
    // A selector without a match gives an object without an element, as in Bootstrap.
    expect(new FileUplift('#missing')._element).toBeUndefined()
  })

  it('accepts one component per element', () => {
    class Other extends FileUplift {
      static get NAME() { return 'other-uplift' }
    }
    const field = render('<input id="field" type="file">').querySelector('#field')
    const instance = new FileUplift(field)
    expect(() => new Other(field)).toThrow(/File Uplift allows only one component per element/)
    expect(FileUplift.getInstance(field)).toBe(instance)
    expect(Other.getInstance(field)).toBeNull()
    instance.dispose()
    const other = new Other(field)
    expect(Other.getInstance(field)).toBe(other)
    other.dispose()
  })

  it('dispatches its events from the input, to every ancestor', () => {
    const app = render('<form><input id="field" type="file"></form>')
    const instance = new FileUplift('#field')
    const seen = []
    app.addEventListener(FileUplift.eventName('filelock'), event => seen.push([event.target.id, event.reason]))
    instance._trigger('filelock', { reason: 'upload' })
    expect(seen).toEqual([['field', 'upload']])
    expect(VERSION).toBe(FileUplift.VERSION)
  })
})

describe('initialization from HTML', () => {
  it('initializes markup added later, root included, without duplicates', () => {
    const app = render('')
    app.innerHTML = '<form id="form"><input id="a" type="file" data-file-uplift><input id="b" type="file" data-file-uplift data-file-uplift-auto-upload><input id="plain" type="file"></form>'
    expect(FileUplift.getInstance('#a')).toBeNull()
    init(document.getElementById('form'))
    const first = ['#a', '#b'].map(selector => FileUplift.getInstance(selector))
    expect(first.every(Boolean)).toBe(true)
    expect(first[1]._config.autoUpload).toBe(true)
    expect(FileUplift.getInstance('#plain')).toBeNull()
    init(document.getElementById('form'))
    init()
    expect(['#a', '#b'].map(selector => FileUplift.getInstance(selector))).toEqual(first)

    const single = document.createElement('input')
    single.type = 'file'
    single.setAttribute('data-file-uplift', '')
    app.append(single)
    init(single)
    expect(FileUplift.getInstance(single)).not.toBeNull()

    const fragment = document.createDocumentFragment()
    const inFragment = single.cloneNode()
    fragment.append(inFragment)
    init(fragment)
    expect(FileUplift.getInstance(inFragment)).not.toBeNull()
    FileUplift.getInstance(inFragment).dispose()

    expect(() => init('#form')).toThrow(TypeError)
    expect(() => init(null)).toThrow(/expects a document, an element or a document fragment/)
  })

  it('initializes the valid elements and throws the errors together', () => {
    const app = render(`<div id="bad" data-file-uplift></div>
      <input id="json" type="file" data-file-uplift data-file-uplift-config="{locale: 'it-IT'}">
      <input id="good" type="file" data-file-uplift>`)
    let error = null
    try {
      init(app)
    } catch (caught) {
      error = caught
    }
    expect(error).toBeInstanceOf(AggregateError)
    expect(error.message).toBe('File Uplift could not initialize 2 elements.')
    expect(error.errors.every(item => item instanceof TypeError)).toBe(true)
    expect(FileUplift.getInstance('#good')).not.toBeNull()
    // A single error is thrown as it is.
    expect(() => init(document.getElementById('bad'))).toThrow(/requires an <input type="file"> element/)
  })

  it('starts at once when the document is ready, unless data-file-uplift-no-auto-init is set', () => {
    render('<input id="auto" type="file" data-file-uplift>')
    document.documentElement.setAttribute('data-file-uplift-no-auto-init', '')
    startAutoInit()
    expect(FileUplift.getInstance('#auto')).toBeNull()
    document.documentElement.removeAttribute('data-file-uplift-no-auto-init')
    document.body.setAttribute('data-file-uplift-no-auto-init', '')
    startAutoInit()
    expect(FileUplift.getInstance('#auto')).toBeNull()
    document.body.removeAttribute('data-file-uplift-no-auto-init')
    startAutoInit()
    expect(FileUplift.getInstance('#auto')).not.toBeNull()
  })

  it('waits for DOMContentLoaded while the document is loading', () => {
    render('<input id="later" type="file" data-file-uplift>')
    const state = vi.spyOn(document, 'readyState', 'get').mockReturnValue('loading')
    try {
      startAutoInit()
      expect(FileUplift.getInstance('#later')).toBeNull()
    } finally {
      state.mockRestore()
    }
    document.dispatchEvent(new Event('DOMContentLoaded'))
    expect(FileUplift.getInstance('#later')).not.toBeNull()
    // The listener runs once.
    FileUplift.getInstance('#later').dispose()
    document.dispatchEvent(new Event('DOMContentLoaded'))
    expect(FileUplift.getInstance('#later')).toBeNull()
  })

  it('adds the shared guard of the drop zones once, on document only', async () => {
    vi.resetModules()
    const dataApi = await import('../../js/src/data-api.js')
    const documentSpy = vi.spyOn(document, 'addEventListener')
    const windowSpy = vi.spyOn(window, 'addEventListener')
    dataApi.listenShared()
    dataApi.listenShared()
    expect(documentSpy.mock.calls.map(([type]) => type)).toEqual(['dragover', 'drop'])
    expect(windowSpy).not.toHaveBeenCalled()
    documentSpy.mockRestore()
    windowSpy.mockRestore()
  })
})
