import { expect, test } from '@playwright/test'

// Every integration example, built for production against the installed archive (GH-10),
// uploads a file to a simulated route at the choice, holds another one for the form, empties
// both on reset and sends the form for real. Alpine and Next.js also unmount and mount the
// form again: the instances are disposed and the DOM is left as the framework rendered it.
const host = (page, id) => page.locator(`.file-uplift:has(#${id})`)
const file = name => ({ name, mimeType: 'text/plain', buffer: Buffer.from(`content of ${name}`) })

for (const [name, path] of [
  ['JavaScript (UMD)', '/umd/vanilla.html'],
  ['vendor.js (concatenated UMD with jQuery and Bootstrap)', '/umd/vendor.html'],
  ['Vite', '/vite/examples/vite/index.html'],
  ['jQuery', '/vite/examples/jquery.html'],
  ['Alpine', '/vite/examples/alpine.html'],
  ['Next.js', '/next']
]) {
  test(`${name}: upload, reset and submit of the form`, async ({ page }) => {
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    page.on('console', message => message.type() === 'error' && !/favicon/.test(message.location().url) && errors.push(message.text()))
    await page.goto(path)
    const formFiles = () => page.locator('#order').evaluate(form => [...new FormData(form)].filter(([, value]) => value.name).map(([field, value]) => [field, value.name]))

    const uploaded = page.waitForResponse('**/upload')
    await expect(host(page, 'photos')).toBeVisible()
    await page.setInputFiles('#photos', file('a.txt'))
    expect((await (await uploaded).json()).files).toEqual([{ field: 'photos[]', name: 'a.txt', size: 16 }])
    await expect(page.locator('#value')).toHaveText('Uploaded: a.txt')
    await expect(host(page, 'photos').locator('.file-uplift-frame')).toHaveAttribute('data-file-uplift-status', 'success')

    await page.setInputFiles('#document', file('b.txt'))
    await expect(host(page, 'document').locator('.file-uplift-caption')).toContainText('b.txt')
    expect(await formFiles()).toEqual([['document', 'b.txt']])
    await page.getByRole('button', { name: 'Reset', exact: true }).click()
    await expect(host(page, 'document').locator('.file-uplift-caption')).not.toContainText('b.txt')
    await expect(host(page, 'photos').locator('.file-uplift-frame')).toHaveCount(0)
    expect(await formFiles()).toEqual([])

    if (path.startsWith('/umd/vendor')) {
      expect(await page.evaluate(() => ({
        plugin: typeof window.jQuery.fn.fileUplift,
        bootstrap: typeof window.bootstrap?.Modal,
        module: window.module.id,
        same: window.jQuery.fn.fileUplift.Constructor === window.fileUpliftJQuery.FileUplift
      }))).toEqual({ plugin: 'function', bootstrap: 'function', module: 'legacy', same: true })
    }

    if (['Alpine', 'Next.js'].includes(name)) {
      await page.evaluate(() => {
        window.oldInput = document.querySelector('#photos')
      })
      await page.getByRole('button', { name: 'Show/hide form' }).click()
      await expect(page.locator('#order')).toHaveCount(0)
      expect(await page.evaluate(() => ({
        released: window.oldInput.closest('.file-uplift') === null,
        hosts: document.querySelectorAll('.file-uplift, dialog').length
      }))).toEqual({ released: true, hosts: 0 })
      await page.getByRole('button', { name: 'Show/hide form' }).click()
      await expect(host(page, 'photos')).toHaveCount(1)
    }

    await page.setInputFiles('#document', file('c.txt'))
    await expect(host(page, 'document').locator('.file-uplift-caption')).toContainText('c.txt')
    await page.getByRole('button', { name: 'Send', exact: true }).click()
    await expect(page.locator('#received')).toHaveText(JSON.stringify([{ field: 'document', name: 'c.txt', size: 16 }]))
    expect(errors).toEqual([])
  })
}
