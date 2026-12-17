// DOM of the field (GH-2): caption, buttons, browse area, drop zone, error box and live
// region. These functions only create nodes from the configuration and the labels; the
// state, the events and the API stay in FileUplift. Texts are inserted as text; the
// markup of the icon options passes through the sanitizer.
import { DefaultAllowlist, sanitizeHtml } from '../util/sanitizer.js'

export const element = (name, className, attributes = {}) => {
  const node = document.createElement(name)
  if (className) node.className = className
  for (const [key, value] of Object.entries(attributes)) {
    if (value !== null && value !== undefined && value !== false) node.setAttribute(key, value === true ? '' : value)
  }
  return node
}

/** The class names of an option that adds classes of the application. */
export const classes = value => String(value ?? '').split(/\s+/).filter(Boolean)

const addClasses = (node, value) => {
  node.classList.add(...classes(value))
  return node
}

/** HTML of an option, always through the sanitizer unless `sanitize` is false. */
export const cleanHtml = (html, config) => (config.sanitize ?
  sanitizeHtml(html, config.allowList ?? DefaultAllowlist, config.sanitizeFn) :
  html)

/**
 * An icon: the SVG of the theme (a mask painted with the color of the text), or the markup
 * of an icon option (`browseIcon`, `removeIcon`…) when it is a string.
 */
export const createIcon = (name, markup, config) => {
  if (typeof markup === 'string') {
    const custom = element('span', `file-uplift-icon-custom file-uplift-icon-${name}`, { 'aria-hidden': 'true' })
    custom.innerHTML = cleanHtml(markup, config)
    return custom
  }
  return element('span', `file-uplift-icon file-uplift-icon-${name}`, { 'aria-hidden': 'true' })
}

const buttonLabel = (text, config, id) => {
  const node = addClasses(element('span', 'file-uplift-button-label', { id }), config.buttonLabelClass)
  node.textContent = text
  return node
}

/** The clear button (`showRemove`), hidden until there is something to clear. */
export const createRemoveButton = (config, labels) => {
  const button = addClasses(element('button', 'file-uplift-button file-uplift-remove', {
    type: 'button',
    title: labels.removeTitle,
    tabindex: config.tabIndexConfig?.remove ?? null
  }), config.removeClass)
  button.append(createIcon('remove', config.removeIcon, config), buttonLabel(labels.removeLabel, config))
  return button
}

/**
 * The browse area (`showBrowse`): it looks like a button, and the native input placed in it
 * by the component covers it, so that a click or the keyboard reach the file dialog of
 * the browser without a script.
 */
export const createBrowse = (ids, config, labels) => {
  const browse = addClasses(element('span', 'file-uplift-button file-uplift-browse'), config.browseClass)
  browse.append(createIcon('browse', config.browseIcon, config), buttonLabel(labels.browseLabel, config, ids.browseLabel))
  return browse
}

/** The caption: an icon and the name of the selected file, or the number of files. */
export const createCaption = (ids, config) => {
  const caption = addClasses(element('div', 'file-uplift-caption', { id: ids.caption }), config.captionClass)
  caption.append(element('span', 'file-uplift-caption-icon', { hidden: true }), element('span', 'file-uplift-caption-name'))
  return caption
}

/** The icon of the caption: a file, or the validation error (`msgValidationErrorIcon`). */
export const createCaptionIcon = (error, config) => {
  if (!error) {
    return createIcon('file', null, config)
  }
  const wrapper = addClasses(element('span', 'file-uplift-caption-error'), config.msgValidationErrorClass)
  wrapper.append(createIcon('error', config.msgValidationErrorIcon, config))
  return wrapper
}

/**
 * The drop zone, inside the preview. When a click opens the file dialog
 * (`browseOnZoneClick`) its title is a button, reachable with the keyboard.
 */
export const createDropZone = ({ clickable }) => element('div', `file-uplift-drop-zone${clickable ? ' file-uplift-drop-zone-clickable' : ''}`)

export const createDropZoneTitle = (text, config, { clickable }) => {
  const title = addClasses(element(clickable ? 'button' : 'div', 'file-uplift-drop-zone-title', clickable ? { type: 'button' } : {}), config.dropZoneTitleClass)
  title.textContent = text
  return title
}

/** The preview area: in this task it holds the drop zone and the error box. */
export const createPreview = config => addClasses(element('div', 'file-uplift-preview'), config.previewClass)

/** The error box of the theme, hidden while there are no errors. */
export const createErrorBox = (ids, config) => addClasses(element('div', 'file-uplift-error', { id: ids.error, hidden: true }), config.msgErrorClass)

/**
 * The content of the error box: the close button (`errorCloseButton`: null for the theme
 * icon, a string for the markup of its icon, '' for none) and the messages, as text. The
 * messages of an asynchronous upload are a list, as in the original.
 */
export const fillErrorBox = (box, messages, { config, labels, list }) => {
  const nodes = []
  if (config.errorCloseButton !== '') {
    const close = element('button', 'file-uplift-error-close', { type: 'button', 'aria-label': labels.closeTitle, title: labels.closeTitle })
    close.append(createIcon('close', config.errorCloseButton, config))
    nodes.push(close)
  }
  if (list) {
    const items = element('ul', 'file-uplift-error-list')
    for (const message of messages) {
      const item = element('li')
      item.textContent = message
      items.append(item)
    }
    nodes.push(items)
  } else {
    const text = element('div', 'file-uplift-error-message')
    text.textContent = messages.join(' ')
    nodes.push(text)
  }
  box.replaceChildren(...nodes)
}

/** The region that announces the errors to screen readers. */
export const createLiveRegion = ids => element('div', 'file-uplift-live', { id: ids.live, 'aria-live': 'polite', 'aria-atomic': 'true' })
