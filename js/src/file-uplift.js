import BaseComponent from './base-component.js'
import { listenShared, registerComponent } from './data-api.js'
import { BEFORE_EVENTS, EVENTS, triggerBefore, triggerEvent } from './events.js'
import { hasFiles, readDrop, registerZone } from './field/drop.js'
import {
  classes, cleanHtml, createBrowse, createCancelButton, createCaption, createCaptionIcon, createDropZone, createDropZoneTitle,
  createErrorBox, createLiveRegion, createPauseButton, createPreview, createProgress, createRemoveButton, createStatsView, createUploadButton, element,
  fillErrorBox, fillPauseButton, fillProgress
} from './field/view.js'
import { Default, DefaultType } from './options.js'
import { appendData, extraDataFor, headersFor, interpret, send, uploadUrlFor } from './upload/request.js'
import { chunkFileId, invalidResumableOption, resumableOptions, uploadInChunks } from './upload/resumable.js'
import { createStats, formatDuration, formatSpeed } from './upload/stats.js'
import { createThumbnails } from './preview/frame.js'
import { contentsOf, deleteTargetOf, initialEntries, initialEntry, previewOf } from './preview/initial.js'
import PreviewList from './preview/list.js'
import Zoom from './preview/zoom.js'
import { formatSize, toKB } from './util/size.js'
import { decodeImage, measure, readOrientation, redraw } from './image/bitmap.js'
import { needsResize, orientable, resizeType, targetSize } from './util/image.js'
import HostState from './util/host.js'
import { getElement } from './util/index.js'
import { formatLabel, getLabels, validateLabels } from './util/labels.js'
import {
  acceptFor, fileId, fileTypeSettings, needsDimensions, slug, validateCount, validateDimensions, validateFile
} from './util/validation.js'

/**
 * Constants
 */

const NAME = 'file-uplift'
const CLASS_HIGHLIGHTED = 'file-uplift-highlighted'
const FIELD_SIZES = ['sm', 'lg']
// The errors are announced once the view has changed, so that screen readers read them.
const ANNOUNCE_DELAY = 100

const isFile = value => typeof File === 'function' && value instanceof File

// Whether the field already has an accessible name of its own.
const hasName = input => input.labels?.length > 0 || ['aria-label', 'aria-labelledby', 'title'].some(name => input.hasAttribute(name))

/**
 * Class definition
 */

class FileUplift extends BaseComponent {
  constructor(element, config) {
    super(element, config)
    if (!this._element) {
      return
    }
    // The listeners shared by every instance exist from the first one (GH-1).
    listenShared()
    // The files waiting for the upload, as `{ file, id, name }`, and the errors of the last
    // selection: the state of the instance, kept by a new view.
    this._stack = []
    // The files named by the caption: those of the last choice, also once uploaded, as
    // the original (GH-3).
    this._shown = []
    this._errors = []
    this._new = true
    this._selection = null
    // The upload in progress (GH-3): its requests, and the lock of the field.
    this._run = null
    this._requests = new Set()
    this._locked = false
    // A resumable upload stopped by pause(): the files keep the chunks already sent (GH-12).
    this._paused = false
    // The files uploaded since the last clear: they count for `required` at the submit (GH-4).
    this._uploaded = 0
    // The files with a frame in the preview, in its order (GH-6): those waiting, those
    // uploaded (`showUploadedThumbs`) and those refused with an upload route.
    // The files already on the server (GH-7): those of `initialPreview`, then those that the
    // upload answers return; hidden by a new choice with `overwriteInitial`.
    this._initial = initialEntries(this._config)
    this._initialHidden = false
    this._previewEntries = [...this._initial]
    this._deletes = new Set()
    // The EXIF data read from the chosen images (GH-8), by file.
    this._exif = new WeakMap()
    // The interface lives in a new host that takes the place of the <input> and contains it,
    // in the browse button (GH-2).
    this._element = document.createElement('div')
    this._renderView(this._config)
  }

  // Getters
  static get Default() {
    return Default
  }

  static get DefaultType() {
    return DefaultType
  }

  static get NAME() {
    return NAME
  }

  /** The names of the events, without the `.file-uplift` suffix. */
  static get EVENTS() {
    return EVENTS
  }

  /** The events that a handler can cancel with preventDefault(). */
  static get BEFORE_EVENTS() {
    return BEFORE_EVENTS
  }

  // Public

  /** Clears the selection and the errors, unless a handler cancels `fileclear`. */
  clear() {
    if (!this._element) {
      return
    }
    const { allowed, message } = this._triggerBefore('fileclear')
    if (!this._element) {
      return
    }
    if (!allowed) {
      if (message) this._showErrors([{ message, silent: true }])
      return
    }
    // The files on the server stay when they are not replaced by new ones, as the original.
    this._resetState({ keepInitial: !this._config.overwriteInitial })
    this._trigger('filecleared')
  }

  /**
   * Brings the field back to its initial state, unless a handler cancels `filereset`; the
   * reset of the form does the same (GH-4).
   */
  reset() {
    if (!this._element) {
      return
    }
    const { allowed, message } = this._triggerBefore('filereset')
    if (!this._element) {
      return
    }
    if (!allowed) {
      if (message) this._showErrors([{ message, silent: true }])
      // After the reset of the form the input holds the files waiting again.
      this._syncInput()
      return
    }
    // The files on the server come back (GH-7).
    this._resetState({ keepInitial: true })
  }

  /**
   * Rebuilds the field with the given options over the current ones (GH-4). An invalid
   * configuration throws and leaves the instance as it was; an upload in progress stops.
   * The files waiting are kept.
   */
  refresh(options = {}) {
    if (!this._element || this._rendering) {
      return false
    }
    const config = this._getUpdatedConfig(options && typeof options === 'object' ? options : {})
    this._stopRun()
    if (!this._element) {
      return false
    }
    this._renderView(config)
    this._syncInput()
    return true
  }

  /** Disables the field, with `filedisabled`. */
  disable() {
    this._setDisabled(true)
  }

  /** Enables the field, with `fileenabled`. */
  enable() {
    this._setDisabled(false)
  }

  /** Adds a file to the files waiting, without the checks of a selection, as the original. */
  addToStack(file) {
    if (!this._element || !isFile(file)) {
      return
    }
    this._stack.push(this._entry(file))
    this._stackChanged()
  }

  /** Replaces the file waiting at `index`, or removes it when `file` is null. */
  updateStack(index, file) {
    if (!this._element || !Number.isInteger(index) || index < 0 || index >= this._stack.length) {
      return
    }
    if (isFile(file)) this._stack[index] = this._entry(file)
    else this._stack.splice(index, 1)
    this._stackChanged()
  }

  /** Removes every file waiting. */
  clearStack() {
    if (!this._element) {
      return
    }
    this._stack = []
    this._stackChanged()
  }

  /** The same as dispose(), with the name of the original. */
  destroy() {
    this.dispose()
  }

  /** The frames of the preview, optionally those that match a selector (GH-6). */
  getFrames(selector = '') {
    if (!this._list) return []
    return this._list.records.map(record => record.frame).filter(frame => !selector || frame.matches(`.file-uplift-frame${selector}`))
  }

  /**
   * The initial preview, as the original: `{ content, config, tags }`. The files already on
   * the server come with GH-7.
   */
  getPreview() {
    return previewOf(this._initial ?? [])
  }

  /**
   * The EXIF data read from the image of a frame, as `{ orientation }`: the only tag that
   * File Uplift reads, without piexif (GH-8). Null for another file or one without EXIF.
   */
  getExif(frameId) {
    const file = this._list?.findFrame(frameId)?.entry.file
    return (file && this._exif.get(file)) ?? null
  }

  /** Chooses the given files, as a choice in the dialog (GH-6). */
  readFiles(files) {
    if (!this._element || this._locked) return
    this._select([...(files ?? [])], { dropped: false, folders: 0 })
  }

  /** Opens the zoom on the frame with the given id (GH-6). */
  zoom(frameId) {
    const record = this._list?.findFrame(frameId)
    if (record) this._zoom.show(record, record.zoom ?? null)
  }

  /**
   * Uploads the files waiting (GH-3), one request per file (`uploadAsync`) or one for all;
   * with no file and some `uploadExtraData`, the extra data alone. Only with an upload route,
   * on a field that is neither disabled nor locked.
   */
  upload() {
    if (!this._element || !this._isAjax() || this._locked || this._isDisabled()) {
      return
    }
    const labels = this._labels
    const count = this._stack.length
    this._forgetErrors()
    // `required` and `minFileCount` are checked here, as in the original (decision of GH-2).
    const rule = this._requirement(count + this._initialCounted())
    if (rule) {
      this._showErrors([rule])
      return
    }
    const extra = this._extraData(null, null, null)
    if (!count && !Object.keys(extra).length) {
      this._showErrors([{ message: labels.msgUploadEmpty }])
      return
    }
    this._startRun([...this._stack], extra)
  }

  // An upload of the given files: all those waiting (upload()), or one from its frame
  // (`thumb`, to `uploadUrlThumb` when it is set, as the original).
  _startRun(entries, extra, { thumb = false } = {}) {
    const config = this._config
    const labels = this._labels
    const count = entries.length
    const url = thumb && config.uploadUrlThumb ? config.uploadUrlThumb : null
    const resumable = this._isResumable() && count > 0
    const resumed = resumable && this._paused
    this._paused = false
    // `loaded` has the bytes sent of each file, `queue` the files that wait for a free request.
    const run = { entries, statuses: new Map(), loaded: new Map(), done: 0, failed: false, cancelled: false, silent: false, url, resumable, queue: [], active: 0, percent: 0 }
    const total = entries.reduce((sum, entry) => sum + entry.file.size, 0)
    run.total = total
    this._run = run
    this.lock()
    if (this._run !== run) return
    if (resumed) {
      for (const [key, entry] of entries.entries()) run.loaded.set(key, entry.resumable?.loaded ?? 0)
      run.percent = this._runPercent(run)
    }
    run.stats = createStats({ total, loaded: this._runLoaded(run), updateDelay: config.bitrateUpdateDelay })
    this._showProgress(run.percent, resumed ? labels.msgUploadResume : labels.msgUploadBegin, resumed ? 'paused' : resumable ? 'info' : 'active')
    if (resumed) {
      this._trigger('fileuploadresumed', { files: this.getFileStack(), percent: run.percent })
      if (this._run !== run) return
    }
    if (thumb && resumable) {
      this._uploadResumable(run, this._stack.indexOf(entries[0]))
      return
    }
    if (thumb) {
      // The upload button of a frame sends its file alone, as `_uploadSingle` of the original.
      this._uploadFile(run, entries[0], this._stack.indexOf(entries[0]))
      return
    }
    if ((config.uploadAsync || resumable) && count) {
      const { allowed, message } = this._triggerBefore('filebatchpreupload', { files: this.getFileStack(), extra })
      if (this._run !== run) return
      if (!allowed) {
        this._abortRun(run, message, { files: this.getFileStack(), extra })
        return
      }
      if (resumable) {
        this._uploadResumable(run)
        return
      }
      run.queue = [...entries.entries()]
      this._uploadNext(run)
      return
    }
    this._uploadBatch(run, extra)
  }

  // Starts the files of the queue, at most `maxAjaxThreads` requests at a time (5.x); 0 for
  // all of them at once, as 4.4.7.
  _uploadNext(run) {
    const limit = this._config.maxAjaxThreads > 0 ? this._config.maxAjaxThreads : Infinity
    while (this._run === run && run.queue.length && run.active < limit) {
      const [index, entry] = run.queue.shift()
      run.active++
      this._uploadFile(run, entry, index)
    }
  }

  /**
   * Aborts the uploads in progress, with `fileuploadcancelled`; each aborted file reports
   * `msgUploadAborted`, as the original. A resumable upload, also when it is paused, forgets
   * the chunks already sent.
   */
  cancel() {
    const run = this._run
    if (!this._element || (!run && !this._isPaused())) {
      return
    }
    for (const entry of run?.entries ?? this._stack) entry.resumable = null
    if (!run) {
      this._paused = false
      for (const entry of this._stack) {
        if (entry.status === 'paused') this._setEntryStatus(entry, 'new')
      }
      this._showProgress(100, this._labels.msgCancelled, 'error')
      this._sync()
      this._trigger('fileuploadcancelled', { files: this.getFileStack() })
      return
    }
    run.cancelled = true
    this._trigger('fileuploadcancelled', { files: this.getFileStack() })
    if (this._run !== run) return
    // The files still in the queue were never sent: they wait again.
    run.done += run.queue.splice(0).length
    for (const request of [...this._requests]) request.abort()
    if (!run.resumable && run.active === 0 && run.entries.length && run.done === run.entries.length) this._completeRun(run)
  }

  /** Pauses a resumable upload (5.x): the chunks already sent are kept for `resume()`. */
  pause() {
    const run = this._run
    if (!this._element || !run?.resumable || run.cancelled) {
      return
    }
    this._paused = true
    this._detachRun(run, 'paused')
    this._showProgress(run.percent, this._labels.msgPaused, 'paused')
    this.unlock()
    if (this._element) this._trigger('fileuploadpaused', { files: this.getFileStack(), percent: run.percent })
  }

  /** Resumes a paused upload (5.x), as `upload()` does: only the missing chunks are sent. */
  resume() {
    if (this._element && this._isPaused()) this.upload()
  }

  /** Locks the field during an upload: no new choice, no clear, the cancel button shown. */
  lock() {
    if (!this._element || this._locked) {
      return
    }
    this._locked = true
    this._wasDisabled = this._source.disabled
    this._source.disabled = true
    this._forgetErrors()
    this._sync()
    this._trigger('filelock', { files: this.getFileStack(), extra: this._extraData(null, null, null) })
  }

  /** Unlocks the field after an upload. */
  unlock() {
    if (!this._element || !this._locked) {
      return
    }
    this._locked = false
    this._source.disabled = this._wasDisabled
    this._sync()
    this._trigger('fileunlock', { files: this.getFileStack(), extra: this._extraData(null, null, null) })
  }

  /** The number of files waiting for the upload. */
  getFilesCount() {
    return this._element ? this._stack.length : 0
  }

  /** The files waiting for the upload, in the order of selection. */
  getFileStack() {
    return this._element ? this._stack.map(entry => entry.file) : []
  }

  dispose() {
    // A selection still reading images and the requests in progress stop here, without events.
    this._selection = null
    if (this._element) {
      this._stopRun({ quiet: true })
      // The deletes in progress (GH-7) stop too, without events.
      for (const request of [...this._requests]) request.abort()
    }
    super.dispose()
  }

  // Private
  _getConfig(config) {
    // Checked before reading the markup: nothing is read or changed on another element.
    const source = this._source
    if (source?.localName !== 'input' || source.type !== 'file') {
      throw new TypeError('File Uplift requires an <input type="file"> element.')
    }
    return super._getConfig(config)
  }

  _validateConfig(config) {
    if (config.fieldSize !== null && !FIELD_SIZES.includes(config.fieldSize)) {
      throw new RangeError(`Invalid fieldSize "${config.fieldSize}": "sm", "lg" or null is expected.`)
    }
    const invalid = config.enableResumableUpload ? invalidResumableOption(config.resumableUploadOptions) : null
    if (invalid) {
      throw new RangeError(`Invalid resumableUploadOptions.${invalid}.`)
    }
    return validateLabels(config)
  }

  // `fieldSize`, otherwise the size classes of Bootstrap 4 and 5 on the input or on a parent
  // input group, as bootstrap-select and Super Select read them (GH-5).
  _fieldSize() {
    if (this._config.fieldSize) return this._config.fieldSize
    const input = this._source
    return FIELD_SIZES.find(size => input.classList.contains(`form-control-${size}`) || input.closest(`.input-group-${size}`)) ?? null
  }

  // An upload route makes the upload asynchronous: the selections add up in the stack and
  // the drop zone is active, as `isAjaxUpload` of the original.
  _isAjax() {
    return Boolean(this._config.uploadUrl)
  }

  // Uploads in chunks (GH-12), with an upload route. Every browser supported can cut a file.
  _isResumable() {
    return Boolean(this._config.enableResumableUpload) && this._isAjax()
  }

  _isPaused() {
    return this._paused && this._isResumable() && this._stack.length > 0
  }

  // `retainErrorHistory` keeps the errors of a resumable upload until the field is cleared.
  _forgetErrors() {
    if (!this._isResumable() || !resumableOptions(this._config.resumableUploadOptions).retainErrorHistory) this._errors = []
  }

  _isDisabled() {
    return this._source.matches(':disabled')
  }

  _setDisabled(disabled) {
    if (!this._element) {
      return
    }
    // During an upload the field stays locked: the new state applies when it ends.
    if (this._locked) this._wasDisabled = disabled
    else this._source.disabled = disabled
    this._sync()
    this._trigger(disabled ? 'filedisabled' : 'fileenabled')
  }

  // A file waiting: the file, its identifier and the name shown.
  _entry(file) {
    const name = this._fileName(file)
    return { file, id: this._fileId(file), name: name === false ? slug(file.name) : name, status: 'new' }
  }

  _stackChanged() {
    this._shown = [...this._stack]
    if (this._stack.length) this._new = false
    this._previewEntries = this._previewEntries.filter(entry => this._stack.includes(entry) || entry.status === 'success' || entry.refused)
    for (const entry of this._stack) {
      if (!this._previewEntries.includes(entry)) this._previewEntries.push(entry)
    }
    this._syncInput()
    this._renderFrames()
    this._sync()
  }

  // Without an upload route the input holds the files waiting, through DataTransfer, so
  // that the submit and FormData send exactly them (GH-4).
  _syncInput() {
    const input = this._source
    if (!this._element || this._isAjax() || typeof DataTransfer !== 'function') {
      return
    }
    const files = this._stack.map(entry => entry.file)
    const current = [...(input.files ?? [])]
    if (current.length === files.length && current.every((file, index) => file === files[index])) {
      return
    }
    const transfer = new DataTransfer()
    for (const file of files) transfer.items.add(file)
    input.files = transfer.files
  }

  // The rule that the files break, as an error of `_showErrors`, or null: `required` (the
  // option or the attribute of the input) and `minFileCount`.
  _requirement(present, { minimum = true } = {}) {
    const config = this._config
    const labels = this._labels
    if ((config.required || this._requiredAttribute) && !present) {
      return { message: labels.msgFileRequired, event: 'fileuploaderror' }
    }
    if (minimum && config.minFileCount > 0 && present < config.minFileCount) {
      const message = formatLabel(labels.msgFilesTooLess, { n: config.minFileCount, files: this._filesWord(config.minFileCount) })
      return { message, event: 'fileerror' }
    }
    return null
  }

  // The rule of the form submit (GH-4): without an upload route the files waiting, with one
  // also those already uploaded, and only `required`.
  _submitRequirement() {
    const ajax = this._isAjax()
    return this._requirement(this._stack.length + (ajax ? this._uploaded : 0) + this._initialCounted(), { minimum: !ajax })
  }

  // The state of an empty field, shared by clear(), reset() and the reset of the form.
  _resetState({ keepInitial = true } = {}) {
    // An upload in progress stops without the events of its requests.
    this._stopRun()
    this._selection = null
    this._stack = []
    this._shown = []
    this._uploaded = 0
    this._source.value = ''
    this._errors = []
    this._new = true
    this._paused = false
    this._progress.hidden = true
    this._showStats(null)
    this._initialHidden = !keepInitial
    this._previewEntries = keepInitial ? [...this._initial] : []
    this._zoom?.close()
    this._list?.clear(record => !this._previewEntries.includes(record.entry))
    this._renderFrames()
    this._sync()
  }

  _prepareView() {
    const uid = this._uid
    this._ids = {
      caption: `${uid}-caption`,
      error: `${uid}-error`,
      live: `${uid}-live`,
      browseLabel: `${uid}-browse-label`
    }
    this._labels = getLabels(this._config)
    this._settings = fileTypeSettings(this._config.fileTypeSettings)
  }

  _buildView() {
    const config = this._config
    const labels = this._labels
    // Properties of the view that the release of the previous one must not find on this view.
    this._borrowed = []
    this._unregisterZone = null
    this._external = {
      captionContainer: getElement(config.elCaptionContainer),
      captionText: getElement(config.elCaptionText),
      errorContainer: getElement(config.elErrorContainer),
      previewContainer: getElement(config.elPreviewContainer),
      previewImage: getElement(config.elPreviewImage),
      previewStatus: getElement(config.elPreviewStatus)
    }
    this._list = null
    this._zoom = null
    const zoneActive = config.showPreview && config.dropZoneEnabled && this._isAjax()
    this._clickable = zoneActive && config.browseOnZoneClick
    this._preview = config.showPreview ? createPreview(config) : null
    this._zone = zoneActive ? createDropZone({ clickable: this._clickable }) : null
    this._zoneTitle = zoneActive ? this._createZoneTitle() : null
    this._zone?.append(this._zoneTitle)
    this._errorBox = this._external.errorContainer ?? createErrorBox(this._ids, config)
    this._caption = config.showCaption ? createCaption(this._ids, config) : null
    this._removeButton = config.showRemove ? createRemoveButton(config, labels) : null
    this._cancelButton = config.showCancel && this._isAjax() ? createCancelButton(config, labels) : null
    // `showPause` is null by default: the button comes with the resumable uploads, as 5.x.
    this._pauseButton = this._isResumable() && config.showPause !== false ? createPauseButton(config, labels) : null
    this._uploadButton = config.showUpload ? createUploadButton(config, labels, { ajax: this._isAjax() }) : null
    this._progress = createProgress(labels)
    this._stats = createStatsView()
    this._buildPreview()
    this._browse = config.showBrowse ? createBrowse(this._ids, config, labels) : null
    this._live = createLiveRegion(this._ids)

    const main = element('div', 'file-uplift-main')
    main.classList.add(...classes(config.mainClass), ...classes(config.inputGroupClass))
    main.classList.toggle('file-uplift-no-browse', !this._browse && Boolean(this._caption))
    if (this._caption && !this._external.captionContainer) main.append(this._caption)
    // The buttons in the order of the original: clear, cancel, pause, upload, browse.
    const actions = [this._removeButton, this._cancelButton, this._pauseButton, this._uploadButton, this._browse].filter(Boolean)
    if (actions.length) {
      const buttons = element('div', 'file-uplift-buttons')
      buttons.append(...actions)
      main.append(buttons)
    }
    // The error box of the theme is in the drop zone, as in the original, otherwise in the
    // preview area, or after the row without a preview.
    const ownErrorBox = this._external.errorContainer ? null : this._errorBox
    // The frames, the default content and the status (GH-6) go in the drop zone too.
    const inside = [
      this._external.previewImage ? null : this._thumbnails,
      this._defaultPreview,
      this._external.previewStatus ? null : this._previewStatus,
      ownErrorBox
    ].filter(Boolean)
    if (this._zone) {
      this._zone.append(...inside)
    }
    if (this._preview) {
      this._preview.append(...[this._previewClose, ...(this._zone ? [this._zone] : inside)].filter(Boolean))
      this._preview.classList.toggle('file-uplift-hide-content', config.hideThumbnailContent)
    }
    const preview = this._external.previewContainer ? null : this._preview
    this._element.append(...[preview, this._progress, this._stats, main, this._preview ? null : ownErrorBox, this._live].filter(Boolean))
  }

  // The parts of the preview (GH-6): the frames with their list and zoom, the close button
  // (`showClose`), the default content (`defaultPreviewContent`) and the status.
  _buildPreview() {
    const config = this._config
    const labels = this._labels
    this._thumbnails = null
    this._previewClose = null
    this._defaultPreview = null
    this._previewStatus = null
    if (!config.showPreview) return
    this._thumbnails = createThumbnails()
    this._previewStatus = element('div', 'file-uplift-preview-status')
    if (config.showClose) {
      this._previewClose = element('button', 'file-uplift-preview-close', { type: 'button', title: labels.removeTitle, 'aria-label': labels.removeTitle })
      this._previewClose.append(element('span', 'file-uplift-icon file-uplift-icon-close', { 'aria-hidden': 'true' }))
    }
    if (config.defaultPreviewContent) {
      this._defaultPreview = element('div', 'file-uplift-default-preview')
      this._defaultPreview.innerHTML = cleanHtml(config.defaultPreviewContent, config)
    }
    const bytes = { locale: config.locale, bytesToKB: config.bytesToKB, fileSizeGetter: config.fileSizeGetter }
    this._list = new PreviewList(this._thumbnails, {
      uid: this._uid,
      config,
      labels,
      settings: this._settings,
      formatSize: size => formatSize(size, bytes),
      sortable: true,
      onAction: (action, record, button) => this._frameAction(action, record, button),
      onSort: (record, from, to) => this._frameSorted(record, from, to),
      onLoaded: (record, reader) => this._frameLoaded(record, reader),
      onImage: (record, loaded) => this._frameImage(record, loaded)
    })
    this._zoom = new Zoom(() => this._element, { uid: this._uid, config, labels, list: this._list, trigger: (name, payload) => this._trigger(name, payload) })
  }

  // The title of the drop zone, with the invitation to click when the zone opens the dialog.
  _createZoneTitle() {
    const labels = this._labels
    const title = createDropZoneTitle(labels.dropZoneTitle, this._config, { clickable: this._clickable })
    if (this._clickable) {
      const click = element('span', 'file-uplift-drop-zone-click-title')
      click.textContent = formatLabel(labels.dropZoneClickTitle, { files: this._filesWord(this._source.multiple ? 2 : 1) })
      title.append(' ', click)
    }
    return title
  }

  // The host takes the place of the <input> the first time; the input goes in the browse
  // button, or stays hidden in the host without it. dispose() gives it back (`_releaseInputs`).
  _attachInputs() {
    const input = this._source
    const focused = input.ownerDocument.activeElement === input
    if (!this._inputState) {
      this._inputState = new HostState(input)
      input.before(this._element)
    }
    ;(this._browse ?? this._element).append(input)
    if (focused) input.focus()
  }

  _releaseInputs() {
    const input = this._source
    const host = this._element
    if (this._locked) input.disabled = this._wasDisabled
    input.setCustomValidity('')
    if (host && host !== input && host.parentNode) {
      host.before(input)
      host.remove()
    }
    this._inputState?.restore()
  }

  _applyHostState() {
    const config = this._config
    const input = this._source
    const state = this._inputState
    // The attributes of the input come back to those of the application before each view.
    state.restore()
    state.className('file-uplift-native', true)
    state.className('file-uplift-native-hidden', !this._browse)
    // `required` becomes a custom validity of the input, which counts the files waiting
    // (and uploaded) instead of the native selection (GH-4); dispose() gives it back.
    this._requiredAttribute = input.hasAttribute('required')
    if (this._requiredAttribute) state.attribute('required', null)
    if (this._requiredAttribute || config.required) state.attribute('aria-required', 'true')
    const tabindex = this._browse ? config.tabIndexConfig?.browse : -1
    if (tabindex !== null && tabindex !== undefined) state.attribute('tabindex', String(tabindex))
    const accept = acceptFor(config.allowedFileExtensions)
    if (accept && !input.hasAttribute('accept')) state.attribute('accept', accept)
    const described = [
      ...(input.getAttribute('aria-describedby') ?? '').split(/\s+/),
      this._caption ? this._ids.caption : null,
      this._errorBox.id || null
    ].filter(Boolean)
    if (described.length) state.attribute('aria-describedby', [...new Set(described)].join(' '))
    if (this._browse && !hasName(input)) state.attribute('aria-labelledby', this._ids.browseLabel)
    this._hostState.className('file-uplift', true)
    const size = this._fieldSize()
    for (const name of FIELD_SIZES) this._hostState.className(`file-uplift-${name}`, size === name)
    this._borrowParts()
    this._sync()
  }

  // The parts placed in elements of the application (`elCaptionContainer`, `elCaptionText`,
  // `elErrorContainer`), given back as they were when the view is released.
  _borrowParts() {
    const { captionContainer, captionText, errorContainer } = this._external
    const borrow = node => {
      const part = { node, state: new HostState(node), children: [...node.childNodes], value: node.value }
      this._borrowed.push(part)
      return part.state
    }
    if (errorContainer) {
      const state = borrow(errorContainer)
      for (const name of ['file-uplift-error', ...classes(this._config.msgErrorClass)]) state.className(name, true)
    }
    if (captionText) borrow(captionText)
    if (captionContainer && this._caption) captionContainer.append(this._caption)
    // The parts of the preview placed in elements of the application (GH-6).
    const { previewContainer, previewImage, previewStatus } = this._external
    if (previewContainer && this._preview) previewContainer.append(this._preview)
    if (previewImage && this._thumbnails) previewImage.append(this._thumbnails)
    if (previewStatus && this._previewStatus) previewStatus.append(this._previewStatus)
    this._renderFrames()
  }

  _disposeChildren() {
    this._unregisterZone?.()
    this._unregisterZone = null
    // The frames free their object URLs and readings; the zoom leaves the page (GH-6).
    this._zoom?.dispose()
    this._list?.dispose()
    for (const node of [this._preview, this._thumbnails, this._previewStatus]) {
      if (node && this._external && Object.values(this._external).includes(node?.parentNode)) node.remove()
    }
    if (this._external?.captionContainer && this._caption?.parentNode === this._external.captionContainer) {
      this._caption.remove()
    }
    for (const { node, state, children, value } of this._borrowed ?? []) {
      state.restore()
      node.replaceChildren(...children)
      if (value !== undefined) node.value = value
    }
    this._borrowed = []
  }

  _bindView() {
    const { EVENT_KEY } = this.constructor
    const input = this._source
    this._scope.listenNative(input, 'change', () => this._handleChange())
    // Every way to the dialog passes through a click on the input: the browse button, a
    // label of the field, the drop zone.
    this._scope.listenNative(input, 'click', () => this._handleBrowse())
    // The browser blocks the submit with the custom validity: the field shows why (GH-4).
    this._scope.listenNative(input, 'invalid', () => this._handleInvalid())
    // The reset of the form empties the input without `change`: the field follows once the
    // browser is done, unless the reset was canceled.
    if (input.form) {
      this._scope.listenNative(input.form, 'reset', event => {
        this._scope.timeout(() => {
          if (!event.defaultPrevented && this._element) this.reset()
        }, 0)
      })
    }
    if (this._removeButton) {
      this._listen(this._removeButton, `click${EVENT_KEY}`, () => this._clearFromButton())
    }
    if (this._uploadButton && this._isAjax()) {
      this._listen(this._uploadButton, `click${EVENT_KEY}`, () => this.upload())
    }
    if (this._cancelButton) {
      this._listen(this._cancelButton, `click${EVENT_KEY}`, () => this.cancel())
    }
    if (this._pauseButton) {
      this._listen(this._pauseButton, `click${EVENT_KEY}`, () => (this._isPaused() ? this.resume() : this.pause()))
    }
    if (this._previewClose) {
      this._listen(this._previewClose, `click${EVENT_KEY}`, () => this._clearFromButton())
    }
    // `defaultPreviewContent` opens the dialog on a click with `browseOnZoneClick`, as the original.
    if (this._defaultPreview && this._config.browseOnZoneClick && !this._zone) {
      this._defaultPreview.classList.add('file-uplift-default-preview-clickable')
      this._listen(this._defaultPreview, `click${EVENT_KEY}`, () => {
        if (!this._isDisabled()) this._source.click()
      })
    }
    this._scope.listenNative(this._errorBox, 'click', event => {
      if (event.target.closest?.('.file-uplift-error-close')) this._closeErrors()
    })
    if (this._zone) {
      this._unregisterZone = registerZone(this._zone)
      for (const type of ['dragenter', 'dragover']) {
        this._scope.listenNative(this._zone, type, event => this._handleDragOver(event))
      }
      this._scope.listenNative(this._zone, 'dragleave', event => {
        if (!this._zone.contains(event.relatedTarget)) this._zone.classList.remove(CLASS_HIGHLIGHTED)
      })
      this._scope.listenNative(this._zone, 'drop', event => this._handleDrop(event))
      if (this._clickable) {
        this._scope.listenNative(this._zone, 'click', event => this._handleZoneClick(event))
      }
    }
  }

  _handleBrowse() {
    this._trigger('filebrowse')
    // As the original, a new choice after an error starts from an empty field when the
    // files go with the form.
    if (this._element && this._errors.length && !this._isAjax()) this.clear()
  }

  _handleInvalid() {
    const rule = this._submitRequirement()
    if (!rule) return
    this._errors = []
    this._showErrors([rule])
  }

  _focusInput() {
    this._focusControl()
  }

  _handleChange() {
    this._select([...this._source.files], { dropped: false, folders: 0 })
  }

  _handleDragOver(event) {
    event.preventDefault()
    if (this._isDisabled() || !hasFiles(event)) {
      event.dataTransfer.dropEffect = 'none'
      return
    }
    event.dataTransfer.dropEffect = 'copy'
    this._zone.classList.add(CLASS_HIGHLIGHTED)
  }

  _handleDrop(event) {
    event.preventDefault()
    this._zone.classList.remove(CLASS_HIGHLIGHTED)
    if (this._isDisabled() || !hasFiles(event)) {
      return
    }
    // The data of the drag can be read only now.
    const { files, folders } = readDrop(event.dataTransfer)
    this._select(files, { dropped: true, folders })
  }

  _handleZoneClick(event) {
    if (this._isDisabled() || this._errorBox.contains(event.target)) {
      return
    }
    this._source.click()
  }

  _clearFromButton() {
    this.clear()
    // The clear button is hidden on an empty field: the focus goes back to the field.
    if (this._element && this._config.focusCaptionOnClear && this._new) this._focusControl()
  }

  // The control of the field: the input in the browse button, otherwise the drop zone.
  _focusControl() {
    const control = this._browse ? this._source : (this._clickable && !this._zoneTitle.hidden ? this._zoneTitle : null)
    control?.focus()
  }

  _closeErrors() {
    // Without files the error was all there was: the field starts again, as the original.
    if (!this._stack.length) {
      this.clear()
      return
    }
    this._errors = []
    this._sync()
  }

  _fileId(file) {
    const custom = this._config.generateFileId
    return typeof custom === 'function' ? custom(file) : fileId(file)
  }

  // The name shown for a file: the result of `slugCallback`, false to skip the file.
  _fileName(file) {
    if (!file.name) return ''
    const name = (this._config.slugCallback ?? slug)(file.name)
    return name === false ? false : String(name ?? '')
  }

  _filesWord(count) {
    return count === 1 ? this._labels.fileSingle : this._labels.filePlural
  }

  _selectedText(count) {
    return count > 0 ? formatLabel(this._labels.msgSelected, { n: count, files: this._filesWord(count) }) : this._labels.msgNoFilesSelected
  }

  /**
   * A new selection, from the dialog or from a drop, checked as `_change` and `readFiles`
   * of the original. With an upload route the new files join those already waiting and a
   * refused file does not stop the others; without it a selection replaces the previous
   * one and the first refused file empties the field.
   */
  async _select(files, { dropped, folders }) {
    const token = {}
    this._selection = token
    this._progress.hidden = true
    this._showStats(null)
    const config = this._config
    const labels = this._labels
    const ajax = this._isAjax()
    const input = this._source
    let selected = files
    if (dropped || ajax) {
      // A file already waiting, or twice in the same selection, counts once.
      const ids = new Set(this._stack.map(entry => entry.id))
      selected = files.filter(file => {
        const id = this._fileId(file)
        if (id && ids.has(id)) return false
        if (id) ids.add(id)
        return true
      })
    }
    if (!selected.length) {
      if (!ajax) this.clear()
      if (!this._element) return
      if (folders) this._showErrors([], { folders })
      if (this._element) this._trigger('fileselectnone')
      return
    }
    this._errors = []
    const count = validateCount({ selected: selected.length, stacked: (ajax ? this._stack.length : 0) + this._initialCounted(), maxFileCount: config.maxFileCount, autoReplace: config.autoReplace, labels })
    // `maxTotalFileCount` (5.x): the files on the server count too (GH-7).
    const total = this._initialShown().length + (ajax && !count.replace ? this._stack.length : 0) + selected.length
    if (!count.error && config.maxTotalFileCount > 0 && total > config.maxTotalFileCount) {
      count.error = { message: formatLabel(labels.msgTotalFilesTooMany, { m: config.maxTotalFileCount, n: total }) }
    }
    // `maxMultipleFileSize` (5.x), in KB: the files of a choice of more than one, together.
    const bytes = selected.reduce((sum, file) => sum + file.size, 0)
    if (!count.error && config.maxMultipleFileSize > 0 && selected.length > 1 && toKB(bytes, config.bytesToKB) > config.maxMultipleFileSize) {
      count.error = {
        message: formatLabel(labels.msgMultipleSizeTooLarge, {
          name: selected.map(file => file.name).join(', '),
          size: formatSize(bytes, config),
          maxSize: formatSize(config.maxMultipleFileSize * config.bytesToKB, config)
        })
      }
    }
    if (count.error) {
      if (!ajax) this._emptyInput()
      this._shown = [...this._stack]
      this._showErrors([{ message: count.error.message, index: null, file: null, files: selected }])
      return
    }
    if (count.replace || !ajax || (!input.multiple && this._stack.length)) {
      this._stack = []
      this._paused = false
    }
    // The frames of the previous choice leave, as `_clearPreview` of the original: all of
    // them without an upload route; with one, when the new files do not join others
    // waiting, all but the uploaded ones (`showUploadedThumbs`).
    if (!ajax || !this._stack.length) {
      // The files on the server stay unless `overwriteInitial` replaces them (GH-7).
      if (config.overwriteInitial) this._initialHidden = true
      this._previewEntries = this._previewEntries.filter(entry => (entry.initial && !config.overwriteInitial) ||
        (ajax && config.showUploadedThumbs && entry.status === 'success'))
    }
    const accepted = []
    const failures = []
    // The images prepared for the upload (GH-8): their EXIF orientation and resizing.
    const images = []
    for (const [index, chosen] of (input.multiple ? selected : selected.slice(0, 1)).entries()) {
      let file = chosen
      const name = this._fileName(file)
      if (name === false) continue
      let failure = validateFile(file, { ...config, name, labels, settings: this._settings })
      if (!failure && needsDimensions(file, name, { ...config, settings: this._settings })) {
        const size = await measure(file)
        // A newer selection, a clear or dispose() while the image was read.
        if (this._selection !== token || !this._element) return
        failure = size ? validateDimensions(size, { ...config, name, labels }) : null
      }
      // A valid image is resized after the checks of its dimensions, as the original.
      if (!failure) {
        const prepared = await this._prepareImage(file, name)
        if (this._selection !== token || !this._element) return
        failure = prepared.failure
        if (!failure) {
          if (prepared.report) images.push({ ...prepared.report, index, file: prepared.file })
          file = prepared.file
        }
      }
      if (failure) {
        failures.push({ message: failure.message, index, file, files: selected, ...(failure.event ? { event: failure.event } : {}) })
        // With an upload route a refused file keeps a frame with its error, as the original.
        if (ajax && !config.removeFromPreviewOnError) this._previewEntries.push({ file, id: this._fileId(file), name, status: 'error', refused: true })
        if (!ajax) break
        continue
      }
      const entry = { file, id: this._fileId(file), name, status: 'new' }
      accepted.push(entry)
      // The frames are in the order of `_previewEntries`: the newest first with `reversePreviewOrder`.
      if (config.reversePreviewOrder) this._previewEntries.unshift(entry)
      else this._previewEntries.push(entry)
    }
    if (!ajax && failures.length) {
      // The form would send the refused file: the field is emptied, as the original.
      this._emptyInput()
      accepted.length = 0
    }
    this._stack.push(...accepted)
    this._shown = [...this._stack]
    this._renderFrames()
    // The files skipped by `slugCallback`, or beyond the first of a single field, leave the input.
    this._syncInput()
    this._showErrors(failures, { folders })
    if (!this._element) return
    this._reportImages(images)
    if (!this._element) return
    this._trigger('fileselect', { numFiles: accepted.length, label: this._stack[0]?.name ?? '' })
    if (this._element && accepted.length) {
      this._trigger('filebatchselected', { files: this.getFileStack() })
      // `autoUpload` (decision of 2026-12-17): the upload starts with the valid files.
      if (this._element && ajax && config.autoUpload) this.upload()
    }
  }

  /**
   * Prepares an image for the upload (GH-8): reads its EXIF orientation and, with
   * `resizeImage`, redraws it within `maxImageWidth` and `maxImageHeight`, oriented as the
   * preview shows it. Returns the file to keep and what happened, or the failure of the
   * resize (`msgImageResizeError`, `msgImageResizeException`), which refuses the file.
   */
  async _prepareImage(file, name) {
    const config = this._config
    const labels = this._labels
    if (!this._settings.image?.(file.type, name)) return { file, report: null }
    const orient = orientable(file.name, config)
    const report = { orientation: null, considered: false, resized: false }
    // Only a JPEG carries the EXIF orientation that the browsers apply.
    if (orient && file.type === 'image/jpeg') {
      report.orientation = await readOrientation(file)
      // `showExifErrorLog`: the EXIF that cannot be read, for debugging, as the original.
      if (report.orientation === null && config.showExifErrorLog) console.warn(`File Uplift: cannot read the EXIF data of "${file.name}".`)
    }
    if (!needsResize(file, config)) return { file, report }
    report.considered = true
    let bitmap
    try {
      bitmap = await decodeImage(file, { orient })
    } catch {
      return { failure: { message: labels.msgImageResizeError, event: 'fileimageresizeerror' } }
    }
    try {
      const size = targetSize(bitmap, config)
      if (!size.resized) return { file, report }
      const type = resizeType(file, config.resizeDefaultImageType)
      const blob = await redraw(bitmap, { width: size.width, height: size.height, type, quality: config.resizeQuality })
      report.resized = true
      return { file: new File([blob], file.name, { type: blob.type || type, lastModified: file.lastModified }), report }
    } catch (error) {
      return { failure: { message: formatLabel(labels.msgImageResizeException, { errors: error.message }), event: 'fileimageresizeexception' } }
    } finally {
      bitmap.close?.()
    }
  }

  // The events of the prepared images, once their frames exist: `fileimageoriented`,
  // `fileimageresized` for each image considered, then `fileimagesresized`.
  _reportImages(images) {
    for (const { orientation, considered, index, file } of images) {
      if (orientation) this._exif.set(file, { orientation })
      const previewId = this._frameIdOf(file)
      if (orientation > 1) this._trigger('fileimageoriented', { previewId, file, orientation })
      if (!this._element) return
      if (considered) this._trigger('fileimageresized', { previewId, index, file })
      if (!this._element) return
    }
    if (images.some(image => image.considered)) this._trigger('fileimagesresized')
  }

  _emptyInput() {
    this._stack = []
    this._shown = []
    this._source.value = ''
    this._previewEntries = []
    this._renderFrames()
  }

  /**
   * Shows the errors of a selection, with the events of the original: `fileerror` when
   * the files go with the form, `fileuploaderror` with an upload route, and
   * `filefoldererror` for the folders of a drop.
   */
  // A failure `silent` is a message without its event (the reason of a canceled clear);
  // `event` replaces the event of the mode, and the other properties join the payload.
  _showErrors(failures, { folders = 0 } = {}) {
    const defaultEvent = this._isAjax() ? 'fileuploaderror' : 'fileerror'
    this._new = false
    this._errors = [...this._errors, ...failures.map(({ message }) => ({ message }))]
    const folderMessage = folders ? formatLabel(this._labels.msgFoldersNotAllowed, { n: folders }) : null
    if (folderMessage) this._errors.push({ message: folderMessage })
    this._sync()
    this._announce(this._errors.map(({ message }) => message).join(' '))
    for (const { message, index = null, file = null, files = [], silent = false, event = defaultEvent, ...detail } of failures) {
      if (!this._element) return
      if (silent) continue
      this._trigger(event, { id: this._frameIdOf(file), index, file, fileId: file ? this._fileId(file) : null, files, message, ...detail })
    }
    if (folderMessage && this._element) {
      this._trigger('filefoldererror', { folders, message: folderMessage })
    }
  }

  // The frames of the files with a preview (GH-6): those missing are added in the order of
  // the files, those gone are removed.
  _renderFrames() {
    const list = this._list
    if (!list) return
    list.clear(record => !this._previewEntries.includes(record.entry))
    const pending = this._previewEntries.filter(entry => !list.find(entry))
    this._loading = { total: pending.length, done: 0, images: 0, imagesDone: 0 }
    for (const entry of pending) {
      const record = list.add(entry, { refused: Boolean(entry.refused) })
      if (record.content.querySelector('img')) this._loading.images++
      if (entry.status !== 'new' && !entry.initial) list.setStatus(record, entry.status)
    }
    list.reorder(this._previewEntries)
    this._zoom?.refresh()
  }

  // The files on the server that are shown, and those that count with the new ones
  // (`validateInitialCount` without `overwriteInitial`, as `_getFileCount` of the original).
  _initialShown() {
    return this._initialHidden ? [] : this._initial
  }

  _initialCounted() {
    return this._config.validateInitialCount && !this._config.overwriteInitial ? this._initialShown().length : 0
  }

  /**
   * An upload answer with `initialPreview` (and `initialPreviewConfig`,
   * `initialPreviewThumbTags`): the uploaded files become files on the server, in the place
   * of their frames; with `append: false` they replace the others, as `_initUploadSuccess`.
   */
  _previewFromAnswer(response, entries) {
    if (!response || typeof response !== 'object') return
    const config = this._config
    const contents = contentsOf(response.initialPreview, config.initialPreviewDelimiter)
    if (!contents.length) return
    const created = contents.map((content, index) => initialEntry(content, response.initialPreviewConfig?.[index], response.initialPreviewThumbTags?.[index], {
      asData: response.initialPreviewAsData ?? config.initialPreviewAsData, fileType: config.initialPreviewFileType
    })).filter(entry => entry.content !== '')
    if (response.append === false) {
      this._previewEntries = this._previewEntries.filter(entry => !entry.initial)
      this._initial = []
    }
    const position = Math.max(0, Math.min(...entries.map(entry => this._previewEntries.indexOf(entry)).filter(index => index >= 0), this._previewEntries.length))
    this._previewEntries = this._previewEntries.filter(entry => !entries.includes(entry))
    this._previewEntries.splice(Math.min(position, this._previewEntries.length), 0, ...created)
    // The caption counts them as files on the server, no longer as files of the choice.
    this._shown = this._shown.filter(entry => !entries.includes(entry))
    // The files on the server follow the order of the frames, not the order of the answers.
    this._initial.push(...created)
    this._initial = [...this._previewEntries.filter(entry => entry.initial), ...this._initial.filter(entry => !this._previewEntries.includes(entry))]
    this._initialHidden = false
    this._renderFrames()
  }

  /**
   * Deletes a file on the server (GH-7), as the original: `filebeforedelete` (cancelable; a
   * handler can wait for a confirmation with `event.waitUntil(promise)`, false cancels), then
   * `filepredelete`, the request with `{ key, ...extra }`, and `filedeleted` or
   * `filedeleteerror`.
   */
  async _deleteInitial(record) {
    const config = this._config
    const labels = this._labels
    const entry = record.entry
    const target = deleteTargetOf(entry, config)
    if (!target || this._deletes.has(record)) return
    const extraSource = entry.config.extra ?? config.deleteExtraData
    const extra = extraDataFor(extraSource, target.key, record.id)
    const waits = []
    const before = this._triggerBefore('filebeforedelete', { id: record.id, key: target.key, extra, waitUntil: promise => waits.push(promise) })
    if (!this._element) return
    if (!before.allowed) {
      if (before.message) this._replaceErrors(before.message)
      return
    }
    if (waits.length) {
      const results = await Promise.allSettled(waits)
      if (!this._element || results.some(result => result.status === 'rejected' || result.value === false)) return
    }
    const body = new URLSearchParams({ key: String(target.key) })
    for (const [name, value] of Object.entries(extra)) body.append(name, typeof value === 'object' && value !== null ? JSON.stringify(value) : String(value))
    const pre = this._triggerBefore('filepredelete', { id: record.id, key: target.key, extra, data: body })
    if (!this._element) return
    if (!pre.allowed) {
      if (pre.message) this._replaceErrors(pre.message)
      return
    }
    this._deletes.add(record)
    record.busy = true
    record.frame.dataset.fileUpliftStatus = 'deleting'
    this._list.setLocked(this._locked)
    const context = { index: null, file: null, files: [], formData: body, extra, batch: false, key: target.key }
    const request = send({
      url: uploadUrlFor(target.url, config.encodeUrl),
      method: config.deleteMethod,
      headers: headersFor(config.headers, context),
      withCredentials: config.withCredentials,
      beforeSend: config.beforeSend,
      body,
      context
    })
    this._requests.add(request)
    const answer = await request.done
    this._requests?.delete(request)
    this._deletes?.delete(record)
    record.busy = false
    if (!this._element || !this._list?.records.includes(record)) return
    const result = interpret(answer, { labels, operation: labels.ajaxOperations.deleteThumb, showAjaxErrorDetails: config.showAjaxErrorDetails, parseResponse: config.parseResponse })
    const detail = { id: record.id, key: target.key, extra, response: result.response, xhr: answer.xhr, status: result.status }
    if (!result.success) {
      record.frame.dataset.fileUpliftStatus = 'initial'
      this._list.setLocked(this._locked)
      if (record.remove) record.remove.classList.add(...classes(this._list.actionSettings.removeErrorClass))
      this._errors = []
      this._showErrors([{ message: result.message, event: 'filedeleteerror', ...detail }])
      return
    }
    this._initial = this._initial.filter(item => item !== entry)
    this._removeEntryFrame(entry)
    this._shown = [...this._stack]
    if (!this._previewEntries.length && !this._stack.length) this._resetState({ keepInitial: true })
    else this._sync()
    this._focusControl()
    this._trigger('filedeleted', detail)
  }

  // A message of a canceled delete replaces the errors shown (GH-7).
  _replaceErrors(message) {
    this._errors = []
    this._showErrors([{ message, silent: true }])
  }

  _frameIdOf(file) {
    if (!file) return null
    return this._list?.records.find(record => record.entry.file === file)?.id ?? null
  }

  _setEntryStatus(entry, status) {
    entry.status = status
    const record = this._list?.find(entry)
    if (!record) return
    this._list.setStatus(record, status)
    // A paused file keeps the progress it had.
    if (status !== 'paused') this._list.setProgress(record, status === 'loading' ? 0 : null)
  }

  _setEntryProgress(entry, percent) {
    const record = this._list?.find(entry)
    if (record) this._list.setProgress(record, percent)
  }

  _removeEntryFrame(entry) {
    this._previewEntries = this._previewEntries.filter(item => item !== entry)
    const record = this._list?.find(entry)
    if (record) this._list.remove(record)
    this._zoom?.refresh()
  }

  // The actions of a frame: remove (`filepreremove`, or `filesuccessremove` for an uploaded
  // file), upload its file alone, zoom.
  _frameAction(action, record, button) {
    if (!this._element || this._locked) return
    const entry = record.entry
    if (action === 'zoom') {
      this._zoom.show(record, button)
      return
    }
    if (entry.initial) {
      if (action === 'remove') this._deleteInitial(record)
      return
    }
    if (action === 'upload') {
      if (this._isAjax() && this._stack.includes(entry) && !this._isDisabled()) {
        this._errors = []
        this._startRun([entry], this._extraData(record.id, this._stack.indexOf(entry), entry.file), { thumb: true })
      }
      return
    }
    const index = this._stack.indexOf(entry)
    const payload = { id: record.id, index }
    const uploaded = entry.status === 'success'
    const { allowed, message } = this._triggerBefore(uploaded ? 'filesuccessremove' : 'filepreremove', payload)
    if (!this._element) return
    if (!allowed) {
      if (message) this._showErrors([{ message, silent: true }])
      return
    }
    // The focus goes to the next frame, or to the field when none is left.
    const records = this._list.records
    const next = records[records.indexOf(record) + 1] ?? records[records.indexOf(record) - 1]
    this._stack = this._stack.filter(item => item !== entry)
    this._removeEntryFrame(entry)
    this._shown = [...this._stack]
    this._syncInput()
    if (!this._previewEntries.length && !this._stack.length) {
      this._resetState({ keepInitial: !this._initialHidden })
    } else {
      this._sync()
    }
    const focus = next?.remove ?? next?.frame.querySelector('button')
    if (focus?.isConnected) focus.focus()
    else this._focusControl()
    if (!uploaded) this._trigger('fileremoved', payload)
  }

  // A frame moved by drag or by keyboard: the files waiting follow its order (GH-6).
  _frameSorted(record, from, to) {
    const order = this._list.records.map(item => item.entry)
    this._previewEntries = order
    this._stack = order.filter(entry => this._stack.includes(entry))
    this._initial = [...order.filter(entry => entry.initial), ...this._initial.filter(entry => !order.includes(entry))]
    this._shown = [...this._stack]
    this._syncInput()
    this._syncCaption(this._errors.length > 0)
    this._zoom?.refresh()
    const position = formatLabel(this._labels.msgMoved, { name: record.entry.name, n: to + 1, total: order.length })
    this._announce(position)
    this._trigger('filesorted', { previewId: record.id, oldIndex: from, newIndex: to, stack: this.getFileStack(), initialPreviewConfig: previewOf(this._initial).config })
  }

  _frameLoaded(record, reader) {
    const loading = this._loading
    if (!this._element || !loading) return
    loading.done++
    const index = this._list.records.indexOf(record)
    if (this._previewStatus) {
      this._previewStatus.textContent = loading.done < loading.total ?
        formatLabel(this._labels.msgProgress, { index: loading.done, files: loading.total, name: record.entry.name, percent: 100 }) :
        ''
    }
    this._trigger('fileloaded', { file: record.entry.file, previewId: record.id, index, reader })
  }

  _frameImage(record, loaded) {
    const loading = this._loading
    if (!this._element) return
    this._trigger(loaded ? 'fileimageloaded' : 'fileimageloaderror', { previewId: record.id })
    if (loading && ++loading.imagesDone === loading.images && this._element) this._trigger('fileimagesloaded')
  }

  _extraData(id, index, file) {
    return extraDataFor(this._config.uploadExtraData, id, index, file)
  }

  // The field name of the files: the name of the input, `name[]` included, as the original.
  _fieldName() {
    return this._source.name || 'file_data'
  }

  _appendFile(formData, entry) {
    const preProcess = this._config.preProcessUpload
    if (typeof preProcess === 'function') formData.append(this._fieldName(), preProcess(entry.id, entry.file))
    else formData.append(this._fieldName(), entry.file, entry.name)
  }

  _request(run, body, context, onProgress, url = null) {
    const config = this._config
    const request = send({
      url: uploadUrlFor(url ?? run.url ?? config.uploadUrl, config.encodeUrl),
      method: config.uploadMethod,
      headers: headersFor(config.headers, context),
      withCredentials: config.withCredentials,
      beforeSend: config.beforeSend,
      body,
      context,
      onProgress
    })
    this._requests.add(request)
    return request.done.then(answer => {
      // After dispose() the instance has no requests left to forget.
      this._requests?.delete(request)
      // A run stopped by clear() or dispose() reports nothing.
      return this._element && this._run === run && !run.silent ? answer : null
    })
  }

  // One file of an asynchronous upload: `filepreajax`, `filepreupload`, then the request.
  _uploadFile(run, entry, index) {
    const { file } = entry
    const id = this._frameIdOf(file)
    if (!this._triggerBefore('filepreajax', { id, index }).allowed) {
      this._fileDone(run, index)
      return
    }
    if (this._run !== run) return
    const extra = this._extraData(null, index, file)
    const formData = new FormData()
    this._appendFile(formData, entry)
    formData.append('file_id', String(index))
    appendData(formData, extra)
    const files = this.getFileStack()
    const { allowed, message } = this._triggerBefore('filepreupload', { id, index, file, files, formData, extra })
    if (this._run !== run) return
    if (!allowed) {
      if (message) this._abortRun(run, message, { index, file, files, extra })
      else this._fileDone(run, index)
      return
    }
    const context = { index, file, files, formData, extra, batch: false }
    this._setEntryStatus(entry, 'loading')
    this._request(run, formData, context, (percent, fraction) => {
      this._fileProgress(run, entry, index, percent, fraction * file.size)
    }).then(answer => {
      if (!answer) return
      // The whole file was sent: the progress gets there before the outcome.
      if (!answer.aborted) this._fileProgress(run, entry, index, 100, file.size)
      if (!this._element || this._run !== run) return
      const labels = this._labels
      const result = interpret(answer, { labels, operation: labels.ajaxOperations.uploadThumb, showAjaxErrorDetails: this._config.showAjaxErrorDetails, parseResponse: this._config.parseResponse })
      this._fileSettled(run, entry, index, result, { response: result.response, xhr: answer.xhr, status: result.status, extra, formData })
      if (this._element && this._run === run) this._fileDone(run, index)
    })
  }

  // The outcome of a file, uploaded or failed: the stack, its frame and its event.
  _fileSettled(run, entry, index, result, detail) {
    const config = this._config
    if (result.success) {
      this._stack = this._stack.filter(item => item !== entry)
      entry.resumable = null
      this._uploaded++
      this._setEntryStatus(entry, 'success')
      this._previewFromAnswer(result.response, [entry])
      this._trigger('fileuploaded', { id: this._frameIdOf(entry.file), index, file: entry.file, files: this.getFileStack(), ...detail })
    } else {
      run.failed = true
      // The failed request of a multiple upload names its file, as the original.
      const named = run.entries.length > 1 && !result.refused
      const message = named ? `${entry.name}: ${result.message}` : result.message
      if (!config.retryErrorUploads || config.clearOnUploadError || result.skipped) this._stack = this._stack.filter(item => item !== entry)
      this._setEntryStatus(entry, 'error')
      if (config.removeFromPreviewOnError) this._removeEntryFrame(entry)
      const id = this._frameIdOf(entry.file)
      if (config.clearOnUploadError) this._emptyInput()
      this._showErrors([{ message, index, file: entry.file, files: this.getFileStack(), event: 'fileuploaderror', ...detail, id }])
    }
  }

  /**
   * The files of a resumable upload (GH-12), one after the other, `processDelay` apart. A file
   * that fails stops the upload, unless `skipErrorsAndProceed`.
   */
  async _uploadResumable(run, first = 0) {
    const options = resumableOptions(this._config.resumableUploadOptions)
    for (const [key, entry] of run.entries.entries()) {
      if (key && this._config.processDelay > 0) await this._wait(this._config.processDelay)
      if (this._run !== run) return
      if (run.cancelled) break
      const goes = await this._uploadChunks(run, entry, key, first + key, options)
      if (this._run !== run) return
      if (!goes) break
    }
    this._completeRun(run)
  }

  // A file in chunks. Returns whether the upload goes on with the next one.
  async _uploadChunks(run, entry, key, index, options) {
    const config = this._config
    const labels = this._labels
    const { file } = entry
    const id = this._frameIdOf(file)
    if (!this._triggerBefore('filepreajax', { id, index }).allowed) return true
    if (this._run !== run) return false
    const extra = this._extraData(null, index, file)
    // The extra fields of every request: a handler of `filepreupload` can add others.
    const common = appendData(new FormData(), extra)
    const files = this.getFileStack()
    const { allowed, message } = this._triggerBefore('filepreupload', { id, index, file, files, formData: common, extra })
    if (this._run !== run) return false
    if (!allowed) {
      if (message) this._abortRun(run, message, { index, file, files, extra })
      return !message
    }
    this._setEntryStatus(entry, 'loading')
    entry.resumable ??= { chunkSize: 0, received: new Set(), response: {}, loaded: 0 }
    const state = entry.resumable
    // The same content for every part of the upload, also after a pause.
    state.blob ??= typeof config.preProcessUpload === 'function' ? config.preProcessUpload(entry.id, file) : file
    const alive = () => this._element && this._run === run
    let last = null
    const outcome = await uploadInChunks({
      file, fileId: this._chunkId(file), name: entry.name, blob: state.blob, state, options, names: config.uploadParamNames,
      common: [...common], bytesToKB: config.bytesToKB,
      threads: config.maxAjaxThreads > 0 ? Math.min(options.maxThreads, config.maxAjaxThreads) : options.maxThreads,
      log: text => console.warn(text),
      emit: (name, payload) => {
        if (!alive()) return false
        this._trigger(name, { id, index, file, fileId: this._chunkId(file), extra, ...payload })
        return alive()
      },
      post: async (url, formData, chunk, onProgress) => {
        const context = { index, file, files, formData, extra, batch: false, chunk }
        const answer = await this._request(run, formData, context, onProgress, url)
        if (!answer) return null
        const result = interpret(answer, { labels, operation: labels.ajaxOperations.uploadThumb, showAjaxErrorDetails: config.showAjaxErrorDetails, parseResponse: config.parseResponse })
        last = { xhr: answer.xhr, status: result.status, formData }
        return { result, answer }
      },
      onLoaded: bytes => {
        // The bytes of a chunk that failed are sent again: the progress does not go back.
        const advances = bytes > state.loaded
        if (advances) state.loaded = bytes
        const fraction = state.blob.size ? state.loaded / state.blob.size : 0
        if (advances) this._fileProgress(run, entry, key, Math.floor(fraction * 100), fraction * file.size)
        else run.loaded.set(key, fraction * file.size)
      }
    })
    if (!outcome || !alive()) return false
    const detail = { ...(last ?? { xhr: null, status: 0, formData: common }), extra }
    if (outcome.status === 'success') {
      if (run.statuses.get(key) !== 100) this._fileProgress(run, entry, key, 100, file.size)
      if (!alive()) return false
      this._fileSettled(run, entry, index, { success: true }, { ...detail, response: outcome.response })
      return alive()
    }
    const response = outcome.result?.response ?? null
    if (outcome.status === 'stopped') {
      if (outcome.result) this._fileSettled(run, entry, index, outcome.result, { ...detail, response })
      return false
    }
    // The other chunks in progress stop; those already received stay for a new upload.
    for (const request of [...this._requests]) request.abort()
    const error = outcome.result.message
    const text = formatLabel(labels.msgResumableUploadRetriesExceeded, { file: entry.name, max: options.maxRetries, error })
    this._trigger('filemaxretries', { id, index, file, fileId: this._chunkId(file), files, max: options.maxRetries, error, message: text })
    if (!alive()) return false
    this._fileSettled(run, entry, index, { ...outcome.result, message: text, refused: true, skipped: options.skipErrorsAndProceed }, { ...detail, response })
    return alive() && options.skipErrorsAndProceed
  }

  // `generateFileId` names the file on the server too, when the application wants its own.
  _chunkId(file) {
    const { generateFileId } = this._config
    return (typeof generateFileId === 'function' ? generateFileId(file) : null) || chunkFileId(file)
  }

  _wait(delay) {
    return new Promise(resolve => this._scope.timeout(resolve, delay))
  }

  _runLoaded(run) {
    return [...run.loaded.values()].reduce((sum, value) => sum + value, 0)
  }

  // The percent of an upload: the average of its files, as 4.4.7, or, in a resumable one, the
  // bytes sent, as 5.x.
  _runPercent(run) {
    if (run.resumable && run.total > 0) return Math.min(100, Math.floor(this._runLoaded(run) / run.total * 100))
    const total = [...run.statuses.values()].reduce((sum, value) => sum + value, 0)
    return Math.floor(total / Math.max(1, run.entries.length))
  }

  // The progress of a file, or of the whole batch without `entry`. `progressDelay` limits how
  // often it is shown.
  _fileProgress(run, entry, index, percent, loaded) {
    if (this._run !== run) return
    run.statuses.set(index, percent)
    run.loaded.set(index, loaded)
    run.latest = { entry, index, percent }
    const delay = this._config.progressDelay
    const time = performance.now()
    if (!(delay > 0) || !run.shownAt || time - run.shownAt >= delay) {
      run.shownAt = time
      this._advance(run)
    } else if (!run.waiting) {
      run.waiting = true
      this._scope.timeout(() => {
        run.waiting = false
        run.shownAt = performance.now()
        this._advance(run)
      }, delay - (time - run.shownAt))
    }
  }

  _advance(run) {
    if (!this._element || this._run !== run) return
    const { entry, index, percent } = run.latest
    for (const item of entry ? [entry] : run.entries) {
      if (item.status === 'loading') this._setEntryProgress(item, percent)
    }
    run.percent = entry ? this._runPercent(run) : percent
    this._showProgress(run.percent)
    const stats = run.stats.update(this._runLoaded(run))
    this._showStats(stats)
    this._trigger('fileajaxprogress', { id: entry ? this._frameIdOf(entry.file) : null, index: entry ? index : null, file: entry?.file ?? null, percent: run.percent, ...stats })
  }

  // The statistics under the progress bar (`showUploadStats`), gone once every byte is sent.
  _showStats(stats) {
    const shown = Boolean(stats) && this._config.showUploadStats && stats.total > 0 && stats.loaded < stats.total
    this._stats.hidden = !shown
    if (!shown) return
    const { msgPendingTime, msgCalculatingTime } = this._labels
    const { locale, bytesToKB } = this._config
    const [time, speed] = this._stats.children
    time.textContent = stats.pendingTime === null ? msgCalculatingTime : formatLabel(msgPendingTime, { time: formatDuration(stats.pendingTime, locale) })
    speed.textContent = stats.bps > 0 ? formatSpeed(stats.bps, { locale, bytesToKB }) : ''
  }

  _fileDone(run, index) {
    run.done++
    run.active--
    // A file skipped by a handler, or aborted, counts as done in the progress.
    if (run.statuses.get(index) !== 100) this._fileProgress(run, run.entries[index], index, 100, run.entries[index].file.size)
    if (!this._element || this._run !== run) return
    if (run.done === run.entries.length) this._completeRun(run)
    else if (run.queue.length) this._scope.timeout(() => this._uploadNext(run), this._config.queueDelay)
  }

  // One request for every file waiting, or for the extra data alone.
  _uploadBatch(run, extra) {
    const config = this._config
    const labels = this._labels
    const formData = new FormData()
    for (const entry of run.entries) this._appendFile(formData, entry)
    appendData(formData, extra)
    const files = this.getFileStack()
    const { allowed, message } = this._triggerBefore('filebatchpreupload', { files, formData, extra })
    if (this._run !== run) return
    if (!allowed) {
      this._abortRun(run, message, { files, extra })
      return
    }
    const operation = run.entries.length ? labels.ajaxOperations.uploadBatch : labels.ajaxOperations.uploadExtra
    const context = { index: null, file: null, files, formData, extra, batch: true }
    for (const entry of run.entries) this._setEntryStatus(entry, 'loading')
    this._request(run, formData, context, (percent, fraction) => {
      this._fileProgress(run, null, 0, percent, fraction * run.total)
    }).then(answer => {
      if (!answer) return
      const result = interpret(answer, { labels, operation, showAjaxErrorDetails: config.showAjaxErrorDetails, parseResponse: config.parseResponse })
      const detail = { files, response: result.response, xhr: answer.xhr, status: result.status, extra, formData }
      if (result.success) {
        this._stack = this._stack.filter(item => !run.entries.includes(item))
        this._uploaded += run.entries.length
        for (const entry of run.entries) this._setEntryStatus(entry, 'success')
        this._previewFromAnswer(result.response, run.entries)
        this._trigger('filebatchuploadsuccess', detail)
      } else {
        run.failed = true
        // `errorkeys` of the answer name the refused files; the others are uploaded.
        const keys = Array.isArray(result.response?.errorkeys) ? result.response.errorkeys : []
        const refused = keys.length ? run.entries.filter((entry, key) => keys.includes(key)) : run.entries
        const keep = config.retryErrorUploads && !config.clearOnUploadError ? refused : []
        this._uploaded += run.entries.length - refused.length
        this._stack = this._stack.filter(item => !run.entries.includes(item) || keep.includes(item))
        for (const entry of run.entries) {
          this._setEntryStatus(entry, refused.includes(entry) ? 'error' : 'success')
          if (refused.includes(entry) && config.removeFromPreviewOnError) this._removeEntryFrame(entry)
        }
        if (config.clearOnUploadError) this._emptyInput()
        this._showErrors([{ message: result.message, event: 'filebatchuploaderror', ...detail, files: this.getFileStack() }])
      }
      if (this._element && this._run === run) this._completeRun(run)
    })
  }

  // A "before" event canceled: with a message the whole upload stops with `filecustomerror`,
  // as the abort object of the original; without one it stops quietly.
  _abortRun(run, message, payload) {
    run.cancelled = true
    run.queue = []
    for (const request of [...this._requests]) request.abort()
    if (message) {
      this._showErrors([{ ...payload, message, event: 'filecustomerror' }])
    }
    if (this._element && this._run === run) this._completeRun(run)
  }

  _completeRun(run) {
    const labels = this._labels
    this._run = null
    // Files that were never sent (a canceled "before" event) wait again.
    for (const entry of run.entries) {
      if (entry.status === 'loading') this._setEntryStatus(entry, 'new')
    }
    if (!this._stack.length) this._source.value = ''
    this._showStats(null)
    if (run.cancelled) this._showProgress(100, labels.msgCancelled, 'error')
    else if (run.failed) this._showProgress(100, labels.msgUploadError, 'error')
    else this._showProgress(100, labels.msgUploadEnd, 'complete')
    this.unlock()
    if (!this._element) return
    this._sync()
    this._trigger('filebatchuploadcomplete', { files: this.getFileStack(), extra: this._extraData(null, null, null) })
  }

  // Stops the upload in progress without the events of its requests: clear() unlocks the
  // field with `fileunlock`, dispose() without events (`quiet`).
  _stopRun({ quiet = false } = {}) {
    const run = this._run
    if (!run) return
    this._detachRun(run, 'new')
    if (quiet) {
      this._locked = false
      this._source.disabled = this._wasDisabled
    } else {
      this.unlock()
    }
  }

  // Leaves an upload in progress: its requests stop and its answers are ignored.
  _detachRun(run, status) {
    run.silent = true
    run.queue = []
    this._run = null
    for (const request of [...this._requests]) request.abort()
    this._requests.clear()
    this._showStats(null)
    for (const entry of run.entries) {
      if (entry.status === 'loading') this._setEntryStatus(entry, status)
    }
  }

  /**
   * The progress of the upload: the percent while uploading, `msgUploadThreshold` past
   * `progressUploadThreshold` until the answer, then the text of the end.
   */
  _showProgress(percent, text = null, state = 'active') {
    const threshold = this._config.progressUploadThreshold
    let shown = percent
    let status = text ?? `${percent}%`
    if (state === 'active' && text === null && threshold && percent > threshold) {
      shown = threshold
      status = this._labels.msgUploadThreshold
    }
    fillProgress(this._progress, { percent: shown, text: status, state }, this._config)
  }

  _announce(text) {
    this._live.textContent = ''
    if (text) {
      this._scope.timeout(() => {
        this._live.textContent = text
      }, ANNOUNCE_DELAY)
    }
  }

  // The view of the state: caption, clear button, drop zone, error box and the classes of
  // the host, as the `file-input-new`, `file-input-ajax-new` and `has-error` of the original.
  _sync() {
    const config = this._config
    const labels = this._labels
    const ajax = this._isAjax()
    const failed = this._errors.length > 0
    const disabled = this._isDisabled()
    const host = this._hostState
    host.className('file-uplift-new', this._new && !ajax)
    host.className('file-uplift-ajax-new', this._new && ajax)
    host.className('file-uplift-has-error', failed)
    host.className('file-uplift-disabled', disabled)
    this._inputState.attribute('aria-invalid', failed ? 'true' : null)
    this._source.setCustomValidity(this._submitRequirement()?.message ?? '')
    this._syncCaption(failed)
    host.className('file-uplift-locked', this._locked)
    // The browse button is a span around the input: a disabled input makes it an inactive
    // control, which keeps the look of a disabled button (GH-5).
    if (this._browse) {
      if (disabled) this._browse.setAttribute('aria-disabled', 'true')
      else this._browse.removeAttribute('aria-disabled')
    }
    const initial = this._initialShown().length > 0
    if (this._removeButton) {
      this._removeButton.hidden = (this._new && !initial) || this._locked
      this._removeButton.disabled = disabled
    }
    if (this._uploadButton) {
      // A paused upload goes on with its own button.
      this._uploadButton.hidden = this._new || Boolean(this._pauseButton && this._isPaused() && !this._locked)
      this._uploadButton.disabled = disabled
    }
    if (this._cancelButton) {
      this._cancelButton.hidden = !this._locked
    }
    if (this._pauseButton) {
      const paused = this._isPaused()
      this._pauseButton.hidden = !this._run?.resumable && (!paused || this._locked)
      this._pauseButton.disabled = disabled && !this._locked
      fillPauseButton(this._pauseButton, paused, config, labels)
    }
    if (this._zoneTitle) {
      const hide = !this._new || initial
      if (hide && this._zoneTitle.contains(document.activeElement)) this._focusControl()
      this._zoneTitle.hidden = hide
    }
    // The error box, inside the preview or in an element of the application.
    const box = this._errorBox
    const external = this._borrowed.find(part => part.node === box)
    if (failed) {
      fillErrorBox(box, this._errors.map(({ message }) => message), { config, labels, list: ajax })
    } else if (!external) {
      box.replaceChildren()
    } else {
      box.replaceChildren(...external.children)
    }
    if (external) external.state.attribute('hidden', failed ? null : '')
    else box.hidden = !failed
    const frames = this._list?.records.length ?? 0
    if (this._defaultPreview) this._defaultPreview.hidden = frames > 0
    if (this._previewClose) this._previewClose.hidden = (this._new && !initial) || this._locked
    this._list?.setLocked(this._locked)
    if (this._previewStatus && !this._list?.loading) this._previewStatus.textContent = ''
    if (this._preview) {
      // The preview area shows the drop zone, the frames, the default content and the errors.
      this._preview.hidden = !(this._zone || frames || this._defaultPreview || (failed && this._preview.contains(box)))
    }
  }

  _syncCaption(failed) {
    const config = this._config
    const labels = this._labels
    const shown = this._shown
    // The files on the server count in the caption, as `_updateFileDetails` of the original.
    const initial = this._initialShown?.().length ?? 0
    let text
    if (this._new && !failed && initial) {
      text = config.initialCaption || this._selectedText(initial)
    } else if (this._new && !failed) {
      text = config.overwriteInitial ? '' : config.initialCaption
    } else {
      const total = shown.length + initial
      text = total === 1 && shown.length === 1 ? shown[0].name : this._selectedText(total)
    }
    const input = this._source
    const placeholder = input.getAttribute('placeholder') ??
      formatLabel(labels.msgPlaceholder, { files: this._filesWord(input.multiple ? 2 : 1) })
    if (this._caption) {
      const icon = this._caption.querySelector('.file-uplift-caption-icon')
      icon.hidden = !failed && !text
      icon.replaceChildren(...(failed || text ? [createCaptionIcon(failed, config)] : []))
      this._caption.querySelector('.file-uplift-caption-name').textContent = text || placeholder
      this._caption.classList.toggle('file-uplift-caption-placeholder', !text)
      this._caption.title = failed ? labels.msgValidationError : text
    }
    const target = this._external.captionText
    if (target) {
      if ('value' in target && target.localName !== 'button') {
        target.value = text
        this._borrowed.find(part => part.node === target).state.attribute('placeholder', placeholder)
      } else {
        target.textContent = text || placeholder
      }
    }
  }

  _trigger(name, payload) {
    return triggerEvent(this._eventTarget(), this.constructor.EVENT_KEY, name, payload)
  }

  _triggerBefore(name, payload) {
    return triggerBefore(this._eventTarget(), this.constructor.EVENT_KEY, name, payload)
  }
}

registerComponent(FileUplift)

export default FileUplift
