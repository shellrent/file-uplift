// Validation of the selected files (GH-2), as pure functions: the rules of
// bootstrap-fileinput 4.4.7 (`_change`, `readFiles`, `_checkDimensions`), with the sizes in
// the kilobytes of `bytesToKB` (5.x). A check returns null, or an error with the key of its
// text in the labels and the message, whose placeholders are filled as text.
import { formatLabel } from './labels.js'
import { formatNumber, toKB } from './size.js'

const matches = (value, pattern) => pattern.test(String(value ?? ''))

/**
 * The rules that recognize a type of file from its MIME type or its name, as the
 * `fileTypeSettings` of 4.4.7 without `flash`. `audio` reads the MIME type where the
 * original read the name twice.
 */
export const DEFAULT_FILE_TYPE_SETTINGS = Object.freeze({
  image: (type, name) => (matches(type, /image.*/) && !matches(type, /(tiff?|wmf)$/i)) || matches(name, /\.(gif|png|jpe?g)$/i),
  html: (type, name) => matches(type, /text\/html/) || matches(name, /\.(htm|html)$/i),
  office: (type, name) => matches(type, /(word|excel|powerpoint|office|iwork-pages|tiff?)$/i) ||
    matches(name, /\.(rtf|docx?|xlsx?|pptx?|pps|potx?|ods|odt|pages|ai|dxf|ttf|tiff?|wmf|e?ps)$/i),
  text: (type, name) => matches(type, /text.*/) || matches(name, /\.(xml|javascript)$/i) ||
    matches(name, /\.(txt|md|csv|nfo|ini|json|php|js|css)$/i),
  video: (type, name) => matches(type, /video.*/) &&
    (matches(type, /(ogg|mp4|mp?g|mov|webm|3gp)$/i) || matches(name, /\.(og?|mp4|webm|mp?g|mov|3gp)$/i)),
  audio: (type, name) => matches(type, /audio.*/) &&
    (matches(type, /(ogg|mp3|mp?g|wav)$/i) || matches(name, /\.(og?|mp3|mp?g|wav)$/i)),
  pdf: (type, name) => type === 'application/pdf' || matches(name, /\.(pdf)$/i),
  object: () => true,
  other: () => true
})

/** The type rules of a configuration: the built-in ones, with the given keys over them. */
export const fileTypeSettings = custom => {
  const settings = { ...DEFAULT_FILE_TYPE_SETTINGS }
  for (const [type, rule] of Object.entries(custom ?? {})) {
    if (typeof rule === 'function') settings[type] = rule
  }
  return settings
}

/** The default `slugCallback`: the characters of the original become `_`. */
export const slug = text => String(text ?? '').replace(/[[\]/{}:;#%=()*+?\\^$|<>&"']/g, '_')

/** The default `generateFileId`: the size and the letters, digits, `_` and `-` of the name. */
export const fileId = file => {
  if (!file) return null
  const path = String(file.webkitRelativePath || file.name || '')
  return path ? `${file.size}-${path.replace(/[^0-9a-zA-Z_-]/g, '')}` : null
}

const extensionList = extensions => (extensions ?? [])
  .map(extension => String(extension).trim().replace(/^\./, ''))
  .filter(Boolean)

const escapeRegExp = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** The `accept` attribute for `allowedFileExtensions`: `.jpg,.png`, or null without extensions. */
export const acceptFor = extensions => {
  const list = extensionList(extensions)
  return list.length ? list.map(extension => `.${extension}`).join(',') : null
}

const error = (labels, key, values) => ({ key, message: formatLabel(labels[key], values) })

/**
 * The checks of one file, in the order of the original: name, maximum and minimum size,
 * then the types (`allowedFileTypes`) or, when there are none, the extensions
 * (`allowedFileExtensions`). `name` is the name after `slugCallback`. `minFileSize` refuses
 * the files up to that size, as the original: 0 refuses empty files, a negative number
 * none.
 */
export const validateFile = (file, { name, labels, locale = 'default', bytesToKB = 1024, maxFileSize = 0, minFileSize = 0, allowedFileTypes = null, allowedFileExtensions = null, settings = DEFAULT_FILE_TYPE_SETTINGS }) => {
  if (!name) {
    return error(labels, 'msgInvalidFileName', { name: file.name })
  }
  const size = toKB(file.size, bytesToKB)
  const values = { name, size: formatNumber(size, locale) }
  if (maxFileSize > 0 && size > maxFileSize) {
    return error(labels, 'msgSizeTooLarge', { ...values, maxSize: formatNumber(maxFileSize, locale) })
  }
  if (size <= minFileSize) {
    return error(labels, 'msgSizeTooSmall', { ...values, minSize: formatNumber(minFileSize, locale) })
  }
  const types = allowedFileTypes ?? []
  if (types.length) {
    if (!types.some(type => typeof settings[type] === 'function' && settings[type](file.type, name))) {
      const names = types.map(type => labels.msgFileTypes?.[type] ?? type).join(', ')
      return error(labels, 'msgInvalidFileType', { name, types: names })
    }
    return null
  }
  const extensions = extensionList(allowedFileExtensions)
  if (extensions.length && !new RegExp(`\\.(${extensions.map(escapeRegExp).join('|')})$`, 'i').test(name)) {
    return error(labels, 'msgInvalidFileExtension', { name, extensions: extensions.join(', ') })
  }
  return null
}

/** Whether a file has to be measured: a limit on the dimensions and an image type. */
export const needsDimensions = (file, name, { minImageWidth, minImageHeight, maxImageWidth, maxImageHeight, resizeImage = false, settings = DEFAULT_FILE_TYPE_SETTINGS }) => {
  const limits = [minImageWidth, minImageHeight, ...(resizeImage ? [] : [maxImageWidth, maxImageHeight])]
  return limits.some(limit => limit !== null && limit !== undefined) && Boolean(settings.image?.(file.type, name))
}

/**
 * The dimensions of an image against the limits, as `_checkDimensions`: minimum width and
 * height, then the maximum ones unless the image is resized before the upload (`resizeImage`, GH-8).
 */
export const validateDimensions = ({ width, height }, { name, labels, minImageWidth = null, minImageHeight = null, maxImageWidth = null, maxImageHeight = null, resizeImage = false }) => {
  const checks = [
    ['msgImageWidthSmall', minImageWidth, limit => width >= limit],
    ['msgImageHeightSmall', minImageHeight, limit => height >= limit],
    ...(resizeImage ? [] : [
      ['msgImageWidthLarge', maxImageWidth, limit => width <= limit],
      ['msgImageHeightLarge', maxImageHeight, limit => height <= limit]
    ])
  ]
  for (const [key, limit, valid] of checks) {
    if (limit !== null && limit !== undefined && !valid(limit)) {
      return error(labels, key, { name, size: limit })
    }
  }
  return null
}

/**
 * The number of files against `maxFileCount`, as `_change`: `selected` are the new files,
 * `stacked` those already waiting (asynchronous upload only). With `autoReplace` the new
 * files replace the old ones (`replace`), unless they are too many by themselves.
 */
export const validateCount = ({ selected, stacked = 0, maxFileCount = 0, autoReplace = false, labels }) => {
  const total = stacked + selected
  if (maxFileCount > 0 && total > maxFileCount) {
    if (!autoReplace || selected > maxFileCount) {
      const n = autoReplace ? selected : total
      return { error: error(labels, 'msgFilesTooMany', { n, m: maxFileCount }), replace: false }
    }
    return { error: null, replace: true }
  }
  return { error: null, replace: false }
}
