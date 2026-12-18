import { readFileSync } from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { collectErrors, open } from './support/page.js'

// The usage examples of the README run in the browser against the sources (GH-10): the
// HTML block is initialized as the page load does, the JavaScript and jQuery blocks run
// as modules with the package imports pointing to the sources. Every element with
// data-file-uplift gets an instance and no error is reported.
const readme = readFileSync(path.resolve('README.md'), 'utf8')
const section = heading => {
  const start = readme.indexOf(`### ${heading}\n`)
  expect(start, `README section "${heading}"`).toBeGreaterThan(-1)
  const end = readme.indexOf('\n#', start + heading.length + 5)
  return readme.slice(start, end)
}
const code = (heading, language) => {
  const match = new RegExp('```' + language + '\\n([\\s\\S]*?)\\n```').exec(section(heading))
  expect(match, `${language} block in "${heading}"`).toBeTruthy()
  return match[1]
}
const toBrowser = source => source
  .replace(/^import '@shellrent\/file-uplift\/css.*'$/gm, '')
  .replace(/^import \$ from 'jquery'$/m, 'const $ = window.jQuery')
  .replaceAll("'@shellrent/file-uplift/jquery'", "'/js/jquery.js'")
  .replaceAll("'@shellrent/file-uplift'", "'/js/index.esm.js'")

// The elements the JavaScript examples look for, as an application page would have them.
const FIXTURE = `
  <input id="documents" type="file" name="documents[]" multiple>
  <div id="loaded-later"><input type="file" data-file-uplift></div>`

const run = async (page, { body, script = '', jquery = false }) => {
  const errors = collectErrors(page)
  page.on('console', message => message.type() === 'error' && errors.push(message.text()))
  await page.route('**/upload', route => route.fulfill({ json: { stored: true } }))
  await open(page, {
    head: `<link rel="stylesheet" href="/dist/css/file-uplift.css">${jquery ? '<script src="/node_modules/jquery/dist/jquery.js"></script>' : ''}`,
    body: `<main id="app">${body}</main><script type="module">${toBrowser(script)}\nwindow.exampleDone = true</script>`
  })
  await page.waitForFunction(() => window.exampleDone)
  const uninitialized = await page.evaluate(async () => {
    const { FileUplift } = await import('/js/index.esm.js')
    return [...document.querySelectorAll('#app [data-file-uplift]')].filter(element => !FileUplift.getInstance(element)).map(element => element.outerHTML.slice(0, 80))
  })
  expect(uninitialized).toEqual([])
  return errors
}
const file = name => ({ name, mimeType: 'text/plain', buffer: Buffer.from(name) })

test('the HTML examples of the README initialize their fields', async ({ page }) => {
  const errors = await run(page, { body: code('From HTML', 'html'), script: "import '/js/index.esm.js'" })
  await expect(page.locator('#app .file-uplift')).toHaveCount(6)
  await expect(page.locator('#app .file-uplift-frame-initial')).toHaveCount(1)
  expect(errors).toEqual([])
})

test('the JavaScript example of the README runs, and its handlers work', async ({ page }) => {
  // Without the last line, which disposes the instance, and the upload of an empty field.
  const source = code('From JavaScript', 'js')
  const errors = await run(page, { body: FIXTURE, script: source })
  expect(await page.evaluate(async () => (await import('/js/index.esm.js')).FileUplift.getInstance('#documents'))).toBeNull()
  expect(errors).toEqual([])
  const logs = []
  page.on('console', message => logs.push(message.text()))
  await run(page, { body: FIXTURE, script: source.replace(/^FileUplift\.getInstance.*$/m, '') })
  await page.setInputFiles('#documents', [file('draft.txt')])
  await page.evaluate(async () => (await import('/js/index.esm.js')).FileUplift.getInstance('#documents').upload())
  await expect(page.locator('.file-uplift-error').first()).toContainText('Drafts cannot be uploaded.')
  await page.evaluate(async () => (await import('/js/index.esm.js')).FileUplift.getInstance('#documents').clear())
  await page.setInputFiles('#documents', [file('a.txt')])
  await page.evaluate(async () => (await import('/js/index.esm.js')).FileUplift.getInstance('#documents').upload())
  await expect.poll(() => logs.some(text => text.startsWith('a.txt'))).toBe(true)
})

test('the jQuery example of the README runs', async ({ page }) => {
  const errors = await run(page, { body: FIXTURE, script: code('With jQuery', 'js'), jquery: true })
  expect(await page.evaluate(() => [window.jQuery('#documents').fileUplift('getFilesCount'), typeof window.jQuery.fn.fileUplift])).toEqual([0, 'function'])
  expect(errors).toEqual([])
})
