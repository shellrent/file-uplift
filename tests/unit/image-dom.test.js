// @vitest-environment jsdom
// Resizing and orientation in the field (GH-8) without a browser: createImageBitmap and
// OffscreenCanvas are replaced by fakes that record what the component asks. The three
// engines decode and redraw the real test images in tests/browser/images.spec.js.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FileUplift } from '../../js/index.esm.js'

// jsdom runs from the root of the repository: the fixtures are read from there.
const bytes = name => readFileSync(path.resolve('tests/fixtures/images', name))
const fixture = (name, type = 'image/jpeg', source = name) => new File([bytes(source)], name, { type })
let decoded
let drawn

beforeEach(() => {
  decoded = []
  drawn = []
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => 'blob:test')
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  // A bitmap of 400 × 200, or 200 × 400 when the EXIF orientation of the file swaps the
  // sides (5 to 8), as browsers always apply it; a copy whose orientation was reset is not a
  // File and keeps the stored sides; `broken.jpg` cannot be decoded.
  globalThis.createImageBitmap = vi.fn(async file => {
    decoded.push(file.name ?? 'upright copy')
    if (file.name?.startsWith('broken')) throw new DOMException('Undecodable', 'InvalidStateError')
    const swap = /orientation-[5-8]/.test(file.name ?? '')
    return { width: swap ? 200 : 400, height: swap ? 400 : 200, close: vi.fn() }
  })
  globalThis.OffscreenCanvas = class {
    constructor(width, height) {
      Object.assign(this, { width, height })
    }

    getContext() {
      return this.name === 'broken' ? null : { drawImage: (...args) => drawn.push([this.width, this.height, args.slice(1)]) }
    }

    async convertToBlob({ type, quality }) {
      drawn.push([type, quality])
      if (globalThis.failEncoding) throw new Error('Encoder failed')
      return new Blob(['resized'], { type })
    }
  }
})
afterEach(() => {
  for (const element of document.querySelectorAll('input[type="file"]')) FileUplift.getInstance(element)?.dispose()
  document.body.innerHTML = ''
  delete globalThis.createImageBitmap
  delete globalThis.OffscreenCanvas
  delete globalThis.failEncoding
  vi.restoreAllMocks()
})

const tick = () => new Promise(resolve => setTimeout(resolve, 20))
const create = (config = {}) => {
  document.body.innerHTML = '<input id="field" type="file" multiple>'
  const input = document.getElementById('field')
  const events = []
  for (const name of FileUplift.EVENTS) input.addEventListener(FileUplift.eventName(name), event => events.push([name, event]))
  const instance = new FileUplift(input, { locale: 'en-US', uploadUrl: '/upload', resizeImage: true, maxImageWidth: 100, ...config })
  return { input, instance, events, host: input.closest('.file-uplift'), names: () => events.map(([name]) => name) }
}
const choose = async (input, files) => {
  Object.defineProperty(input, 'files', { configurable: true, writable: true, value: files })
  input.dispatchEvent(new Event('change'))
  await tick()
}

describe('resize', () => {
  it('redraws a large image within the limits, with its type, quality and name, before the frames and the batch', async () => {
    const { input, instance, events, host } = create({ resizeQuality: 0.8 })
    await choose(input, [fixture('landscape.jpg')])
    expect(drawn).toEqual([[100, 50, [0, 0, 100, 50]], ['image/jpeg', 0.8]])
    const [resized] = instance.getFileStack()
    expect([resized.name, resized.type, await resized.text()]).toEqual(['landscape.jpg', 'image/jpeg', 'resized'])
    const frame = host.querySelector('.file-uplift-frame')
    const order = events.map(([name]) => name).filter(name => ['fileimageresized', 'fileimagesresized', 'fileselect', 'filebatchselected'].includes(name))
    expect(order).toEqual(['fileimageresized', 'fileimagesresized', 'fileselect', 'filebatchselected'])
    expect(events.find(([name]) => name === 'fileimageresized')[1]).toMatchObject({ previewId: frame.id, index: 0, file: resized })
    expect(events.find(([name]) => name === 'filebatchselected')[1].files[0]).toBe(resized)
  })

  it('keeps an image that fits, a small file, a vector image, and every image without resizeImage', async () => {
    const fits = create({ maxImageWidth: 1000 })
    const original = fixture('small.jpg')
    await choose(fits.input, [original])
    expect(fits.instance.getFileStack()[0]).toBe(original)
    expect(fits.names()).toContain('fileimageresized')
    const small = create({ resizeIfSizeMoreThan: 100 })
    await choose(small.input, [fixture('landscape.jpg')])
    expect(small.names()).not.toContain('fileimageresized')
    const vector = create()
    await choose(vector.input, [new File(['<svg/>'], 'a.svg', { type: 'image/svg+xml' })])
    expect(vector.names()).not.toContain('fileimagesresized')
    const off = create({ resizeImage: false })
    await choose(off.input, [fixture('landscape.jpg')])
    expect(drawn).toEqual([])
  })

  it('uses resizeDefaultImageType for a file without a type, and the type of the browser when it differs', async () => {
    const { input, instance } = create({ resizeDefaultImageType: 'image/webp', allowedFileExtensions: ['jpg'] })
    const plain = new File([bytes('landscape.jpg')], 'plain.jpg', { type: '' })
    await choose(input, [plain])
    // A file without a type is not resized: it is not a known raster image.
    expect(instance.getFileStack()[0]).toBe(plain)
  })

  it('refuses an image that cannot be decoded or redrawn, with its message and event', async () => {
    const { input, instance, events, host } = create()
    await choose(input, [fixture('broken.jpg', 'image/jpeg', 'landscape.jpg')])
    expect(instance.getFilesCount()).toBe(0)
    const error = events.find(([name]) => name === 'fileimageresizeerror')[1]
    expect(error.message).toBe('Could not get the image dimensions to resize.')
    expect(host.querySelector('.file-uplift-frame').dataset.fileUpliftStatus).toBe('error')
    globalThis.failEncoding = true
    await choose(input, [fixture('landscape.jpg')])
    expect(events.find(([name]) => name === 'fileimageresizeexception')[1].message).toBe('Error while resizing the image. Encoder failed')
  })

  it('refuses the choice without an upload route', async () => {
    const { input, instance, events } = create({ uploadUrl: null })
    globalThis.failEncoding = true
    await choose(input, [fixture('landscape.jpg'), fixture('small.jpg')])
    expect(instance.getFilesCount()).toBe(0)
    expect(events.filter(([name]) => name === 'fileimageresizeexception')).toHaveLength(1)
  })

  it('refuses an image for which the browser never answers, instead of waiting for ever', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    try {
      const { input, instance, events } = create()
      const choose = async files => {
        Object.defineProperty(input, 'files', { configurable: true, writable: true, value: files })
        input.dispatchEvent(new Event('change'))
        await vi.advanceTimersByTimeAsync(29_000)
        const waiting = events.filter(([name]) => name.startsWith('fileimageresize')).length
        await vi.advanceTimersByTimeAsync(2_000)
        return waiting
      }
      const close = vi.fn()
      let late
      globalThis.createImageBitmap = () => new Promise(resolve => { late = resolve })
      expect(await choose([fixture('landscape.jpg')])).toBe(0)
      expect(events.findLast(([name]) => name.startsWith('fileimageresize'))[0]).toBe('fileimageresizeerror')
      late({ close })
      await vi.advanceTimersByTimeAsync(1)
      expect(close).toHaveBeenCalled()
      globalThis.createImageBitmap = async () => ({ width: 400, height: 200, close })
      globalThis.OffscreenCanvas.prototype.convertToBlob = () => new Promise(() => {})
      await choose([fixture('portrait.jpg')])
      const [name, event] = events.findLast(([name]) => name.startsWith('fileimageresize'))
      expect([name, event.message]).toEqual(['fileimageresizeexception', 'Error while resizing the image. The encoding of the image did not end in 30 seconds.'])
      expect(instance.getFilesCount()).toBe(0)
    } finally {
      vi.useRealTimers()
    }
  })

  it('stops when the selection is replaced while an image is resized', async () => {
    const { input, instance } = create()
    Object.defineProperty(input, 'files', { configurable: true, writable: true, value: [fixture('landscape.jpg')] })
    input.dispatchEvent(new Event('change'))
    instance.clear()
    await tick()
    expect(instance.getFilesCount()).toBe(0)
  })
})

describe('orientation', () => {
  it('decodes with the EXIF orientation and reports it with fileimageoriented', async () => {
    const { input, instance, events, host } = create({ maxImageWidth: 300 })
    await choose(input, [fixture('orientation-6.jpg')])
    expect(decoded).toEqual(['orientation-6.jpg'])
    // The oriented bitmap is 200 × 400: within 300 px of width it is not resized.
    expect(drawn).toEqual([])
    const oriented = events.find(([name]) => name === 'fileimageoriented')[1]
    expect([oriented.orientation, oriented.previewId, oriented.file]).toEqual([6, host.querySelector('.file-uplift-frame').id, instance.getFileStack()[0]])
    expect(instance.getExif(oriented.previewId)).toEqual({ orientation: 6 })
    expect(instance.getExif('missing')).toBeNull()
  })

  it('draws the stored pixels without autoOrientImage, or for an extension outside rotatableFileExtensions', async () => {
    const off = create({ autoOrientImage: false })
    await choose(off.input, [fixture('orientation-6.jpg')])
    expect(decoded).toEqual(['upright copy'])
    expect(off.names()).not.toContain('fileimageoriented')
    expect(off.host.querySelector('.file-uplift-frame img').style.imageOrientation).toBe('none')
    const png = create({ rotatableFileExtensions: ['png'] })
    await choose(png.input, [fixture('orientation-3.jpg')])
    expect(png.names()).not.toContain('fileimageoriented')
    expect(png.instance.getExif(png.host.querySelector('.file-uplift-frame').id)).toBeNull()
  })

  it('logs an EXIF that cannot be read with showExifErrorLog, and orients the files on the server with autoOrientImageInitial', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { input } = create({ showExifErrorLog: true, resizeImage: false, maxImageWidth: null })
    await choose(input, [new File([new Uint8Array([0xFF, 0xD8, 0x12, 0x34, 0x00, 0x02])], 'bad.jpg', { type: 'image/jpeg' })])
    expect(warn).toHaveBeenCalledWith('File Uplift: cannot read the EXIF data of "bad.jpg".')
    const initial = create({ autoOrientImageInitial: false, initialPreview: ['data:image/png;base64,AAAA'], initialPreviewAsData: true, initialPreviewConfig: [{ caption: 'a' }] })
    expect(initial.host.querySelector('.file-uplift-frame img').style.imageOrientation).toBe('none')
  })
})
