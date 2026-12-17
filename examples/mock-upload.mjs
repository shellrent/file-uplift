// Upload routes simulated by the development server (`npm run dev`, and the server of
// the Playwright tests), so that the examples and the comparison page work without a
// real backend. Every route accepts only POST and the header
// X-Requested-With: XMLHttpRequest (400 without it), as the application File Uplift was
// born for:
//
// - /examples/api/upload: the file is accepted, `{}` (the success answer of
//   bootstrap-fileinput); `?delay=<ms>` (at most 5000) slows it down to see the progress;
// - /examples/api/upload-error: 200 with `{ error }`, the error convention of
//   bootstrap-fileinput;
// - /examples/api/upload-failure: 500 with `{ message }`, an application error.

const MAX_DELAY = 5000

/**
 * The answer of a route, without Node or the DOM: the development server sends it, and
 * the unit tests check it.
 * @param {{ method: string, pathname: string, query: URLSearchParams, headers: Record<string, string | undefined> }} request
 * @returns {{ status: number, body: object, delay: number } | null} null when the path is not a mock route
 */
export function answer({ method, pathname, query, headers }) {
  const routes = {
    '/examples/api/upload': () => ({ status: 200, body: {} }),
    '/examples/api/upload-error': () => ({ status: 200, body: { error: 'The server refused the file.' } }),
    '/examples/api/upload-failure': () => ({ status: 500, body: { message: 'Upload failed on the server.' } })
  }
  const route = routes[pathname]
  if (!route) return null
  if (method !== 'POST') return { status: 405, body: { message: 'Method not allowed.' }, delay: 0 }
  if (headers['x-requested-with'] !== 'XMLHttpRequest') {
    return { status: 400, body: { message: 'Missing X-Requested-With header.' }, delay: 0 }
  }
  const delay = Math.min(Math.max(Number.parseInt(query.get('delay') ?? '0', 10) || 0, 0), MAX_DELAY)
  return { ...route(), delay }
}

/** Vite plugin that serves the routes above. */
export default function mockUpload() {
  return {
    name: 'file-uplift-mock-upload',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const url = new URL(request.url, 'http://localhost')
        const result = answer({ method: request.method, pathname: url.pathname, query: url.searchParams, headers: request.headers })
        if (!result) return next()
        // Read the whole body, as a real server does, before answering.
        request.on('data', () => {})
        request.on('end', () => setTimeout(() => {
          response.statusCode = result.status
          response.setHeader('Content-Type', 'application/json')
          response.end(JSON.stringify(result.body))
        }, result.delay))
      })
    }
  }
}
