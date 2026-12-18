// The files already on the server (GH-7), as pure functions: the entries of the initial
// preview from the options of bootstrap-fileinput 4.4.7 (`initialPreview`,
// `initialPreviewConfig`, `initialPreviewThumbTags`, `initialPreviewDelimiter`), the URLs of
// their download and delete, and the initial preview that `getPreview()` returns.
import { isSafeUrl } from '../util/sanitizer.js'

const isObject = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value)

/** The contents of `initialPreview`: an array, or a string split by the delimiter. */
export const contentsOf = (content, delimiter = '*$$*') => {
  if (Array.isArray(content)) return content.map(item => (item === null || item === undefined ? '' : String(item)))
  if (typeof content !== 'string' || content === '') return []
  return content.split(delimiter)
}

/**
 * An entry of the initial preview: its content (markup, or with `previewAsData` a URL or a
 * text), its configuration, its tags and the name shown (`caption`, then `filename`).
 */
export const initialEntry = (content, config, tags, { asData = false, fileType = 'image' } = {}) => {
  const settings = isObject(config) ? config : {}
  const name = String(settings.caption ?? settings.filename ?? '')
  return {
    initial: true,
    file: null,
    id: null,
    content,
    config: settings,
    tags: isObject(tags) ? tags : null,
    name,
    asData: settings.previewAsData ?? asData,
    category: settings.type ?? fileType,
    status: 'initial'
  }
}

/** The entries of the initial preview of a configuration, or of an upload answer. */
export const initialEntries = ({ initialPreview, initialPreviewConfig = [], initialPreviewThumbTags = [], initialPreviewDelimiter = '*$$*', initialPreviewAsData = false, initialPreviewFileType = 'image' }) =>
  contentsOf(initialPreview, initialPreviewDelimiter)
    .map((content, index) => initialEntry(content, initialPreviewConfig?.[index], initialPreviewThumbTags?.[index], { asData: initialPreviewAsData, fileType: initialPreviewFileType }))
    .filter(entry => entry.content !== '')

/** The initial preview as the original returns it: `{ content, config, tags }`. */
export const previewOf = entries => ({
  content: entries.map(entry => entry.content),
  config: entries.map(entry => entry.config),
  tags: entries.map(entry => entry.tags ?? {})
})

const replaceTokens = (text, values) => text.replace(/\{(key|filename)\}/g, (match, name) => encodeURIComponent(values[name] ?? ''))

/**
 * The download URL of an entry: `downloadUrl` of its configuration, or
 * `initialPreviewDownloadUrl`, with `{key}` and `{filename}` filled; null without one, with
 * `downloadUrl: false`, or for a URL that is not safe.
 */
export const downloadUrlFor = (entry, { initialPreviewDownloadUrl = '' } = {}) => {
  const { config } = entry
  if (config.downloadUrl === false) return null
  const url = config.downloadUrl || initialPreviewDownloadUrl
  if (!url) return null
  const filled = replaceTokens(String(url), { key: config.key, filename: config.filename ?? config.caption })
  return isSafeUrl(filled) ? filled : null
}

/** Where an entry is deleted: `{ url, key }` from its `url` and `key`, or `deleteUrl`; null without both. */
export const deleteTargetOf = (entry, { deleteUrl = '' } = {}) => {
  const { config } = entry
  const url = config.url || deleteUrl
  if (!url || config.key === undefined || config.key === null) return null
  return { url: String(url), key: config.key }
}

/**
 * Fills the tags of `initialPreviewThumbTags` in the markup of an entry: each key (with its
 * braces, as the original) becomes its value, escaped for HTML.
 */
export const fillTags = (markup, tags) => {
  let result = String(markup)
  for (const [key, value] of Object.entries(tags ?? {})) {
    const text = String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll('\'', '&#39;')
    result = result.split(key).join(text)
  }
  return result
}

/** The attributes of `frameAttr` that a frame accepts: `title`, `data-*` and `aria-*`. */
export const frameAttributes = config => Object.entries(isObject(config.frameAttr) ? config.frameAttr : {})
  .filter(([name]) => /^(?:title|data-[\w-]+|aria-[\w-]+)$/i.test(name) && !/^data-file-uplift/i.test(name))
  .map(([name, value]) => [name, String(value)])

export { isSafeUrl }
