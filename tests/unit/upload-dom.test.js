// @vitest-environment jsdom
// The uploads of the field (GH-3) with a fake XMLHttpRequest: asynchronous and batch modes,
// events, progress, lock, cancel, retry, autoUpload, clearOnUploadError and dispose. The
// three engines repeat them against the simulated routes in tests/browser/upload.spec.js.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { FileUplift } from '../../js/index.esm.js'
import FakeXHR from './support/fake-xhr.js'

const realXHR = globalThis.XMLHttpRequest
beforeEach(() => {
  globalThis.XMLHttpRequest = FakeXHR
})
afterEach(() => {
  for (const element of document.querySelectorAll('input')) FileUplift.getInstance(element)?.dispose()
  document.body.innerHTML = ''
  globalThis.XMLHttpRequest = realXHR
  FakeXHR.reset()
})

const ANSWERED = () => new Promise(resolve => setTimeout(resolve))
const file = (name, size = 10) => new File([new Uint8Array(size)], name, { type: 'text/plain' })

const create = (config = {}, attributes = 'multiple') => {
  document.body.innerHTML = `<form id="form"><input id="field" type="file" name="docs[]" ${attributes}></form>`
  const input = document.getElementById('field')
  const events = []
  for (const name of FileUplift.EVENTS) {
    input.addEventListener(FileUplift.eventName(name), event => events.push([name, event]))
  }
  const instance = new FileUplift(input, { locale: 'en-US', uploadUrl: '/upload', showPreview: false, ...config })
  return { input, instance, events, host: input.closest('.file-uplift'), names: () => events.map(([name]) => name).filter(name => !['filebrowse', 'fileajaxprogress'].includes(name)) }
}

const choose = async (input, files) => {
  Object.defineProperty(input, 'files', { configurable: true, value: files })
  input.dispatchEvent(new Event('change'))
  await ANSWERED()
}

const fields = body => [...body].map(([key, value]) => [key, typeof value === 'string' ? value : value.name])
const bar = host => host.querySelector('.file-uplift-progress-bar')

describe('buttons', () => {
  it('shows upload and cancel buttons in the order of the original', async () => {
    const { host, input } = create()
    const order = () => [...host.querySelectorAll('.file-uplift-button')].map(node => [node.className.split(' ')[1], node.hidden])
    expect(order()).toEqual([['file-uplift-remove', true], ['file-uplift-cancel', true], ['file-uplift-upload', true], ['file-uplift-browse', false]])
    expect(host.querySelector('.file-uplift-upload').type).toBe('button')
    await choose(input, [file('a.txt')])
    expect(order().map(([, hidden]) => hidden)).toEqual([false, true, false, false])
  })

  it('submits the form without an upload route, and has no cancel button', () => {
    const { host } = create({ uploadUrl: null })
    expect(host.querySelector('.file-uplift-upload').type).toBe('submit')
    expect(host.querySelector('.file-uplift-cancel')).toBeNull()
    expect(create({ showUpload: false, showCancel: false }).host.querySelectorAll('.file-uplift-upload, .file-uplift-cancel')).toHaveLength(0)
  })
})

describe('asynchronous uploads', () => {
  it('sends one request per file with the field name, file_id, extra data and headers', async () => {
    const { input, instance, host, names, events } = create({
      uploadExtraData: (id, index, chosen) => ({ ticket: '42', index, name: chosen?.name ?? 'none' }),
      headers: { 'X-Token': 'abc' }, withCredentials: true, uploadMethod: 'PUT', encodeUrl: true, uploadUrl: '/up load'
    })
    await choose(input, [file('a.txt'), file('b<1>.txt')])
    host.querySelector('.file-uplift-upload').click()
    const [first, second] = FakeXHR.instances
    expect([first.method, first.url, first.withCredentials]).toEqual(['PUT', '/up%20load', true])
    expect(first.headers).toEqual({ 'X-Requested-With': 'XMLHttpRequest', 'X-Token': 'abc' })
    expect(fields(first.body)).toEqual([['docs[]', 'a.txt'], ['file_id', '0'], ['ticket', '42'], ['index', '0'], ['name', 'a.txt']])
    // The name sent is the one of slugCallback, as the original.
    expect(fields(second.body)[0]).toEqual(['docs[]', 'b_1_.txt'])
    expect(host.classList.contains('file-uplift-locked')).toBe(true)
    expect([input.disabled, host.querySelector('.file-uplift-cancel').hidden, host.querySelector('.file-uplift-remove').hidden]).toEqual([true, false, true])
    first.progress(50, 100)
    expect(bar(host).getAttribute('aria-valuenow')).toBe('25')
    second.progress(100, 100)
    expect([bar(host).getAttribute('aria-valuenow'), bar(host).textContent]).toEqual(['75', '75%'])
    first.respond(200, {})
    second.respond(200, { initialPreview: ['x'] })
    await ANSWERED()
    expect(names()).toEqual(['fileselect', 'filebatchselected', 'filelock', 'filebatchpreupload', 'filepreajax', 'filepreupload',
      'filepreajax', 'filepreupload', 'fileuploaded', 'fileuploaded', 'fileunlock', 'filebatchuploadcomplete'])
    const uploaded = events.find(([name]) => name === 'fileuploaded')[1]
    expect([uploaded.index, uploaded.file.name, uploaded.response, uploaded.extra.ticket, uploaded.status, uploaded.xhr]).toEqual([0, 'a.txt', {}, '42', 200, first])
    expect(events.filter(([name]) => name === 'fileuploaded')[1][1].response).toEqual({ initialPreview: ['x'] })
    expect(instance.getFilesCount()).toBe(0)
    expect([input.disabled, input.value, host.classList.contains('file-uplift-locked')]).toEqual([false, '', false])
    expect([bar(host).textContent, bar(host).className]).toEqual(['Done', 'file-uplift-progress-bar file-uplift-progress-complete'])
    // The caption keeps naming the uploaded files, as the original.
    expect(host.querySelector('.file-uplift-caption-name').textContent).toBe('2 files selected')
  })

  it('shows msgUploadThreshold past progressUploadThreshold, and the classes of the progress options', async () => {
    const { input, instance, host } = create({ progressClass: 'app-active', progressCompleteClass: 'app-done', progressErrorClass: 'app-error' })
    await choose(input, [file('a.txt')])
    instance.upload()
    expect([bar(host).textContent, bar(host).className]).toEqual(['Initializing...', 'file-uplift-progress-bar file-uplift-progress-active app-active'])
    FakeXHR.last().progress(100, 100)
    expect([bar(host).textContent, bar(host).getAttribute('aria-valuenow')]).toEqual(['Processing...', '99'])
    FakeXHR.last().respond(500, {})
    await ANSWERED()
    expect([bar(host).textContent, bar(host).className]).toEqual(['Error', 'file-uplift-progress-bar file-uplift-progress-error app-error'])
    const plain = create({ progressUploadThreshold: false })
    await choose(plain.input, [file('a.txt')])
    plain.instance.upload()
    FakeXHR.last().progress(100, 100)
    expect(bar(plain.host).textContent).toBe('100%')
  })

  it('reports refused files and HTTP errors, keeps them for a new upload and names them in a multiple upload', async () => {
    const { input, instance, host, events } = create()
    await choose(input, [file('a.txt'), file('b.txt')])
    instance.upload()
    const [first, second] = FakeXHR.instances
    first.respond(200, { error: 'Refused.' })
    second.respond(500, { message: 'Broken.' })
    await ANSWERED()
    const errors = events.filter(([name]) => name === 'fileuploaderror').map(([, event]) => [event.index, event.message, event.status])
    expect(errors).toEqual([
      [0, 'Refused.', 200],
      [1, 'b.txt: Something went wrong with the file upload operation. Please try again later!\nBroken.', 500]
    ])
    expect([...host.querySelectorAll('.file-uplift-error-list li')].map(node => node.textContent)).toEqual(errors.map(([, message]) => message))
    expect(instance.getFileStack().map(entry => entry.name)).toEqual(['a.txt', 'b.txt'])
    expect(input.getAttribute('aria-invalid')).toBe('true')
    // The retry uploads the files left.
    instance.upload()
    expect(FakeXHR.instances).toHaveLength(4)
    expect(host.querySelector('.file-uplift-error').hidden).toBe(true)
  })

  it('drops the failed files without retryErrorUploads', async () => {
    const { input, instance } = create({ retryErrorUploads: false })
    await choose(input, [file('a.txt')])
    instance.upload()
    FakeXHR.last().respond(200, { error: 'No.' })
    await ANSWERED()
    expect(instance.getFilesCount()).toBe(0)
  })

  it('clears the field on error with clearOnUploadError and keeps the message, as the application wants', async () => {
    const { input, instance, host } = create({ autoUpload: true, clearOnUploadError: true, showUpload: false, showRemove: false }, '')
    await choose(input, [file('contract.pdf')])
    expect(FakeXHR.instances).toHaveLength(1)
    FakeXHR.last().respond(500, { message: 'Upload failed on the server.' })
    await ANSWERED()
    expect([instance.getFilesCount(), input.value]).toEqual([0, ''])
    expect(host.querySelector('.file-uplift-error-list li').textContent).toContain('Upload failed on the server.')
    expect(host.querySelector('.file-uplift-caption-name').textContent).toBe('No files selected')
  })

  it('uploads at selection with autoUpload, only the valid files', async () => {
    const { input, names } = create({ autoUpload: true, maxFileSize: 1 })
    await choose(input, [file('big.bin', 4096)])
    expect(FakeXHR.instances).toHaveLength(0)
    await choose(input, [file('a.txt')])
    expect(FakeXHR.instances).toHaveLength(1)
    expect(names().slice(0, 4)).toEqual(['fileuploaderror', 'fileselect', 'fileselect', 'filebatchselected'])
  })
})

describe('checks before the upload', () => {
  it('needs an upload route and files, and checks required and minFileCount', async () => {
    const plain = create({ uploadUrl: null })
    await choose(plain.input, [file('a.txt')])
    plain.instance.upload()
    expect(FakeXHR.instances).toHaveLength(0)
    const { input, instance, events, host } = create({ required: true, minFileCount: 2 })
    instance.upload()
    expect(events.at(-1)[0]).toBe('fileuploaderror')
    expect(host.querySelector('.file-uplift-error-list li').textContent).toBe('You must select a file to upload.')
    await choose(input, [file('a.txt')])
    instance.upload()
    expect([events.at(-1)[0], events.at(-1)[1].message]).toEqual(['fileerror', 'You must select at least 2 files to upload.'])
    expect(FakeXHR.instances).toHaveLength(0)
    const empty = create()
    empty.instance.upload()
    expect(empty.host.querySelector('.file-uplift-error-list li').textContent).toBe('No valid data available for upload.')
  })

  it('uploads the extra data alone when there are no files', async () => {
    const { instance, events } = create({ uploadExtraData: { note: 'only' } })
    instance.upload()
    expect(fields(FakeXHR.last().body)).toEqual([['note', 'only']])
    FakeXHR.last().respond(200, {})
    await ANSWERED()
    expect(events.map(([name]) => name)).toEqual(['filelock', 'filebatchpreupload', 'filebatchuploadsuccess', 'fileunlock', 'filebatchuploadcomplete'])
  })

  it('does nothing while locked or disabled', async () => {
    const { input, instance } = create()
    await choose(input, [file('a.txt')])
    instance.upload()
    instance.upload()
    expect(FakeXHR.instances).toHaveLength(1)
    const disabled = create({}, 'multiple disabled')
    disabled.instance.upload()
    expect(FakeXHR.instances).toHaveLength(1)
  })
})

describe('cancelable events', () => {
  it('skips a file whose filepreajax or filepreupload is canceled without a message', async () => {
    const { input, instance } = create()
    input.addEventListener('filepreajax.file-uplift', event => {
      if (event.index === 0) event.preventDefault()
    })
    input.addEventListener('filepreupload.file-uplift', event => {
      if (event.index === 1) event.preventDefault()
    })
    await choose(input, [file('a.txt'), file('b.txt'), file('c.txt')])
    instance.upload()
    expect(FakeXHR.instances).toHaveLength(1)
    FakeXHR.last().respond(200, {})
    await ANSWERED()
    expect(instance.getFileStack().map(entry => entry.name)).toEqual(['a.txt', 'b.txt'])
  })

  it('stops the whole upload with filecustomerror when a handler gives a message', async () => {
    const { input, instance, events, host } = create()
    input.addEventListener('filepreupload.file-uplift', event => {
      if (event.index === 1) {
        event.preventDefault()
        event.message = 'Quota reached.'
      }
    })
    await choose(input, [file('a.txt'), file('b.txt')])
    instance.upload()
    expect(FakeXHR.instances).toHaveLength(1)
    await ANSWERED()
    const custom = events.find(([name]) => name === 'filecustomerror')[1]
    expect([custom.message, custom.index]).toEqual(['Quota reached.', 1])
    expect(host.querySelector('.file-uplift-error-list li').textContent).toBe('Quota reached.')
    expect([bar(host).textContent, input.disabled]).toEqual(['Cancelled', false])
    expect(events.map(([name]) => name).slice(-2)).toEqual(['fileunlock', 'filebatchuploadcomplete'])
  })

  it('stops the batch when filebatchpreupload is canceled, quietly without a message', async () => {
    const { input, instance, events } = create()
    let message = ''
    input.addEventListener('filebatchpreupload.file-uplift', event => {
      event.preventDefault()
      event.message = message
    })
    await choose(input, [file('a.txt')])
    instance.upload()
    expect(events.some(([name]) => name === 'filecustomerror')).toBe(false)
    message = 'Closed.'
    instance.upload()
    expect(events.at(-3)[0]).toBe('filecustomerror')
    expect(FakeXHR.instances).toHaveLength(0)
    const batch = create({ uploadAsync: false })
    batch.input.addEventListener('filebatchpreupload.file-uplift', event => event.preventDefault())
    await choose(batch.input, [file('a.txt')])
    batch.instance.upload()
    expect(FakeXHR.instances).toHaveLength(0)
    expect(batch.instance.getFilesCount()).toBe(1)
  })
})

describe('batch uploads', () => {
  it('sends every file in one request and reports the batch', async () => {
    const { input, instance, events, host } = create({ uploadAsync: false, uploadExtraData: { a: 1 } })
    await choose(input, [file('a.txt'), file('b.txt')])
    instance.upload()
    expect(FakeXHR.instances).toHaveLength(1)
    expect(fields(FakeXHR.last().body)).toEqual([['docs[]', 'a.txt'], ['docs[]', 'b.txt'], ['a', '1']])
    FakeXHR.last().progress(1, 2)
    expect(bar(host).textContent).toBe('50%')
    FakeXHR.last().respond(200, { ok: true })
    await ANSWERED()
    const success = events.find(([name]) => name === 'filebatchuploadsuccess')[1]
    expect([success.files.length, success.response, success.extra]).toEqual([2, { ok: true }, { a: 1 }])
    expect([instance.getFilesCount(), input.value]).toEqual([0, ''])
  })

  it('keeps the files named by errorkeys, or all of them, for a new upload', async () => {
    const { input, instance, events, host } = create({ uploadAsync: false })
    await choose(input, [file('a.txt'), file('b.txt'), file('c.txt')])
    instance.upload()
    FakeXHR.last().respond(200, { error: 'The second was refused.', errorkeys: [1] })
    await ANSWERED()
    expect(instance.getFileStack().map(entry => entry.name)).toEqual(['b.txt'])
    const error = events.find(([name]) => name === 'filebatchuploaderror')[1]
    expect([error.message, error.response.errorkeys]).toEqual(['The second was refused.', [1]])
    expect(host.querySelector('.file-uplift-error-list li').textContent).toBe('The second was refused.')
    instance.upload()
    FakeXHR.last().respond(503, 'Unavailable')
    await ANSWERED()
    expect(instance.getFilesCount()).toBe(1)
    expect(host.querySelector('.file-uplift-error-list li').textContent)
      .toBe('Something went wrong with the batch file upload operation. Please try again later!\nUnavailable')
  })

  it('drops the refused files without retryErrorUploads, and all of them with clearOnUploadError', async () => {
    const drop = create({ uploadAsync: false, retryErrorUploads: false })
    await choose(drop.input, [file('a.txt'), file('b.txt')])
    drop.instance.upload()
    FakeXHR.last().respond(200, { error: 'No.', errorkeys: [0] })
    await ANSWERED()
    expect(drop.instance.getFilesCount()).toBe(0)
    const clear = create({ uploadAsync: false, clearOnUploadError: true })
    await choose(clear.input, [file('a.txt')])
    clear.instance.upload()
    FakeXHR.last().respond(500, {})
    await ANSWERED()
    expect([clear.instance.getFilesCount(), clear.input.value]).toEqual([0, ''])
  })
})

describe('cancel, clear, lock and dispose', () => {
  it('cancel() aborts every request: each file reports the abort, the progress says Cancelled', async () => {
    const { input, instance, events, host } = create()
    await choose(input, [file('a.txt'), file('b.txt')])
    instance.cancel()
    instance.upload()
    host.querySelector('.file-uplift-cancel').click()
    await ANSWERED()
    expect(events.filter(([name]) => name === 'fileuploaderror').map(([, event]) => event.message))
      .toEqual(['a.txt: The file upload was aborted', 'b.txt: The file upload was aborted'])
    expect([bar(host).textContent, instance.getFilesCount(), input.disabled]).toEqual(['Cancelled', 2, false])
  })

  it('clear() during an upload stops it without the events of the requests', async () => {
    const { input, instance, names, host } = create()
    await choose(input, [file('a.txt')])
    instance.upload()
    instance.clear()
    await ANSWERED()
    // Once `fileclear` allows it, the upload stops and unlocks the field; the aborted request says nothing.
    expect(names().slice(-3)).toEqual(['fileclear', 'fileunlock', 'filecleared'])
    expect(names().filter(name => ['fileuploaderror', 'filebatchuploadcomplete'].includes(name))).toEqual([])
    expect([instance.getFilesCount(), input.disabled, host.querySelector('.file-uplift-progress').hidden]).toEqual([0, false, true])
  })

  it('lock() and unlock() raise their events once, with the files and the extra data', async () => {
    const { input, instance, events } = create({ uploadExtraData: { a: 1 } })
    await choose(input, [file('a.txt')])
    instance.lock()
    instance.lock()
    instance.unlock()
    instance.unlock()
    const locks = events.filter(([name]) => ['filelock', 'fileunlock'].includes(name))
    expect(locks.map(([name, event]) => [name, event.files.length, event.extra])).toEqual([['filelock', 1, { a: 1 }], ['fileunlock', 1, { a: 1 }]])
  })

  it('dispose() aborts the requests without events and gives the input back enabled', async () => {
    const { input, instance, events } = create()
    await choose(input, [file('a.txt')])
    instance.upload()
    const count = events.length
    instance.dispose()
    await ANSWERED()
    expect(events.length).toBe(count)
    expect([input.disabled, input.parentElement.id]).toEqual([false, 'form'])
    instance.upload()
    instance.cancel()
    instance.lock()
    instance.unlock()
  })

  it('a disabled input stays disabled after an upload', async () => {
    const { input, instance } = create()
    await choose(input, [file('a.txt')])
    instance.lock()
    instance.dispose()
    expect(input.disabled).toBe(false)
  })
})
