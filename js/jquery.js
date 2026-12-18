// Optional jQuery adapter (GH-9), on the model of Super Select. The core has no knowledge of
// jQuery: everything that concerns it (plugin, event mirroring, jQuery objects, opt-out)
// lives in this module, which is used only when it is imported or loaded.
import { FileUplift } from './index.esm.js'
import { setEventBridge } from './src/dom/event-handler.js'
import { dictionaries } from './src/util/labels.js'

const PLUGIN = 'fileUplift'
const OPT_OUT_ATTRIBUTE = 'data-file-uplift-no-jquery'
// Every public method. Those that read a value return the one of the first element, as
// `.val()` of jQuery; the others return the jQuery object.
const GETTERS = new Set(['getExif', 'getFileStack', 'getFilesCount', 'getFrames', 'getPreview'])
const METHODS = new Set([
  ...GETTERS, 'addToStack', 'cancel', 'clear', 'clearStack', 'destroy', 'disable', 'dispose', 'enable', 'lock', 'pause', 'readFiles',
  'refresh', 'reset', 'resume', 'unlock', 'updateStack', 'upload', 'zoom'
])
// They have nothing to do on an element without an instance.
const DISPOSERS = new Set(['destroy', 'dispose'])
const registrations = new WeakMap()
let bridgedjQuery = null

const optedOut = () => Boolean(document.body?.hasAttribute(OPT_OUT_ATTRIBUTE))
const isjQuery = value => Boolean(value?.fn?.jquery) && typeof value.Event === 'function'
const isPlain = value => Boolean(value) && Object.getPrototypeOf(value) === Object.prototype

// bootstrap-fileinput had its texts among the options (`browseLabel`, `msgSizeTooLarge`…):
// the configurations written for it keep working, because the texts go in `labels`, over
// which an explicit `labels` wins. The core reads them only there (decision of GH-1). The
// titles of the buttons were in `fileActionSettings`, which is also an option.
const moveTexts = (config, current) => {
  const options = {}
  const texts = {}
  for (const [key, value] of Object.entries(config)) {
    if (key === 'fileActionSettings' && isPlain(value)) {
      const isTitle = ([name]) => Object.hasOwn(dictionaries.en.fileActionSettings, name)
      const entries = Object.entries(value)
      const titles = entries.filter(isTitle)
      if (titles.length) texts[key] = Object.fromEntries(titles)
      options[key] = Object.fromEntries(entries.filter(entry => !isTitle(entry)))
    } else if (Object.hasOwn(dictionaries.en, key)) {
      texts[key] = value
    } else {
      options[key] = value
    }
  }
  return Object.keys(texts).length ? { ...options, labels: { ...current, ...texts, ...options.labels } } : options
}

// jQuery objects in the options (`elErrorContainer: $('#errors')`) become the element they
// wrap, because the core accepts only elements and selectors.
const adapt = (config, labels = {}) => {
  if (!isPlain(config)) return config
  return moveTexts(Object.fromEntries(Object.entries(config).map(([key, value]) => [key, value?.jquery ? value[0] ?? null : value])), labels)
}

// Mirrors every library event as a jQuery event before the native dispatch, with the same
// semantics as Bootstrap: jQuery handlers can cancel the event or stop it. The payload is on
// the event, as for the native listeners, and is also the second argument of the handlers,
// `(event, payload)`: jQuery replaces `event.data` with the data of `.on()`, so the `data` of
// `filepredelete` is read from there.
const bridge = (element, name, detail = {}) => {
  if (!bridgedjQuery || optedOut()) return null
  const event = bridgedjQuery.Event(name, detail)
  try {
    bridgedjQuery(element).trigger(event, [{ ...detail }])
  } catch (error) {
    // A handler that throws does not stop the upload: the error is reported as the browser
    // does for the native listeners.
    queueMicrotask(() => { throw error })
  }
  // The reason of a canceled "before" event reaches the component and the native listeners.
  if (detail.message === null && typeof event.message === 'string') detail.message = event.message
  return {
    propagationStopped: event.isPropagationStopped(),
    immediatePropagationStopped: event.isImmediatePropagationStopped(),
    defaultPrevented: event.isDefaultPrevented(),
    preventDefault: () => event.preventDefault()
  }
}

/**
 * Registers `$.fn.fileUplift` on a jQuery instance. Called automatically for
 * window.jQuery; call it explicitly for an instance that is not global.
 */
export function registerJQuery($) {
  if (!isjQuery($)) {
    throw new TypeError('A jQuery instance is required.')
  }
  if (typeof document === 'undefined') {
    throw new Error('The jQuery adapter requires a browser DOM.')
  }
  if (optedOut()) return
  bridgedjQuery = $
  setEventBridge(bridge)
  const registered = registrations.get($)
  if (registered && $.fn[PLUGIN] === registered) return
  const previous = $.fn[PLUGIN]
  // `$(el).fileUplift(options)` creates the instances; on an element that already has one
  // the options are not applied, as the original: `refresh` changes the configuration.
  const plugin = function (config, ...args) {
    if (typeof config !== 'string') {
      return this.each(function () {
        FileUplift.getOrCreateInstance(this, adapt(config))
      })
    }
    if (!METHODS.has(config)) {
      throw new TypeError(`No method named "${config}"`)
    }
    if (GETTERS.has(config)) {
      return this.length ? FileUplift.getOrCreateInstance(this[0])[config](...args) : undefined
    }
    return this.each(function () {
      const instance = DISPOSERS.has(config) ? FileUplift.getInstance(this) : FileUplift.getOrCreateInstance(this)
      if (config === 'refresh') instance.refresh(adapt(args[0], instance._config.labels))
      else instance?.[config](...args)
    })
  }
  plugin.Constructor = FileUplift
  plugin.noConflict = () => {
    if ($.fn[PLUGIN] === plugin) {
      if (previous) $.fn[PLUGIN] = previous
      else delete $.fn[PLUGIN]
    }
    return plugin
  }
  $.fn[PLUGIN] = plugin
  registrations.set($, plugin)
}

// Loading the adapter in a page that already has jQuery registers the plugin; if jQuery
// is added later in the same page load, the registration happens at DOMContentLoaded.
const registerGlobal = () => {
  const $ = window.jQuery
  if (!isjQuery($)) return
  // A script in the <head> runs before the <body> that opts out is parsed.
  if (optedOut()) registrations.get($)?.noConflict()
  else registerJQuery($)
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  registerGlobal()
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', registerGlobal, { once: true })
  }
}
