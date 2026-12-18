// The frames of the preview (GH-6): one per file, in the order of the files waiting, with
// its object URL, the reading of text and HTML, the status and the progress of the upload,
// the actions and the sorting by drag and by keyboard. FileUplift owns the files and the
// events; this class only builds and updates the frames and reports what the user does.
import { classes, cleanHtml, element } from '../field/view.js'
import { createContent, createFrame, previewAllowList, setFrameProgress, setFrameStatus } from './frame.js'
import { deleteTargetOf, downloadUrlFor, fillTags, frameAttributes, isSafeUrl } from './initial.js'
import { canPreview, categoryOf, iconFor, readsText } from './types.js'
import { orientable } from '../util/image.js'

// The actions of each file of the original, with the classes and icons of `fileActionSettings`
// (the titles are in the labels). `showDownload` belongs to the initial preview (GH-7).
const DEFAULT_ACTIONS = {
  showRemove: true,
  showUpload: true,
  showZoom: true,
  showDrag: true,
  showDelete: null,
  showDownload: null,
  removeClass: '',
  downloadClass: '',
  downloadIcon: null,
  removeErrorClass: '',
  removeIcon: null,
  uploadClass: '',
  uploadIcon: null,
  uploadRetryIcon: null,
  zoomClass: '',
  zoomIcon: null,
  dragClass: '',
  dragIcon: null,
  indicatorNew: null,
  indicatorSuccess: null,
  indicatorError: null,
  indicatorLoading: null,
  indicatorPaused: null
}

/** The actions of a configuration: the built-in ones, with `fileActionSettings` over them. */
export const actionSettings = config => ({ ...DEFAULT_ACTIONS, ...(config.fileActionSettings ?? {}) })

// The style of a category from `previewSettings` (or `previewSettingsSmall` in a window
// narrower than 400 px, as the original) and `previewZoomSettings`.
const styleFor = (config, category, zoom) => {
  if (zoom) return config.previewZoomSettings?.[category] ?? null
  const small = typeof window !== 'undefined' && window.innerWidth < 400
  return (small ? config.previewSettingsSmall?.[category] : null) ?? config.previewSettings?.[category] ?? null
}

// The template of a category: `previewContentTemplates`, or `previewTemplates`, which here
// is the content of the frame too.
const templateFor = (config, category) => config.previewContentTemplates?.[category] ?? config.previewTemplates?.[category] ?? null

// The tokens of the templates: `previewThumbTags` and `customPreviewTags` (strings, or functions).
const tagsOf = config => {
  const tags = {}
  for (const [key, value] of Object.entries({ ...config.customPreviewTags, ...config.previewThumbTags })) {
    const text = typeof value === 'function' ? value() : value
    tags[key.replace(/^\{|\}$/g, '')] = text ?? ''
  }
  return tags
}

// The object URL of a file; without one (a DOM that cannot make it) the frame has no
// content to load and the zoom no download.
const objectUrl = file => {
  try {
    return typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : ''
  } catch {
    return ''
  }
}

export default class PreviewList {
  constructor(container, { uid, config, labels, settings, formatSize, sortable, onAction, onSort, onLoaded, onImage }) {
    this._container = container
    this._uid = uid
    this._config = config
    this._labels = labels
    this._settings = settings
    this._formatSize = formatSize
    this._sortable = sortable
    this._actions = actionSettings(config)
    this._onAction = onAction
    this._onSort = onSort
    this._onLoaded = onLoaded
    this._onImage = onImage
    this._records = []
    this._counter = 0
    this._dragged = null
    this._listeners = []
    this._listen(container, 'click', event => this._handleClick(event))
    this._listen(container, 'keydown', event => this._handleKeydown(event))
    if (sortable) {
      this._listen(container, 'pointerdown', event => this._armDrag(event))
      this._listen(container, 'dragstart', event => this._handleDragStart(event))
      this._listen(container, 'dragover', event => this._handleDragOver(event))
      this._listen(container, 'drop', event => this._handleDragEnd(event, true))
      this._listen(container, 'dragend', event => this._handleDragEnd(event, false))
    }
  }

  /** The actions of the frames, from `fileActionSettings`. */
  get actionSettings() {
    return this._actions
  }

  get records() {
    return [...this._records]
  }

  /** The record of a file waiting (or refused), by its entry. */
  find(entry) {
    return this._records.find(record => record.entry === entry) ?? null
  }

  /** The record of a frame, by its element or by its id. */
  findFrame(target) {
    return this._records.find(record => record.frame === target || record.id === target) ?? null
  }

  /**
   * A frame for a file waiting, or refused (`refused`: only the remove action). Text and
   * HTML are read with FileReader; the other categories use an object URL.
   */
  add(entry, { refused = false } = {}) {
    if (entry.initial) return this._addInitial(entry)
    const config = this._config
    const { file, name } = entry
    const id = `${this._uid}-frame-${++this._counter}`
    const category = categoryOf(file, { settings: this._settings, allowedPreviewTypes: config.allowedPreviewTypes })
    const shown = canPreview(file, category, config)
    const icon = iconFor(file.name, config)
    const iconic = !shown || (Boolean(icon) && config.preferIconicPreview)
    const url = objectUrl(file)
    const record = { entry, id, category, shown, icon, url, text: null, reader: null, status: refused ? 'error' : 'new' }
    const content = this._oriented(createContent(this._contentOptions(record, { iconic, data: readsText(category) ? '' : url })), record)
    Object.assign(record, createFrame({
      id, name, size: this._formatSize(file.size), content, config, labels: this._labels, actions: this._actions, sortable: this._sortable, refused
    }))
    setFrameStatus(record, record.status, this._statusOptions())
    // FileUplift puts the frames in their order (`reorder`), `reversePreviewOrder` included.
    this._records.push(record)
    this._container.append(record.frame)
    this._load(record, iconic)
    return record
  }

  /**
   * A frame for a file on the server (GH-7): its markup through the sanitizer, or with
   * `previewAsData` the content of its category from a safe URL; download, delete, zoom and
   * drag as its configuration and `fileActionSettings` say.
   */
  _addInitial(entry) {
    const config = this._config
    const settings = entry.config
    const id = `${this._uid}-frame-${++this._counter}`
    const media = entry.asData && !['text', 'html'].includes(entry.category)
    const url = media && isSafeUrl(entry.content) ? entry.content : ''
    const download = downloadUrlFor(entry, config)
    const record = {
      entry, id, category: entry.category, shown: true, icon: null, url, text: entry.content, reader: null, status: 'initial',
      initial: true, downloadUrl: download, downloadName: settings.filename ?? settings.caption ?? ''
    }
    const content = this._oriented(this._initialContent(record, false), record)
    const pick = (name, fallback) => settings[name] ?? this._actions[name] ?? fallback
    const actions = {
      ...this._actions,
      showUpload: false,
      showRemove: pick('showDelete', config.initialPreviewShowDelete),
      showZoom: pick('showZoom', true),
      showDrag: pick('showDrag', true)
    }
    const showDownload = pick('showDownload', true) && Boolean(download)
    Object.assign(record, createFrame({
      id, name: entry.name, size: settings.size ? this._formatSize(settings.size) : '', content, config, labels: this._labels, actions,
      sortable: this._sortable, download: showDownload ? { url: download, name: record.downloadName } : null
    }))
    record.frame.dataset.fileUpliftStatus = 'initial'
    record.frame.classList.add('file-uplift-frame-initial', ...classes(settings.frameClass))
    for (const [name, value] of frameAttributes(settings)) record.frame.setAttribute(name, value)
    record.indicator.hidden = true
    // A file that cannot be deleted (no URL or no key) keeps its button, disabled, as the original.
    record.cannotDelete = !deleteTargetOf(entry, config)
    if (record.remove && record.cannotDelete) record.remove.disabled = true
    this._records.push(record)
    this._container.append(record.frame)
    return record
  }

  // The content of a file on the server, in a frame or in the zoom.
  _initialContent(record, zoom) {
    const config = this._config
    const { entry } = record
    if (entry.asData) {
      const data = ['text', 'html'].includes(entry.category) ? entry.content : record.url
      if (data || ['text', 'html'].includes(entry.category)) {
        return createContent({
          category: entry.category, data, file: { type: entry.config.filetype ?? '' }, name: entry.name, config,
          icon: null, iconic: false, style: styleFor(config, entry.category, zoom),
          template: templateFor(config, entry.category), tags: { ...tagsOf(config), ...entry.tags }, zoom
        })
      }
      return createContent({ category: 'other', data: '', file: null, name: entry.name, config, icon: null, iconic: true, style: null, template: null })
    }
    const wrapper = element('div', `file-uplift-frame-content file-uplift-content-${entry.category}`)
    let html = cleanHtml(fillTags(entry.content, entry.tags), { ...config, allowList: previewAllowList(config.allowList ?? {}) })
    if (zoom && typeof config.sanitizeZoomCache === 'function') html = config.sanitizeZoomCache(html)
    wrapper.innerHTML = html
    return wrapper
  }

  /** Puts the frames in the order of the given entries. */
  reorder(entries) {
    const sorted = entries.map(entry => this.find(entry)).filter(Boolean)
    if (sorted.length !== this._records.length || sorted.every((record, index) => record === this._records[index])) return
    this._records = sorted
    for (const record of sorted) this._container.append(record.frame)
  }

  _contentOptions(record, { iconic, data, zoom = false }) {
    const config = this._config
    const category = record.category
    const usePdf = config.usePdfRenderer
    const renderer = category === 'pdf' && config.pdfRendererUrl && (typeof usePdf === 'function' ? usePdf() : usePdf) ?
      url => `${config.pdfRendererUrl}${config.pdfRendererUrl.includes('?') ? '&' : '?'}file=${encodeURIComponent(url)}` :
      null
    return {
      category,
      data,
      file: record.entry.file,
      name: record.entry.name,
      config,
      icon: record.icon,
      iconic,
      style: styleFor(config, iconic ? 'other' : category, zoom),
      template: iconic ? templateFor(config, 'other') : templateFor(config, category),
      tags: { ...tagsOf(config), previewId: record.id, fileindex: String(this._records.indexOf(record)), template: category },
      zoom,
      pdfRenderer: renderer
    }
  }

  // The content of text and HTML is read now; images report their loading.
  _load(record, iconic) {
    if (iconic || !readsText(record.category)) {
      const image = record.content.querySelector('img')
      if (image) {
        image.addEventListener('load', () => this._onImage(record, true), { once: true })
        image.addEventListener('error', () => this._onImage(record, false), { once: true })
      }
      this._onLoaded(record, null)
      return
    }
    const reader = new FileReader()
    record.reader = reader
    reader.addEventListener('load', () => {
      record.reader = null
      record.text = String(reader.result ?? '')
      if (!this._records.includes(record)) return
      const content = createContent(this._contentOptions(record, { iconic: false, data: record.text }))
      record.content.replaceWith(content)
      record.content = content
      this._onLoaded(record, reader)
    })
    reader.addEventListener('error', () => {
      record.reader = null
    })
    reader.readAsText(record.entry.file, this._config.textEncoding)
  }

  /** The content of a frame for the zoom, with `previewZoomSettings`. */
  zoomContent(record) {
    if (record.initial) return this._oriented(this._initialContent(record, true), record)
    const iconic = !record.shown || (Boolean(record.icon) && this._config.preferIconicZoomPreview)
    const data = readsText(record.category) ? record.text ?? '' : record.url
    return this._oriented(createContent(this._contentOptions(record, { iconic, data, zoom: true })), record)
  }

  // The EXIF orientation of the images shown (GH-8): `autoOrientImage` with
  // `rotatableFileExtensions` for a new file, `autoOrientImageInitial` for a file on the
  // server; the browser applies it with `image-orientation`, as the uploaded file has it.
  _oriented(content, record) {
    const config = this._config
    const orient = record.initial ? config.autoOrientImageInitial : orientable(record.entry.file.name, config)
    // `from-image` is the default of the browsers: only `none` is written.
    if (!orient) for (const image of content.querySelectorAll('img')) image.style.imageOrientation = 'none'
    return content
  }

  _statusOptions() {
    return { labels: this._labels, actions: this._actions, config: this._config, retry: this._config.retryErrorUploads }
  }

  setStatus(record, status) {
    record.status = status
    setFrameStatus(record, status, this._statusOptions())
  }

  setProgress(record, percent) {
    setFrameProgress(record, percent)
  }

  /** Disables the actions during a lock. */
  setLocked(locked) {
    for (const record of this._records) {
      for (const button of record.frame.querySelectorAll('.file-uplift-frame-button')) {
        // A file being deleted, or that cannot be deleted, keeps its buttons disabled (GH-7).
        button.disabled = locked || Boolean(record.busy) || (button === record.remove && Boolean(record.cannotDelete))
      }
    }
  }

  /** Removes a frame and frees its resources: reading, media, object URL. */
  remove(record) {
    const index = this._records.indexOf(record)
    if (index === -1) return
    this._records.splice(index, 1)
    this._release(record)
    record.frame.remove()
  }

  /** Removes the frames that `filter` accepts, or all of them. */
  clear(filter = () => true) {
    for (const record of this._records.filter(filter)) this.remove(record)
  }

  _release(record) {
    record.reader?.abort()
    record.reader = null
    for (const media of record.frame.querySelectorAll('video, audio')) media.pause?.()
    // The URL of a file on the server belongs to the application, not to the preview.
    if (record.url && !record.initial) URL.revokeObjectURL(record.url)
  }

  dispose() {
    for (const record of this._records) this._release(record)
    this._records = []
    for (const remove of this._listeners) remove()
    this._listeners = []
  }

  _listen(target, type, handler) {
    target.addEventListener(type, handler)
    this._listeners.push(() => target.removeEventListener(type, handler))
  }

  _recordOf(node) {
    const frame = node?.closest?.('.file-uplift-frame')
    return frame ? this.findFrame(frame) : null
  }

  _handleClick(event) {
    const button = event.target.closest?.('.file-uplift-frame-button')
    const record = this._recordOf(button)
    if (!record || button.disabled) return
    for (const action of ['remove', 'upload', 'zoom']) {
      if (button === record[action]) this._onAction(action, record, button)
    }
  }

  // The drag handle moves its frame with the arrows, as a sortable list.
  _handleKeydown(event) {
    const record = this._recordOf(event.target)
    if (!record || event.target !== record.drag) return
    const step = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[event.key]
    if (!step) return
    event.preventDefault()
    const direction = this._container.matches(':dir(rtl)') && (event.key === 'ArrowLeft' || event.key === 'ArrowRight') ? -step : step
    this.move(record, this._records.indexOf(record) + direction, { focus: true })
  }

  /**
   * Moves a frame to a new position and reports the change (`report`); out of the list,
   * nothing. A drag reports once, when it ends.
   */
  move(record, index, { focus = false, report = true } = {}) {
    const from = this._records.indexOf(record)
    if (from === -1 || index < 0 || index >= this._records.length || index === from) return false
    this._records.splice(from, 1)
    this._records.splice(index, 0, record)
    const next = this._records[index + 1]
    this._container.insertBefore(record.frame, next ? next.frame : null)
    if (focus) record.drag?.focus()
    if (report) this._onSort(record, from, index)
    return true
  }

  // Native drag: only from the handle, so that text and media stay selectable.
  _armDrag(event) {
    const record = this._recordOf(event.target)
    for (const item of this._records) item.frame.draggable = false
    if (record && record.drag?.contains(event.target)) record.frame.draggable = true
  }

  _handleDragStart(event) {
    const record = this._recordOf(event.target)
    if (!record || !record.frame.draggable) return
    this._dragged = record
    this._dragFrom = this._records.indexOf(record)
    record.frame.classList.add('file-uplift-frame-dragging')
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', record.id)
  }

  _handleDragOver(event) {
    if (!this._dragged) return
    // A frame being sorted, not a file: the drop zone must not take it.
    event.preventDefault()
    event.stopPropagation()
    event.dataTransfer.dropEffect = 'move'
    const target = this._recordOf(event.target)
    if (!target || target === this._dragged) return
    // The frames flow in rows: the second half of a frame places the dragged one after it.
    const box = target.frame.getBoundingClientRect()
    const after = (event.clientX - box.left) > box.width / 2 !== this._container.matches(':dir(rtl)')
    const from = this._records.indexOf(this._dragged)
    let index = this._records.indexOf(target) + (after ? 1 : 0)
    if (index > from) index--
    if (index !== from) this.move(this._dragged, index, { report: false })
  }

  _handleDragEnd(event, dropped) {
    if (!this._dragged) return
    if (dropped) {
      event.preventDefault()
      event.stopPropagation()
    }
    const record = this._dragged
    record.frame.classList.remove('file-uplift-frame-dragging')
    record.frame.draggable = false
    this._dragged = null
    const index = this._records.indexOf(record)
    if (index !== this._dragFrom && index !== -1) this._onSort(record, this._dragFrom, index)
  }
}
