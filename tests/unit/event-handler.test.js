import { describe, expect, it, vi } from 'vitest'
import EventHandler, { setEventBridge } from '../../js/src/dom/event-handler.js'

describe('event namespace isolation', () => {
  it.each(['click', 'selected'])('removes only the requested component namespace for %s', type => {
    const element = new EventTarget()
    const own = vi.fn()
    const similar = vi.fn()
    const unrelated = vi.fn()
    EventHandler.on(element, `${type}.file-uplift.base`, own)
    EventHandler.on(element, `${type}.file-uplift.extra`, similar)
    EventHandler.on(element, `${type}.application`, unrelated)

    EventHandler.off(element, '.file-uplift.base')
    for (const event of new Set([type, `${type}.file-uplift.base`, `${type}.file-uplift.extra`, `${type}.application`])) {
      element.dispatchEvent(new Event(event))
    }
    expect(own).not.toHaveBeenCalled()
    expect(similar).toHaveBeenCalledOnce()
    expect(unrelated).toHaveBeenCalledOnce()
    EventHandler.off(element, '.file-uplift')
    EventHandler.off(element, '.application')
  })

  it('matches namespace tokens when removing a native event type', () => {
    const element = new EventTarget()
    const own = vi.fn()
    const similar = vi.fn()
    EventHandler.on(element, 'click.file-uplift.base', own)
    EventHandler.on(element, 'click.file-uplift.bas', similar)
    EventHandler.off(element, 'click.file-uplift.base')
    element.dispatchEvent(new Event('click'))
    expect(own).not.toHaveBeenCalled()
    expect(similar).toHaveBeenCalledOnce()
    EventHandler.off(element, 'click')
  })

  it('keeps registrations of the same callback in separate namespaces independent', () => {
    const element = new EventTarget()
    const callback = vi.fn()
    EventHandler.on(element, 'click.application', callback)
    EventHandler.on(element, 'click.file-uplift.base', callback)
    EventHandler.off(element, 'click.file-uplift.base', callback)
    element.dispatchEvent(new Event('click'))
    expect(callback).toHaveBeenCalledOnce()
    EventHandler.off(element, 'click')
  })

  it('removes a one-off callback from its namespace without removing another registration', () => {
    const element = new EventTarget()
    const callback = vi.fn()
    EventHandler.one(element, 'click.file-uplift.base', callback)
    EventHandler.on(element, 'click.application', callback)
    element.dispatchEvent(new Event('click'))
    element.dispatchEvent(new Event('click'))
    expect(callback).toHaveBeenCalledTimes(3)
    EventHandler.off(element, 'click')
  })
})

describe('one-off registration isolation', () => {
  it('removes only itself when another namespace contains its namespace tokens', () => {
    const element = new EventTarget()
    const callback = vi.fn()
    EventHandler.one(element, 'click.file-uplift', callback)
    EventHandler.on(element, 'click.file-uplift.base', callback)
    element.dispatchEvent(new Event('click'))
    element.dispatchEvent(new Event('click'))
    expect(callback).toHaveBeenCalledTimes(3)
    EventHandler.off(element, 'click')
  })
})

describe('library events', () => {
  it('dispatches a bubbling, cancelable event with the payload as properties', () => {
    const element = new EventTarget()
    const listener = vi.fn(event => event.preventDefault())
    element.addEventListener('fileselect.file-uplift', listener)
    const event = EventHandler.trigger(element, 'fileselect.file-uplift', { relatedTarget: 'button', detailFree: true })
    expect(listener).toHaveBeenCalledOnce()
    expect(event).toMatchObject({ type: 'fileselect.file-uplift', bubbles: true, cancelable: true, relatedTarget: 'button', detailFree: true })
    expect(event.defaultPrevented).toBe(true)
    expect(EventHandler.trigger(null, 'fileselect.file-uplift')).toBeNull()
    element.removeEventListener('fileselect.file-uplift', listener)
  })

  it('removes a one-off listener after the first event', () => {
    const element = new EventTarget()
    const callback = vi.fn()
    EventHandler.one(element, 'filecleared.file-uplift', callback)
    EventHandler.trigger(element, 'filecleared.file-uplift')
    EventHandler.trigger(element, 'filecleared.file-uplift')
    expect(callback).toHaveBeenCalledOnce()
  })

  it('lets a generic bridge see namespaced events first and align cancelation and propagation', () => {
    const element = new EventTarget()
    const calls = []
    const prevented = vi.fn()
    let reply = { defaultPrevented: true }
    setEventBridge((target, name, detail) => {
      calls.push([target === element, name, detail])
      return reply
    })
    try {
      const native = vi.fn()
      element.addEventListener('filepreremove.file-uplift', native)
      const first = EventHandler.trigger(element, 'filepreremove.file-uplift', { reason: 'api' })
      expect(first.defaultPrevented).toBe(true)
      expect(first.bubbles).toBe(true)
      // A native listener that cancels the event reaches the bridged system too.
      reply = { preventDefault: prevented }
      element.addEventListener('filepreremove.file-uplift', event => event.preventDefault(), { once: true })
      EventHandler.trigger(element, 'filepreremove.file-uplift')
      expect(prevented).toHaveBeenCalledOnce()
      // Stopped propagation and immediate propagation in the other system.
      reply = { propagationStopped: true }
      expect(EventHandler.trigger(element, 'filepreremove.file-uplift').bubbles).toBe(false)
      reply = { immediatePropagationStopped: true }
      EventHandler.trigger(element, 'filepreremove.file-uplift')
      expect(native).toHaveBeenCalledTimes(3)
      // Plain DOM events are never bridged.
      EventHandler.trigger(element, 'click')
      expect(calls.map(([same, name]) => [same, name])).toEqual(Array(4).fill([true, 'filepreremove.file-uplift']))
      expect(calls[0][2]).toEqual({ reason: 'api' })
    } finally {
      setEventBridge(null)
    }
  })
})
