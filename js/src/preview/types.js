// Which preview a file gets (GH-6), as pure functions: the category of its content, whether
// its content is shown or only an icon, and the icon of its extension. The rules are those
// of bootstrap-fileinput 4.4.7 (`_parseFileType`, `_getPreviewIcon`) with the limits of 5.x
// (`_canPreview`: allowed and disabled types, MIME types and extensions, size).
import { toKB } from '../util/size.js'

/**
 * The categories that show their content when `allowedPreviewTypes` is null: those of the
 * original without `flash`, `office` (its viewer needs a public URL) and `object` (whose
 * rule matches every file).
 */
export const DEFAULT_PREVIEW_TYPES = Object.freeze(['image', 'html', 'text', 'video', 'audio', 'pdf'])

// Every category a file can belong to, in the order of the original.
const CATEGORIES = ['image', 'html', 'text', 'video', 'audio', 'pdf', 'office', 'object']

const extensionOf = name => {
  const index = String(name ?? '').lastIndexOf('.')
  return index > 0 ? name.slice(index + 1) : ''
}

const listed = (list, value) => Array.isArray(list) && list.some(item => String(item).toLowerCase() === String(value).toLowerCase())

const allowedTypes = types => {
  if (types === false) return []
  if (types === true) return CATEGORIES
  return Array.isArray(types) ? types : DEFAULT_PREVIEW_TYPES
}

/**
 * The category of a file: the first of the allowed types whose rule of `fileTypeSettings`
 * matches, then any other known one, otherwise `other`. A file of the category `object`
 * matches every rule, so it is chosen only when allowed.
 */
export const categoryOf = ({ type = '', name = '' }, { settings, allowedPreviewTypes = null } = {}) => {
  if (type === 'application/text-plain') return 'text'
  const allowed = allowedTypes(allowedPreviewTypes)
  for (const category of [...allowed, ...CATEGORIES.filter(item => !allowed.includes(item) && item !== 'object')]) {
    if (typeof settings[category] === 'function' && settings[category](type, name)) return category
  }
  return 'other'
}

/**
 * Whether the content of a file is shown, as `_canPreview` of 5.x: an allowed type, MIME
 * type or extension, and none of the disabled ones, within `maxFilePreviewSize` (KB). The
 * extensions of `alwaysPreviewFileExtensions` skip the limits.
 */
export const canPreview = ({ type = '', name = '', size = 0 }, category, options) => {
  const {
    allowedPreviewTypes = null, allowedPreviewMimeTypes = null, allowedPreviewExtensions = null,
    disabledPreviewTypes = null, disabledPreviewMimeTypes = null, disabledPreviewExtensions = null,
    alwaysPreviewFileExtensions = [], maxFilePreviewSize = 0, bytesToKB = 1024
  } = options
  const extension = extensionOf(name)
  if (category === 'other') return false
  if (extension && listed(alwaysPreviewFileExtensions, extension)) return true
  const disabled = listed(disabledPreviewTypes, category) || listed(disabledPreviewMimeTypes, type) ||
    (extension && listed(disabledPreviewExtensions, extension)) ||
    (maxFilePreviewSize > 0 && toKB(size, bytesToKB) > maxFilePreviewSize)
  if (disabled) return false
  return allowedTypes(allowedPreviewTypes).includes(category) || listed(allowedPreviewMimeTypes, type) ||
    Boolean(extension && listed(allowedPreviewExtensions, extension))
}

/**
 * The icon of a file by extension: `previewFileIconSettings[extension]` (markup), or the
 * icon of the first key of `previewFileExtSettings` whose function accepts the extension;
 * null for the default icon.
 */
export const iconFor = (name, { previewFileIconSettings = {}, previewFileExtSettings = {} } = {}) => {
  const extension = extensionOf(name)
  if (!extension) return null
  const icons = previewFileIconSettings ?? {}
  let icon = icons[extension] ?? icons[extension.toLowerCase()] ?? null
  for (const [key, accepts] of Object.entries(previewFileExtSettings ?? {})) {
    if (icons[key] && typeof accepts === 'function' && accepts(extension)) {
      icon = icons[key]
      break
    }
  }
  return typeof icon === 'string' ? icon : null
}

/** How a category is read: as text, or through an object URL. */
export const readsText = category => category === 'text' || category === 'html'

/**
 * Fills the `{token}` of a template with values that are escaped for HTML; a token without
 * a value stays as it is. Used by the content templates (`previewContentTemplates`).
 */
export const fillTemplate = (template, values) => String(template).replace(/\{(\w+)\}/g, (match, key) => {
  if (!Object.hasOwn(values, key) || values[key] === null || values[key] === undefined) return match
  return values[key].raw ?? String(values[key])
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll('\'', '&#39;')
})
