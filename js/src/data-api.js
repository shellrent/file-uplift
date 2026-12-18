// Data API, on the model of Tick Tock Picker #24 and Super Select: init(root),
// initialization at DOMContentLoaded and the document listeners shared by every instance.
// Importing this module only records the component; the shared listeners are added with
// the first instance or the first init(), and the markup is initialized by init() or by
// startAutoInit().
import { guardDrop } from './field/drop.js'

const ATTRIBUTE = 'data-file-uplift'
const NO_AUTO_INIT_ATTRIBUTE = 'data-file-uplift-no-auto-init'

let component = null
let listening = false
// The listeners on document and window shared by every instance, as [target, event,
// handler], registered once and never at import. The guard of the drop zones (GH-2) acts
// only while a zone exists.
const sharedListeners = [
  [() => document, 'dragover', guardDrop],
  [() => document, 'drop', guardDrop]
]

/** Records the component created by the markup with `data-file-uplift`. */
export const registerComponent = Component => {
  component = Component
}

/** Adds the shared listeners once, with the first instance or the first init(). */
export const listenShared = () => {
  if (listening) {
    return
  }
  listening = true
  for (const [target, event, handler] of sharedListeners) {
    target().addEventListener(event, handler)
  }
}

// Elements, documents and fragments, also from another frame.
const isRoot = root => [Node.ELEMENT_NODE, Node.DOCUMENT_NODE, Node.DOCUMENT_FRAGMENT_NODE].includes(root?.nodeType) &&
  typeof root.querySelectorAll === 'function'

/**
 * Creates the missing instances for the elements with `data-file-uplift` inside root,
 * and for root itself when it has the attribute. Existing instances are kept, so calling
 * it again creates no duplicates. An element whose configuration is invalid does not stop
 * the others: the errors are thrown together at the end.
 */
export const init = (root = globalThis.document) => {
  if (typeof document === 'undefined') {
    throw new Error('File Uplift requires a browser DOM to initialize the markup.')
  }
  if (!isRoot(root)) {
    throw new TypeError('init() expects a document, an element or a document fragment.')
  }
  if (!component) {
    return
  }
  listenShared()
  const selector = `[${ATTRIBUTE}]`
  const elements = [...(root.nodeType === Node.ELEMENT_NODE && root.matches(selector) ? [root] : []), ...root.querySelectorAll(selector)]
  const errors = []
  for (const element of elements) {
    try {
      component.getOrCreateInstance(element)
    } catch (error) {
      errors.push(error)
    }
  }
  if (errors.length === 1) {
    throw errors[0]
  }
  if (errors.length > 1) {
    throw new AggregateError(errors, `File Uplift could not initialize ${errors.length} elements.`)
  }
}

const autoInitDisabled = () =>
  [document.documentElement, document.body].some(element => element?.hasAttribute(NO_AUTO_INIT_ATTRIBUTE))

/**
 * Initializes the document at DOMContentLoaded, or at once when the document has already
 * been parsed, unless `data-file-uplift-no-auto-init` is on <html> or <body>. Called by
 * the entry points after the component has been registered; nothing happens without a DOM.
 */
export const startAutoInit = () => {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return
  }
  const run = () => {
    if (!autoInitDisabled()) {
      init(document)
    }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run, { once: true })
  } else {
    run()
  }
}
