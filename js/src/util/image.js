// Resizing and orientation of images (GH-8), as pure functions: whether a file is resized,
// its target size and type as `_getResizedImage` of bootstrap-fileinput 4.4.7, which files
// are oriented, and the EXIF orientation of a JPEG, read without piexif.
import { toKB } from './size.js'

// The images that a canvas can redraw: not vectors (SVG) nor formats without a decoder.
const RASTER = /^image\/(?:jpeg|png|gif|webp|bmp|avif)$/i

/**
 * Whether a file is resized before the upload: `resizeImage`, a raster image, a maximum width
 * or height, and a size above `resizeIfSizeMoreThan` (KB).
 */
export const needsResize = (file, { resizeImage = false, resizeIfSizeMoreThan = 0, bytesToKB = 1024, maxImageWidth = null, maxImageHeight = null } = {}) =>
  Boolean(resizeImage) && RASTER.test(file?.type ?? '') && (maxImageWidth > 0 || maxImageHeight > 0) &&
  toKB(file.size, bytesToKB) > resizeIfSizeMoreThan

/**
 * The size of a resized image, as the original: with `resizePreference: 'width'` the width
 * is fitted first (the height only when the width fits), with `'height'` the other way;
 * `resized` is false when the image already fits.
 */
export const targetSize = ({ width, height }, { maxImageWidth = null, maxImageHeight = null, resizePreference = 'width' } = {}) => {
  const maxWidth = maxImageWidth > 0 ? maxImageWidth : width
  const maxHeight = maxImageHeight > 0 ? maxImageHeight : height
  const wide = width > maxWidth
  const tall = height > maxHeight
  if (!wide && !tall) return { width, height, resized: false }
  const byWidth = maxWidth / width
  const byHeight = maxHeight / height
  const ratio = resizePreference === 'height' ? (tall ? byHeight : byWidth) : (wide ? byWidth : byHeight)
  return { width: Math.max(1, Math.round(width * ratio)), height: Math.max(1, Math.round(height * ratio)), resized: true }
}

/** The type of a resized image: the type of the file, or `resizeDefaultImageType`. */
export const resizeType = (file, resizeDefaultImageType = 'image/jpeg') => file?.type || resizeDefaultImageType

/** Whether the orientation of a file is corrected: `autoOrientImage` and an extension of `rotatableFileExtensions`. */
export const orientable = (name, { autoOrientImage = true, rotatableFileExtensions = [] } = {}) => {
  if (!autoOrientImage) return false
  const extension = String(name ?? '').split('.').pop().toLowerCase()
  return (rotatableFileExtensions ?? []).some(item => String(item).toLowerCase() === extension)
}

// The byte offset of the EXIF orientation value of a JPEG and its byte order; null without
// one. Throws for a JPEG whose EXIF cannot be read.
const orientationTag = view => {
  if (view.byteLength < 4 || view.getUint16(0) !== 0xFFD8) return null
  let offset = 2
  while (offset + 4 <= view.byteLength) {
    const marker = view.getUint16(offset)
    const length = view.getUint16(offset + 2)
    if ((marker & 0xFF00) !== 0xFF00) throw new RangeError('Invalid JPEG marker.')
    // APP1 with "Exif\0\0".
    if (marker === 0xFFE1 && offset + 10 <= view.byteLength && view.getUint32(offset + 4) === 0x45786966 && view.getUint16(offset + 8) === 0) {
      const tiff = offset + 10
      const little = view.getUint16(tiff) === 0x4949
      if (!little && view.getUint16(tiff) !== 0x4D4D) throw new RangeError('Invalid TIFF header.')
      const ifd = tiff + view.getUint32(tiff + 4, little)
      const entries = view.getUint16(ifd, little)
      for (let index = 0; index < entries; index++) {
        const entry = ifd + 2 + index * 12
        if (view.getUint16(entry, little) === 0x0112) return { offset: entry + 8, little }
      }
      return null
    }
    // The image data begins: no EXIF before it.
    if (marker === 0xFFDA) return null
    offset += 2 + length
  }
  return null
}

/**
 * The EXIF orientation (1–8) of a JPEG, from the first bytes of the file; 1 without EXIF or
 * for another format. Throws for a JPEG whose EXIF cannot be read.
 */
export const exifOrientation = buffer => {
  const view = new DataView(buffer)
  const tag = orientationTag(view)
  if (!tag) return 1
  const value = view.getUint16(tag.offset, tag.little)
  return value >= 1 && value <= 8 ? value : 1
}

/**
 * A copy of a JPEG with its EXIF orientation set to 1, so that browsers draw the stored
 * pixels: they apply the orientation even with `imageOrientation: 'none'`, which the HTML
 * standard no longer honors. Null when there is nothing to change.
 */
export const withoutOrientation = buffer => {
  const tag = orientationTag(new DataView(buffer))
  if (!tag || new DataView(buffer).getUint16(tag.offset, tag.little) === 1) return null
  const copy = buffer.slice(0)
  new DataView(copy).setUint16(tag.offset, 1, tag.little)
  return copy
}
