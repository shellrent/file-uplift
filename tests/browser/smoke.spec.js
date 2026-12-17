import { expect, test } from '@playwright/test'

test('the development page loads the sources without browser errors', async ({ page }) => {
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/examples/')
  await expect(page.getByRole('heading', { name: 'File Uplift', level: 1 })).toBeVisible()
  await expect(page.locator('[data-version]')).toHaveText(/^v\d+\.\d+\.\d+/)
  for (const example of ['single', 'multiple', 'rules', 'errors']) {
    await expect(page.locator(`[data-example="${example}"]`)).toBeVisible()
  }
  expect(errors).toEqual([])
})

test('the mock upload route answers through the development server', async ({ request }) => {
  const response = await request.post('/examples/api/upload', {
    headers: { 'X-Requested-With': 'XMLHttpRequest' },
    multipart: { 'document[]': { name: 'note.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') } }
  })
  expect(response.status()).toBe(200)
  expect(await response.json()).toEqual({})
})
