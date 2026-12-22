import path from 'node:path'
import { expect, test } from '@playwright/test'

// The documentation site built from the repository (GH-10): every page opens without
// errors and its links resolve, the demos work with the uploads simulated in the browser,
// follow the light and dark mode of the site and leave nothing behind when the page is left.
const PAGES = ['/', '/demos', '/docs/component-contract', '/docs/interaction-contract', '/docs/lifecycle-contract',
  '/docs/style-contract', '/docs/distribution-contract', '/docs/migration', '/CHANGELOG']

const watchErrors = page => {
  const errors = []
  page.on('pageerror', error => errors.push(`${page.url()}: ${error.message}`))
  // Only the errors of the site: Firefox also reports the cookies refused to the badges of GitHub.
  page.on('console', message => message.type() === 'error' && !/^https?:\/\/(?!127\.0\.0\.1)/.test(message.location().url) && errors.push(message.text()))
  return errors
}
const host = (page, id) => page.locator(`.file-uplift:has(#${id})`)
const text = name => ({ name, mimeType: 'text/plain', buffer: Buffer.from(name) })

test('every page opens without errors and its links to the site resolve', async ({ page, request }) => {
  // Nine pages and every link of them: longer than the default timeout in Firefox.
  test.setTimeout(120_000)
  const errors = watchErrors(page)
  const links = new Set()
  for (const address of PAGES) {
    const response = await page.goto(address)
    expect(response.status(), address).toBe(200)
    // VitePress prefetches the pages linked from this one: leaving before they arrive
    // makes Firefox abort them and report it as an error of the page.
    await page.waitForLoadState('networkidle')
    await expect(page.locator('h1'), address).toHaveCount(1)
    for (const href of await page.locator('a[href^="/"]').evaluateAll(anchors => anchors.map(anchor => anchor.getAttribute('href')))) {
      links.add(href.split('#')[0])
    }
  }
  for (const link of links) {
    expect((await request.get(link)).status(), link).toBe(200)
  }
  // The Markdown links to tests, examples and internal documents point to GitHub.
  await page.goto('/docs/distribution-contract')
  const tests = await page.locator('a[href*="/tests/"]').evaluateAll(anchors => anchors.map(anchor => anchor.href))
  expect(tests.length).toBeGreaterThan(3)
  expect(tests.filter(href => !href.startsWith('https://github.com/shellrent/file-uplift/blob/main/tests/'))).toEqual([])
  expect(errors).toEqual([])
})

test('no page names the internal documents or the applications that use the component', async ({ request }) => {
  for (const address of PAGES) {
    expect(await (await request.get(address)).text(), address).not.toMatch(/Shellrent Manager|manager-migration|\bthe Manager\b/)
  }
})

test('the home page shows the cover instead of the README logo', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('img.site-cover')).toBeVisible()
  await expect(page.locator('.readme-logo')).toBeHidden()
})

test('the demos upload, refuse, delete, resize and send their files', async ({ page }) => {
  test.setTimeout(90_000)
  // The uploads are simulated in timed steps, slow in Firefox on a busy machine.
  const uploaded = { timeout: 20_000 }
  const errors = watchErrors(page)
  // The steps of the resize, reported when it does not end (seen once in Firefox, in the CI).
  await page.addInitScript(() => {
    window.steps = []
    const follow = (label, promise) => {
      window.steps.push(`${label}…`)
      promise.then(() => window.steps.push(`${label} done`), error => window.steps.push(`${label} failed: ${error}`))
      return promise
    }
    const decode = window.createImageBitmap
    window.createImageBitmap = (...args) => follow('decode', decode.apply(window, args))
    const encode = OffscreenCanvas.prototype.convertToBlob
    OffscreenCanvas.prototype.convertToBlob = function (...args) { return follow('encode', encode.apply(this, args)) }
    document.addEventListener('change', event => window.steps.push(`change ${event.target.id}`), true)
  })
  const requests = []
  page.on('request', request => request.method() === 'POST' && requests.push(request.url()))
  await page.goto('/demos')
  await expect(page.locator('.demos .file-uplift')).toHaveCount(9)
  const output = id => page.locator(`output[for="${id}"]`)

  await page.setInputFiles('#demo-auto', text('a.txt'))
  await expect(host(page, 'demo-auto').getByRole('progressbar')).toBeVisible()
  await expect(output('demo-auto')).toHaveText('Uploaded: a.txt', uploaded)

  await page.setInputFiles('#demo-multiple', [text('b.txt'), text('c.txt')])
  await expect(host(page, 'demo-multiple').locator('.file-uplift-frame')).toHaveCount(2)
  // The styles of the text of the site do not reach the fields: the frames are aligned.
  const tops = await host(page, 'demo-multiple').locator('.file-uplift-frame').evaluateAll(frames => frames.map(frame => Math.round(frame.getBoundingClientRect().top)))
  expect(tops[0]).toBe(tops[1])
  await host(page, 'demo-multiple').getByRole('button', { name: 'Upload', exact: true }).click()
  await expect(output('demo-multiple')).toHaveText('Upload finished, 0 files waiting', uploaded)

  await page.setInputFiles('#demo-chunks', { name: 'large.bin', mimeType: 'application/octet-stream', buffer: Buffer.alloc(700 * 1024) })
  await host(page, 'demo-chunks').getByRole('button', { name: 'Upload', exact: true }).click()
  await host(page, 'demo-chunks').getByRole('button', { name: 'Pause', exact: true }).click()
  await host(page, 'demo-chunks').getByRole('button', { name: 'Resume', exact: true }).click()
  await expect(output('demo-chunks')).toHaveText('Uploaded: large.bin, 3 chunks', uploaded)

  await page.setInputFiles('#demo-rules', text('d.txt'))
  await expect(host(page, 'demo-rules').locator('.file-uplift-error')).toContainText('Invalid extension for file "d.txt"')
  await page.setInputFiles('#demo-refused', text('e.txt'))
  await expect(host(page, 'demo-refused').locator('.file-uplift-error')).toContainText('The server refused the file.', uploaded)
  await page.setInputFiles('#demo-failed', text('f.txt'))
  await expect(host(page, 'demo-failed').locator('.file-uplift-error')).toContainText('Upload failed on the server.', uploaded)

  const remove = host(page, 'demo-stored').getByRole('button', { name: 'Remove file' }).last()
  page.once('dialog', dialog => dialog.dismiss())
  await remove.click()
  await expect(host(page, 'demo-stored').locator('.file-uplift-frame')).toHaveCount(2)
  page.once('dialog', dialog => dialog.accept())
  await remove.click()
  await expect(output('demo-stored')).toHaveText('Deleted: notes', uploaded)

  await page.setInputFiles('#demo-resize', path.resolve('tests/fixtures/images/large.png'))
  await expect.poll(() => page.evaluate(() => document.querySelector('output[for="demo-resize"]').value || window.steps.join(', ')), uploaded)
    .toContain('large.png: 400 × 267 px')

  await page.setInputFiles('#demo-form', text('g.txt'))
  await page.locator('#demo-order').getByRole('button', { name: 'Send' }).click()
  await expect(output('demo-form')).toHaveText('The form sends: g.txt')
  // No file leaves the browser.
  expect(requests).toEqual([])
  expect(errors).toEqual([])
})

test('the demos follow the dark mode and are disposed when the page is left', async ({ page }) => {
  const errors = watchErrors(page)
  await page.goto('/demos')
  await expect(page.locator('.demos .file-uplift')).toHaveCount(9)
  await expect(page.locator('html')).toHaveAttribute('data-file-uplift-theme', 'light')
  await page.locator('.VPNavBarAppearance .VPSwitchAppearance').click()
  await expect(page.locator('html')).toHaveAttribute('data-file-uplift-theme', 'dark')

  await page.setInputFiles('#demo-auto', text('a.txt'))
  await page.locator('.VPNavBar').getByRole('link', { name: 'Migration' }).click()
  await expect(page).toHaveURL(/\/docs\/migration$/)
  // VitePress changes the address before it replaces the page.
  await expect(page.locator('h1')).toContainText('Migration guide from bootstrap-fileinput')
  expect(await page.evaluate(() => ({
    left: document.querySelectorAll('.file-uplift, dialog').length,
    request: window.XMLHttpRequest.toString().includes('[native code]')
  }))).toEqual({ left: 0, request: true })
  expect(errors).toEqual([])
})
