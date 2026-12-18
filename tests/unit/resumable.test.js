// The parts of the resumable uploads without the field (GH-12): chunks, queue with its
// retries, format of the requests of bootstrap-fileinput 5.5.4, statistics.
import { describe, expect, it, vi } from 'vitest'
import { chunkFileId, chunkLength, chunksOf, chunksUploaded, invalidResumableOption, sendChunks, uploadInChunks } from '../../js/src/upload/resumable.js'
import { createStats, formatDuration, formatSpeed } from '../../js/src/upload/stats.js'

describe('chunks', () => {
  it('cuts a file in chunks of chunkSize KB, the last one shorter, at least one', () => {
    expect(chunksOf(5000, { chunkSize: 2 })).toEqual({ chunkSize: 2048, chunkCount: 3 })
    expect([0, 1, 2].map(index => chunkLength(index, 5000, 2048))).toEqual([2048, 2048, 904])
    expect(chunksOf(4096, { chunkSize: 2 }).chunkCount).toBe(2)
    expect(chunksOf(4000, { chunkSize: 2, bytesToKB: 1000 })).toEqual({ chunkSize: 2000, chunkCount: 2 })
    expect(chunksOf(0, { chunkSize: 2 }).chunkCount).toBe(1)
    expect(chunkLength(0, 0, 2048)).toBe(0)
  })

  it('checks the numbers of the options', () => {
    expect(invalidResumableOption(null)).toBeNull()
    expect(invalidResumableOption({ chunkSize: 0.5, maxRetries: 0 })).toBeNull()
    expect([{ chunkSize: 0 }, { chunkSize: '2' }, { maxThreads: 0 }, { maxRetries: -1 }].map(invalidResumableOption)).toEqual(['chunkSize', 'chunkSize', 'maxThreads', 'maxRetries'])
  })

  it('reads the chunks already on the server', () => {
    expect(chunksUploaded({ chunksUploaded: [0, '2', 9, -1, 'x'] }, 3)).toEqual([0, 2])
    expect(chunksUploaded({ done: [1] }, 3, { chunksUploaded: 'done' })).toEqual([1])
    expect(chunksUploaded({}, 3)).toBeNull()
    expect(chunksUploaded(null, 3)).toBeNull()
  })
})

describe('sendChunks', () => {
  const ok = { success: true }
  const ko = { success: false, message: 'No' }

  it('sends the missing chunks, at most `threads` at a time', async () => {
    let active = 0
    let most = 0
    const sent = []
    const send = async index => {
      sent.push(index)
      most = Math.max(most, ++active)
      await new Promise(resolve => setTimeout(resolve, 2))
      active--
      return ok
    }
    expect(await sendChunks({ count: 7, received: new Set([1, 3]), threads: 2, retries: 0, send })).toEqual({ status: 'success' })
    expect(sent).toEqual([0, 2, 4, 5, 6])
    expect(most).toBe(2)
  })

  it('sends nothing when every chunk is already there', async () => {
    const send = vi.fn()
    expect(await sendChunks({ count: 2, received: new Set([0, 1]), threads: 4, retries: 3, send })).toEqual({ status: 'success' })
    expect(send).not.toHaveBeenCalled()
  })

  it('sends a failed chunk again after the others, and gives up after the retries', async () => {
    const sent = []
    const once = async (index, retry) => {
      sent.push([index, retry])
      return index === 0 && retry === 0 ? ko : ok
    }
    expect((await sendChunks({ count: 3, received: new Set(), threads: 1, retries: 1, send: once })).status).toBe('success')
    expect(sent).toEqual([[0, 0], [1, 0], [2, 0], [0, 1]])
    const never = vi.fn(async () => ko)
    expect(await sendChunks({ count: 1, received: new Set(), threads: 1, retries: 3, send: never })).toEqual({ status: 'error', result: ko })
    expect(never).toHaveBeenCalledTimes(4)
  })

  it('stops with an aborted request or when the upload has stopped', async () => {
    expect(await sendChunks({ count: 2, received: new Set(), threads: 1, retries: 3, send: async () => ({ aborted: true }) })).toMatchObject({ status: 'stopped' })
    expect(await sendChunks({ count: 2, received: new Set(), threads: 2, retries: 3, send: async () => null })).toMatchObject({ status: 'stopped' })
  })
})

describe('uploadInChunks', () => {
  const upload = (over = {}) => {
    const requests = []
    const events = []
    const loaded = []
    const file = new File(['abcdefghij'], 'a.txt')
    const state = over.state ?? { chunkSize: 0, received: new Set(), response: {} }
    const done = uploadInChunks({
      file, fileId: '10_a.txt', name: 'a b.txt', blob: file, state, names: null, common: [['ticket', '42']], bytesToKB: 1000, threads: 1,
      options: { chunkSize: .004, maxRetries: 1, testUrl: null, showErrorLog: false, ...over.options },
      emit: (name, payload) => {
        events.push([name, payload.chunkIndex ?? null])
        return over.emit ? over.emit(name) : true
      },
      onLoaded: bytes => loaded.push(bytes), log: () => {},
      post: async (url, formData, chunk, progress) => {
        requests.push({ url, fields: Object.fromEntries([...formData].filter(([, value]) => typeof value === 'string')), blob: formData.get(over.names?.fileBlob ?? 'fileBlob'), chunk })
        progress?.(50)
        const result = over.answer?.(url, chunk) ?? { success: true, response: { chunkIndex: chunk?.index } }
        return { result, answer: { xhr: {} } }
      },
      ...(over.names ? { names: over.names } : {})
    })
    return { done, requests, events, loaded, state }
  }

  it('sends the fields of 5.5.4 with the slices of the file, and reports the bytes', async () => {
    const { done, requests, events, loaded } = upload()
    expect(await done).toMatchObject({ status: 'success', response: { chunkIndex: 2 } })
    expect(requests[1].fields).toEqual({
      fileId: '10_a.txt', fileName: 'a b.txt', fileSize: '10', fileRelativePath: 'a.txt', chunkCount: '3', chunkIndex: '1', chunkSize: '4', chunkSizeStart: '4', retryCount: '0', ticket: '42'
    })
    expect(await Promise.all(requests.map(({ blob }) => blob.text()))).toEqual(['abcd', 'efgh', 'ij'])
    expect(requests.map(({ blob }) => blob.name)).toEqual(['a b.txt', 'a b.txt', 'a b.txt'])
    expect(requests[2].chunk).toEqual({ index: 2, count: 3, size: 4, start: 8, retry: 0 })
    expect(loaded).toEqual([0, 2, 4, 6, 8, 9, 10])
    expect(events.slice(0, 3)).toEqual([['filechunkbeforesend', 0], ['filechunksuccess', 0], ['filechunkcomplete', 0]])
  })

  it('asks testUrl first, and sends only the missing chunks', async () => {
    const options = { testUrl: '/test' }
    const { done, requests, events } = upload({ options, answer: url => (url ? { success: true, response: { chunksUploaded: [0, 2] } } : null) })
    expect((await done).status).toBe('success')
    expect(requests.map(({ url, chunk }) => [url, chunk?.index ?? null])).toEqual([['/test', null], [null, 1]])
    expect(Object.keys(requests[0].fields).sort()).toEqual(['chunkCount', 'chunkSize', 'fileId', 'fileName', 'fileRelativePath', 'fileSize', 'ticket'])
    expect(events.slice(0, 3).map(([name]) => name)).toEqual(['filetestbeforesend', 'filetestsuccess', 'filetestcomplete'])
    const unreadable = upload({ options, answer: url => (url ? { success: true, response: {} } : null) })
    await unreadable.done
    expect(unreadable.events[1][0]).toBe('filetesterror')
    const failed = upload({ options, answer: url => (url ? { success: false, response: null } : null) })
    expect((await failed.done).status).toBe('success')
    expect(failed.events[1][0]).toBe('filetestajaxerror')
    expect(failed.requests).toHaveLength(4)
  })

  it('forgets the chunks that the server no longer has, and those of another size', async () => {
    const state = { chunkSize: 4, received: new Set([0, 1]), response: {} }
    const known = upload({ state })
    await known.done
    expect(known.requests.map(({ chunk }) => chunk.index)).toEqual([2])
    const dropped = upload({ state: { chunkSize: 4, received: new Set([0, 1]), response: {} }, options: { testUrl: '/test' }, answer: url => (url ? { success: true, response: { chunksUploaded: [] } } : null) })
    await dropped.done
    expect(dropped.requests).toHaveLength(4)
    const resized = upload({ state: { chunkSize: 5, received: new Set([0, 1]), response: {} } })
    await resized.done
    expect(resized.requests).toHaveLength(3)
  })

  it('sends the last chunk alone, so that the answer of the complete file is the last', async () => {
    const active = []
    let most = 0
    const alone = []
    const send = async index => {
      active.push(index)
      most = Math.max(most, active.length)
      if (index === 3) alone.push(active.length)
      // The first ones are the slowest.
      await new Promise(resolve => setTimeout(resolve, 8 - index * 2))
      active.splice(active.indexOf(index), 1)
      return { success: true }
    }
    await sendChunks({ count: 4, received: new Set(), threads: 4, retries: 0, send })
    expect([most, alone]).toEqual([3, [1]])
    expect(chunkFileId(new File(['abc'], 'a b.txt'))).toBe('3_a_20b.txt')
  })

  it('names the fields with uploadParamNames and gives the last answer', async () => {
    const { done, requests } = upload({
      names: { chunkIndex: 'part', fileBlob: 'content' },
      answer: (url, chunk) => ({ success: true, response: { last: chunk.index } })
    })
    expect((await done).response).toEqual({ last: 2 })
    expect(requests[0].fields.part).toBe('0')
    expect(requests[0].blob.size).toBe(4)
  })

  it('tells a refused chunk from a failed request, and stops when the field does', async () => {
    const refused = upload({ answer: (url, chunk) => (chunk.index === 1 ? { success: false, refused: true, message: 'Lost', response: { error: 'Lost' } } : null) })
    expect(await refused.done).toMatchObject({ status: 'error', result: { message: 'Lost' } })
    expect(refused.events.filter(([name]) => name === 'filechunkerror')).toHaveLength(2)
    const failed = upload({ options: { maxRetries: 0 }, answer: () => ({ success: false, message: 'Down', response: null }) })
    await failed.done
    expect(failed.events[1][0]).toBe('filechunkajaxerror')
    for (const name of ['filetestbeforesend', 'filetestsuccess']) {
      const stopped = upload({ options: { testUrl: '/test' }, emit: event => event !== name, answer: url => (url ? { success: true, response: { chunksUploaded: [] } } : null) })
      expect(await stopped.done).toBeNull()
    }
    expect(await upload({ emit: event => event !== 'filechunkbeforesend' }).done).toMatchObject({ status: 'stopped' })
    expect(await upload({ emit: event => event !== 'filechunkcomplete' }).done).toMatchObject({ status: 'stopped' })
    expect(await upload({ options: { testUrl: '/test' }, answer: () => ({ aborted: true }) }).done).toMatchObject({ status: 'stopped' })
  })
})

describe('statistics', () => {
  it('gives the average speed of the last seconds and the remaining time', () => {
    let time = 0
    const stats = createStats({ total: 10000, updateDelay: 500, now: () => time })
    expect(stats.update(100)).toMatchObject({ loaded: 100, total: 10000, bps: 0, pendingBytes: 9900, pendingTime: null })
    time = 1000
    expect(stats.update(1000)).toMatchObject({ elapsed: 1, bps: 1000, pendingTime: 9 })
    // The speed changes only every `bitrateUpdateDelay`.
    time = 1100
    expect(stats.update(3000).bps).toBe(1000)
    // After some seconds, the old samples no longer count.
    time = 9000
    stats.update(3000)
    time = 10000
    expect(stats.update(5000)).toMatchObject({ bps: 2000, pendingTime: 3 })
  })

  it('does not count what was already on the server', () => {
    let time = 0
    const stats = createStats({ total: 1000, loaded: 800, updateDelay: 0, now: () => time })
    time = 1000
    expect(stats.update(900)).toMatchObject({ bps: 100, pendingTime: 1 })
  })

  it('formats durations and speeds in the language of the component', () => {
    expect([0, 5, 65, 3600, 3725, 90061].map(seconds => formatDuration(seconds, 'en-US'))).toEqual(['0s', '5s', '1m 5s', '1h', '1h 2m', '1d 1h'])
    expect(formatDuration(undefined, 'en-US')).toBe('0s')
    expect(formatDuration(65)).not.toBe('')
    expect(formatSpeed(1536, { locale: 'it-IT' })).toBe('1,5 KB/s')
  })
})
