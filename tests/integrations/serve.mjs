// Serves the production builds of check.mjs on port 4194, with the two routes of the examples:
// `/upload`, the upload route of the development server, and `/submit`, which answers a form
// with a page that lists what it received.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { resolve, extname, sep } from 'node:path'
import { buffer } from 'node:stream/consumers'
import { answer, readForm } from '../../examples/mock-upload.mjs'
import { root } from '../package/consumer.mjs'

const directory = resolve(root, '.cache/integrations')
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' }

const post = async (pathname, request, response) => {
  const form = await readForm(await buffer(request), request.headers)
  if (pathname === '/submit') {
    // A file field without files sends an empty one.
    const files = form.files.filter(file => file.name).map(file => ({ field: file.field, name: file.name, size: file.size }))
    response.writeHead(200, { 'Content-Type': 'text/html' })
    response.end(`<!doctype html><title>Received</title><link rel="icon" href="data:,"><pre id="received">${JSON.stringify(files).replace(/</g, '&lt;')}</pre>`)
    return
  }
  const { status, body } = answer({ method: 'POST', pathname: '/examples/api/upload-echo', query: new URLSearchParams(), headers: request.headers, form })
  response.writeHead(status, { 'Content-Type': 'application/json' })
  response.end(JSON.stringify(body))
}

createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname)
    if (request.method === 'POST' && ['/upload', '/submit'].includes(pathname)) return await post(pathname, request, response)
    const filename = resolve(directory, `.${pathname.endsWith('/') ? pathname + 'index.html' : pathname === '/next' ? '/next/index.html' : pathname}`)
    if (!filename.startsWith(directory + sep)) throw new Error('Invalid path')
    const content = await readFile(filename)
    response.writeHead(200, { 'Content-Type': types[extname(filename)] || 'application/octet-stream' })
    response.end(content)
  } catch {
    response.writeHead(404)
    response.end('Not found')
  }
}).listen(4194, '127.0.0.1')
