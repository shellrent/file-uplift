// The upload requests (GH-3) without the field: headers, body, the request with a fake
// XMLHttpRequest and the meaning of the answers.
import { afterEach, describe, expect, it } from 'vitest'
import { dictionaries } from '../../js/src/util/labels.js'
import { appendData, DEFAULT_HEADERS, extraDataFor, headersFor, interpret, send, uploadUrlFor } from '../../js/src/upload/request.js'
import FakeXHR from './support/fake-xhr.js'

const labels = dictionaries.en
const options = { labels, operation: 'file upload' }
const answer = (status, body, extra = {}) => ({ status, text: typeof body === 'string' ? body : JSON.stringify(body), ...extra })

afterEach(() => FakeXHR.reset())

describe('headers, extra data and URL', () => {
  it('sends X-Requested-With by default; an option adds, replaces or removes headers', () => {
    expect(headersFor({}, {})).toEqual(DEFAULT_HEADERS)
    expect(headersFor({ 'X-Token': 7, 'X-Empty': '' }, {})).toEqual({ 'X-Requested-With': 'XMLHttpRequest', 'X-Token': '7', 'X-Empty': '' })
    expect(headersFor({ 'X-Requested-With': null, 'X-Off': false, 'X-None': undefined }, {})).toEqual({})
    expect(headersFor(context => ({ 'X-Index': context.index }), { index: 2 })).toEqual({ 'X-Requested-With': 'XMLHttpRequest', 'X-Index': '2' })
    expect(headersFor(() => null, {})).toEqual(DEFAULT_HEADERS)
  })

  it('reads the extra data from an object or a function', () => {
    expect(extraDataFor({ a: 1 })).toEqual({ a: 1 })
    expect(extraDataFor((id, index) => ({ index }), null, 3)).toEqual({ index: 3 })
    expect(extraDataFor(() => 'nope')).toEqual({})
    expect(extraDataFor(null)).toEqual({})
  })

  it('appends the extra data as fields', () => {
    const blob = new Blob(['x'])
    const data = appendData(new FormData(), { text: 'a', number: 2, flag: false, list: ['x', 'y'], object: { a: 1 }, blob, empty: null, missing: undefined })
    expect([...data].map(([key, value]) => [key, typeof value === 'string' ? value : 'blob'])).toEqual([
      ['text', 'a'], ['number', '2'], ['flag', 'false'], ['list', 'x'], ['list', 'y'], ['object', '{"a":1}'], ['blob', 'blob']
    ])
  })

  it('encodes the URL with encodeUrl', () => {
    expect(uploadUrlFor('/upload/a b?x=è', true)).toBe('/upload/a%20b?x=%C3%A8')
    expect(uploadUrlFor('/upload/a b', false)).toBe('/upload/a b')
  })
})

describe('interpret', () => {
  it('reads {} and any object without error as a success, an empty body as {}', () => {
    expect(interpret(answer(200, {}), options)).toEqual({ success: true, aborted: false, refused: false, response: {}, message: null, status: 200 })
    expect(interpret(answer(201, { initialPreview: [] }), options).response).toEqual({ initialPreview: [] })
    expect(interpret(answer(204, ''), options)).toMatchObject({ success: true, response: {} })
    expect(interpret(answer(200, { error: '  ' }), options).success).toBe(true)
  })

  it('reads { error } as a refused file, with any status', () => {
    expect(interpret(answer(200, { error: 'Too big' }), options)).toMatchObject({ success: false, refused: true, message: 'Too big' })
    expect(interpret(answer(422, { error: 'Invalid' }), options)).toMatchObject({ success: false, refused: true, message: 'Invalid' })
  })

  it('reads an HTTP error with the message of the application, or the text, as details', () => {
    const base = 'Something went wrong with the file upload operation. Please try again later!'
    expect(interpret(answer(500, { message: 'Upload failed.' }), options)).toMatchObject({ success: false, refused: false, message: `${base}\nUpload failed.`, response: { message: 'Upload failed.' }, status: 500 })
    expect(interpret(answer(500, { message: 'Upload failed.' }), { ...options, showAjaxErrorDetails: false }).message).toBe(base)
    expect(interpret(answer(502, 'Bad gateway\n\n\nupstream'), options)).toMatchObject({ message: `${base}\nBad gateway\nupstream`, response: null })
    expect(interpret(answer(500, {}), options).message).toBe(`${base}\n{}`)
  })

  it('handles a body that is not JSON, the network and the abort without exceptions', () => {
    const base = 'Something went wrong with the file upload operation. Please try again later!'
    expect(interpret(answer(200, 'Not JSON'), options)).toMatchObject({ success: false, message: `${base}\nNot JSON`, response: null })
    expect(interpret({ status: 0, network: true }, options)).toMatchObject({ success: false, message: base })
    expect(interpret({ status: 0, aborted: true }, options)).toMatchObject({ success: false, aborted: true, message: 'The file upload was aborted' })
  })

  it('lets parseResponse decide, or keep the built-in meaning', () => {
    const parseResponse = ({ status, response }) => (status === 200 ? { error: response.ok ? null : 'Not ok', response: { wrapped: response } } : undefined)
    expect(interpret(answer(200, { ok: true }), { ...options, parseResponse })).toMatchObject({ success: true, response: { wrapped: { ok: true } } })
    expect(interpret(answer(200, { ok: false }), { ...options, parseResponse })).toMatchObject({ success: false, refused: true, message: 'Not ok' })
    expect(interpret(answer(500, { message: 'x' }), { ...options, parseResponse }).message).toContain('x')
    expect(interpret(answer(200, { ok: true }), { ...options, parseResponse: () => ({ error: '' }) }).response).toEqual({ ok: true })
  })
})

describe('send', () => {
  it('opens, sets headers and credentials, calls beforeSend and sends the body', async () => {
    const calls = []
    const body = new FormData()
    const { xhr, done } = send({
      url: '/upload', method: 'PUT', headers: { 'X-A': '1' }, withCredentials: true, body, XHR: FakeXHR, context: { index: 0 },
      beforeSend: (request, context) => calls.push([request.sent, context.index])
    })
    expect([xhr.method, xhr.url, xhr.headers, xhr.withCredentials, xhr.body]).toEqual(['PUT', '/upload', { 'X-A': '1' }, true, body])
    expect(calls).toEqual([[false, 0]])
    xhr.respond(200, { ok: 1 }, 'OK')
    expect(await done).toMatchObject({ status: 200, statusText: 'OK', text: '{"ok":1}', xhr })
  })

  it('reports the progress in percent, only when it is known', () => {
    const percents = []
    const { xhr } = send({ url: '/u', body: null, XHR: FakeXHR, onProgress: percent => percents.push(percent) })
    xhr.progress(1, 3)
    xhr.progress(3, 3)
    xhr.progress(1, 0)
    xhr.progress(5, 10, false)
    expect(percents).toEqual([33, 100])
  })

  it('resolves the network errors, the timeouts and the aborts', async () => {
    const network = send({ url: '/u', body: null, XHR: FakeXHR })
    network.xhr.fail()
    expect(await network.done).toMatchObject({ network: true, status: 0 })
    const timeout = send({ url: '/u', body: null, XHR: FakeXHR })
    timeout.xhr.events.dispatchEvent(new Event('timeout'))
    expect(await timeout.done).toMatchObject({ network: true })
    const aborted = send({ url: '/u', body: null, XHR: FakeXHR })
    aborted.abort()
    expect(await aborted.done).toMatchObject({ aborted: true })
  })
})
