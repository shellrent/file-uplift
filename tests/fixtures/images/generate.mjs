// Generates the test images of GH-8 in this folder: `node tests/fixtures/images/generate.mjs`.
// The pictures are drawn by Chromium (Playwright) on a canvas; the EXIF orientation is added
// here, with an APP1 segment after the JFIF one. The files are committed: run it again only
// to change them.
import { writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'

// A landscape of 120 × 60 px: red on the left, blue on the right, a green square of 20 px in
// the top-left corner, so that every orientation moves it somewhere else.
const draw = (width, height, type, quality) => `(() => {
  const canvas = Object.assign(document.createElement('canvas'), { width: ${width}, height: ${height} })
  const context = canvas.getContext('2d')
  context.fillStyle = 'rgb(220, 0, 0)'
  context.fillRect(0, 0, ${width} / 2, ${height})
  context.fillStyle = 'rgb(0, 0, 220)'
  context.fillRect(${width} / 2, 0, ${width} / 2, ${height})
  context.fillStyle = 'rgb(0, 200, 0)'
  context.fillRect(0, 0, Math.max(20, ${width} / 6), Math.max(20, ${width} / 6))
  return canvas.toDataURL('${type}', ${quality})
})()`

const bytesOf = dataUrl => Buffer.from(dataUrl.split(',')[1], 'base64')

// APP1 "Exif" with a big-endian TIFF header and one IFD entry: Orientation (0x0112) = value.
const exif = orientation => Buffer.from([
  0xFF, 0xE1, 0x00, 0x22,
  0x45, 0x78, 0x69, 0x66, 0x00, 0x00,
  0x4D, 0x4D, 0x00, 0x2A, 0x00, 0x00, 0x00, 0x08,
  0x00, 0x01,
  0x01, 0x12, 0x00, 0x03, 0x00, 0x00, 0x00, 0x01, 0x00, orientation, 0x00, 0x00,
  0x00, 0x00, 0x00, 0x00
])

// After SOI and the JFIF APP0 segment, when there is one.
const withExif = (jpeg, orientation) => {
  let offset = 2
  if (jpeg.readUInt16BE(2) === 0xFFE0) offset = 4 + jpeg.readUInt16BE(4)
  return Buffer.concat([jpeg.subarray(0, offset), exif(orientation), jpeg.subarray(offset)])
}

const browser = await chromium.launch()
const page = await browser.newPage()
const folder = new URL('./', import.meta.url)
const landscape = bytesOf(await page.evaluate(draw(120, 60, 'image/jpeg', 0.95)))
for (let orientation = 1; orientation <= 8; orientation++) {
  await writeFile(new URL(`orientation-${orientation}.jpg`, folder), withExif(landscape, orientation))
}
await writeFile(new URL('landscape.jpg', folder), landscape)
await writeFile(new URL('portrait.jpg', folder), bytesOf(await page.evaluate(draw(60, 120, 'image/jpeg', 0.95))))
await writeFile(new URL('small.jpg', folder), bytesOf(await page.evaluate(draw(40, 30, 'image/jpeg', 0.9))))
await writeFile(new URL('large.png', folder), bytesOf(await page.evaluate(draw(2400, 1600, 'image/png', 1))))
await browser.close()
