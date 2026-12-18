// The demos of the site have no server: while the page is open, the requests to /demo-api/
// are answered in the browser by the same routes as the development server
// (`answer()` of examples/mock-upload.mjs), with a simulated progress of the upload. No
// file leaves the browser. Every other request goes to the real XMLHttpRequest.
import { answer } from '../examples/mock-upload.mjs'

const ROUTE = /^\/demo-api\/([\w-]+)$/
const STEPS = 10
const STEP_TIME = 80

// What the server would have received: the fields and the files of the body.
const formOf = body => {
  const form = { fields: {}, files: [] }
  for (const [field, value] of body ?? []) {
    if (typeof value === 'string') (form.fields[field] ??= []).push(value)
    else form.files.push({ field, name: value.name, size: value.size })
  }
  return form
}

export function installDemoApi() {
  const Original = window.XMLHttpRequest
  class DemoRequest extends Original {
    #request = null
    #result = null
    #timer = null

    open(method, address, ...rest) {
      const url = new URL(address, window.location.href)
      const [, route] = (url.origin === window.location.origin && ROUTE.exec(url.pathname)) || []
      this.#request = route ? { method, pathname: `/examples/api/${route}`, query: url.searchParams, headers: {} } : null
      if (!route) super.open(method, address, ...rest)
    }

    setRequestHeader(name, value) {
      if (this.#request) this.#request.headers[name.toLowerCase()] = String(value)
      else super.setRequestHeader(name, value)
    }

    send(body) {
      if (!this.#request) {
        super.send(body)
        return
      }
      const form = formOf(body)
      const total = Math.max(1, form.files.reduce((sum, file) => sum + file.size, 0))
      const steps = form.files.length ? STEPS : 1
      const step = count => {
        if (count <= steps) {
          this.upload.dispatchEvent(new ProgressEvent('progress', { lengthComputable: true, loaded: Math.round(total * count / steps), total }))
          this.#timer = setTimeout(step, STEP_TIME, count + 1)
          return
        }
        this.#result = answer({ ...this.#request, form }) ?? { status: 404, body: { message: 'Not found.' } }
        this.dispatchEvent(new ProgressEvent(this.#result.close ? 'error' : 'load'))
      }
      this.#timer = setTimeout(step, STEP_TIME, 1)
    }

    abort() {
      if (!this.#request) {
        super.abort()
        return
      }
      if (this.#result || !this.#timer) return
      clearTimeout(this.#timer)
      this.#timer = null
      this.dispatchEvent(new ProgressEvent('abort'))
    }

    get status() {
      return this.#request ? this.#result?.status ?? 0 : super.status
    }

    get responseText() {
      if (!this.#request) return super.responseText
      return this.#result ? this.#result.text ?? JSON.stringify(this.#result.body) : ''
    }
  }
  window.XMLHttpRequest = DemoRequest
  return () => {
    window.XMLHttpRequest = Original
  }
}
