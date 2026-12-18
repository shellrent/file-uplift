// Serves a page made of the given head and body from the same origin as the sources,
// so that tests can choose attributes of <html> and <body> and the load order.
export const PAGE = '/tests/browser/fixtures/page.html'

export const ESM = '<script type="module">import * as api from "/js/index.esm.js"; window.api = api</script>'

export const open = async (page, { head = '', body = '', html = '', bodyAttributes = '' } = {}, options) => {
  await page.route(`**${PAGE}`, route => route.fulfill({
    contentType: 'text/html',
    body: `<!doctype html><html lang="it" ${html}><head><meta charset="utf-8"><title>File Uplift</title>
      <link rel="icon" href="data:,">${head}</head><body ${bodyAttributes}>${body}</body></html>`
  }))
  await page.goto(PAGE, options)
}

// Records the page errors of a test, to check that there are none.
export const collectErrors = page => {
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  return errors
}
