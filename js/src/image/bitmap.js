// Images decoded and redrawn by the browser (GH-2, GH-8): `createImageBitmap` with the EXIF
// orientation of the file or without it, and a canvas (`OffscreenCanvas` where there is one)
// for the resized copy, instead of the canvas-to-blob and piexif plugins of the original.
import { exifOrientation, withoutOrientation } from '../util/image.js'


/**
 * The dimensions of an image, decoded without showing it, as the browser shows it (EXIF
 * orientation included); null when it cannot be decoded, and the limits are not checked.
 */
export const measure = async file => {
  if (typeof createImageBitmap !== 'function') {
    return null
  }
  try {
    const bitmap = await createImageBitmap(file)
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
    if (upright) return createImageBitmap(new Blob([upright], { type: file.type }))
  }
  return createImageBitmap(file)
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
  return encode(canvas, type, quality)
}
