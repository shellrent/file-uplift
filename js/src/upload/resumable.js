// Resumable uploads (GH-12): a file sent in chunks, each with its own request, with the
// format of bootstrap-fileinput 5.5.4. Independent of the field, which gives the functions
// that send a request and raise the events. The chunks already received stay in `state`,
// so that an upload that was paused, or that failed, sends only the missing ones.

/** The options of `resumableUploadOptions`, with the defaults of 5.5.4. */
export const RESUMABLE_OPTIONS = Object.freeze({
  fallback: null, testUrl: null, chunkSize: 2048, maxThreads: 4, maxRetries: 3, showErrorLog: true, retainErrorHistory: false, skipErrorsAndProceed: false
})

export const resumableOptions = options => ({ ...RESUMABLE_OPTIONS, ...(options ?? {}) })

/** Checks the numbers of `resumableUploadOptions`; returns the name of the wrong one, or null. */
export const invalidResumableOption = options => {
  const { chunkSize, maxThreads, maxRetries } = resumableOptions(options)
  if (!(Number.isFinite(chunkSize) && chunkSize > 0)) return 'chunkSize'
  if (!(Number.isInteger(maxThreads) && maxThreads > 0)) return 'maxThreads'
  if (!(Number.isInteger(maxRetries) && maxRetries >= 0)) return 'maxRetries'
  return null
}

/** The chunks of a file: their size in bytes and their number, at least one (an empty file). */
export const chunksOf = (size, { chunkSize, bytesToKB = 1024 }) => {
  const bytes = Math.max(1, Math.round(chunkSize * bytesToKB))
  return { chunkSize: bytes, chunkCount: Math.max(1, Math.ceil(size / bytes)) }
}

/** The identifier of a file in the requests, as 5.5.4: its size and its path, or its name. */
export const chunkFileId = file => `${file.size}_${encodeURIComponent(file.webkitRelativePath || file.name).replace(/%/g, '_')}`

/** The size of a chunk: the last one is shorter. */
export const chunkLength = (index, size, chunkSize) => Math.max(0, Math.min(size, (index + 1) * chunkSize) - index * chunkSize)

// The fields of a request, with the names of `uploadParamNames`.
const append = (formData, fields, names) => {
  for (const [key, value] of Object.entries(fields)) {
    if (Array.isArray(value)) formData.append(names?.[key] || key, value[0], value[1])
    else formData.append(names?.[key] || key, String(value))
  }
}

/** The chunks that the answer of `testUrl` declares already on the server, null without a list. */
export const chunksUploaded = (response, chunkCount, names) => {
  const list = response?.[names?.chunksUploaded || 'chunksUploaded']
  if (!Array.isArray(list)) return null
  return list.map(Number).filter(index => Number.isInteger(index) && index >= 0 && index < chunkCount)
}

/**
 * Sends the missing chunks, at most `threads` at a time; a failed one goes back to the end of
 * the queue until it has failed more than `retries` times. The last chunk goes alone, after
 * the others: its answer, the one of the complete file, is then always the last (in 5.5.4
 * another answer could come after it). `send(index, retry)` resolves with
 * the result of a request, or with null when the upload has stopped. Resolves with
 * `{ status }`: `success`, `stopped`, or `error` with the `result` of the last failure.
 */
export const sendChunks = ({ count, received, threads, retries, send }) => new Promise(resolve => {
  const queue = []
  for (let index = 0; index < count; index++) {
    if (!received.has(index)) queue.push({ index, retry: 0 })
  }
  let active = 0
  let settled = false
  const settle = outcome => {
    settled = true
    resolve(outcome)
  }
  const next = () => {
    if (received.size >= count) {
      settle({ status: 'success' })
      return
    }
    while (active < threads && queue.length && !(queue.length === 1 && active > 0)) {
      const { index, retry } = queue.shift()
      active++
      send(index, retry).then(result => {
        active--
        if (settled) return
        if (!result || result.aborted) {
          settle({ status: 'stopped', result })
          return
        }
        if (result.success) {
          received.add(index)
        } else if (retry >= retries) {
          settle({ status: 'error', result })
          return
        } else {
          queue.push({ index, retry: retry + 1 })
        }
        next()
      })
    }
  }
  next()
})

/**
 * Uploads a file in chunks:
 *
 * - `file`, `fileId` and `name` identify it; `blob` is its content (`preProcessUpload`);
 * - `state` keeps `{ chunkSize, received, response, loaded }` between an upload and its resume;
 * - `post(url, formData, chunk, onProgress)` sends a request and resolves with
 *   `{ result, answer }`, or null when the upload has stopped;
 * - `emit(name, payload)` raises an event and returns whether the upload goes on;
 * - `onLoaded(bytes)` receives the bytes sent, those of the chunks in progress included.
 *
 * Resolves with `{ status, result, response }` as `sendChunks`, or null when it has stopped.
 */
export const uploadInChunks = async ({ file, fileId, name, blob, state, options, names, common, bytesToKB, threads, post, emit, onLoaded, log }) => {
  const { chunkSize, chunkCount } = chunksOf(blob.size, { chunkSize: options.chunkSize, bytesToKB })
  if (state.chunkSize !== chunkSize) Object.assign(state, { chunkSize, received: new Set(), response: {}, loaded: 0 })
  const received = state.received
  const identity = { fileId, fileName: name, fileSize: blob.size, fileRelativePath: file.webkitRelativePath || file.name }
  const bodyOf = fields => {
    const formData = new FormData()
    append(formData, fields, names)
    for (const [key, value] of common) formData.append(key, value)
    return formData
  }
  if (options.testUrl) {
    const formData = bodyOf({ ...identity, chunkSize, chunkCount })
    const payload = { chunkCount, chunkSize, formData }
    if (!emit('filetestbeforesend', payload)) return null
    const sent = await post(options.testUrl, formData, null)
    if (!sent) return null
    if (sent.result.aborted) return { status: 'stopped', result: sent.result }
    const detail = { ...payload, response: sent.result.response, xhr: sent.answer.xhr, status: sent.result.status }
    const list = sent.result.success ? chunksUploaded(sent.result.response, chunkCount, names) : null
    if (list) {
      // The server knows better than the memory of the page: it may have dropped the chunks.
      received.clear()
      state.loaded = 0
      for (const index of list) received.add(index)
      state.response = sent.result.response
    }
    const event = list ? 'filetestsuccess' : sent.result.success ? 'filetesterror' : 'filetestajaxerror'
    if (!emit(event, detail) || !emit('filetestcomplete', detail)) return null
  }

  const progress = new Map()
  const report = () => {
    let bytes = [...progress.values()].reduce((sum, value) => sum + value, 0)
    for (const index of received) bytes += chunkLength(index, blob.size, chunkSize)
    onLoaded(Math.min(blob.size, bytes))
  }
  report()
  const send = async (index, retry) => {
    const start = index * chunkSize
    const length = chunkLength(index, blob.size, chunkSize)
    const formData = bodyOf({
      ...identity, chunkCount, chunkIndex: index, chunkSize, chunkSizeStart: start, retryCount: retry, fileBlob: [blob.slice(start, start + length), name]
    })
    const payload = { chunkIndex: index, chunkCount, chunkSize, retry, formData }
    if (!emit('filechunkbeforesend', payload)) return null
    const sent = await post(null, formData, { index, count: chunkCount, size: chunkSize, start, retry }, percent => {
      progress.set(index, length * percent / 100)
      report()
    })
    progress.delete(index)
    if (!sent || sent.result.aborted) return sent?.result ?? null
    const { result, answer } = sent
    const detail = { ...payload, response: result.response, xhr: answer.xhr, status: result.status }
    if (result.success) {
      state.response = result.response
      // Counted before the events, so that their handlers see the progress.
      received.add(index)
      report()
    } else {
      detail.message = result.message
      if (options.showErrorLog) log(`File Uplift: chunk ${index + 1} of ${chunkCount} of "${name}" failed, attempt ${retry + 1} of ${options.maxRetries + 1}. ${result.message}`)
    }
    const event = result.success ? 'filechunksuccess' : result.refused ? 'filechunkerror' : 'filechunkajaxerror'
    if (!emit(event, detail) || !emit('filechunkcomplete', detail)) return null
    return result
  }
  const outcome = await sendChunks({ count: chunkCount, received, threads, retries: options.maxRetries, send })
  return { ...outcome, response: state.response }
}
