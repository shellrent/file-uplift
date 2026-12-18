// A fake XMLHttpRequest for the unit tests of the uploads (GH-3): it records the request and
// lets the test answer, fail, abort or report the progress of the upload.
export default class FakeXHR {
  static instances = []

  constructor() {
    this.headers = {}
    this.upload = new EventTarget()
    this.events = new EventTarget()
    this.status = 0
    this.statusText = ''
    this.responseText = ''
    this.withCredentials = false
    this.sent = false
    FakeXHR.instances.push(this)
  }

  static reset() {
    FakeXHR.instances = []
  }

  static last() {
    return FakeXHR.instances.at(-1)
  }

  open(method, url) {
    this.method = method
    this.url = url
  }

  setRequestHeader(name, value) {
    this.headers[name] = value
  }

  addEventListener(type, listener) {
    this.events.addEventListener(type, listener)
  }

  send(body) {
    this.body = body
    this.sent = true
  }

  abort() {
    this.events.dispatchEvent(new Event('abort'))
  }

  respond(status, body = {}, statusText = '') {
    this.status = status
    this.statusText = statusText
    this.responseText = typeof body === 'string' ? body : JSON.stringify(body)
    this.events.dispatchEvent(new Event('load'))
  }

  fail() {
    this.events.dispatchEvent(new Event('error'))
  }

  progress(loaded, total, lengthComputable = true) {
    this.upload.dispatchEvent(Object.assign(new Event('progress'), { loaded, total, lengthComputable }))
  }
}
