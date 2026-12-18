// Upload requests (GH-3), independent of the field: the body, the headers, the request with
// XMLHttpRequest (it reports the progress of the upload, fetch does not) and the meaning
// of the answer, with the conventions of bootstrap-fileinput 4.4.7 and of an application
// that answers `{ message }` with an HTTP error status. Never throws for an answer: every
// outcome is a result.
import { formatLabel } from '../util/labels.js'

/** The header that the ajax requests of the original sent, and applications rely on. */
export const DEFAULT_HEADERS = Object.freeze({ 'X-Requested-With': 'XMLHttpRequest' })

const isObject = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value)
const hasText = value => typeof value === 'string' && value.trim() !== ''

/**
 * The headers of a request: the default ones, then those of the `headers` option (an object,
 * or a function of the request that returns one). A null, undefined or false value removes
 * a header, the default one included.
 */
export const headersFor = (headers, context) => {
  const custom = typeof headers === 'function' ? headers(context) : headers
  const result = {}
  for (const [name, value] of Object.entries({ ...DEFAULT_HEADERS, ...(isObject(custom) ? custom : {}) })) {
    if (value !== null && value !== undefined && value !== false) result[name] = String(value)
  }
  return result
}

/** The extra data of `uploadExtraData`: an object, or a function that returns one. */
export const extraDataFor = (extraData, ...args) => {
  const data = typeof extraData === 'function' ? extraData(...args) : extraData
  return isObject(data) ? data : {}
}

/**
 * Appends the extra data to a FormData: strings, numbers and booleans as text, Blob and
 * File as they are, arrays as one field per item; null and undefined are left out.
 */
export const appendData = (formData, data) => {
  for (const [key, value] of Object.entries(data)) {
    for (const item of Array.isArray(value) ? value : [value]) {
      if (item === null || item === undefined) continue
      if (typeof Blob === 'function' && item instanceof Blob) formData.append(key, item)
      else formData.append(key, isObject(item) ? JSON.stringify(item) : String(item))
    }
  }
  return formData
}

/** The URL of the upload, encoded as `encodeUrl` (5.x) asks. */
export const uploadUrlFor = (url, encode) => (encode ? encodeURI(url) : url)

// The text of an answer as JSON: an empty body is `{}`, as an empty success.
const parseJson = text => {
  if (!hasText(text)) return { valid: true, value: {} }
  try {
    return { valid: true, value: JSON.parse(text) }
  } catch {
    return { valid: false, value: null }
  }
}

// The detail of a failed answer: the text of the server, without the blank lines.
const detailOf = text => String(text ?? '').trim().replace(/\n\s*\n/g, '\n')

/**
 * The meaning of an answer, as `{ success, aborted, refused, response, message, status }`:
 *
 * - an aborted request: `msgUploadAborted`;
 * - a 2xx answer with valid JSON: success, unless it is an object with `error`, the file
 *   refused with that message (any status);
 * - an HTTP error, a body that is not JSON or a network error: `msgAjaxError` for the
 *   `operation`, followed, with `showAjaxErrorDetails`, by the `message` of a JSON answer
 *   (as an application answers) or by the text of the server.
 *
 * `parseResponse` (an option) can decide instead: it receives the answer and returns
 * `{ error, response }`, where an empty error is a success, or nothing to keep this meaning.
 */
export const interpret = (answer, { labels, operation, showAjaxErrorDetails = true, parseResponse = null }) => {
  const { status = 0, statusText = '', text = '', aborted = false, xhr = null } = answer
  if (aborted) {
    return { success: false, aborted: true, refused: false, response: null, message: labels.msgUploadAborted, status }
  }
  const { valid, value } = parseJson(text)
  const response = valid ? value : null
  if (typeof parseResponse === 'function') {
    const custom = parseResponse({ status, statusText, text, response, xhr })
    if (isObject(custom)) {
      const message = hasText(custom.error) ? custom.error : null
      return { success: !message, aborted: false, refused: Boolean(message), response: custom.response ?? response, message, status }
    }
  }
  if (isObject(response) && hasText(response.error)) {
    return { success: false, aborted: false, refused: true, response, message: response.error, status }
  }
  if (status >= 200 && status < 300 && valid) {
    return { success: true, aborted: false, refused: false, response, message: null, status }
  }
  const base = formatLabel(labels.msgAjaxError, { operation })
  const detail = isObject(response) && hasText(response.message) ? response.message.trim() : (status ? detailOf(text) : '')
  const message = showAjaxErrorDetails && detail ? `${base}\n${detail}` : base
  return { success: false, aborted: false, refused: false, response, message, status }
}

/**
 * Sends a request and returns `{ xhr, abort, done }`; `done` resolves with the answer
 * (`{ status, statusText, text, xhr }`, `aborted: true` or `network: true`), never rejects.
 * `onProgress` receives the percent of the upload (0-100) and the fraction of it (0-1). `beforeSend(xhr, context)` runs
 * after the headers, before the body is sent.
 */
export const send = ({ url, method = 'POST', headers = {}, withCredentials = false, body, beforeSend = null, onProgress = null, context = {}, XHR = globalThis.XMLHttpRequest }) => {
  const xhr = new XHR()
  let settle
  const done = new Promise(resolve => {
    settle = resolve
  })
  const finish = result => {
    settle({ status: 0, statusText: '', text: '', xhr, ...result })
  }
  xhr.open(method, url, true)
  for (const [name, value] of Object.entries(headers)) xhr.setRequestHeader(name, value)
  xhr.withCredentials = Boolean(withCredentials)
  if (onProgress && xhr.upload) {
    xhr.upload.addEventListener('progress', event => {
      if (event.lengthComputable && event.total > 0) onProgress(Math.floor(event.loaded / event.total * 100), event.loaded / event.total)
    })
  }
  xhr.addEventListener('load', () => finish({ status: xhr.status, statusText: xhr.statusText, text: xhr.responseText }))
  xhr.addEventListener('error', () => finish({ network: true }))
  xhr.addEventListener('timeout', () => finish({ network: true }))
  xhr.addEventListener('abort', () => finish({ aborted: true }))
  if (typeof beforeSend === 'function') beforeSend(xhr, context)
  xhr.send(body)
  return { xhr, done, abort: () => xhr.abort() }
}
