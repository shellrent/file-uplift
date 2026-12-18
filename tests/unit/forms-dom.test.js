// @vitest-environment jsdom
// Forms, methods and lifecycle (GH-4) without a browser: required and the custom validity,
// reset and filereset, refresh, enable and disable, the stack and the input, destroy. The
// three engines repeat them in tests/browser/forms.spec.js.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { FileUplift } from '../../js/index.esm.js'
import FakeXHR from './support/fake-xhr.js'

const realXHR = globalThis.XMLHttpRequest
// jsdom has no DataTransfer: a minimal one, and an input whose files can be written.
class FakeDataTransfer {
  constructor() {
    const files = []
    this.items = { add: file => files.push(file) }
    this.files = files
  }
}

beforeEach(() => {
  globalThis.XMLHttpRequest = FakeXHR
})
afterEach(() => {
  for (const element of document.querySelectorAll('input')) FileUplift.getInstance(element)?.dispose()
  document.body.innerHTML = ''
  globalThis.XMLHttpRequest = realXHR
  delete globalThis.DataTransfer
  FakeXHR.reset()
})

const writableFiles = input => {
  let files = []
  Object.defineProperty(input, 'files', { configurable: true, get: () => files, set: value => { files = [...value] } })
  return list => {
    files = list
  }
}

const create = (config = {}, attributes = 'multiple') => {
  document.body.innerHTML = `<form id="form"><input id="field" type="file" name="docs[]" ${attributes}></form>`
  const input = document.getElementById('field')
  const events = []
  for (const name of FileUplift.EVENTS) input.addEventListener(FileUplift.eventName(name), event => events.push([name, event]))
  const instance = new FileUplift(input, { locale: 'en-US', showPreview: false, ...config })
  return { input, instance, events, host: input.closest('.file-uplift'), form: document.getElementById('form') }
}

const file = name => new File(['x'], name, { type: 'text/plain' })
const tick = (delay = 0) => new Promise(resolve => setTimeout(resolve, delay))
const choose = async (input, files) => {
  Object.defineProperty(input, 'files', { configurable: true, writable: true, value: files })
  input.dispatchEvent(new Event('change'))
  await tick()
}

describe('required and the custom validity', () => {
  it('turns the attribute into a custom validity that counts the files waiting, and gives it back', async () => {
    const { input, instance, host } = create({}, 'multiple required')
    expect([input.hasAttribute('required'), input.getAttribute('aria-required')]).toEqual([false, 'true'])
    expect(input.validationMessage).toBe('You must select a file to upload.')
    expect(input.checkValidity()).toBe(false)
    expect(host.querySelector('.file-uplift-error-message').textContent).toBe('You must select a file to upload.')
    await choose(input, [file('a.txt')])
    expect(input.validationMessage).toBe('')
    instance.dispose()
    expect([input.hasAttribute('required'), input.hasAttribute('aria-required'), input.validity.customError]).toEqual([true, false, false])
  })

  it('counts the option and minFileCount too, without an upload route', async () => {
    const { input } = create({ required: true, minFileCount: 2 })
    expect(input.getAttribute('aria-required')).toBe('true')
    await choose(input, [file('a.txt')])
    expect(input.validationMessage).toBe('You must select at least 2 files to upload.')
    const ajax = create({ uploadUrl: '/upload', minFileCount: 2 })
    // With an upload route minFileCount is checked at the upload only.
    expect(ajax.input.validationMessage).toBe('')
  })

  it('counts the files uploaded with an upload route, until a clear', async () => {
    const { input, instance } = create({ uploadUrl: '/upload', autoUpload: true, uploadAsync: false }, 'required')
    await choose(input, [file('a.txt')])
    FakeXHR.last().respond(200, {})
    await tick()
    expect([instance.getFilesCount(), input.validationMessage]).toEqual([0, ''])
    instance.clear()
    expect(input.validationMessage).toBe('You must select a file to upload.')
  })
})

describe('reset', () => {
  it('reset() empties the field with filereset; canceled, it keeps the files and shows the reason', async () => {
    const { input, instance, events, host } = create()
    await choose(input, [file('a.txt')])
    let reason = 'Keep it.'
    input.addEventListener('filereset.file-uplift', event => {
      if (reason !== null) {
        event.preventDefault()
        event.message = reason
      }
    })
    instance.reset()
    expect(instance.getFilesCount()).toBe(1)
    expect(host.querySelector('.file-uplift-error-message').textContent).toBe('Keep it.')
    reason = ''
    instance.reset()
    expect(instance.getFilesCount()).toBe(1)
    reason = null
    instance.reset()
    expect([instance.getFilesCount(), events.filter(([name]) => name === 'filereset').length]).toEqual([0, 3])
  })

  it('follows the reset of the form, unless the form reset is canceled; a canceled filereset restores the input', async () => {
    globalThis.DataTransfer = FakeDataTransfer
    const { input, instance, form } = create()
    const setFiles = writableFiles(input)
    const a = file('a.txt')
    setFiles([a])
    input.dispatchEvent(new Event('change'))
    await tick()
    form.addEventListener('reset', event => event.preventDefault(), { once: true })
    form.reset()
    await tick()
    expect(instance.getFilesCount()).toBe(1)
    input.addEventListener('filereset.file-uplift', event => event.preventDefault(), { once: true })
    form.reset()
    setFiles([])
    await tick()
    expect([instance.getFilesCount(), input.files]).toEqual([1, [a]])
    form.reset()
    await tick()
    expect(instance.getFilesCount()).toBe(0)
  })
})

describe('the stack and the input', () => {
  it('writes the files waiting into the input without an upload route', async () => {
    globalThis.DataTransfer = FakeDataTransfer
    const { input, instance, host } = create({ slugCallback: name => (name.startsWith('skip') ? false : name) })
    const setFiles = writableFiles(input)
    const [a, skip, b] = [file('a.txt'), file('skip.txt'), file('b.txt')]
    setFiles([a, skip, b])
    input.dispatchEvent(new Event('change'))
    await tick()
    expect(input.files).toEqual([a, b])
    const c = file('c.txt')
    instance.addToStack(c)
    instance.addToStack({ name: 'fake' })
    instance.updateStack(0, null)
    instance.updateStack(9, c)
    instance.updateStack(-1, c)
    instance.updateStack(1.5, c)
    expect(input.files).toEqual([b, c])
    const d = file('skip-d.txt')
    instance.updateStack(1, d)
    // A name refused by slugCallback is cleaned with the default slug for the caption.
    expect(instance.getFileStack()).toEqual([b, d])
    expect(host.querySelector('.file-uplift-caption-name').textContent).toBe('2 files selected')
    instance.updateStack(1, null)
    expect(host.querySelector('.file-uplift-caption-name').textContent).toBe('b.txt')
    instance.clearStack()
    expect([input.files, host.querySelector('.file-uplift-caption-name').textContent]).toEqual([[], 'No files selected'])
  })

  it('leaves the input alone with an upload route, and without DataTransfer', async () => {
    globalThis.DataTransfer = FakeDataTransfer
    const { input, instance } = create({ uploadUrl: '/upload' })
    const setFiles = writableFiles(input)
    setFiles([file('a.txt')])
    instance.addToStack(file('b.txt'))
    expect(input.files.map(entry => entry.name)).toEqual(['a.txt'])
    delete globalThis.DataTransfer
    const plain = create()
    plain.instance.addToStack(file('c.txt'))
    expect(plain.instance.getFilesCount()).toBe(1)
  })
})

describe('refresh, enable, disable and destroy', () => {
  it('refresh() rebuilds with new options and keeps the files; an invalid one throws and changes nothing', async () => {
    const { input, instance, host } = create()
    await choose(input, [file('a.txt')])
    const html = document.body.innerHTML
    expect(() => instance.refresh({ maxFileCount: 'x' })).toThrow(TypeError)
    expect(() => instance.refresh({ labels: { nope: 'x' } })).toThrow(RangeError)
    expect(document.body.innerHTML).toBe(html)
    input.focus()
    expect(instance.refresh({ labels: { browseLabel: 'Choose' } })).toBe(true)
    expect(instance.refresh('ignored')).toBe(true)
    const rebuilt = input.closest('.file-uplift')
    expect(rebuilt).toBe(host)
    expect(rebuilt.querySelector('.file-uplift-browse').textContent).toBe('Choose')
    expect(rebuilt.querySelector('.file-uplift-caption-name').textContent).toBe('a.txt')
    expect(document.activeElement).toBe(input)
    expect(instance.getFilesCount()).toBe(1)
  })

  it('refresh() stops an upload in progress', async () => {
    const { input, instance, events } = create({ uploadUrl: '/upload' })
    await choose(input, [file('a.txt')])
    instance.upload()
    instance.refresh()
    await tick()
    expect([input.disabled, events.some(([name]) => name === 'filebatchuploadcomplete')]).toEqual([false, false])
    instance.dispose()
    expect(instance.refresh()).toBe(false)
  })

  it('enable() and disable() change the input and the buttons, also during a lock', async () => {
    const { input, instance, events, host } = create()
    await choose(input, [file('a.txt')])
    instance.disable()
    expect([input.disabled, host.querySelector('.file-uplift-remove').disabled, host.classList.contains('file-uplift-disabled')]).toEqual([true, true, true])
    // The browse span around a disabled input is an inactive control (GH-5).
    expect(host.querySelector('.file-uplift-browse').getAttribute('aria-disabled')).toBe('true')
    instance.enable()
    expect([input.disabled, host.querySelector('.file-uplift-browse').hasAttribute('aria-disabled')]).toEqual([false, false])
    instance.lock()
    instance.disable()
    instance.unlock()
    expect(input.disabled).toBe(true)
    instance.lock()
    instance.enable()
    expect(input.disabled).toBe(true)
    instance.unlock()
    expect(input.disabled).toBe(false)
    expect(events.map(([name]) => name).filter(name => /abled$/.test(name))).toEqual(['filedisabled', 'fileenabled', 'filedisabled', 'fileenabled'])
  })

  it('destroy() is dispose(), and the methods do nothing afterwards', () => {
    const { input, instance } = create()
    instance.destroy()
    expect(FileUplift.getInstance(input)).toBeNull()
    instance.reset()
    instance.enable()
    instance.addToStack(file('a.txt'))
    instance.updateStack(0, null)
    instance.clearStack()
    expect(input.parentElement.id).toBe('form')
  })
})
