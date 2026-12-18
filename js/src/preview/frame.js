// DOM of the previews (GH-6): the list of frames, a frame with its content, footer, status,
// progress and actions, and the content of each category. File names are inserted as text;
// the markup of templates and icon options passes through the sanitizer.
import { classes, cleanHtml, createIcon, element } from '../field/view.js'
import { fillTemplate } from './types.js'

// The elements that a preview may contain, over the allow list of the configuration.
const MEDIA_ALLOWLIST = {
  img: ['src', 'alt', 'title', 'width', 'height'],
  video: ['src', 'controls', 'title', 'width', 'height'],
  audio: ['src', 'controls', 'title'],
  source: ['src', 'type'],
  object: ['data', 'type', 'title', 'width', 'height'],
  iframe: ['src', 'title', 'width', 'height'],
  textarea: ['readonly', 'title'],
  button: ['type', 'title'],
  pre: [],
  div: [],
  span: [],
  i: []
}

/** The allow list of the previews: the one of the configuration, with the media elements. */
export const previewAllowList = allowList => {
  const result = { ...allowList, '*': [...(allowList['*'] ?? []), 'title'] }
  for (const [name, attributes] of Object.entries(MEDIA_ALLOWLIST)) {
    result[name] = [...new Set([...(allowList[name] ?? []), ...attributes])]
  }
  return result
}

const sanitized = (html, config) => cleanHtml(html, { ...config, allowList: previewAllowList(config.allowList ?? {}) })

/** The list of frames: a list, as the files are. */
export const createThumbnails = () => element('ul', 'file-uplift-thumbnails')

// The style options of the original (`previewSettings`, `previewZoomSettings`): CSS
// properties for the content of a category, over the tokens of the theme.
const applyStyle = (node, style) => {
  for (const [property, value] of Object.entries(style ?? {})) {
    if (value !== null && value !== undefined) node.style.setProperty(property, String(value))
  }
}

/**
 * The content of a frame or of the zoom: the element of its category, or the icon. `data`
 * is the object URL, or the text read for `text` and `html`.
 */
export const createContent = ({ category, data, file, name, config, icon, iconic, style, template, tags = {}, zoom = false, pdfRenderer = null }) => {
  const wrapper = element('div', `file-uplift-frame-content file-uplift-content-${iconic ? 'other' : category}`)
  if (template) {
    const values = {
      ...tags,
      data: category === 'html' ? { raw: sanitized(data ?? '', config) } : data ?? '',
      caption: name,
      type: file?.type ?? '',
      style: ''
    }
    wrapper.innerHTML = sanitized(fillTemplate(template, values), config)
    return wrapper
  }
  let content
  if (iconic) {
    content = element('div', 'file-uplift-frame-icon')
    if (icon) {
      const custom = element('span', 'file-uplift-icon-custom', { 'aria-hidden': 'true' })
      custom.innerHTML = cleanHtml(icon, config)
      content.append(custom)
    } else {
      content.append(createIcon('file', config.previewFileIcon, config))
    }
    content.classList.add(...classes(config.previewFileIconClass))
  } else if (category === 'image') {
    content = element('img', 'file-uplift-preview-image', { src: data, alt: name })
  } else if (category === 'text') {
    content = element('textarea', 'file-uplift-preview-text', { readonly: true, 'aria-label': name })
    content.value = data ?? ''
  } else if (category === 'html') {
    content = element('div', 'file-uplift-preview-html', { role: 'region', 'aria-label': name, tabindex: '0' })
    let html = sanitized(data ?? '', config)
    if (zoom && typeof config.sanitizeZoomCache === 'function') html = config.sanitizeZoomCache(html)
    content.innerHTML = html
  } else if (category === 'pdf') {
    content = pdfRenderer ?
      element('iframe', 'file-uplift-preview-pdf', { src: pdfRenderer(data), title: name }) :
      element('object', 'file-uplift-preview-pdf', { data, type: 'application/pdf', title: name, 'aria-label': name })
    if (!pdfRenderer) content.textContent = name
  } else if (category === 'video' || category === 'audio') {
    content = element(category, `file-uplift-preview-${category}`, { controls: true, src: data, title: name, 'aria-label': name, preload: 'metadata' })
  } else {
    content = element('object', 'file-uplift-preview-object', { data, type: file?.type || null, title: name, 'aria-label': name })
    content.textContent = name
  }
  applyStyle(content, style)
  wrapper.append(content)
  return wrapper
}

// A button of a frame: `remove`, `upload` or `zoom`, with the class, icon and title of
// `fileActionSettings`, described by the name of the file.
const actionButton = (name, actions, labels, config, describedBy) => {
  const button = element('button', `file-uplift-frame-button file-uplift-frame-${name}`, {
    type: 'button',
    title: labels.fileActionSettings[`${name}Title`],
    'aria-label': labels.fileActionSettings[`${name}Title`],
    'aria-describedby': describedBy
  })
  button.classList.add(...classes(actions[`${name}Class`]))
  button.append(createIcon(`frame-${name}`, actions[`${name}Icon`], config))
  return button
}

/**
 * A frame: the content, then the footer with the name, the size, the progress, the status
 * indicator and the actions. The frame of a file refused before the upload has only the
 * remove action.
 */
export const createFrame = ({ id, name, size, content, config, labels, actions, sortable, refused = false, download = null }) => {
  const frame = element('li', 'file-uplift-frame', { id, 'data-file-uplift-status': refused ? 'error' : 'new' })
  frame.classList.add(...classes(config.frameClass))
  const captionId = `${id}-caption`
  const footer = element('div', 'file-uplift-frame-footer')
  const caption = element('div', 'file-uplift-frame-caption', { id: captionId, title: name })
  caption.textContent = name
  const sizeNode = element('div', 'file-uplift-frame-size')
  sizeNode.textContent = size
  const progress = element('div', 'file-uplift-frame-progress', { hidden: true })
  const bar = element('div', 'file-uplift-progress-bar file-uplift-progress-active', {
    role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': '0', 'aria-labelledby': captionId
  })
  // `progressThumbClass` adds the classes of the application to the bar of a frame (GH-6).
  bar.classList.add(...classes(config.progressThumbClass))
  progress.append(bar)
  const indicator = element('span', 'file-uplift-frame-indicator', { role: 'img' })
  const buttons = element('div', 'file-uplift-frame-actions')
  const parts = {}
  if (actions.showUpload && !refused) parts.upload = actionButton('upload', actions, labels, config, captionId)
  // The download of a file on the server (GH-7): a link with the name of the file.
  if (download) {
    const title = labels.fileActionSettings.downloadTitle
    parts.download = element('a', 'file-uplift-frame-button file-uplift-frame-download', {
      href: download.url, download: download.name, title, 'aria-label': title, 'aria-describedby': captionId
    })
    parts.download.classList.add(...classes(actions.downloadClass))
    parts.download.append(createIcon('frame-download', actions.downloadIcon, config))
  }
  if (actions.showZoom && !refused) parts.zoom = actionButton('zoom', actions, labels, config, captionId)
  if (actions.showRemove) parts.remove = actionButton('remove', actions, labels, config, captionId)
  if (actions.showDrag && sortable && !refused) {
    parts.drag = actionButton('drag', actions, labels, config, captionId)
    parts.drag.classList.add('file-uplift-frame-drag')
    parts.drag.setAttribute('aria-roledescription', 'sortable')
  }
  buttons.append(...Object.values(parts))
  if (config.otherActionButtons) {
    const other = element('span', 'file-uplift-frame-other')
    other.innerHTML = sanitized(fillTemplate(config.otherActionButtons, { previewId: id, fileindex: '' }), config)
    buttons.append(other)
  }
  footer.append(caption, sizeNode, progress, indicator, buttons)
  frame.append(content, footer)
  return { frame, content, caption, progress, indicator, ...parts }
}

/** The state of a frame: `new`, `loading`, `paused`, `success` or `error`, with its indicator. */
export const setFrameStatus = (record, status, { labels, actions, config, retry = true }) => {
  const { frame, indicator, upload, remove } = record
  frame.dataset.fileUpliftStatus = status
  const key = `indicator${status[0].toUpperCase()}${status.slice(1)}`
  const title = labels.fileActionSettings[`${key}Title`]
  indicator.title = title
  indicator.setAttribute('aria-label', title)
  indicator.replaceChildren(createIcon(`indicator-${status}`, actions[key], config))
  if (upload) {
    upload.hidden = status === 'success' || (status === 'error' && !retry)
    const retrying = status === 'error'
    upload.title = labels.fileActionSettings[retrying ? 'uploadRetryTitle' : 'uploadTitle']
    upload.setAttribute('aria-label', upload.title)
    upload.replaceChildren(createIcon(retrying ? 'frame-retry' : 'frame-upload', actions[retrying ? 'uploadRetryIcon' : 'uploadIcon'], config))
  }
  if (remove) {
    remove.classList.remove(...classes(actions.removeErrorClass), ...classes(actions.removeClass))
    remove.classList.add(...classes(status === 'error' ? actions.removeErrorClass || actions.removeClass : actions.removeClass))
  }
}

/** The progress of a frame: a percent, or hidden. */
export const setFrameProgress = (record, percent) => {
  const bar = record.progress.firstElementChild
  record.progress.hidden = percent === null
  if (percent === null) return
  bar.style.setProperty('--file-uplift-progress', `${percent}%`)
  bar.setAttribute('aria-valuenow', String(percent))
  bar.textContent = `${percent}%`
}
