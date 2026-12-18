// @vitest-environment jsdom
// The files already on the server (GH-7) without a browser: frames as markup and as data,
// download, delete with its events and request, overwriteInitial, counts, the preview of an
// upload answer, zoom, sorting and dispose. The three engines repeat them in
// tests/browser/initial.spec.js.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FileUplift } from '../../js/index.esm.js'
import FakeXHR from './support/fake-xhr.js'

const IMAGE = 'data:image/png;base64,iVBORw0KGgo='
const realXHR = globalThis.XMLHttpRequest
beforeEach(() => {
  globalThis.XMLHttpRequest = FakeXHR
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => 'blob:test/new')
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open')
    this.dispatchEvent(new Event('close'))
  }
  if (!('open' in HTMLDialogElement.prototype)) {
    Object.defineProperty(HTMLDialogElement.prototype, 'open', { configurable: true, get() { return this.hasAttribute('open') } })
  }
})
afterEach(() => {
  for (const element of document.querySelectorAll('input[type="file"]')) FileUplift.getInstance(element)?.dispose()
  document.body.innerHTML = ''
  globalThis.XMLHttpRequest = realXHR
  FakeXHR.reset()
  vi.restoreAllMocks()
})

const tick = () => new Promise(resolve => setTimeout(resolve, 10))
const file = name => new File(['x'], name, { type: 'text/plain' })
const STORED = {
  initialPreview: [IMAGE, 'Stored notes'],
  initialPreviewAsData: true,
  initialPreviewConfig: [
    { caption: 'photo.png', size: 2048, key: 1, url: '/delete', extra: { kind: 'photo' }, frameClass: 'app-frame', frameAttr: { 'data-id': 'p1', onclick: 'bad()' } },
    { caption: 'notes.txt', type: 'text', key: 2 }
  ],
  initialPreviewDownloadUrl: '/files/{key}/{filename}',
  deleteUrl: '/delete-all'
}

const create = (config = {}, attributes = 'multiple') => {
  document.body.innerHTML = `<form id="form"><input id="field" type="file" name="docs[]" ${attributes}></form>`
  const input = document.getElementById('field')
  const events = []
  for (const name of FileUplift.EVENTS) input.addEventListener(FileUplift.eventName(name), event => events.push([name, event]))
  const instance = new FileUplift(input, { locale: 'en-US', uploadUrl: '/upload', ...STORED, ...config })
  return { input, instance, events, host: input.closest('.file-uplift'), names: () => events.map(([name]) => name) }
}

const choose = async (input, files) => {
  Object.defineProperty(input, 'files', { configurable: true, writable: true, value: files })
  input.dispatchEvent(new Event('change'))
  await tick()
}
const frames = host => [...host.querySelectorAll('.file-uplift-frame')]
const captions = host => frames(host).map(frame => frame.querySelector('.file-uplift-frame-caption').textContent)
const caption = host => host.querySelector('.file-uplift-caption-name').textContent

describe('the initial preview', () => {
  it('shows the files on the server as data, with size, download, delete, zoom and drag', () => {
    const { host } = create()
    const [photo, notes] = frames(host)
    expect(captions(host)).toEqual(['photo.png', 'notes.txt'])
    expect(photo.dataset.fileUpliftStatus).toBe('initial')
    expect(photo.querySelector('img').getAttribute('src')).toBe(IMAGE)
    expect(notes.querySelector('textarea').value).toBe('Stored notes')
    expect(photo.querySelector('.file-uplift-frame-size').textContent).toBe('2 KB')
    expect([photo.classList.contains('app-frame'), photo.dataset.id, photo.hasAttribute('onclick')]).toEqual([true, 'p1', false])
    expect(photo.querySelector('.file-uplift-frame-indicator').hidden).toBe(true)
    expect(photo.querySelector('.file-uplift-frame-upload')).toBeNull()
    const download = photo.querySelector('a.file-uplift-frame-download')
    expect([download.getAttribute('href'), download.getAttribute('download'), download.getAttribute('aria-label')]).toEqual(['/files/1/photo.png', 'photo.png', 'Download file'])
    expect([...photo.querySelectorAll('.file-uplift-frame-button')].map(button => button.className.split(' ')[1]))
      .toEqual(['file-uplift-frame-download', 'file-uplift-frame-zoom', 'file-uplift-frame-remove', 'file-uplift-frame-drag'])
    expect(caption(host)).toBe('2 files selected')
    expect(host.querySelector('.file-uplift-remove').hidden).toBe(false)
    expect(host.querySelector('.file-uplift-drop-zone-title').hidden).toBe(true)
  })

  it('renders markup through the sanitizer with its tags, and an unsafe URL as an icon', () => {
    const { host } = create({
      initialPreview: '<img src="/a.png" onerror="bad()" alt="{alt}"><script>bad()</script>*$$*javascript:alert(1)',
      initialPreviewAsData: false,
      initialPreviewConfig: [{ caption: 'a.png' }, { caption: 'bad', previewAsData: true }],
      initialPreviewThumbTags: [{ '{alt}': 'Logo "A"' }],
      initialPreviewDownloadUrl: '',
      initialCaption: 'Stored files'
    })
    const [markup, unsafe] = frames(host)
    expect(markup.querySelector('.file-uplift-frame-content').innerHTML).toBe('<img src="/a.png" alt="Logo &quot;A&quot;">')
    expect(unsafe.querySelector('img')).toBeNull()
    expect(unsafe.querySelector('.file-uplift-frame-icon')).not.toBeNull()
    // Without a download URL there is no download; without a delete URL and key the delete is disabled.
    expect(markup.querySelector('.file-uplift-frame-download')).toBeNull()
    expect(markup.querySelector('.file-uplift-frame-remove').disabled).toBe(true)
    expect(caption(host)).toBe('Stored files')
  })

  it('follows showDelete, showDownload, showZoom, showDrag and initialPreviewShowDelete', () => {
    const { host } = create({
      initialPreviewConfig: [{ caption: 'a', key: 1, showDelete: false, showZoom: false, showDrag: false, downloadUrl: false }, { caption: 'b', key: 2 }],
      initialPreviewShowDelete: false,
      fileActionSettings: { showDownload: false }
    })
    const [a, b] = frames(host)
    expect([...a.querySelectorAll('.file-uplift-frame-button')]).toHaveLength(0)
    expect([...b.querySelectorAll('.file-uplift-frame-button')].map(button => button.className.split(' ')[1])).toEqual(['file-uplift-frame-zoom', 'file-uplift-frame-drag'])
    expect(create({ initialPreview: [] }).host.querySelector('.file-uplift-frame')).toBeNull()
  })

  it('returns the initial preview with getPreview(), in the order of the frames', () => {
    const { instance, host, events } = create()
    expect(instance.getPreview().content).toEqual([IMAGE, 'Stored notes'])
    frames(host)[0].querySelector('.file-uplift-frame-drag').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    expect(instance.getPreview().config.map(item => item.caption)).toEqual(['notes.txt', 'photo.png'])
    expect(events.find(([name]) => name === 'filesorted')[1].initialPreviewConfig.map(item => item.key)).toEqual([2, 1])
  })
})

describe('overwriteInitial and the counts', () => {
  it('replaces the files on the server with a new choice; clear hides them, reset brings them back', async () => {
    const { input, instance, host } = create()
    await choose(input, [file('new.txt')])
    expect(captions(host)).toEqual(['new.txt'])
    expect(caption(host)).toBe('new.txt')
    instance.clear()
    expect(captions(host)).toEqual([])
    instance.reset()
    expect(captions(host)).toEqual(['photo.png', 'notes.txt'])
  })

  it('adds the new files to those on the server without overwriteInitial; clear keeps them', async () => {
    const { input, instance, host } = create({ overwriteInitial: false })
    await choose(input, [file('new.txt')])
    expect(captions(host)).toEqual(['photo.png', 'notes.txt', 'new.txt'])
    expect(caption(host)).toBe('3 files selected')
    instance.clear()
    expect(captions(host)).toEqual(['photo.png', 'notes.txt'])
  })

  it('counts the files on the server with validateInitialCount, and in maxTotalFileCount', async () => {
    const counted = create({ overwriteInitial: false, validateInitialCount: true, maxFileCount: 3 })
    await choose(counted.input, [file('a.txt'), file('b.txt')])
    expect(counted.host.querySelector('.file-uplift-error-list li').textContent).toBe('Number of files selected for upload (4) exceeds maximum allowed limit of 3.')
    const total = create({ overwriteInitial: false, maxTotalFileCount: 3 })
    await choose(total.input, [file('a.txt'), file('b.txt')])
    expect(total.host.querySelector('.file-uplift-error-list li').textContent).toBe('You can upload a maximum of 3 files (4 files detected).')
    const required = create({ overwriteInitial: false, validateInitialCount: true, required: true, uploadUrl: null })
    expect(required.input.validationMessage).toBe('')
  })
})

describe('delete', () => {
  it('sends key and extra data, then removes the frame with filedeleted', async () => {
    const { host, events, instance, names } = create({ headers: { 'X-Token': 't' }, deleteMethod: 'DELETE', deleteExtraData: (key, id) => ({ by: `${key}:${id}` }) })
    const [photo, notes] = frames(host)
    photo.querySelector('.file-uplift-frame-remove').click()
    await tick()
    const xhr = FakeXHR.last()
    expect([xhr.method, xhr.url, xhr.headers]).toEqual(['DELETE', '/delete', { 'X-Requested-With': 'XMLHttpRequest', 'X-Token': 't' }])
    expect(xhr.body.toString()).toBe('key=1&kind=photo')
    expect(photo.dataset.fileUpliftStatus).toBe('deleting')
    expect(photo.querySelector('.file-uplift-frame-remove').disabled).toBe(true)
    // A second click while deleting does nothing.
    photo.querySelector('.file-uplift-frame-remove').click()
    expect(FakeXHR.instances).toHaveLength(1)
    xhr.respond(200, {})
    await tick()
    expect(captions(host)).toEqual(['notes.txt'])
    expect(instance.getPreview().content).toEqual(['Stored notes'])
    expect(names().filter(name => /delete/.test(name))).toEqual(['filebeforedelete', 'filepredelete', 'filedeleted'])
    const deleted = events.find(([name]) => name === 'filedeleted')[1]
    expect([deleted.id, deleted.key, deleted.extra, deleted.response]).toEqual([photo.id, 1, { kind: 'photo' }, {}])
    notes.querySelector('.file-uplift-frame-remove').click()
    await tick()
    expect(FakeXHR.last().url).toBe('/delete-all')
    expect(FakeXHR.last().body.toString()).toBe(`key=2&by=2%3A${notes.id}`)
    FakeXHR.last().respond(200, {})
    await tick()
    // Nothing left: the field starts again.
    expect([captions(host), host.classList.contains('file-uplift-ajax-new'), host.querySelector('.file-uplift-remove').hidden]).toEqual([[], true, true])
  })

  it('reports a refused delete with filedeleteerror and keeps the frame', async () => {
    const { host, events } = create({ fileActionSettings: { removeErrorClass: 'app-error' } })
    const [photo] = frames(host)
    photo.querySelector('.file-uplift-frame-remove').click()
    await tick()
    FakeXHR.last().respond(200, { error: 'Locked.' })
    await tick()
    expect(captions(host)).toEqual(['photo.png', 'notes.txt'])
    expect(photo.dataset.fileUpliftStatus).toBe('initial')
    expect(photo.querySelector('.file-uplift-frame-remove').classList.contains('app-error')).toBe(true)
    expect(host.querySelector('.file-uplift-error-list li').textContent).toBe('Locked.')
    expect(events.find(([name]) => name === 'filedeleteerror')[1]).toMatchObject({ id: photo.id, key: 1, message: 'Locked.' })
    photo.querySelector('.file-uplift-frame-remove').click()
    await tick()
    FakeXHR.last().respond(500, { message: 'Broken.' })
    await tick()
    expect(host.querySelector('.file-uplift-error-list li').textContent).toBe('Something went wrong with the file delete operation. Please try again later!\nBroken.')
  })

  it('is canceled by filebeforedelete, with a message or a confirmation, and by filepredelete', async () => {
    const { input, host, names } = create()
    const remove = () => frames(host)[0].querySelector('.file-uplift-frame-remove').click()
    let mode = 'message'
    input.addEventListener('filebeforedelete.file-uplift', event => {
      if (mode === 'message') {
        event.preventDefault()
        event.message = 'Keep it.'
      } else if (mode === 'refuse') {
        event.waitUntil(Promise.resolve(false))
      } else if (mode === 'reject') {
        event.waitUntil(Promise.reject(new Error('closed')))
      } else if (mode === 'confirm') {
        event.waitUntil(Promise.resolve(true))
      }
    })
    input.addEventListener('filepredelete.file-uplift', event => {
      if (mode === 'pre') {
        event.preventDefault()
        event.message = 'Not now.'
      }
    })
    remove()
    expect(host.querySelector('.file-uplift-error-list li').textContent).toBe('Keep it.')
    for (const value of ['refuse', 'reject', 'pre']) {
      mode = value
      remove()
      await tick()
    }
    expect(FakeXHR.instances).toHaveLength(0)
    expect(host.querySelector('.file-uplift-error-list li').textContent).toBe('Not now.')
    mode = 'confirm'
    remove()
    await tick()
    expect(FakeXHR.instances).toHaveLength(1)
    expect(names().filter(name => name === 'filepredelete')).toHaveLength(2)
  })

  it('stops the delete in progress on dispose, without events', async () => {
    const { host, instance, names } = create()
    frames(host)[0].querySelector('.file-uplift-frame-remove').click()
    await tick()
    const before = names().length
    instance.dispose()
    await tick()
    expect(names().length).toBe(before)
  })
})

describe('the preview of an upload answer', () => {
  it('turns an uploaded file into a file on the server, in its place', async () => {
    const { input, instance, host } = create({ initialPreview: [], initialPreviewConfig: [] })
    await choose(input, [file('a.txt'), file('b.txt')])
    instance.upload()
    FakeXHR.instances[0].respond(200, { initialPreview: [IMAGE], initialPreviewConfig: [{ caption: 'a.png', key: 9, url: '/delete' }], initialPreviewAsData: true })
    await tick()
    expect(captions(host)).toEqual(['a.png', 'b.txt'])
    expect(frames(host)[0].dataset.fileUpliftStatus).toBe('initial')
    expect(instance.getPreview().config).toEqual([{ caption: 'a.png', key: 9, url: '/delete' }])
    FakeXHR.instances[1].respond(200, {})
    await tick()
    expect(caption(host)).toBe('2 files selected')
  })

  it('keeps the files on the server in the order of their frames when the answers come in another order', async () => {
    const { input, instance } = create({ initialPreview: [], initialPreviewConfig: [] })
    await choose(input, [file('a.txt'), file('b.txt')])
    instance.upload()
    FakeXHR.instances[1].respond(200, { initialPreview: ['<p>B</p>'], initialPreviewConfig: [{ caption: 'B' }] })
    await tick()
    FakeXHR.instances[0].respond(200, { initialPreview: ['<p>A</p>'], initialPreviewConfig: [{ caption: 'A' }] })
    await tick()
    expect(instance.getPreview().config.map(item => item.caption)).toEqual(['A', 'B'])
  })

  it('replaces every file on the server with append: false, also for a batch', async () => {
    const { input, instance, host } = create({ overwriteInitial: false, uploadAsync: false })
    await choose(input, [file('a.txt'), file('b.txt')])
    instance.upload()
    FakeXHR.last().respond(200, { initialPreview: '<p>A</p>*$$*<p>B</p>', initialPreviewConfig: [{ caption: 'A' }, { caption: 'B' }], append: false })
    await tick()
    expect(captions(host)).toEqual(['A', 'B'])
    expect(instance.getPreview().content).toEqual(['<p>A</p>', '<p>B</p>'])
  })
})

describe('zoom of a file on the server', () => {
  it('shows its content and downloads from its download URL', () => {
    const { host } = create()
    frames(host)[0].querySelector('.file-uplift-frame-zoom').click()
    const dialog = host.querySelector('dialog')
    expect(dialog.querySelector('.file-uplift-zoom-content img').getAttribute('src')).toBe(IMAGE)
    expect(dialog.querySelector('.file-uplift-zoom-download').getAttribute('href')).toBe('/files/1/photo.png')
    dialog.querySelector('.file-uplift-zoom-next').click()
    expect(dialog.querySelector('.file-uplift-zoom-content textarea').value).toBe('Stored notes')
    const markup = create({ initialPreview: ['<p>Doc</p>'], initialPreviewAsData: false, initialPreviewConfig: [{ caption: 'doc', downloadUrl: false }], sanitizeZoomCache: html => html.replace('Doc', 'Zoomed') })
    frames(markup.host)[0].querySelector('.file-uplift-frame-zoom').click()
    const other = markup.host.querySelector('dialog')
    expect(other.querySelector('.file-uplift-zoom-content').textContent).toBe('Zoomed')
    expect(other.querySelector('.file-uplift-zoom-download').hidden).toBe(true)
  })
})
