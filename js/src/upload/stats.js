// Speed and remaining time of an upload (GH-12), as pure functions of the bytes sent. The
// speed is the average of the last seconds, instead of the sorted log multiplied by 64 of
// 5.5.4; `bitrateUpdateDelay` says how often it changes, so that the text can be read.
import { formatSize } from '../util/size.js'

// The seconds of the average, in milliseconds.
const WINDOW = 5000
const UNITS = [['day', 86400], ['hour', 3600], ['minute', 60], ['second', 1]]

/**
 * The statistics of an upload of `total` bytes, `loaded` of which are already on the server.
 * `update(loaded)` returns `{ loaded, total, elapsed, bps, pendingBytes, pendingTime }`:
 * seconds, and bytes per second; `pendingTime` is null until the speed is known.
 */
export const createStats = ({ total, loaded: base = 0, updateDelay = 500, now = () => performance.now() }) => {
  const started = now()
  const samples = [{ time: started, loaded: base }]
  let computed = started
  let bps = 0
  return {
    update(loaded) {
      const time = now()
      samples.push({ time, loaded })
      while (samples.length > 2 && time - samples[0].time > WINDOW) samples.shift()
      if (time > computed && time - computed >= updateDelay) {
        computed = time
        bps = Math.max(0, (loaded - samples[0].loaded) / ((time - samples[0].time) / 1000))
      }
      const pendingBytes = Math.max(0, total - loaded)
      return { loaded, total, elapsed: (time - started) / 1000, bps, pendingBytes, pendingTime: bps > 0 ? Math.ceil(pendingBytes / bps) : null }
    }
  }
}

/** A duration for people, in its two largest units: `2m 5s`, in the language of the component. */
export const formatDuration = (seconds, locale = 'default') => {
  let rest = Math.max(0, Math.round(Number(seconds) || 0))
  const parts = []
  for (const [unit, size] of UNITS) {
    const value = Math.floor(rest / size)
    rest -= value * size
    if (value || (unit === 'second' && !parts.length)) {
      parts.push(new Intl.NumberFormat(locale === 'default' ? undefined : locale, { style: 'unit', unit, unitDisplay: 'narrow' }).format(value))
    } else if (parts.length) {
      break
    }
    if (parts.length === 2) break
  }
  return parts.join(' ')
}

/** A speed for people: `1.5 MB/s`. */
export const formatSpeed = (bps, options) => `${formatSize(bps, options)}/s`
