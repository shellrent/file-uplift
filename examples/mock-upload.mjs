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
// - /examples/api/upload-failure: 500 with `{ message }`, an application error;
// - /examples/api/upload-echo: 200 with what the server received: the fields, the files
//   (field, name, size) and the headers `x-requested-with` and `x-file-uplift-test` (GH-3);
// - /examples/api/upload-batch-error: 200 with `{ error, errorkeys: [1] }`, a batch whose
//   second file is refused (GH-3);
// - /examples/api/upload-invalid: 200 with a body that is not JSON (GH-3);
// - /examples/api/upload-network: the connection is closed without an answer (GH-3);
// - /examples/api/upload-slow: `{}`, after reading the body slowly, so that the browser
//   reports a partial progress of the upload (GH-3);
// - /examples/api/upload-preview: the preview of the stored files, as the original expects
//   it: `initialPreview` (a small image as data), `initialPreviewConfig` with caption, size,
//   key and the delete URL, `initialPreviewAsData` (GH-7);
// - /examples/api/delete: the file is deleted, `{}`; /examples/api/delete-error: `{ error }`
//   (GH-7). Their body is `key` and the extra data, form-encoded;
// - /examples/api/upload-chunk: a chunk of a resumable upload, as bootstrap-fileinput 5.5.4
//   sends it (GH-12). The sizes of the chunks stay in memory until the file is complete:
//   `{ chunkIndex, received }`, then `{ chunkIndex, received, complete: true, size }`.
//   `?fail=<index>` refuses the first attempt of a chunk, `?broken=<index>` every attempt with
//   a 500; `/examples/api/upload-chunk-test` answers `{ chunksUploaded: [indexes] }`.

const MAX_DELAY = 5000
// A blue image of 2 × 2 pixels, the preview of every file stored by the simulated server.
export const STORED_IMAGE = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAFAAAAAyCAIAAABET8urAAAAS0lEQVR42u3PAQ0AAAgDoKd0JjePPZSNAqRrXomwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsPANCwqPr9po7Tb2AAAAAElFTkSuQmCC'
// The slow route reads this many bytes every SLOW_INTERVAL milliseconds.
export const SLOW_CHUNK = 64 * 1024
export const SLOW_INTERVAL = 40
// The chunks received, by file: an application would write them to the disk.
const STORE = new Map()

const storeChunk = (store, query, form) => {
  const field = name => form.fields[name]?.[0]
  const [id, index, count, retry] = [field('fileId'), Number(field('chunkIndex')), Number(field('chunkCount')), Number(field('retryCount'))]
  const blob = form.files.find(file => file.field === 'fileBlob')
  if (!id || !blob || !Number.isInteger(index) || !(count > index)) return { status: 400, body: { message: 'Not a chunk.' } }
  if (query.get('broken') === String(index)) return { status: 500, body: { message: 'The disk of the server is full.' } }
  if (query.get('fail') === String(index) && retry === 0) return { status: 200, body: { error: 'The chunk was lost.' } }
  const chunks = store.get(id) ?? new Map()
  chunks.set(index, blob.size)
  store.set(id, chunks)
  const body = { chunkIndex: index, received: chunks.size }
  if (chunks.size < count) return { status: 200, body }
  store.delete(id)
  return { status: 200, body: { ...body, complete: true, size: [...chunks.values()].reduce((sum, size) => sum + size, 0) } }
}

/**
 * The answer of a route, without Node or the DOM: the development server sends it, and
 * the unit tests check it.
 * @param {{ method: string, pathname: string, query: URLSearchParams, headers: Record<string, string | undefined>, form?: { fields: Record<string, string[]>, files: { field: string, name: string, size: number }[] }, store?: Map<string, Map<number, number>> }} request
 * @returns {{ status: number, body: object | null, text?: string, close?: boolean, slow?: boolean, delay: number } | null} null when the path is not a mock route
 */
export function answer({ method, pathname, query, headers, form = { fields: {}, files: [] }, store = STORE }) {
  const routes = {
    '/examples/api/upload': () => ({ status: 200, body: {} }),
    '/examples/api/upload-error': () => ({ status: 200, body: { error: 'The server refused the file.' } }),
    '/examples/api/upload-failure': () => ({ status: 500, body: { message: 'Upload failed on the server.' } }),
    '/examples/api/upload-echo': () => ({
      status: 200,
      body: {
        fields: form.fields,
        files: form.files,
        headers: { 'x-requested-with': headers['x-requested-with'] ?? null, 'x-file-uplift-test': headers['x-file-uplift-test'] ?? null }
      }
    }),
    '/examples/api/upload-batch-error': () => ({ status: 200, body: { error: 'The second file was refused.', errorkeys: [1] } }),
    '/examples/api/upload-invalid': () => ({ status: 200, body: null, text: 'Not JSON' }),
    '/examples/api/upload-network': () => ({ status: 0, body: null, close: true }),
    '/examples/api/upload-slow': () => ({ status: 200, body: {}, slow: true }),
    '/examples/api/upload-preview': () => ({
      status: 200,
      body: {
        initialPreview: form.files.map(() => STORED_IMAGE),
        initialPreviewConfig: form.files.map((file, index) => ({
          caption: file.name, size: file.size, key: `stored-${index + 1}-${file.name}`, url: '/examples/api/delete', downloadUrl: STORED_IMAGE, filename: file.name
        })),
        initialPreviewAsData: true
      }
    }),
    '/examples/api/upload-chunk': () => storeChunk(store, query, form),
    '/examples/api/upload-chunk-test': () => ({ status: 200, body: { chunksUploaded: [...(store.get(form.fields.fileId?.[0])?.keys() ?? [])] } }),
    '/examples/api/delete': () => ({ status: 200, body: { deleted: form.fields.key?.[0] ?? null } }),
    '/examples/api/delete-error': () => ({ status: 200, body: { error: 'The file could not be deleted.' } })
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

/** Fields and files of a multipart or form-encoded body, read with the Request of Node. */
export const readForm = async (body, headers) => {
  const form = { fields: {}, files: [] }
  // The delete requests send `key` and the extra data form-encoded (GH-7).
  if (String(headers['content-type'] ?? '').startsWith('application/x-www-form-urlencoded')) {
    for (const [field, value] of new URLSearchParams(body.toString())) (form.fields[field] ??= []).push(value)
    return form
  }
  if (!String(headers['content-type'] ?? '').startsWith('multipart/form-data')) return form
  try {
    const data = await new Request('http://localhost/', { method: 'POST', headers: { 'content-type': headers['content-type'] }, body }).formData()
    for (const [field, value] of data) {
      if (typeof value === 'string') (form.fields[field] ??= []).push(value)
      else form.files.push({ field, name: value.name, size: value.size })
    }
  } catch {
    // A body that is not multipart has neither fields nor files.
  }
  return form
}

// The body of a request, read at once or a chunk at a time for the slow route.
const readBody = (request, slow) => new Promise((resolve, reject) => {
  const chunks = []
  request.on('error', reject)
  request.on('end', () => resolve(Buffer.concat(chunks)))
  request.on('data', chunk => {
    chunks.push(chunk)
    if (slow && chunk.length >= SLOW_CHUNK / 4) {
      request.pause()
      setTimeout(() => request.resume(), SLOW_INTERVAL)
    }
  })
})

/** Vite plugin that serves the routes above. */
export default function mockUpload() {
  return {
    name: 'file-uplift-mock-upload',
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const url = new URL(request.url, 'http://localhost')
        const base = { method: request.method, pathname: url.pathname, query: url.searchParams, headers: request.headers }
        // Asked twice, first without the body: nothing is stored then.
        const route = answer({ ...base, store: new Map() })
        if (!route) return next()
        // Read the whole body, as a real server does, before answering. A request aborted by
        // the browser (cancel, dispose) has nobody to answer.
        let body
        try {
          body = await readBody(request, route.slow)
        } catch {
          return
        }
        const result = answer({ ...base, form: await readForm(body, request.headers) })
        setTimeout(() => {
          if (result.close) {
            request.socket.destroy()
            return
          }
          response.statusCode = result.status
          response.setHeader('Content-Type', result.text === undefined ? 'application/json' : 'text/plain')
          response.end(result.text ?? JSON.stringify(result.body))
        }, result.delay)
      })
    }
  }
}
