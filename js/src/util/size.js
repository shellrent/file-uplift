// Sizes of files (GH-2): bytes to kilobytes with `bytesToKB` (5.x; 4.4.7 divided by 1000)
// and numbers formatted with Intl.NumberFormat in the language of the component, instead
// of the `toFixed(2)` of the original.

const UNITS = ['B', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB']

// As 5.x, a missing or non-positive `bytesToKB` counts as 1024.
const kilobyte = bytesToKB => (Number.isFinite(bytesToKB) && bytesToKB > 0 ? bytesToKB : 1024)

const formats = new Map()

/** A number with at most two decimals, in `locale` ('default' is the language of the runtime). */
export const formatNumber = (value, locale = 'default') => {
  const key = locale === 'default' ? '' : locale
  if (!formats.has(key)) {
    formats.set(key, new Intl.NumberFormat(key || undefined, { maximumFractionDigits: 2 }))
  }
  return formats.get(key).format(value)
}

/** The size of a file in kilobytes. */
export const toKB = (bytes, bytesToKB = 1024) => (Number(bytes) || 0) / kilobyte(bytesToKB)

/**
 * A size for people: the result of `fileSizeGetter(bytes)` when it is a function, otherwise
 * the number in the largest unit it reaches (`1,5 MB`), as `_getSize` of 5.x. An invalid
 * size gives an empty string.
 */
export const formatSize = (bytes, { locale = 'default', bytesToKB = 1024, fileSizeGetter = null } = {}) => {
  const size = typeof bytes === 'number' ? bytes : Number.parseFloat(bytes)
  if (!Number.isFinite(size)) {
    return ''
  }
  if (typeof fileSizeGetter === 'function') {
    return String(fileSizeGetter(size))
  }
  const base = kilobyte(bytesToKB)
  let value = size
  let unit = 0
  while (value >= base && unit < UNITS.length - 1) {
    value /= base
    unit++
  }
  return `${formatNumber(value, locale)} ${UNITS[unit]}`
}
