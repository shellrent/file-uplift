// @vitest-environment jsdom
// The previews (GH-6) without a browser: frames, contents, statuses with the uploads, actions,
// removal, sorting with the keyboard, zoom, templates, options and methods. The three engines
// repeat them in tests/browser/previews.spec.js.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FileUplift } from '../../js/index.esm.js'
import FakeXHR from './support/fake-xhr.js'

const realXHR = globalThis.XMLHttpRequest
let urls
beforeEach(() => {
  globalThis.XMLHttpRequest = FakeXHR
  // jsdom has neither object URLs for its files nor the methods of <dialog>.
  urls = { created: 0, revoked: [] }
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:test/${++urls.created}`)
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(url => urls.revoked.push(url))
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
const file = (name, type = 'text/plain', content = 'x') => new File([content], name, { type })

const create = (config = {}, attributes = 'multiple') => {
  document.body.innerHTML = `<form id="form"><label for="field">Files</label><input id="field" type="file" name="docs[]" ${attributes}></form>`
  const input = document.getElementById('field')
  const events = []
  for (const name of FileUplift.EVENTS) input.addEventListener(FileUplift.eventName(name), event => events.push([name, event]))
  const instance = new FileUplift(input, { locale: 'en-US', uploadUrl: '/upload', ...config })
  return { input, instance, events, host: input.closest('.file-uplift'), names: () => events.map(([name]) => name) }
}

const choose = async (input, files) => {
  Object.defineProperty(input, 'files', { configurable: true, writable: true, value: files })
  input.dispatchEvent(new Event('change'))
  await tick()
}

const frames = host => [...host.querySelectorAll('.file-uplift-frame')]
const names = host => frames(host).map(frame => frame.querySelector('.file-uplift-frame-caption').textContent)

describe('frames', () => {
  it('builds a frame per file in a list, with the content of its category, name, size and actions', async () => {
    const { input, host, events } = create()
    await choose(input, [file('a.png', 'image/png'), file('b.txt', 'text/plain', 'Hello <b>'), file('c.html', 'text/html', '<p onclick="x()">Hi<script>bad()</script></p>'), file('d.zip', 'application/zip')])
    await tick()
    const list = host.querySelector('.file-uplift-thumbnails')
    expect(list.localName).toBe('ul')
    expect(list.parentElement.classList.contains('file-uplift-drop-zone')).toBe(true)
    expect(names(host)).toEqual(['a.png', 'b.txt', 'c.html', 'd.zip'])
    const [image, text, html, other] = frames(host)
    expect(image.querySelector('img').getAttribute('src')).toBe('blob:test/1')
    expect(image.querySelector('img').alt).toBe('a.png')
    // The text is read with a FileReader: its value arrives after the frame.
    await vi.waitFor(() => expect(text.querySelector('textarea').value).toBe('Hello <b>'))
    expect(html.querySelector('.file-uplift-preview-html').innerHTML).toBe('<p>Hi</p>')
    expect(other.querySelector('.file-uplift-frame-icon .file-uplift-icon-file')).not.toBeNull()
    expect(image.querySelector('.file-uplift-frame-size').textContent).toBe('1 B')
    expect([...image.querySelectorAll('.file-uplift-frame-button')].map(button => button.getAttribute('aria-label')))
      .toEqual(['Upload file', 'View Details', 'Remove file', 'Move / Rearrange'])
    expect(image.querySelector('.file-uplift-frame-remove').getAttribute('aria-describedby')).toBe(`${image.id}-caption`)
    expect(image.dataset.fileUpliftStatus).toBe('new')
    expect(image.querySelector('.file-uplift-frame-indicator').getAttribute('aria-label')).toBe('Not uploaded yet')
    const loaded = events.filter(([name]) => name === 'fileloaded').map(([, event]) => [event.file.name, event.index, Boolean(event.reader)])
    expect(loaded).toEqual([['a.png', 0, false], ['d.zip', 3, false], ['b.txt', 1, true], ['c.html', 2, true]])
    image.querySelector('img').dispatchEvent(new Event('load'))
    expect(events.slice(-2).map(([name]) => name)).toEqual(['fileimageloaded', 'fileimagesloaded'])
  })

  it('keeps the frames waiting with an upload route, and replaces them without one', async () => {
    const ajax = create()
    await choose(ajax.input, [file('a.txt')])
    await choose(ajax.input, [file('b.txt')])
    expect(names(ajax.host)).toEqual(['a.txt', 'b.txt'])
    const form = create({ uploadUrl: null })
    await choose(form.input, [file('a.txt')])
    await choose(form.input, [file('b.txt'), file('c.txt')])
    expect(names(form.host)).toEqual(['b.txt', 'c.txt'])
    expect(form.host.querySelector('.file-uplift-preview').hidden).toBe(false)
    expect(form.host.querySelector('.file-uplift-thumbnails').parentElement.classList.contains('file-uplift-preview')).toBe(true)
  })

  it('shows the refused files with their error, unless removeFromPreviewOnError', async () => {
    const shown = create({ maxFileSize: 1 })
    await choose(shown.input, [file('big.txt', 'text/plain', 'x'.repeat(2048)), file('a.txt')])
    expect(frames(shown.host).map(frame => frame.dataset.fileUpliftStatus)).toEqual(['error', 'new'])
    const [refused] = frames(shown.host)
    expect([...refused.querySelectorAll('.file-uplift-frame-button')].map(button => button.className.split(' ')[1])).toEqual(['file-uplift-frame-remove'])
    expect(shown.events.find(([name]) => name === 'fileuploaderror')[1].id).toBe(refused.id)
    const hidden = create({ maxFileSize: 1, removeFromPreviewOnError: true })
    await choose(hidden.input, [file('big.txt', 'text/plain', 'x'.repeat(2048))])
    expect(frames(hidden.host)).toHaveLength(0)
  })

  it('shows the icons by extension, the iconic previews and the allowed types', async () => {
    const { input, host } = create({
      previewFileIconSettings: { zip: '<i class="app-zip" onclick="x()"></i>', png: '<i class="app-png"></i>' },
      preferIconicPreview: true, allowedPreviewTypes: ['image'], previewFileIconClass: 'app-icon'
    })
    await choose(input, [file('a.zip', 'application/zip'), file('b.png', 'image/png'), file('c.txt')])
    const [zip, png, txt] = frames(host)
    expect(zip.querySelector('.file-uplift-icon-custom').innerHTML).toBe('<i class="app-zip"></i>')
    expect(zip.querySelector('.file-uplift-frame-icon').classList.contains('app-icon')).toBe(true)
    expect(png.querySelector('img')).toBeNull()
    expect(txt.querySelector('textarea')).toBeNull()
  })

  it('shows previewFileIcon for the files without an icon of their extension', async () => {
    const { input, host } = create({ previewFileIcon: '<i class="app-file" onclick="x()"></i>', previewFileIconSettings: { zip: '<i class="app-zip"></i>' } })
    await choose(input, [file('a.zip', 'application/zip'), file('b.bin', 'application/octet-stream')])
    expect(frames(host).map(frame => frame.querySelector('.file-uplift-frame-icon i').outerHTML)).toEqual(['<i class="app-zip"></i>', '<i class="app-file"></i>'])
  })

  it('renders the content templates through the sanitizer, with the custom tags', async () => {
    const { input, host } = create({
      previewContentTemplates: { text: '<pre class="app-text" title="{caption}">{data}</pre><span>{owner}</span><script>bad()</script>' },
      customPreviewTags: { '{owner}': () => 'Ann <b>' },
      otherActionButtons: '<button type="button" class="app-other" onclick="bad()" title="{previewId}">X</button>'
    })
    await choose(input, [file('a"<b>.txt', 'text/plain', 'Hello <i>world</i>')])
    await tick()
    const frame = frames(host)[0]
    const content = frame.querySelector('.file-uplift-frame-content')
    expect(content.innerHTML).toBe(`<pre class="app-text" title="a__b_.txt">Hello &lt;i&gt;world&lt;/i&gt;</pre><span>Ann &lt;b&gt;</span>`)
    expect(frame.querySelector('.app-other').outerHTML).toBe(`<button type="button" class="app-other" title="${frame.id}">X</button>`)
  })

  it('applies previewSettings, frameClass, hideThumbnailContent, reversePreviewOrder and showClose', async () => {
    const { input, host, instance } = create({
      previewSettings: { image: { width: '100px' } }, frameClass: 'app-frame', hideThumbnailContent: true, reversePreviewOrder: true
    })
    expect(host.querySelector('.file-uplift-preview-close').hidden).toBe(true)
    await choose(input, [file('a.png', 'image/png'), file('b.txt')])
    expect(names(host)).toEqual(['b.txt', 'a.png'])
    expect(frames(host)[1].querySelector('img').style.width).toBe('100px')
    expect(frames(host)[0].classList.contains('app-frame')).toBe(true)
    expect(host.querySelector('.file-uplift-preview').classList.contains('file-uplift-hide-content')).toBe(true)
    host.querySelector('.file-uplift-preview-close').click()
    expect([frames(host).length, instance.getFilesCount()]).toEqual([0, 0])
  })

  it('shows defaultPreviewContent until there are frames, and opens the dialog from it without an upload route', async () => {
    const { input, host } = create({ uploadUrl: null, defaultPreviewContent: '<p>Nothing<script>x()</script></p>', browseOnZoneClick: true })
    const content = host.querySelector('.file-uplift-default-preview')
    expect([content.innerHTML, content.hidden, host.querySelector('.file-uplift-preview').hidden]).toEqual(['<p>Nothing</p>', false, false])
    let clicks = 0
    input.addEventListener('click', event => {
      clicks++
      event.preventDefault()
    })
    content.click()
    expect(clicks).toBe(1)
    await choose(input, [file('a.txt')])
    expect(content.hidden).toBe(true)
  })

  it('places the preview, its frames and its status in elements of the application, and gives them back', async () => {
    document.body.innerHTML = `<div id="area"><b>keep</b></div><ul id="images"></ul><p id="status"></p>
      <input id="field" type="file" multiple>`
    const html = document.body.innerHTML
    const input = document.getElementById('field')
    const instance = new FileUplift(input, { locale: 'en-US', elPreviewContainer: '#area', elPreviewImage: '#images', elPreviewStatus: '#status' })
    expect(document.querySelector('#area > .file-uplift-preview')).not.toBeNull()
    expect(document.querySelector('#images > .file-uplift-thumbnails')).not.toBeNull()
    expect(document.querySelector('#status > .file-uplift-preview-status')).not.toBeNull()
    await choose(input, [file('a.txt')])
    expect(document.querySelectorAll('#images .file-uplift-frame')).toHaveLength(1)
    instance.dispose()
    expect(document.body.innerHTML).toBe(html)
  })
})

describe('contents of the other categories', () => {
  it('shows PDF, video and audio with their elements, and objects only when allowed', async () => {
    const { input, host } = create({ allowedPreviewTypes: ['pdf', 'video', 'audio', 'object'], previewSettings: { video: { width: '120px' } } })
    await choose(input, [file('a.pdf', 'application/pdf'), file('b.mp4', 'video/mp4'), file('c.ogg', 'audio/ogg'), file('d.bin', 'application/octet-stream')])
    const [pdf, video, audio, object] = frames(host)
    expect(pdf.querySelector('object').getAttribute('type')).toBe('application/pdf')
    expect(pdf.querySelector('object').textContent).toBe('a.pdf')
    expect(video.querySelector('video').hasAttribute('controls')).toBe(true)
    expect(video.querySelector('video').style.width).toBe('120px')
    expect(audio.querySelector('audio').getAttribute('aria-label')).toBe('c.ogg')
    expect(object.querySelector('object.file-uplift-preview-object').getAttribute('type')).toBe('application/octet-stream')
  })

  it('opens a PDF in the viewer of pdfRendererUrl with usePdfRenderer', async () => {
    const plain = create({ usePdfRenderer: true, pdfRendererUrl: '/viewer.html' })
    await choose(plain.input, [file('a.pdf', 'application/pdf')])
    expect(frames(plain.host)[0].querySelector('iframe').getAttribute('src')).toBe('/viewer.html?file=blob%3Atest%2F1')
    const query = create({ usePdfRenderer: () => true, pdfRendererUrl: '/viewer?lang=it' })
    await choose(query.input, [file('a.pdf', 'application/pdf')])
    expect(frames(query.host)[0].querySelector('iframe').getAttribute('src')).toBe('/viewer?lang=it&file=blob%3Atest%2F2')
    const off = create({ usePdfRenderer: false, pdfRendererUrl: '/viewer.html' })
    await choose(off.input, [file('a.pdf', 'application/pdf')])
    expect(frames(off.host)[0].querySelector('iframe')).toBeNull()
  })
})

describe('uploads and actions', () => {
  it('follows the upload: loading with its progress, then success or error with a retry', async () => {
    const { input, instance, host } = create({ progressThumbClass: 'app-bar' })
    await choose(input, [file('a.txt'), file('b.txt')])
    instance.upload()
    const [first, second] = frames(host)
    expect(first.querySelector('.file-uplift-progress-bar').classList.contains('app-bar')).toBe(true)
    expect([first.dataset.fileUpliftStatus, first.querySelector('.file-uplift-frame-progress').hidden]).toEqual(['loading', false])
    FakeXHR.instances[0].progress(1, 2)
    expect(first.querySelector('.file-uplift-progress-bar').getAttribute('aria-valuenow')).toBe('50')
    FakeXHR.instances[0].respond(200, {})
    FakeXHR.instances[1].respond(500, {})
    await tick()
    expect([first.dataset.fileUpliftStatus, second.dataset.fileUpliftStatus]).toEqual(['success', 'error'])
    expect(first.querySelector('.file-uplift-frame-upload').hidden).toBe(true)
    expect(second.querySelector('.file-uplift-frame-upload').getAttribute('aria-label')).toBe('Retry upload')
    expect(first.querySelector('.file-uplift-frame-indicator').getAttribute('aria-label')).toBe('Uploaded')
    // The upload button of a frame sends its file alone, to uploadUrlThumb when it is set.
    second.querySelector('.file-uplift-frame-upload').click()
    expect(FakeXHR.instances).toHaveLength(3)
    expect(second.dataset.fileUpliftStatus).toBe('loading')
  })

  it('uploads a single frame to uploadUrlThumb, without filebatchpreupload', async () => {
    const { input, host, names: list } = create({ uploadUrlThumb: '/thumb' })
    await choose(input, [file('a.txt'), file('b.txt')])
    frames(host)[1].querySelector('.file-uplift-frame-upload').click()
    expect(FakeXHR.last().url).toBe('/thumb')
    expect(list()).not.toContain('filebatchpreupload')
    expect([...FakeXHR.last().body].find(([key]) => key === 'file_id')[1]).toBe('1')
  })

  it('marks the batch frames, the refused ones by errorkeys, and removes them with removeFromPreviewOnError', async () => {
    const { input, instance, host } = create({ uploadAsync: false, removeFromPreviewOnError: true })
    await choose(input, [file('a.txt'), file('b.txt')])
    instance.upload()
    expect(frames(host).map(frame => frame.dataset.fileUpliftStatus)).toEqual(['loading', 'loading'])
    FakeXHR.last().respond(200, { error: 'No', errorkeys: [1] })
    await tick()
    expect(names(host)).toEqual(['a.txt'])
    expect(frames(host)[0].dataset.fileUpliftStatus).toBe('success')
  })

  it('removes a frame with filepreremove and fileremoved, unless canceled; an uploaded one with filesuccessremove', async () => {
    const { input, instance, host, events } = create()
    await choose(input, [file('a.txt'), file('b.txt'), file('c.txt')])
    let cancel = true
    input.addEventListener('filepreremove.file-uplift', event => {
      if (cancel) {
        event.preventDefault()
        event.message = 'Keep it'
      }
    })
    const removeOf = index => frames(host)[index].querySelector('.file-uplift-frame-remove')
    removeOf(0).click()
    expect(names(host)).toEqual(['a.txt', 'b.txt', 'c.txt'])
    expect(host.querySelector('.file-uplift-error-list li').textContent).toBe('Keep it')
    cancel = false
    const removedId = frames(host)[0].id
    removeOf(0).click()
    expect(names(host)).toEqual(['b.txt', 'c.txt'])
    expect(instance.getFileStack().map(entry => entry.name)).toEqual(['b.txt', 'c.txt'])
    expect(urls.revoked).toContain('blob:test/1')
    expect(events.filter(([name]) => name === 'fileremoved').map(([, event]) => [event.id, event.index])).toEqual([[removedId, 0]])
    // The focus goes to the next frame.
    expect(document.activeElement).toBe(removeOf(0))
    expect(host.querySelector('.file-uplift-caption-name').textContent).toBe('2 files selected')
    instance.upload()
    FakeXHR.instances[0].respond(200, {})
    FakeXHR.instances[1].respond(200, {})
    await tick()
    input.addEventListener('filesuccessremove.file-uplift', event => event.preventDefault(), { once: true })
    removeOf(0).click()
    expect(names(host)).toHaveLength(2)
    removeOf(0).click()
    removeOf(0).click()
    expect(events.filter(([name]) => name === 'filesuccessremove')).toHaveLength(3)
    // No frame and no file left: the field starts again.
    expect([frames(host).length, host.classList.contains('file-uplift-ajax-new')]).toEqual([0, true])
  })

  it('locks the actions during an upload and keeps the uploaded frames with showUploadedThumbs', async () => {
    const { input, instance, host } = create()
    await choose(input, [file('a.txt')])
    instance.upload()
    expect(frames(host)[0].querySelector('.file-uplift-frame-remove').disabled).toBe(true)
    frames(host)[0].querySelector('.file-uplift-frame-remove').click()
    FakeXHR.last().respond(200, {})
    await tick()
    await choose(input, [file('b.txt')])
    expect(names(host)).toEqual(['a.txt', 'b.txt'])
    const plain = create({ showUploadedThumbs: false })
    await choose(plain.input, [file('a.txt')])
    plain.instance.upload()
    FakeXHR.last().respond(200, {})
    await tick()
    await choose(plain.input, [file('b.txt')])
    expect(names(plain.host)).toEqual(['b.txt'])
  })

  it('stops a frame that was never sent from staying in loading', async () => {
    const { input, instance, host } = create()
    input.addEventListener('filepreupload.file-uplift', event => event.preventDefault())
    await choose(input, [file('a.txt')])
    instance.upload()
    expect(frames(host)[0].dataset.fileUpliftStatus).toBe('new')
    instance.upload()
    instance.clear()
    expect(frames(host)).toHaveLength(0)
  })
})

describe('sorting', () => {
  it('moves a frame with the arrows of its handle, and the files waiting follow', async () => {
    globalThis.DataTransfer = class {
      constructor() {
        const files = []
        this.items = { add: entry => files.push(entry) }
        this.files = files
      }
    }
    const { input, instance, host, events } = create({ uploadUrl: null })
    let current = []
    Object.defineProperty(input, 'files', { configurable: true, get: () => current, set: value => { current = [...value] } })
    current = [file('a.txt'), file('b.txt'), file('c.txt')]
    input.dispatchEvent(new Event('change'))
    await tick()
    const handle = () => frames(host)[0].querySelector('.file-uplift-frame-drag')
    handle().focus()
    handle().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    expect(names(host)).toEqual(['b.txt', 'a.txt', 'c.txt'])
    expect(instance.getFileStack().map(entry => entry.name)).toEqual(['b.txt', 'a.txt', 'c.txt'])
    expect(input.files.map(entry => entry.name)).toEqual(['b.txt', 'a.txt', 'c.txt'])
    expect(document.activeElement.closest('.file-uplift-frame')).toBe(frames(host)[1])
    const sorted = events.find(([name]) => name === 'filesorted')[1]
    expect([sorted.oldIndex, sorted.newIndex, sorted.stack.length]).toEqual([0, 1, 3])
    await tick()
    await new Promise(resolve => setTimeout(resolve, 120))
    expect(host.querySelector('.file-uplift-live').textContent).toBe('"a.txt" moved to position 2 of 3.')
    frames(host)[1].querySelector('.file-uplift-frame-drag').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }))
    frames(host)[0].querySelector('.file-uplift-frame-drag').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))
    frames(host)[0].querySelector('.file-uplift-frame-drag').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    expect(names(host)).toEqual(['a.txt', 'b.txt', 'c.txt'])
    delete globalThis.DataTransfer
  })
})

describe('sorting by drag', () => {
  const drag = (target, type, init = {}) => {
    const event = new Event(type, { bubbles: true, cancelable: true })
    Object.defineProperty(event, 'dataTransfer', { value: { setData() {}, effectAllowed: '', dropEffect: '' } })
    Object.assign(event, init)
    Object.defineProperty(event, 'clientX', { value: init.clientX ?? 0 })
    target.dispatchEvent(event)
    return event
  }

  it('moves a frame dragged by its handle, and reports the sort once at the end', async () => {
    const { input, host, events } = create()
    await choose(input, [file('a.txt'), file('b.txt'), file('c.txt')])
    const [first, , third] = frames(host)
    // A drag from the content does not move the frame.
    first.querySelector('.file-uplift-frame-content').dispatchEvent(new Event('pointerdown', { bubbles: true }))
    drag(first, 'dragstart')
    drag(third, 'dragover', { clientX: 10 })
    expect(names(host)).toEqual(['a.txt', 'b.txt', 'c.txt'])
    first.querySelector('.file-uplift-frame-drag').dispatchEvent(new Event('pointerdown', { bubbles: true }))
    expect(first.draggable).toBe(true)
    drag(first, 'dragstart')
    expect(first.classList.contains('file-uplift-frame-dragging')).toBe(true)
    const over = drag(third.querySelector('.file-uplift-frame-caption'), 'dragover', { clientX: 10 })
    expect(over.defaultPrevented).toBe(true)
    drag(first, 'dragover', { clientX: 10 })
    expect(names(host)).toEqual(['b.txt', 'c.txt', 'a.txt'])
    expect(events.filter(([name]) => name === 'filesorted')).toHaveLength(0)
    drag(third, 'drop')
    drag(first, 'dragend')
    expect(first.classList.contains('file-uplift-frame-dragging')).toBe(false)
    const sorted = events.filter(([name]) => name === 'filesorted').map(([, event]) => [event.oldIndex, event.newIndex])
    expect(sorted).toEqual([[0, 2]])
    // A drag that ends where it started reports nothing.
    first.querySelector('.file-uplift-frame-drag').dispatchEvent(new Event('pointerdown', { bubbles: true }))
    drag(first, 'dragstart')
    drag(first, 'dragend')
    expect(events.filter(([name]) => name === 'filesorted')).toHaveLength(1)
  })
})

describe('zoom', () => {
  it('opens a dialog on a frame, moves with the arrows and closes back to the zoom button', async () => {
    const { input, instance, host, events } = create({ zoomModalHeight: 300, previewZoomButtonClasses: { close: 'app-close' }, previewZoomButtonIcons: { prev: '<i class="app-prev"></i>' } })
    await choose(input, [file('a.png', 'image/png'), file('b.txt', 'text/plain', 'Text'), file('c.zip', 'application/zip')])
    await tick()
    const zoomButton = frames(host)[0].querySelector('.file-uplift-frame-zoom')
    zoomButton.focus()
    zoomButton.click()
    const dialog = host.querySelector('dialog.file-uplift-zoom')
    expect(dialog.open).toBe(true)
    expect(dialog.querySelector('.file-uplift-zoom-heading').textContent).toBe('Detailed Preview')
    expect(dialog.querySelector('.file-uplift-zoom-title').textContent).toBe('a.png')
    expect(dialog.querySelector('.file-uplift-zoom-content img')).not.toBeNull()
    expect(dialog.querySelector('.file-uplift-zoom-close').classList.contains('app-close')).toBe(true)
    expect(dialog.querySelector('.file-uplift-zoom-prev .app-prev')).not.toBeNull()
    expect(dialog.querySelector('.file-uplift-zoom-body').style.getPropertyValue('--file-uplift-zoom-height')).toBe('300px')
    expect(dialog.querySelector('.file-uplift-zoom-download').getAttribute('download')).toBe('a.png')
    expect(dialog.querySelector('.file-uplift-zoom-prev').disabled).toBe(true)
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    expect(dialog.querySelector('.file-uplift-zoom-content textarea').value).toBe('Text')
    dialog.querySelector('.file-uplift-zoom-next').click()
    expect(dialog.querySelector('.file-uplift-zoom-content .file-uplift-frame-icon')).not.toBeNull()
    expect(dialog.querySelector('.file-uplift-zoom-next').disabled).toBe(true)
    dialog.querySelector('.file-uplift-zoom-prev').click()
    for (const type of ['toggleheader', 'borderless']) {
      dialog.querySelector(`.file-uplift-zoom-${type}`).click()
      expect(dialog.querySelector(`.file-uplift-zoom-${type}`).getAttribute('aria-pressed')).toBe('true')
    }
    expect([dialog.classList.contains('file-uplift-zoom-headerless'), dialog.classList.contains('file-uplift-zoom-borderless')]).toEqual([true, true])
    dialog.querySelector('.file-uplift-zoom-fullscreen').click()
    dialog.querySelector('.file-uplift-zoom-close').click()
    expect(dialog.open).toBe(false)
    expect(document.activeElement).toBe(zoomButton)
    expect(events.map(([name]) => name).filter(name => name.startsWith('filezoom'))).toEqual([
      'filezoomshow', 'filezoomshown', 'filezoomnext', 'filezoomnext', 'filezoomprev', 'filezoomhide', 'filezoomhidden'
    ])
    // zoom() opens a frame by id; Escape (cancel) and a removed frame close it.
    instance.zoom(frames(host)[1].id)
    expect(dialog.querySelector('.file-uplift-zoom-title').textContent).toBe('b.txt')
    dialog.dispatchEvent(new Event('cancel'))
    dialog.close()
    instance.zoom('missing')
    instance.zoom(frames(host)[1].id)
    instance.updateStack(1, null)
    expect(dialog.open).toBe(false)
  })

  it('toggles the full screen with the Fullscreen API, and leaves it when the zoom closes', async () => {
    const { input, host } = create()
    await choose(input, [file('a.png', 'image/png')])
    frames(host)[0].querySelector('.file-uplift-frame-zoom').click()
    const dialog = host.querySelector('dialog')
    let full = null
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => full })
    dialog.requestFullscreen = vi.fn(async () => {
      full = dialog
      dialog.dispatchEvent(new Event('fullscreenchange'))
    })
    document.exitFullscreen = vi.fn(async () => {
      full = null
      dialog.dispatchEvent(new Event('fullscreenchange'))
    })
    const button = dialog.querySelector('.file-uplift-zoom-fullscreen')
    button.click()
    await tick()
    expect([dialog.requestFullscreen.mock.calls.length, button.getAttribute('aria-pressed')]).toEqual([1, 'true'])
    button.click()
    await tick()
    expect([document.exitFullscreen.mock.calls.length, button.getAttribute('aria-pressed')]).toEqual([1, 'false'])
    // A browser that refuses the full screen keeps the dialog as it is.
    dialog.requestFullscreen = vi.fn(async () => {
      throw new TypeError('Denied')
    })
    button.click()
    await tick()
    expect(button.getAttribute('aria-pressed')).toBe('false')
    dialog.requestFullscreen = vi.fn(async () => {
      full = dialog
    })
    button.click()
    await tick()
    dialog.querySelector('.file-uplift-zoom-close').click()
    expect(document.exitFullscreen).toHaveBeenCalledTimes(2)
    delete document.fullscreenElement
    delete document.exitFullscreen
  })

  it('moves the other way in a right-to-left page', async () => {
    document.documentElement.dir = 'rtl'
    try {
      const { input, host } = create()
      await choose(input, [file('a.txt', 'text/plain', 'One'), file('b.txt', 'text/plain', 'Two')])
      frames(host)[1].querySelector('.file-uplift-frame-zoom').click()
      const dialog = host.querySelector('dialog')
      dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
      expect(dialog.querySelector('.file-uplift-zoom-title').textContent).toBe('a.txt')
      const handle = frames(host)[0].querySelector('.file-uplift-frame-drag')
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))
      expect(names(host)).toEqual(['b.txt', 'a.txt'])
    } finally {
      document.documentElement.removeAttribute('dir')
    }
  })

  it('keeps the arrows of a text area for itself and follows the direction of the page', async () => {
    const { input, host } = create()
    await choose(input, [file('a.txt', 'text/plain', 'One'), file('b.txt', 'text/plain', 'Two')])
    await tick()
    frames(host)[0].querySelector('.file-uplift-frame-zoom').click()
    const dialog = host.querySelector('dialog')
    dialog.querySelector('textarea').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    expect(dialog.querySelector('.file-uplift-zoom-title').textContent).toBe('a.txt')
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }))
    expect(dialog.querySelector('.file-uplift-zoom-title').textContent).toBe('a.txt')
  })

  it('follows the frames while open, transforms its HTML with sanitizeZoomCache and stops when disposed by a handler', async () => {
    const { input, instance, host } = create({
      sanitizeZoomCache: html => html.replace('Hi', 'Zoomed'),
      previewContentTemplates: { other: '<span class="app-other">{caption}</span>' }
    })
    await choose(input, [file('a.html', 'text/html', '<p>Hi</p>'), file('b.zip', 'application/zip')])
    await tick()
    expect(frames(host)[1].querySelector('.app-other').textContent).toBe('b.zip')
    frames(host)[0].querySelector('.file-uplift-frame-zoom').click()
    const dialog = host.querySelector('dialog')
    expect(dialog.querySelector('.file-uplift-preview-html').textContent).toBe('Zoomed')
    expect(frames(host)[0].querySelector('.file-uplift-preview-html').textContent).toBe('Hi')
    // At the first file the previous arrow does nothing.
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))
    expect(dialog.querySelector('.file-uplift-zoom-title').textContent).toBe('a.html')
    // Sorted while open: the buttons follow the new position.
    frames(host)[0].querySelector('.file-uplift-frame-drag').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    expect([dialog.querySelector('.file-uplift-zoom-prev').disabled, dialog.querySelector('.file-uplift-zoom-next').disabled]).toEqual([false, true])
    dialog.querySelector('.file-uplift-zoom-close').click()
    input.addEventListener('filezoomshow.file-uplift', () => instance.dispose(), { once: true })
    instance.zoom(frames(host)[0].id)
    expect(document.querySelector('dialog')).toBeNull()
  })

  it('leaves the page with dispose, revoking every object URL', async () => {
    const { input, instance, host } = create()
    await choose(input, [file('a.png', 'image/png'), file('b.png', 'image/png')])
    frames(host)[0].querySelector('.file-uplift-frame-zoom').click()
    instance.dispose()
    expect(document.querySelector('dialog')).toBeNull()
    expect(urls.revoked.sort()).toEqual(['blob:test/1', 'blob:test/2'])
  })
})

describe('methods', () => {
  it('getFrames(), readFiles() and getPreview()', async () => {
    const { instance, input } = create({ initialPreview: ['<img src="a">'], initialPreviewConfig: [{ caption: 'a' }] })
    instance.readFiles([file('a.txt'), file('b.txt')])
    await tick()
    expect(instance.getFrames()).toHaveLength(2)
    instance.upload()
    FakeXHR.instances[0].respond(200, {})
    await tick()
    expect(instance.getFrames('[data-file-uplift-status="success"]')).toHaveLength(1)
    expect(instance.getPreview()).toEqual({ content: ['<img src="a">'], config: [{ caption: 'a' }], tags: [{}] })
    instance.lock()
    instance.readFiles([file('c.txt')])
    instance.unlock()
    expect(instance.getFrames()).toHaveLength(2)
    const text = create({ initialPreview: 'a*$$*b' })
    expect(text.instance.getPreview().content).toEqual(['a', 'b'])
    instance.dispose()
    expect(instance.getFrames()).toEqual([])
    expect(FileUplift.getInstance(input)).toBeNull()
  })

  it('has no frames without the preview', async () => {
    const { input, instance, host } = create({ showPreview: false })
    await choose(input, [file('a.txt')])
    expect([instance.getFrames(), host.querySelector('.file-uplift-frame')]).toEqual([[], null])
    instance.zoom('none')
  })
})
