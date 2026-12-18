// Keeps the focus across a re-render of the view (BaseComponent#_renderView). Unlike the
// Tick Tock Picker version, which knows calendar cells and time rolls, it identifies the
// focused control only by its id, by `data-file-uplift-focus-key` or by its position
// among the controls of the host and of the menu.
const CONTROLS = 'button, input, select, textarea, [tabindex]'
const KEY_ATTRIBUTE = 'data-file-uplift-focus-key'

const controls = (host, menu) => [...new Set([
  ...host.querySelectorAll(CONTROLS),
  ...(menu && !host.contains(menu) ? menu.querySelectorAll(CONTROLS) : [])
])]

const owned = (host, menu, element) => Boolean(element) && (host.contains(element) || Boolean(menu?.contains(element)))

export const captureFocus = (host, menu) => {
  const active = host.ownerDocument.activeElement
  if (!owned(host, menu, active) || active === host) return null
  if (active.id) return { id: active.id }
  if (active.hasAttribute(KEY_ATTRIBUTE)) return { key: active.getAttribute(KEY_ATTRIBUTE) }
  const index = controls(host, menu).indexOf(active)
  return index === -1 ? null : { index }
}

export const restoreFocus = (host, menu, state) => {
  if (!state) return false
  let target
  if (state.id) {
    target = host.ownerDocument.getElementById(state.id)
  } else if (state.key !== undefined) {
    target = controls(host, menu).find(element => element.getAttribute(KEY_ATTRIBUTE) === state.key)
  } else {
    target = controls(host, menu)[state.index]
  }
  if (!owned(host, menu, target) || target.matches(':disabled, [hidden], [aria-disabled="true"]')) return false
  target.focus({ preventScroll: true })
  return host.ownerDocument.activeElement === target
}
