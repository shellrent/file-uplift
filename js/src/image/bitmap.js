// Images decoded and redrawn by the browser (GH-2, GH-8): `createImageBitmap` with the EXIF
// orientation of the file or without it, and a canvas (`OffscreenCanvas` where there is one)
// for the resized copy, instead of the canvas-to-blob and piexif plugins of the original.
import { exifOrientation, withoutOrientation } from '../util/image.js'

// A browser may never answer for an image (seen once in Firefox, in the CI): without a limit
// the choice would wait for ever, with neither the file nor an error.
export const IMAGE_TIMEOUT = 30_000
// What an operation in progress needs, kept from the garbage collector until it ends.
const working = new Set()

const settled = (promise, label, ...needed) => {
  const work = { promise, needed }
  working.add(work)
  let timer
  const limit = new Promise((resolve, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} did not end in ${IMAGE_TIMEOUT / 1000} seconds.`)), IMAGE_TIMEOUT)
  })
  return Promise.race([promise, limit]).finally(() => {
    clearTimeout(timer)
    working.delete(work)
  })
}

const decode = source => {
  const promise = createImageBitmap(source)
  return settled(promise, 'The decoding of the image', source).catch(error => {
    // A bitmap that arrives after the limit is not used.
    promise.then(bitmap => bitmap.close?.(), () => {})
    throw error
  })
}


/**
 * The dimensions of an image, decoded without showing it, as the browser shows it (EXIF
 * orientation included); null when it cannot be decoded, and the limits are not checked.
 */
export const measure = async file => {
  if (typeof createImageBitmap !== 'function') {
    return null
  }
  try {
    const bitmap = await decode(file)
    const size = { width: bitmap.width, height: bitmap.height }
    bitmap.close?.()
    return size
  } catch {
    return null
  }
}

/** The EXIF orientation of a file; 1 when it has none, null when it cannot be read. */
export const readOrientation = async file => {
  try {
    return exifOrientation(await file.slice(0, 128 * 1024).arrayBuffer())
  } catch {
    return null
  }
}

/**
 * Decodes an image, oriented from its EXIF when `orient`, or as stored: the orientation is
 * then reset in a copy of the bytes, the only way that gives the same result in every engine.
 * Throws when the browser cannot decode it.
 */
export const decodeImage = async (file, { orient = true } = {}) => {
  if (typeof createImageBitmap !== 'function') throw new TypeError('createImageBitmap is not available.')
  if (!orient) {
    let upright = null
    try {
      upright = withoutOrientation(await file.arrayBuffer())
    } catch {
      // An EXIF that cannot be read is left to the browser.
    }
    if (upright) return decode(new Blob([upright], { type: file.type }))
  }
  return decode(file)
}

// A canvas of the given size: an OffscreenCanvas where the browser has it.
const canvasOf = (width, height) => {
  if (typeof OffscreenCanvas === 'function') return new OffscreenCanvas(width, height)
  return Object.assign(document.createElement('canvas'), { width, height })
}

const encode = (canvas, type, quality) => {
  if (typeof canvas.convertToBlob === 'function') return canvas.convertToBlob({ type, quality })
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('The canvas gave no image.'))), type, quality)
  })
}

/** Redraws a decoded image at the given size and encodes it as `type` with `quality`. */
export const redraw = async (bitmap, { width, height, type, quality }) => {
  const canvas = canvasOf(width, height)
  const context = canvas.getContext('2d')
  if (!context) throw new Error('The canvas has no 2D context.')
  context.imageSmoothingQuality = 'high'
  context.drawImage(bitmap, 0, 0, width, height)
  return settled(encode(canvas, type, quality), 'The encoding of the image', canvas, bitmap)
}
