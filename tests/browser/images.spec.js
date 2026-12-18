import path from 'node:path'
import { expect, test } from '@playwright/test'
import { collectErrors, ESM, open } from './support/page.js'

// Resizing and orientation (GH-8) in the three engines, with the test images of
// tests/fixtures/images: size and type of the resized files, orientation of the preview and
// of the uploaded file, errors and files that are not resized.
const STYLES = '<script type="module">import "/scss/file-uplift.scss"</script>'
const FIXTURES = path.resolve('tests/fixtures/images')
const fixture = name => path.join(FIXTURES, name)

let errors
test.beforeEach(({ page }) => {
  errors = collectErrors(page)
})
test.afterEach(() => {
  expect(errors).toEqual([])
})

const field = async (page, config = {}) => {
  await open(page, {
    head: ESM + STYLES,
    body: `<main style="max-width: 48rem; padding: 1rem"><label for="field">Images</label>
      <input id="field" type="file" name="images[]" multiple></main>`
  })
  await page.waitForFunction(() => window.api)
  await page.evaluate(config => {
    const { FileUplift } = window.api
    const input = document.getElementById('field')
    window.events = []
    for (const name of FileUplift.EVENTS) {
      input.addEventListener(FileUplift.eventName(name), event => window.events.push({ name, orientation: event.orientation, message: event.message, response: event.response }))
    }
    window.instance = new FileUplift(input, { locale: 'en-US', uploadUrl: '/examples/api/upload-echo', ...config })
  }, config)
}

// The files waiting, decoded by the browser: size, type and the color of the pixel at a
// relative position. A resized file has no EXIF: its pixels are drawn as stored.
const stack = (page, x = 0.95, y = 0.05) => page.evaluate(async ([x, y]) => Promise.all(window.instance.getFileStack().map(async file => {
  const bitmap = await createImageBitmap(file)
  const canvas = Object.assign(document.createElement('canvas'), { width: bitmap.width, height: bitmap.height })
  const context = canvas.getContext('2d')
  context.drawImage(bitmap, 0, 0)
  const [r, g, b] = context.getImageData(Math.floor(bitmap.width * x), Math.floor(bitmap.height * y), 1, 1).data
  const color = g > 120 && r < 100 ? 'green' : r > 120 ? 'red' : b > 120 ? 'blue' : 'other'
  return { name: file.name, type: file.type, width: bitmap.width, height: bitmap.height, size: file.size, color }
})), [x, y])

const events = (page, name) => page.evaluate(() => window.events.splice(0)).then(list => list.filter(event => event.name === name))

test('a large image is resized within the limits, keeps its name and type, and is uploaded resized', async ({ page }) => {
  await field(page, { resizeImage: true, maxImageWidth: 300 })
  await page.setInputFiles('#field', [fixture('large.png'), fixture('small.jpg')])
  await expect(page.locator('.file-uplift-frame')).toHaveCount(2)
  const [large, small] = await stack(page, 0.05, 0.05)
  expect(large).toMatchObject({ name: 'large.png', type: 'image/png', width: 300, height: 200, color: 'green' })
  // An image within the limits is kept as it is.
  expect(small).toMatchObject({ name: 'small.jpg', width: 40, height: 30 })
  expect((await events(page, 'fileimageresized')).length).toBe(2)
  // The preview shows the resized image.
  expect(await page.locator('.file-uplift-frame').first().locator('img').evaluate(image => image.decode().then(() => image.naturalWidth))).toBe(300)
  await page.getByRole('button', { name: 'Upload', exact: true }).click()
  await page.waitForFunction(() => window.events.filter(event => event.name === 'fileuploaded').length === 2)
  const uploaded = (await events(page, 'fileuploaded')).map(event => event.response.files[0])
  expect(uploaded.find(file => file.name === 'large.png').size).toBe(large.size)
})

test('resizePreference fits the height first', async ({ page }) => {
  await field(page, { resizeImage: true, maxImageWidth: 600, maxImageHeight: 100, resizePreference: 'height' })
  await page.setInputFiles('#field', [fixture('large.png')])
  await expect(page.locator('.file-uplift-frame')).toHaveCount(1)
  expect((await stack(page))[0]).toMatchObject({ width: 150, height: 100 })
})

for (const orientation of [1, 3, 6, 8]) {
  test(`EXIF orientation ${orientation}: the preview and the resized upload are oriented the same way`, async ({ page }) => {
    await field(page, { resizeImage: true, maxImageWidth: 30 })
    await page.setInputFiles('#field', [fixture(`orientation-${orientation}.jpg`)])
    await expect(page.locator('.file-uplift-frame')).toHaveCount(1)
    const swapped = orientation >= 5
    const [resized] = await stack(page)
    // The resized file has no EXIF: its pixels are upright, 30 px wide.
    expect([resized.width, resized.height]).toEqual(swapped ? [30, 60] : [30, 15])
    // Where the green corner of the stored picture ends up once oriented.
    const corner = { 1: [0.05, 0.05], 3: [0.95, 0.9], 6: [0.9, 0.05], 8: [0.05, 0.95] }[orientation]
    expect((await stack(page, ...corner))[0].color).toBe('green')
    expect((await events(page, 'fileimageoriented')).map(event => event.orientation)).toEqual(orientation > 1 ? [orientation] : [])
  })
}

test('without resizing, the preview follows the EXIF orientation, or ignores it without autoOrientImage', async ({ page }) => {
  await field(page)
  await page.setInputFiles('#field', [fixture('orientation-6.jpg')])
  const ratio = () => page.locator('.file-uplift-frame img').evaluate(async image => {
    await image.decode()
    const box = image.getBoundingClientRect()
    return box.width < box.height ? 'portrait' : 'landscape'
  })
  await expect(page.locator('.file-uplift-frame')).toHaveCount(1)
  expect(await ratio()).toBe('portrait')
  // The file is uploaded as chosen, with its EXIF.
  expect((await stack(page))[0].size).toBe(1215)
  await field(page, { autoOrientImage: false })
  await page.setInputFiles('#field', [fixture('orientation-6.jpg')])
  await expect(page.locator('.file-uplift-frame')).toHaveCount(1)
  expect(await ratio()).toBe('landscape')
  expect(await events(page, 'fileimageoriented')).toEqual([])
})

test('without autoOrientImage the resized image keeps the stored pixels, as its preview', async ({ page }) => {
  await field(page, { resizeImage: true, maxImageWidth: 30, autoOrientImage: false })
  await page.setInputFiles('#field', [fixture('orientation-6.jpg')])
  await expect(page.locator('.file-uplift-frame')).toHaveCount(1)
  expect((await stack(page, 0.05, 0.05))[0]).toMatchObject({ width: 30, height: 15, color: 'green' })
})

test('an image that cannot be decoded is refused with msgImageResizeError', async ({ page }) => {
  await field(page, { resizeImage: true, maxImageWidth: 30 })
  await page.setInputFiles('#field', [{ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not an image at all') }])
  await expect(page.locator('.file-uplift-error-list li')).toHaveText('Could not get the image dimensions to resize.')
  expect((await events(page, 'fileimageresizeerror')).length).toBe(1)
  expect(await page.evaluate(() => window.instance.getFilesCount())).toBe(0)
})

test('the minimum dimensions are checked before the resize, the maximum ones are not', async ({ page }) => {
  await field(page, { resizeImage: true, maxImageWidth: 300, minImageWidth: 2000 })
  await page.setInputFiles('#field', [fixture('large.png'), fixture('small.jpg')])
  await expect(page.locator('.file-uplift-error-list li')).toHaveText('Width of image file "small.jpg" must be at least 2000 px.')
  expect((await stack(page))[0]).toMatchObject({ name: 'large.png', width: 300 })
})
