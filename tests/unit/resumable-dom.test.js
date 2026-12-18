// @vitest-environment jsdom
// Parallel and resumable uploads in the field (GH-12), with a fake XMLHttpRequest: queue,
// chunks, pause and resume, cancel, retries, statistics and their options. The three engines
// repeat them against the simulated routes in tests/browser/resumable.spec.js.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FileUplift } from '../../js/index.esm.js'
import FakeXHR from './support/fake-xhr.js'

const realXHR = globalThis.XMLHttpRequest
beforeEach(() => {
  globalThis.XMLHttpRequest = FakeXHR
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => 'blob:test')
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
})
afterEach(() => {
  for (const element of document.querySelectorAll('input')) FileUplift.getInstance(element)?.dispose()
  document.body.innerHTML = ''
  globalThis.XMLHttpRequest = realXHR
  FakeXHR.reset()
  vi.restoreAllMocks()
})

const wait = (delay = 5) => new Promise(resolve => setTimeout(resolve, delay))
const file = (name, size = 10) => new File([new Uint8Array(size)], name, { type: 'application/zip' })
const QUIET = ['filebrowse', 'fileajaxprogress', 'fileloaded', 'fileselect', 'filebatchselected', 'filechunkbeforesend', 'filechunkcomplete']

const create = (config = {}) => {
  document.body.innerHTML = '<input id="field" type="file" name="docs[]" multiple>'
  const input = document.getElementById('field')
  const events = []
  for (const name of FileUplift.EVENTS) input.addEventListener(FileUplift.eventName(name), event => events.push([name, event]))
  const instance = new FileUplift(input, { locale: 'en-US', uploadUrl: '/upload', queueDelay: 0, processDelay: 0, ...config })
  const host = input.closest('.file-uplift')
  return {
    input, instance, events, host,
    names: () => events.map(([name]) => name).filter(name => !QUIET.includes(name)),
    last: name => events.filter(([event]) => event === name).at(-1)?.[1],
    bar: () => host.querySelector(':scope > .file-uplift-progress > .file-uplift-progress-bar'),
    button: name => host.querySelector(`.file-uplift-${name}`),
    statuses: () => [...host.querySelectorAll('.file-uplift-frame')].map(frame => frame.dataset.fileUpliftStatus)
  }
}
// Chunks of 4 bytes, one at a time.
const chunked = (config = {}, options = {}) => create({ enableResumableUpload: true, bytesToKB: 1000, resumableUploadOptions: { chunkSize: .004, maxThreads: 1, maxRetries: 1, showErrorLog: false, ...options }, ...config })
const choose = async (input, files) => {
  Object.defineProperty(input, 'files', { configurable: true, writable: true, value: files })
  input.dispatchEvent(new Event('change'))
  await wait()
}
const open = () => FakeXHR.instances.filter(xhr => xhr.sent && !xhr.answered)
const reply = async (body = {}, status = 200) => {
  const xhr = open()[0]
  xhr.answered = true
  xhr.respond(status, body)
  await wait()
  return xhr
}
const parts = () => FakeXHR.instances.map(xhr => `${xhr.body.get('fileName') ?? ''}:${xhr.body.get('chunkIndex')}:${xhr.body.get('retryCount')}`)

describe('parallel uploads', () => {
  it('sends at most maxAjaxThreads requests at a time, the others as the first ones end', async () => {
    const { input, instance, names } = create({ maxAjaxThreads: 2 })
    await choose(input, ['a', 'b', 'c', 'd'].map(name => file(name)))
    instance.upload()
    expect(open()).toHaveLength(2)
    await reply()
    await vi.waitFor(() => expect(FakeXHR.instances).toHaveLength(3))
    await reply()
    await vi.waitFor(() => expect(FakeXHR.instances).toHaveLength(4))
    await reply()
    await reply()
    expect(names().filter(name => name === 'fileuploaded')).toHaveLength(4)
    expect(names().at(-1)).toBe('filebatchuploadcomplete')
    expect(instance.getFilesCount()).toBe(0)
  })

  it('sends every request at once with 0, and skips the files that a handler stops', async () => {
    const all = create({ maxAjaxThreads: 0 })
    await choose(all.input, ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map(name => file(name)))
    all.instance.upload()
    expect(open()).toHaveLength(7)
    all.instance.dispose()
    FakeXHR.reset()
    const some = create({ maxAjaxThreads: 1 })
    some.input.addEventListener('filepreupload.file-uplift', event => { if (event.file.name !== 'c') event.preventDefault() })
    await choose(some.input, ['a', 'b', 'c'].map(name => file(name)))
    some.instance.upload()
    await wait(20)
    expect(FakeXHR.instances).toHaveLength(1)
    await reply()
    expect(some.instance.getFileStack().map(item => item.name)).toEqual(['a', 'b'])
  })

  it('cancel() leaves the files of the queue waiting, also when no request is in progress', async () => {
    const { input, instance, names } = create({ maxAjaxThreads: 1 })
    await choose(input, ['a', 'b', 'c'].map(name => file(name)))
    instance.upload()
    instance.cancel()
    await wait()
    expect(names().filter(name => ['fileuploadcancelled', 'fileuploaderror', 'filebatchuploadcomplete'].includes(name))).toEqual(['fileuploadcancelled', 'fileuploaderror', 'filebatchuploadcomplete'])
    expect(instance.getFilesCount()).toBe(3)
    expect(input.disabled).toBe(false)
    FakeXHR.reset()
    const slow = create({ maxAjaxThreads: 1, queueDelay: 1000 })
    await choose(slow.input, ['a', 'b'].map(name => file(name)))
    slow.instance.upload()
    await reply()
    slow.instance.cancel()
    expect(slow.names().at(-1)).toBe('filebatchuploadcomplete')
    expect(slow.instance.getFileStack().map(item => item.name)).toEqual(['b'])
  })
})

describe('resumable uploads', () => {
  it('sends the files one after the other in chunks, with the events of the file', async () => {
    const { input, instance, names, last, bar, button, statuses } = chunked({ uploadExtraData: { ticket: '42' } })
    await choose(input, [file('a.zip'), file('b.zip', 3)])
    input.addEventListener('filepreupload.file-uplift', event => event.formData.append('from', 'handler'))
    expect(button('pause').hidden).toBe(true)
    instance.upload()
    await wait()
    expect(button('pause').hidden).toBe(false)
    expect(FakeXHR.last().url).toBe('/upload')
    expect([...FakeXHR.last().body.keys()]).toEqual(['fileId', 'fileName', 'fileSize', 'fileRelativePath', 'chunkCount', 'chunkIndex', 'chunkSize', 'chunkSizeStart', 'retryCount', 'fileBlob', 'ticket', 'from'])
    await reply({ chunkIndex: 0 })
    expect(last('filechunksuccess')).toMatchObject({ index: 0, chunkIndex: 0, chunkCount: 3, retry: 0, status: 200, response: { chunkIndex: 0 }, extra: { ticket: '42' } })
    expect(bar().textContent).toBe('30%')
    expect(statuses()).toEqual(['loading', 'new'])
    await reply()
    await reply({ stored: 'a' })
    await reply({ stored: 'b' })
    expect(parts()).toEqual(['a.zip:0:0', 'a.zip:1:0', 'a.zip:2:0', 'b.zip:0:0'])
    expect(names()).toEqual(['filelock', 'filebatchpreupload', 'filepreajax', 'filepreupload', 'filechunksuccess', 'filechunksuccess', 'filechunksuccess', 'fileuploaded',
      'filepreajax', 'filepreupload', 'filechunksuccess', 'fileuploaded', 'fileunlock', 'filebatchuploadcomplete'])
    expect(last('fileuploaded')).toMatchObject({ index: 1, response: { stored: 'b' }, status: 200 })
    expect(bar().textContent).toBe('Done')
    expect([instance.getFilesCount(), button('pause').hidden]).toEqual([0, true])
  })

  it('pauses with its button and resumes with the missing chunks', async () => {
    const { input, instance, names, last, host, bar, button, statuses } = chunked({}, { maxThreads: 2 })
    await choose(input, [file('a.zip', 16)])
    instance.upload()
    await wait()
    expect(open()).toHaveLength(2)
    await reply()
    button('pause').click()
    expect(last('fileuploadpaused')).toMatchObject({ percent: 25, files: [instance.getFileStack()[0]] })
    expect(bar().textContent).toBe('Paused')
    expect([input.disabled, button('upload').hidden, button('cancel').hidden, button('pause').textContent, button('pause').title]).toEqual([false, true, true, 'Resume', 'Resume the paused upload'])
    expect(statuses()).toEqual(['paused'])
    expect(host.querySelector('.file-uplift-frame-indicator').title).toBe('Upload paused')
    await wait()
    expect(names()).not.toContain('fileuploaderror')
    FakeXHR.reset()
    button('pause').click()
    expect(bar().textContent).toBe('Resuming upload…')
    await wait()
    expect(last('fileuploadresumed').percent).toBe(25)
    expect(button('pause').textContent).toBe('Pause')
    while (open().length) await reply()
    expect(parts()).toEqual(['a.zip:1:0', 'a.zip:2:0', 'a.zip:3:0'])
    expect(names().slice(-3)).toEqual(['fileuploaded', 'fileunlock', 'filebatchuploadcomplete'])
    // Nothing to pause or to resume any more.
    instance.pause()
    instance.resume()
    expect(names().at(-1)).toBe('filebatchuploadcomplete')
  })

  it('cancel() forgets the chunks, during an upload and while it is paused', async () => {
    const { input, instance, names, button, statuses } = chunked()
    await choose(input, [file('a.zip')])
    instance.upload()
    await wait()
    await reply()
    instance.cancel()
    await wait()
    expect(names().slice(-4)).toEqual(['fileuploadcancelled', 'fileuploaderror', 'fileunlock', 'filebatchuploadcomplete'])
    FakeXHR.reset()
    instance.upload()
    await wait()
    expect(parts()).toEqual(['a.zip:0:0'])
    await reply()
    instance.pause()
    instance.cancel()
    expect(names().at(-1)).toBe('fileuploadcancelled')
    expect([statuses(), button('pause').hidden, button('upload').hidden]).toEqual([['new'], true, false])
    FakeXHR.reset()
    instance.upload()
    await wait()
    expect(parts()).toEqual(['a.zip:0:0'])
    instance.pause()
    instance.clear()
    expect([instance.getFilesCount(), button('pause').hidden]).toEqual([0, true])
  })

  it('tries a failed chunk again, then stops with filemaxretries and keeps the chunks sent', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { input, instance, names, last, host, statuses } = chunked({}, { showErrorLog: true })
    await choose(input, [file('a.zip'), file('b.zip')])
    instance.upload()
    await wait()
    await reply()
    await reply({ error: 'Lost' })
    expect(last('filechunkerror')).toMatchObject({ chunkIndex: 1, retry: 0, message: 'Lost' })
    expect(warn.mock.calls[0][0]).toBe('File Uplift: chunk 2 of 3 of "a.zip" failed, attempt 1 of 2. Lost')
    await reply()
    await reply({ message: 'Disk full' }, 500)
    expect(last('filechunkajaxerror')).toMatchObject({ chunkIndex: 1, retry: 1, status: 500 })
    expect(parts()).toEqual(['a.zip:0:0', 'a.zip:1:0', 'a.zip:2:0', 'a.zip:1:1'])
    expect(names().slice(-4)).toEqual(['filemaxretries', 'fileuploaderror', 'fileunlock', 'filebatchuploadcomplete'])
    expect(last('filemaxretries')).toMatchObject({ max: 1, error: expect.stringContaining('Disk full') })
    expect(host.querySelector('.file-uplift-error-list li').textContent).toMatch(/^Upload aborted beyond 1 retries for file "a.zip"! Error details: .*Disk full$/s)
    expect(statuses()).toEqual(['error', 'new'])
    FakeXHR.reset()
    instance.upload()
    await wait()
    expect(parts()).toEqual(['a.zip:1:0'])
  })

  it('goes on with the other files with skipErrorsAndProceed, and keeps the errors with retainErrorHistory', async () => {
    const { input, instance, host } = chunked({}, { maxRetries: 0, skipErrorsAndProceed: true, retainErrorHistory: true })
    await choose(input, [file('a.zip', 2), file('b.zip', 2), file('c.zip', 2)])
    instance.upload()
    await wait()
    await reply({ error: 'First' })
    await reply()
    await reply({ error: 'Third' })
    expect(parts()).toHaveLength(3)
    expect(instance.getFilesCount()).toBe(0)
    const errors = () => [...host.querySelectorAll('.file-uplift-error-list li')].map(item => item.textContent.split(': ').at(-1))
    expect(errors()).toEqual(['First', 'Third'])
    instance.addToStack(file('d.zip', 2))
    instance.upload()
    await wait()
    expect(errors()).toEqual(['First', 'Third'])
    instance.clear()
    expect(errors()).toEqual([])
  })

  it('asks testUrl, uses uploadParamNames and preProcessUpload, and gives the chunk to headers', async () => {
    const headers = vi.fn(() => ({}))
    const { input, instance, names } = chunked({
      headers, uploadParamNames: { chunkIndex: 'part' }, preProcessUpload: (id, item) => item.slice(0, 5)
    }, { testUrl: '/test', maxThreads: 4 })
    await choose(input, [file('a.zip')])
    instance.upload()
    await wait()
    expect(FakeXHR.last().url).toBe('/test')
    await reply({ chunksUploaded: [0] })
    expect([FakeXHR.last().url, FakeXHR.last().body.get('part'), FakeXHR.last().body.get('fileBlob').size]).toEqual(['/upload', '1', 1])
    expect(headers.mock.calls.map(([context]) => context.chunk)).toEqual([null, { index: 1, count: 2, size: 4, start: 4, retry: 0 }])
    await reply()
    expect(names()).toContain('fileuploaded')
  })

  it('uploads the file of a frame, stops for a handler and leaves the request of the extra data alone', async () => {
    const { input, instance, events, host } = chunked({ uploadExtraData: { a: 1 }, uploadUrlThumb: '/thumb' })
    instance.upload()
    expect(FakeXHR.last().body.get('a')).toBe('1')
    await reply()
    await choose(input, [file('a.zip', 2), file('b.zip', 2)])
    host.querySelectorAll('.file-uplift-frame-upload')[1].click()
    await wait()
    expect([FakeXHR.last().url, FakeXHR.last().body.get('fileName')]).toEqual(['/thumb', 'b.zip'])
    await reply()
    expect(events.findLast(([name]) => name === 'fileuploaded')[1].index).toBe(1)
    input.addEventListener('filepreupload.file-uplift', event => {
      event.preventDefault()
      event.message = 'Closed.'
    }, { once: true })
    instance.upload()
    await wait()
    expect(host.querySelector('.file-uplift-error-list li').textContent).toBe('Closed.')
    expect(instance.getFilesCount()).toBe(1)
  })

  it('needs an upload route, valid numbers and showPause', async () => {
    expect(() => chunked({}, { chunkSize: 0 })).toThrow(/resumableUploadOptions.chunkSize/)
    expect(chunked({ uploadUrl: null }).button('pause')).toBeNull()
    const { button, input, instance } = chunked({ showPause: false })
    expect(button('pause')).toBeNull()
    await choose(input, [file('a.zip')])
    instance.upload()
    await wait()
    instance.pause()
    // Without its button, a paused upload goes on with the upload button.
    expect(button('upload').hidden).toBe(false)
    expect(create({ showPause: true }).button('pause')).toBeNull()
  })

  it('dispose() stops the chunks without events', async () => {
    const { input, instance, names } = chunked()
    await choose(input, [file('a.zip')])
    instance.upload()
    await wait()
    const before = names().length
    instance.dispose()
    await wait()
    expect(names()).toHaveLength(before)
    expect(open().length).toBe(1)
  })
})

describe('progress and statistics', () => {
  it('shows remaining time and speed, and raises fileajaxprogress', async () => {
    let time = 0
    vi.spyOn(performance, 'now').mockImplementation(() => time)
    const { input, instance, host, last } = create({ bitrateUpdateDelay: 0, showPreview: false })
    const stats = host.querySelector('.file-uplift-stats')
    await choose(input, [file('a', 1000), file('b', 1000)])
    instance.upload()
    expect(stats.hidden).toBe(true)
    FakeXHR.instances[0].progress(1, 10)
    expect([stats.hidden, stats.textContent]).toEqual([false, 'calculating time remaining'])
    time = 1000
    FakeXHR.instances[1].progress(5, 10)
    expect([...stats.children].map(node => node.textContent)).toEqual(['3s remaining', '600 B/s'])
    expect(last('fileajaxprogress')).toMatchObject({ index: 1, percent: 30, loaded: 600, total: 2000, bps: 600, pendingBytes: 1400, pendingTime: 3 })
    await reply()
    await reply()
    expect(stats.hidden).toBe(true)
    const off = create({ showUploadStats: false, uploadAsync: false })
    await choose(off.input, [file('a', 1000)])
    off.instance.upload()
    FakeXHR.last().progress(1, 10)
    expect(off.host.querySelector('.file-uplift-stats').hidden).toBe(true)
    expect(off.last('fileajaxprogress')).toMatchObject({ file: null, index: null, loaded: 100 })
  })

  it('reaches 100 before the event of the file, and raises nothing after it', async () => {
    const { input, instance, events } = create({ showPreview: false })
    await choose(input, [file('a', 1000)])
    instance.upload()
    await reply()
    const names = events.map(([name]) => name)
    expect(names.slice(names.indexOf('filepreupload') + 1)).toEqual(['fileajaxprogress', 'fileuploaded', 'fileunlock', 'filebatchuploadcomplete'])
  })

  it('updates at most every progressDelay milliseconds, without losing the last value', async () => {
    const { input, instance, bar } = create({ progressDelay: 40, showPreview: false })
    const text = () => bar().textContent
    await choose(input, [file('a', 1000)])
    instance.upload()
    for (const loaded of [1, 2, 3, 4]) FakeXHR.last().progress(loaded, 10)
    expect(text()).toBe('10%')
    await wait(60)
    expect(text()).toBe('40%')
  })

  it('refuses a choice larger than maxMultipleFileSize, but not a single file', async () => {
    const { input, instance, host } = create({ maxMultipleFileSize: 1, locale: 'en-US' })
    await choose(input, [file('a.zip', 800), file('b.zip', 800)])
    expect(host.querySelector('.file-uplift-error-list li').textContent).toBe('Files "a.zip, b.zip" (1.56 KB) exceed the maximum allowed upload size of 1 KB.')
    expect(instance.getFilesCount()).toBe(0)
    await choose(input, [file('c.zip', 1600)])
    expect(instance.getFilesCount()).toBe(1)
  })
})
