// The events of File Uplift: the names of bootstrap-fileinput 4.4.7, dispatched on the
// <input type="file"> as `<name>.file-uplift`, bubbling, with the payload as properties of
// the event instead of the positional arguments of the original (decision of 2026-12-17).
// The tasks that raise each event are in the component contract; GH-1 only defines the
// names and the dispatch.
import EventHandler from './dom/event-handler.js'

export const EVENTS = Object.freeze([
  // Selection (GH-2).
  'filebrowse', 'fileselect', 'fileselectnone', 'filebatchselected',
  // Clear, reset and removal (GH-2, GH-4, GH-6).
  'fileclear', 'filecleared', 'filereset', 'filepreremove', 'fileremoved', 'filesuccessremove',
  // Reading and images (GH-6, GH-8).
  'fileloaded', 'fileimageloaded', 'fileimagesloaded', 'fileimageloaderror', 'fileimageresized',
  'fileimagesresized', 'fileimageresizeerror', 'fileimageresizeexception', 'fileimageoriented',
  // Upload (GH-3).
  'filepreajax', 'filepreupload', 'fileuploaded', 'filebatchpreupload', 'filebatchuploadsuccess',
  'filebatchuploadcomplete',
  // Progress, resumable uploads and their chunks, of 5.x (GH-12).
  'fileajaxprogress', 'fileuploadpaused', 'fileuploadresumed', 'fileuploadcancelled', 'filemaxretries',
  'filetestbeforesend', 'filetestsuccess', 'filetesterror', 'filetestajaxerror', 'filetestcomplete',
  'filechunkbeforesend', 'filechunksuccess', 'filechunkerror', 'filechunkajaxerror', 'filechunkcomplete',
  // Errors (GH-2, GH-3).
  'fileerror', 'fileuploaderror', 'filebatchuploaderror', 'filefoldererror', 'filecustomerror',
  // Delete of the initial files (GH-7).
  'filebeforedelete', 'filepredelete', 'filedeleted', 'filedeleteerror',
  // States, sorting and zoom (GH-4, GH-6). The original raised `filezoom` + the event of the
  // Bootstrap modal; here the same names follow the native <dialog> (GH-6).
  'filelock', 'fileunlock', 'filedisabled', 'fileenabled', 'filesorted',
  'filezoomshow', 'filezoomshown', 'filezoomhide', 'filezoomhidden', 'filezoomprev', 'filezoomnext'
])

// The "before" events: the original stops the action when a handler returns false or sets
// an abort object; here the handler calls preventDefault() and may set `event.message`.
export const BEFORE_EVENTS = Object.freeze([
  'fileclear', 'filereset', 'filepreremove', 'filesuccessremove', 'filepreajax', 'filepreupload',
  'filebatchpreupload', 'filebeforedelete', 'filepredelete'
])

const known = new Set(EVENTS)
const before = new Set(BEFORE_EVENTS)

const assertKnown = name => {
  if (!known.has(name)) {
    throw new RangeError(`Unknown File Uplift event "${name}".`)
  }
}

/**
 * Dispatches a File Uplift event on target with the payload as properties of the event,
 * and returns the event.
 */
export const triggerEvent = (target, eventKey, name, payload = {}) => {
  assertKnown(name)
  return EventHandler.trigger(target, `${name}${eventKey}`, payload)
}

/**
 * Dispatches a "before" event. A handler cancels the action with preventDefault() and can
 * explain why with `event.message`, a text shown by the component (in the original, the
 * `message` of the abort object). Returns `{ allowed, message, event }`; `message` is null
 * unless a handler of a canceled event set a non-empty string.
 */
export const triggerBefore = (target, eventKey, name, payload = {}) => {
  if (!before.has(name)) {
    throw new RangeError(`"${name}" is not a cancelable File Uplift event.`)
  }
  const event = triggerEvent(target, eventKey, name, { ...payload, message: null })
  const allowed = !event.defaultPrevented
  const message = !allowed && typeof event.message === 'string' && event.message.trim() ? event.message : null
  return { allowed, message, event }
}
