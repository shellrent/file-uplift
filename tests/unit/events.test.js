import { readFile } from 'node:fs/promises'
import { describe, expect, it, vi } from 'vitest'
import { BEFORE_EVENTS, EVENTS, triggerBefore, triggerEvent } from '../../js/src/events.js'
import FileUplift from '../../js/src/file-uplift.js'

const KEY = FileUplift.EVENT_KEY

describe('component events', () => {
  it('lists the events of bootstrap-fileinput, the cancelable ones among them', async () => {
    expect(new Set(EVENTS).size).toBe(EVENTS.length)
    expect(BEFORE_EVENTS.every(name => EVENTS.includes(name))).toBe(true)
    expect(FileUplift.EVENTS).toBe(EVENTS)
    expect(FileUplift.BEFORE_EVENTS).toBe(BEFORE_EVENTS)
    expect(Object.isFrozen(EVENTS) && Object.isFrozen(BEFORE_EVENTS)).toBe(true)
    // Every event raised by the original 4.4.7, when `npm run originals` has run.
    try {
      const source = await readFile(new URL('../../.cache/originals/bootstrap-fileinput@4.4.7/js/fileinput.js', import.meta.url), 'utf8')
      // `'filezoom' + event` of the modal: the zoom events are listed one by one (GH-6).
      const raised = new Set([...source.matchAll(/_raise\('(\w+)'(?!\s*\+)/g)].map(match => match[1]))
      expect([...raised].filter(name => !EVENTS.includes(name))).toEqual([])
      expect(source).toMatch(/_raise\('filezoom' \+ event/)
      expect(['show', 'shown', 'hide', 'hidden', 'prev', 'next'].every(name => EVENTS.includes(`filezoom${name}`))).toBe(true)
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
    }
  })

  it('dispatches <name>.file-uplift, bubbling, with the payload as properties', () => {
    const target = new EventTarget()
    const listener = vi.fn()
    target.addEventListener(FileUplift.eventName('fileuploaded'), listener)
    const event = triggerEvent(target, KEY, 'fileuploaded', { index: 2, response: { ok: true } })
    expect(listener).toHaveBeenCalledWith(event)
    expect(event).toMatchObject({ type: 'fileuploaded.file-uplift', bubbles: true, index: 2, response: { ok: true } })
    expect(() => triggerEvent(target, KEY, 'fileupload')).toThrow(/Unknown File Uplift event "fileupload"/)
  })

  it('lets a handler cancel a "before" event and explain why', () => {
    const target = new EventTarget()
    expect(triggerBefore(target, KEY, 'filepreupload', { index: 0 })).toMatchObject({ allowed: true, message: null })

    const cancel = event => {
      event.preventDefault()
      event.message = 'Uploads are closed.'
    }
    target.addEventListener('filepreupload.file-uplift', cancel)
    const result = triggerBefore(target, KEY, 'filepreupload', { index: 0, message: 'ignored' })
    expect(result).toMatchObject({ allowed: false, message: 'Uploads are closed.' })
    expect(result.event.index).toBe(0)
    target.removeEventListener('filepreupload.file-uplift', cancel)

    // A message without preventDefault() or an empty message is not a reason.
    target.addEventListener('fileclear.file-uplift', event => { event.message = 'Not canceled' }, { once: true })
    expect(triggerBefore(target, KEY, 'fileclear')).toMatchObject({ allowed: true, message: null })
    target.addEventListener('fileclear.file-uplift', event => { event.preventDefault(); event.message = ' ' }, { once: true })
    expect(triggerBefore(target, KEY, 'fileclear')).toMatchObject({ allowed: false, message: null })

    expect(() => triggerBefore(target, KEY, 'fileuploaded')).toThrow(/not a cancelable File Uplift event/)
  })

  it('dispatches from the element the instance was created on', () => {
    const source = new EventTarget()
    const instance = Object.assign(Object.create(FileUplift.prototype), { _source: source })
    const seen = []
    source.addEventListener('filelock.file-uplift', event => seen.push(event.type))
    source.addEventListener('filereset.file-uplift', event => event.preventDefault())
    instance._trigger('filelock', {})
    expect(seen).toEqual(['filelock.file-uplift'])
    expect(instance._triggerBefore('filereset').allowed).toBe(false)
  })
})
