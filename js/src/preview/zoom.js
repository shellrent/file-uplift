// The zoom of a preview (GH-6): a native modal <dialog> instead of the Bootstrap modal of
// the original (decision of 2026-12-17), with the heading, the name of the file, previous and
// next, header, fullscreen and borderless toggles, download and close. The arrows move between
// the files, Escape closes, and the focus goes back to the zoom button.
import { classes, createIcon, element } from '../field/view.js'

const TOGGLES = ['toggleheader', 'fullscreen', 'borderless']

// The elements whose arrows belong to themselves, not to the navigation.
const KEEPS_ARROWS = 'textarea, video, audio, input, select, [role="region"]'

export default class Zoom {
  constructor(host, { uid, config, labels, list, trigger }) {
    this._host = host
    this._uid = uid
    this._config = config
    this._labels = labels
    this._list = list
    this._trigger = trigger
    this._dialog = null
    this._record = null
    this._opener = null
  }

  get open() {
    return Boolean(this._dialog?.open)
  }

  _button(type) {
    const config = this._config
    const title = this._labels.previewZoomButtonTitles[type]
    const button = element('button', `file-uplift-zoom-button file-uplift-zoom-${type}`, { type: 'button', title, 'aria-label': title })
    button.classList.add(...classes(config.previewZoomButtonClasses?.[type]))
    if (TOGGLES.includes(type)) button.setAttribute('aria-pressed', 'false')
    const icon = config.previewZoomButtonIcons?.[type]
    button.append(createIcon(`zoom-${type}`, typeof icon === 'string' ? icon : null, config))
    return button
  }

  _build() {
    const ids = { heading: `${this._uid}-zoom-heading`, title: `${this._uid}-zoom-title` }
    const dialog = element('dialog', 'file-uplift-zoom', { 'aria-labelledby': `${ids.heading} ${ids.title}` })
    const header = element('div', 'file-uplift-zoom-header')
    const heading = element('h2', 'file-uplift-zoom-heading', { id: ids.heading })
    heading.textContent = this._labels.msgZoomModalHeading
    const title = element('span', 'file-uplift-zoom-title', { id: ids.title })
    const actions = element('div', 'file-uplift-zoom-actions')
    const download = element('a', 'file-uplift-zoom-button file-uplift-zoom-download', {
      title: this._labels.fileActionSettings.downloadTitle, 'aria-label': this._labels.fileActionSettings.downloadTitle
    })
    download.append(createIcon('zoom-download', null, this._config))
    const buttons = Object.fromEntries(['prev', 'next', ...TOGGLES, 'close'].map(type => [type, this._button(type)]))
    actions.append(download, buttons.toggleheader, buttons.fullscreen, buttons.borderless, buttons.close)
    header.append(heading, title, actions)
    const body = element('div', 'file-uplift-zoom-body')
    body.style.setProperty('--file-uplift-zoom-height', `${this._config.zoomModalHeight}px`)
    const content = element('div', 'file-uplift-zoom-content')
    body.append(buttons.prev, content, buttons.next)
    dialog.append(header, body)
    this._parts = { dialog, title, download, content, ...buttons }
    buttons.close.addEventListener('click', () => this.close())
    buttons.prev.addEventListener('click', () => this.step(-1))
    buttons.next.addEventListener('click', () => this.step(1))
    buttons.toggleheader.addEventListener('click', () => this._toggle('toggleheader', 'file-uplift-zoom-headerless'))
    buttons.borderless.addEventListener('click', () => this._toggle('borderless', 'file-uplift-zoom-borderless'))
    buttons.fullscreen.addEventListener('click', () => this._fullscreen())
    dialog.addEventListener('keydown', event => this._handleKeydown(event))
    // Escape: the native dialog closes after `cancel`.
    dialog.addEventListener('cancel', () => this._trigger('filezoomhide', this._payload()))
    dialog.addEventListener('close', () => this._closed())
    dialog.addEventListener('fullscreenchange', () => this._pressed('fullscreen', document.fullscreenElement === dialog))
    // The dialog lives in the host of the field, which may be rebuilt: `host` is a function.
    this._host().append(dialog)
    this._dialog = dialog
  }

  _payload() {
    return { previewId: this._record?.id ?? null, dialog: this._dialog }
  }

  /** Opens the zoom on a frame; `opener` gets the focus back when it closes. */
  show(record, opener = null) {
    if (!this._dialog) this._build()
    this._opener = opener
    this._render(record)
    if (this._dialog.open) return
    this._trigger('filezoomshow', this._payload())
    if (!this._dialog) return
    this._dialog.showModal()
    this._parts.close.focus()
    this._trigger('filezoomshown', this._payload())
  }

  _render(record) {
    const parts = this._parts
    this._record = record
    parts.title.textContent = record.entry.name
    // A file on the server downloads from its download URL (GH-7), a new one from its object URL.
    const href = record.initial ? record.downloadUrl : record.url
    parts.download.hidden = !href
    if (href) parts.download.href = href
    else parts.download.removeAttribute('href')
    parts.download.download = record.initial ? record.downloadName : record.entry.file.name
    parts.content.replaceChildren(this._list.zoomContent(record))
    const records = this._list.records
    const index = records.indexOf(record)
    parts.prev.hidden = parts.next.hidden = records.length < 2
    parts.prev.disabled = index <= 0
    parts.next.disabled = index >= records.length - 1
  }

  /** Moves to the previous (-1) or the next (1) file. */
  step(direction) {
    const records = this._list.records
    const index = records.indexOf(this._record)
    const target = records[index + direction]
    if (!target) return
    const previous = this._payload()
    this._render(target)
    // The button pressed may be disabled at the end: the focus stays in the dialog.
    if (document.activeElement?.disabled) this._parts.close.focus()
    this._trigger(direction < 0 ? 'filezoomprev' : 'filezoomnext', previous)
  }

  /** Follows the list: a frame removed or moved while the zoom is open. */
  refresh() {
    if (!this.open) return
    if (this._list.records.includes(this._record)) this._render(this._record)
    else this.close()
  }

  close() {
    if (!this._dialog?.open) return
    this._trigger('filezoomhide', this._payload())
    this._dialog?.close()
  }

  _closed() {
    // The close event of a dialog removed by dispose() arrives later: nothing to do.
    if (!this._parts) return
    if (document.fullscreenElement === this._dialog) document.exitFullscreen?.()
    this._parts.content.replaceChildren()
    const payload = this._payload()
    this._record = null
    // The focus goes back to the zoom button, or to the frame when the button is gone.
    if (this._opener?.isConnected) this._opener.focus()
    this._opener = null
    this._trigger('filezoomhidden', payload)
  }

  _toggle(type, className) {
    const on = this._dialog.classList.toggle(className)
    this._pressed(type, on)
  }

  _pressed(type, on) {
    this._parts[type].setAttribute('aria-pressed', String(on))
  }

  async _fullscreen() {
    const dialog = this._dialog
    try {
      if (document.fullscreenElement === dialog) await document.exitFullscreen()
      else await dialog.requestFullscreen?.()
    } catch {
      // A browser that refuses the full screen keeps the dialog as it is.
    }
  }

  _handleKeydown(event) {
    if (event.target.closest?.(KEEPS_ARROWS)) return
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    if (!step) return
    event.preventDefault()
    this.step(this._dialog.matches(':dir(rtl)') ? -step : step)
  }

  dispose() {
    if (this._dialog?.open) this._dialog.close()
    this._dialog?.remove()
    this._dialog = null
    this._parts = null
  }
}
