// @vitest-environment jsdom
// The base code taken from Super Select keeps its behaviour in the file-uplift namespace
// (GH-1): attributes, host state, focus, sanitizer and helpers. Visibility needs a
// layout, so focusable controls are checked in tests/browser/identity.spec.js.
import { afterEach, describe, expect, it, vi } from 'vitest'
import EventHandler from '../../js/src/dom/event-handler.js'
import Manipulator from '../../js/src/dom/manipulator.js'
import SelectorEngine from '../../js/src/dom/selector-engine.js'
import HostState from '../../js/src/util/host.js'
import { captureFocus, restoreFocus } from '../../js/src/util/focus-state.js'
import { getElement, getUID, isDisabled, isElement, isVisible, toType } from '../../js/src/util/index.js'
import { DefaultAllowlist, escapeHtml, sanitizeHtml } from '../../js/src/util/sanitizer.js'

afterEach(() => {
  document.body.innerHTML = ''
})

describe('base code', () => {
  it('reads and writes data-file-uplift-* attributes', () => {
    const host = document.createElement('div')
    Manipulator.setDataAttribute(host, 'showPreview', false)
    expect(host.getAttribute('data-file-uplift-show-preview')).toBe('false')
    expect(Manipulator.getDataAttribute(host, 'showPreview')).toBe(false)
    expect(Manipulator.getDataAttributes(host)).toEqual({ showPreview: false })
    Manipulator.removeDataAttribute(host, 'showPreview')
    expect(host.hasAttribute('data-file-uplift-show-preview')).toBe(false)
    expect(Manipulator.getDataAttributes(null)).toEqual({})
  })

  it('restores only the classes and attributes owned by the component', () => {
    const host = document.createElement('div')
    const state = new HostState(host)
    state.className('file-uplift-disabled', true)
    state.className('', true)
    state.attribute('aria-busy', 'true')
    state.attribute('title', null)
    expect(host.outerHTML).toBe('<div class="file-uplift-disabled" aria-busy="true"></div>')
    state.restore()
    expect(host.outerHTML).toBe('<div></div>')

    const owned = document.createElement('div')
    owned.className = 'application'
    owned.title = 'Keep'
    const ownedState = new HostState(owned)
    ownedState.className('application', false)
    ownedState.attribute('title', 'Changed')
    ownedState.restore()
    expect(owned.outerHTML).toBe('<div class="application" title="Keep"></div>')
  })

  it('keeps the focus across a re-render by id, key or position', () => {
    const host = document.createElement('div')
    host.innerHTML = '<button type="button">A</button><span data-file-uplift-focus-key="caption" tabindex="0">B</span><button type="button" disabled>C</button><input id="keep">'
    const menu = document.createElement('div')
    menu.innerHTML = '<button type="button">D</button>'
    document.body.append(host, menu)
    const states = []
    for (const target of [host.querySelector('span'), host.querySelector('#keep'), menu.querySelector('button')]) {
      target.focus()
      states.push(captureFocus(host, menu))
    }
    expect(states).toEqual([{ key: 'caption' }, { id: 'keep' }, { index: 4 }])
    document.activeElement.blur()
    expect(captureFocus(host, menu)).toBeNull()
    expect(states.map(saved => restoreFocus(host, menu, saved) && document.activeElement.textContent + document.activeElement.id)).toEqual(['B', 'keep', 'D'])
    expect(restoreFocus(host, menu, null)).toBe(false)
    expect(restoreFocus(host, menu, { index: 2 })).toBe(false)
  })

  it('sanitizes HTML and escapes text', () => {
    expect(sanitizeHtml('<strong onclick="x()">Uno</strong><script>alert(1)</script><a href="javascript:alert(1)">due</a><img src="x.png" alt="">', DefaultAllowlist))
      .toBe('<strong>Uno</strong><a>due</a><img src="x.png" alt="">')
    expect(sanitizeHtml('<span aria-label="x" data-x="y" class="c">t</span><img src="data:image/png;base64,AAAA">', DefaultAllowlist))
      .toBe('<span aria-label="x" class="c">t</span><img src="data:image/png;base64,AAAA">')
    expect(sanitizeHtml('<b>x</b>', DefaultAllowlist, html => html.toUpperCase())).toBe('<B>X</B>')
    expect(sanitizeHtml('', DefaultAllowlist)).toBe('')
    expect(escapeHtml('<b title="x">&\'</b>')).toBe('&lt;b title=&quot;x&quot;&gt;&amp;&#x27;&lt;/b&gt;')
  })

  it('keeps the helpers of util/index.js', () => {
    document.body.innerHTML = '<input id="a/b" disabled><button class="file-uplift-disabled">x</button><input id="c" disabled="false">'
    expect(getElement('#a/b')).toBe(document.getElementById('a/b'))
    expect(getElement('')).toBeNull()
    expect(getElement(document.body)).toBe(document.body)
    expect(getUID('file-uplift-')).toMatch(/^file-uplift-\d+$/)
    expect([isElement(document.body), isElement({}), isElement(null)]).toEqual([true, false, false])
    expect([toType(null), toType(undefined), toType([]), toType({}), toType(() => {})]).toEqual(['null', 'undefined', 'array', 'object', 'function'])
    expect([isDisabled(document.getElementById('a/b')), isDisabled(document.querySelector('button')), isDisabled(null)]).toEqual([true, true, true])
    expect(isDisabled(document.getElementById('c'))).toBe(true)
    expect(isVisible({})).toBe(false)
    // jsdom has no layout: nothing is visible, so nothing is focusable.
    expect(SelectorEngine.focusableChildren(document.body)).toEqual([])
    expect(SelectorEngine.find('input', document.body)).toHaveLength(2)
    expect(SelectorEngine.findOne('button', document.body).textContent).toBe('x')
  })

  it('delegates events to the matching descendants and keeps mouseenter on the target', () => {
    document.body.innerHTML = '<ul id="list"><li><button type="button" class="remove"><span>x</span></button></li><li><button type="button">y</button></li></ul>'
    const list = document.getElementById('list')
    const delegated = vi.fn(function (event) { return [this.className, event.delegateTarget.className] })
    const once = vi.fn()
    EventHandler.on(list, 'click.file-uplift', '.remove', delegated)
    EventHandler.one(list, 'click.file-uplift.once', '.remove', once)
    list.querySelector('span').click()
    list.querySelectorAll('button')[1].click()
    list.querySelector('span').click()
    expect(delegated).toHaveBeenCalledTimes(2)
    expect(delegated.mock.results[0].value).toEqual(['remove', 'remove'])
    expect(once).toHaveBeenCalledOnce()
    EventHandler.off(list, 'click.file-uplift', '.remove', delegated)
    list.querySelector('span').click()
    expect(delegated).toHaveBeenCalledTimes(2)

    const enter = vi.fn()
    const button = list.querySelector('.remove')
    EventHandler.on(button, 'mouseenter.file-uplift', enter)
    button.dispatchEvent(new MouseEvent('mouseover', { relatedTarget: document.body, bubbles: true }))
    button.dispatchEvent(new MouseEvent('mouseover', { relatedTarget: button.querySelector('span'), bubbles: true }))
    expect(enter).toHaveBeenCalledOnce()
    EventHandler.off(button, 'mouseenter')
    button.dispatchEvent(new MouseEvent('mouseover', { relatedTarget: document.body, bubbles: true }))
    expect(enter).toHaveBeenCalledOnce()
    EventHandler.off(button, 'mouseenter')
    EventHandler.off(null, 'click')
    EventHandler.on(null, 'click', enter)
    expect(EventHandler.trigger(button, 42)).toBeNull()
  })
})
