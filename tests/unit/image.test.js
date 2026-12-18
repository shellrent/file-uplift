// Resizing and orientation (GH-8), as pure functions, with the test images of
// tests/fixtures/images.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { exifOrientation, needsResize, orientable, resizeType, targetSize, withoutOrientation } from '../../js/src/util/image.js'

const fixture = name => {
  const bytes = readFileSync(new URL(`../fixtures/images/${name}`, import.meta.url))
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length)
}

describe('targetSize', () => {
  it('fits the width first, as the original, or the height with resizePreference', () => {
    expect(targetSize({ width: 400, height: 200 }, { maxImageWidth: 100 })).toEqual({ width: 100, height: 50, resized: true })
    expect(targetSize({ width: 400, height: 200 }, { maxImageHeight: 100 })).toEqual({ width: 200, height: 100, resized: true })
    // With both limits the preferred side wins, even when the other one stays too large.
    expect(targetSize({ width: 400, height: 400 }, { maxImageWidth: 200, maxImageHeight: 100 })).toEqual({ width: 200, height: 200, resized: true })
    expect(targetSize({ width: 400, height: 400 }, { maxImageWidth: 200, maxImageHeight: 100, resizePreference: 'height' })).toEqual({ width: 100, height: 100, resized: true })
    expect(targetSize({ width: 300, height: 100 }, { maxImageWidth: 400, maxImageHeight: 50, resizePreference: 'width' })).toEqual({ width: 150, height: 50, resized: true })
    expect(targetSize({ width: 100, height: 300 }, { maxImageWidth: 50, maxImageHeight: 400, resizePreference: 'height' })).toEqual({ width: 50, height: 150, resized: true })
    expect(targetSize({ width: 100, height: 50 }, { maxImageWidth: 200, maxImageHeight: 200 })).toEqual({ width: 100, height: 50, resized: false })
    expect(targetSize({ width: 3, height: 1000 }, { maxImageHeight: 10 })).toEqual({ width: 1, height: 10, resized: true })
  })
})

describe('needsResize and resizeType', () => {
  const file = (type, size = 2048) => ({ type, size })

  it('resizes raster images with a limit and above resizeIfSizeMoreThan', () => {
    const options = { resizeImage: true, maxImageWidth: 100 }
    expect(needsResize(file('image/jpeg'), options)).toBe(true)
    expect(needsResize(file('image/png'), { resizeImage: true, maxImageHeight: 10 })).toBe(true)
    expect(needsResize(file('image/svg+xml'), options)).toBe(false)
    expect(needsResize(file('text/plain'), options)).toBe(false)
    expect(needsResize(file('image/jpeg'), { resizeImage: true })).toBe(false)
    expect(needsResize(file('image/jpeg'), { ...options, resizeImage: false })).toBe(false)
    expect(needsResize(file('image/jpeg', 1024), { ...options, resizeIfSizeMoreThan: 1 })).toBe(false)
    expect(needsResize(file('image/jpeg', 1025), { ...options, resizeIfSizeMoreThan: 1 })).toBe(true)
    expect(needsResize(null, options)).toBe(false)
  })

  it('keeps the type of the file, or resizeDefaultImageType', () => {
    expect(resizeType({ type: 'image/png' })).toBe('image/png')
    expect(resizeType({ type: '' }, 'image/webp')).toBe('image/webp')
    expect(resizeType(null)).toBe('image/jpeg')
  })
})

describe('orientation', () => {
  it('orients the extensions of rotatableFileExtensions with autoOrientImage', () => {
    const options = { autoOrientImage: true, rotatableFileExtensions: ['jpg', 'JPEG'] }
    expect(['a.jpg', 'b.JPEG', 'c.png', 'noextension'].map(name => orientable(name, options))).toEqual([true, true, false, false])
    expect(orientable('a.jpg', { ...options, autoOrientImage: false })).toBe(false)
    expect(orientable('a.jpg', { autoOrientImage: true, rotatableFileExtensions: null })).toBe(false)
  })

  it('reads the EXIF orientation of the test images', () => {
    for (let orientation = 1; orientation <= 8; orientation++) {
      expect(exifOrientation(fixture(`orientation-${orientation}.jpg`))).toBe(orientation)
    }
    expect(exifOrientation(fixture('landscape.jpg'))).toBe(1)
    expect(exifOrientation(fixture('large.png'))).toBe(1)
    expect(exifOrientation(new ArrayBuffer(2))).toBe(1)
  })

  it('reads little-endian EXIF, ignores an invalid value and throws for a broken JPEG', () => {
    const jpeg = (...bytes) => new Uint8Array([0xFF, 0xD8, ...bytes]).buffer
    const app1 = tiff => [0xFF, 0xE1, 0x00, 2 + 6 + tiff.length, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00, ...tiff]
    const little = value => [0x49, 0x49, 0x2A, 0x00, 0x08, 0x00, 0x00, 0x00, 0x01, 0x00, 0x12, 0x01, 0x03, 0x00, 0x01, 0x00, 0x00, 0x00, value, 0x00, 0x00, 0x00]
    expect(exifOrientation(jpeg(...app1(little(6))))).toBe(6)
    expect(exifOrientation(jpeg(...app1(little(9))))).toBe(1)
    // An IFD without the orientation tag.
    expect(exifOrientation(jpeg(...app1([0x4D, 0x4D, 0x00, 0x2A, 0x00, 0x00, 0x00, 0x08, 0x00, 0x00])))).toBe(1)
    // The image data begins before any EXIF.
    expect(exifOrientation(jpeg(0xFF, 0xDA, 0x00, 0x02, 0xFF, 0xE1, 0x00, 0x02))).toBe(1)
    expect(() => exifOrientation(jpeg(0x12, 0x34, 0x00, 0x02))).toThrow(RangeError)
    expect(() => exifOrientation(jpeg(...app1([0x41, 0x41, 0x00, 0x2A, 0x00, 0x00, 0x00, 0x08])))).toThrow(RangeError)
  })

  it('resets the orientation in a copy, and gives null when there is nothing to reset', () => {
    const rotated = fixture('orientation-6.jpg')
    const upright = withoutOrientation(rotated)
    expect([exifOrientation(upright), exifOrientation(rotated), upright.byteLength]).toEqual([1, 6, rotated.byteLength])
    expect(withoutOrientation(fixture('orientation-1.jpg'))).toBeNull()
    expect(withoutOrientation(fixture('landscape.jpg'))).toBeNull()
    expect(withoutOrientation(fixture('large.png'))).toBeNull()
  })
})
