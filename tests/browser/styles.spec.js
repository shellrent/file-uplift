import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { collectErrors, ESM, open } from './support/page.js'

// The theme (GH-5): CSS artifacts, variants, light and dark, sizes, coexistence with
// Bootstrap, tokens at runtime, narrow window, touch, reduced motion and forced colors.
const metadata = JSON.parse(readFileSync(path.resolve('package.json'), 'utf8'))
const FIELD = `<label for="field">Documents</label>
  <input id="field" type="file" multiple data-file-uplift data-file-uplift-locale="en-US"
    data-file-uplift-upload-url="/examples/api/upload" data-file-uplift-browse-on-zone-click>`

let errors
const page$ = async (page, { css = '/dist/css/file-uplift.css', head = '', body = FIELD, html = '' } = {}) => {
  errors = collectErrors(page)
  await open(page, { head: `${css ? `<link rel="stylesheet" href="${css}">` : ''}${head}${ESM}`, body: `<main id="app" style="padding: 1rem">${body}</main>`, html })
  await page.waitForFunction(() => window.api && document.querySelector('.file-uplift'))
}
test.afterEach(() => {
  expect(errors).toEqual([])
})

const host = (page, id = 'field') => page.locator(`.file-uplift:has(#${id})`)
const style = (locator, ...properties) => locator.evaluate((element, properties) => {
  const computed = getComputedStyle(element)
  return Object.fromEntries(properties.map(name => [name, computed.getPropertyValue(name)]))
}, properties)

for (const theme of ['', 'themes/bootstrap/']) {
  for (const rtl of [false, true]) {
    for (const minified of [false, true]) {
      const artifact = `${theme}file-uplift${rtl ? '.rtl' : ''}${minified ? '.min' : ''}.css`
      test(`${artifact} styles the field on its own`, async ({ page }) => {
        await page$(page, { css: `/dist/css/${artifact}` })
        const browse = host(page).locator('.file-uplift-browse')
        await expect(browse).toHaveCSS('background-color', theme ? 'rgb(13, 110, 253)' : 'rgb(88, 86, 214)')
        await expect(browse).toHaveCSS('color', 'rgb(255, 255, 255)')
        await expect(host(page).locator('.file-uplift-caption')).toHaveCSS('border-top-color', theme ? 'rgb(222, 226, 230)' : 'rgb(219, 223, 230)')
        await expect(host(page).locator('.file-uplift-drop-zone')).toHaveCSS('border-top-style', 'dashed')
        await expect(browse).toHaveCSS('box-sizing', 'border-box')
        await expect(host(page)).toHaveCSS('direction', rtl ? 'rtl' : 'ltr')
        // The native input covers the browse button, transparent.
        await expect(host(page).locator('.file-uplift-native')).toHaveCSS('opacity', '0')
        const classes = await host(page).evaluate(element => [element, ...element.querySelectorAll('[class]')].flatMap(node => [...node.classList]))
        expect(classes.every(name => name.startsWith('file-uplift'))).toBe(true)
        const css = readFileSync(path.resolve('dist/css', artifact), 'utf8')
        expect(css).toContain(`${metadata.name} v${metadata.version}`)
        expect(css).not.toMatch(/--(?:bs|cui)-/)
      })
    }
  }
}

test('light, dark and auto themes from data-file-uplift-theme', async ({ page }) => {
  await page$(page, { body: `<div data-file-uplift-theme="dark">${FIELD}</div>
    <div data-file-uplift-theme="auto"><label for="auto">Auto</label><input id="auto" type="file" data-file-uplift></div>` })
  await expect(host(page).locator('.file-uplift-caption')).toHaveCSS('background-color', 'rgb(33, 38, 49)')
  await expect(host(page, 'auto').locator('.file-uplift-caption')).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(host(page, 'auto').locator('.file-uplift-caption')).toHaveCSS('background-color', 'rgb(33, 38, 49)')
  await page.evaluate(() => document.querySelector('[data-file-uplift-theme="dark"]').setAttribute('data-file-uplift-theme', 'light'))
  await expect(host(page).locator('.file-uplift-caption')).toHaveCSS('background-color', 'rgb(255, 255, 255)')
})

test('sizes from fieldSize, from the size classes of Bootstrap and from an input group', async ({ page }) => {
  await page$(page, { body: `
    <input id="normal" type="file" data-file-uplift>
    <input id="small" type="file" class="form-control form-control-sm" data-file-uplift>
    <div class="input-group input-group-lg"><input id="large" type="file" data-file-uplift></div>
    <input id="option" type="file" data-file-uplift data-file-uplift-field-size="sm">` })
  const measure = id => style(host(page, id).locator('.file-uplift-caption'), 'font-size', 'padding-top', 'border-top-left-radius')
  expect(await measure('normal')).toEqual({ 'font-size': '16px', 'padding-top': '6px', 'border-top-left-radius': '6px' })
  expect(await measure('small')).toEqual({ 'font-size': '14px', 'padding-top': '4px', 'border-top-left-radius': '4px' })
  expect(await measure('large')).toEqual({ 'font-size': '20px', 'padding-top': '8px', 'border-top-left-radius': '8px' })
  expect(await measure('option')).toEqual(await measure('small'))
  const buttonHeight = id => host(page, id).locator('.file-uplift-browse').evaluate(node => node.getBoundingClientRect().height)
  expect(await buttonHeight('small')).toBeLessThan(await buttonHeight('normal'))
  expect(await buttonHeight('large')).toBeGreaterThan(await buttonHeight('normal'))
})

const BOOTSTRAP = {
  '4.6': path.resolve('.cache/originals/bootstrap@4.6.2/dist/css/bootstrap.css'),
  '5.3': path.resolve('node_modules/bootstrap/dist/css/bootstrap.css')
}

for (const [version, file] of Object.entries(BOOTSTRAP)) {
  test(`the CSS of Bootstrap ${version} in the page does not change the field, and the application can still style it`, async ({ page }) => {
    // Bootstrap 4 is the copy of `npm run originals` (not in CI); Bootstrap 5 a devDependency.
    test.skip(!existsSync(file), `Bootstrap ${version} is not downloaded: run npm run originals`)
    const measure = async () => {
      const part = selector => host(page).locator(selector)
      return {
        caption: await style(part('.file-uplift-caption'), 'padding-top', 'padding-left', 'border-top-width', 'border-top-color', 'background-color', 'border-top-left-radius', 'height'),
        browse: await style(part('.file-uplift-browse'), 'padding-top', 'padding-left', 'background-color', 'color', 'height', 'border-top-right-radius'),
        remove: await style(part('.file-uplift-remove'), 'padding-top', 'background-color', 'color', 'height', 'cursor'),
        zone: await style(part('.file-uplift-drop-zone'), 'border-top-style', 'border-top-color', 'padding-top'),
        error: await style(part('.file-uplift-error'), 'padding-top', 'background-color', 'color'),
        list: await style(part('.file-uplift-error-list'), 'padding-left', 'margin-top', 'margin-bottom'),
        progress: await style(part('.file-uplift-progress'), 'height', 'background-color', 'font-size')
      }
    }
    // Without transitions the colors are read at their final value.
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page$(page, { css: '/dist/css/themes/bootstrap/file-uplift.css', body: FIELD.replace('data-file-uplift ', 'data-file-uplift data-file-uplift-max-file-count="1" ') })
    await page.setInputFiles('#field', ['a', 'b'].map(name => ({ name: `${name}.txt`, mimeType: 'text/plain', buffer: Buffer.from(name) })))
    await page.evaluate(() => window.api.FileUplift.getInstance('#field')._showProgress(40))
    await expect(host(page).locator('.file-uplift-error')).toBeVisible()
    const alone = await measure()
    await page.addStyleTag({ path: file })
    // The theme of the component comes after Bootstrap, as in an application.
    await page.evaluate(() => document.head.append(document.querySelector('link[href$="file-uplift.css"]')))
    expect(await measure()).toEqual(alone)
    await page.addStyleTag({ content: '.file-uplift-caption { background-color: rgb(1, 2, 3); }' })
    await expect(host(page).locator('.file-uplift-caption')).toHaveCSS('background-color', 'rgb(1, 2, 3)')
  })
}

test('custom properties at runtime: semantic tokens on an ancestor, component tokens on the host and on a part', async ({ page }) => {
  await page$(page, {
    head: '<style>.brand-browse { --file-uplift-browse-bg: rgb(10, 120, 60); } .file-uplift:has(#field) { --file-uplift-caption-invalid-border-color: rgb(200, 0, 0); }</style>',
    body: `<div style="--file-uplift-primary: rgb(120, 10, 60)">${FIELD}</div>
      <input id="branded" type="file" data-file-uplift data-file-uplift-browse-class="brand-browse">`
  })
  await expect(host(page).locator('.file-uplift-browse')).toHaveCSS('background-color', 'rgb(120, 10, 60)')
  await expect(host(page, 'branded').locator('.file-uplift-browse')).toHaveCSS('background-color', 'rgb(10, 120, 60)')
})

test('at 320 px the field stays inside the window, without horizontal scroll of the page', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page$(page)
  await page.setInputFiles('#field', [{ name: 'a-rather-long-name-of-a-document-with-many-words.pdf', mimeType: 'application/pdf', buffer: Buffer.from('x') }])
  const box = await host(page).boundingBox()
  expect(box.x + box.width).toBeLessThanOrEqual(320)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})

test('touch screens: buttons, drop zone title and close button of at least 44 px', async ({ page, browserName }) => {
  await page$(page)
  // The rule is in the CSS for every engine; Chromium also applies it with a touch screen.
  expect(await page.evaluate(() => [...document.styleSheets].flatMap(sheet => [...sheet.cssRules])
    .filter(rule => rule.media?.mediaText === '(pointer: coarse)')
    .flatMap(rule => [...rule.cssRules].map(inner => inner.cssText))
    .some(text => text.includes('.file-uplift-button') && text.includes('min-height')))).toBe(true)
  test.skip(browserName !== 'chromium', 'Only Chromium emulates a coarse pointer')
  const session = await page.context().newCDPSession(page)
  await session.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 })
  await session.send('Emulation.setEmitTouchEventsForMouse', { enabled: true, configuration: 'mobile' })
  test.skip(!await page.evaluate(() => matchMedia('(pointer: coarse)').matches), 'The pointer is not emulated as coarse')
  await page.evaluate(() => {
    const instance = window.api.FileUplift.getInstance('#field')
    instance.addToStack(new File(['x'], 'x.txt'))
    instance._showErrors([{ message: 'An error', silent: true }])
  })
  for (const selector of ['.file-uplift-browse', '.file-uplift-remove', '.file-uplift-upload', '.file-uplift-error-close']) {
    const box = await host(page).locator(selector).boundingBox()
    expect(box.height, selector).toBeGreaterThanOrEqual(44)
  }
  expect((await host(page).locator('.file-uplift-error-close').boundingBox()).width).toBeGreaterThanOrEqual(44)
})

test('reduced motion turns the transitions and the stripes of the progress off', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page$(page)
  await page.evaluate(() => window.api.FileUplift.getInstance('#field')._showProgress(30))
  await expect(host(page).locator('.file-uplift-browse')).toHaveCSS('transition-duration', '0s')
  await expect(host(page).locator('.file-uplift-progress-bar')).toHaveCSS('animation-name', 'none')
})

test('forced colors keep the focus, the icons, the highlighted drop zone and the progress visible', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' })
  test.skip(!await page.evaluate(() => matchMedia('(forced-colors: active)').matches), 'This engine does not emulate forced colors')
  await page$(page)
  await page.locator('#field').focus()
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Tab')
  expect(await style(host(page).locator('.file-uplift-browse'), 'outline-style')).toEqual({ 'outline-style': 'solid' })
  await page.evaluate(() => {
    document.querySelector('.file-uplift-drop-zone').classList.add('file-uplift-highlighted')
    window.api.FileUplift.getInstance('#field')._showProgress(50)
  })
  expect(await style(host(page).locator('.file-uplift-drop-zone'), 'border-top-style')).toEqual({ 'border-top-style': 'solid' })
  if (await page.evaluate(() => CSS.supports('forced-color-adjust', 'none'))) {
    expect(await style(host(page).locator('.file-uplift-browse .file-uplift-icon'), 'forced-color-adjust')).toEqual({ 'forced-color-adjust': 'none' })
    expect(await style(host(page).locator('.file-uplift-progress-bar'), 'forced-color-adjust')).toEqual({ 'forced-color-adjust': 'none' })
  }
})
