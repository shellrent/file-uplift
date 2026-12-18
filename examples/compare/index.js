import { versionFromLocation, versions } from './scenarios.js'

const current = versionFromLocation()
const nav = document.querySelector('[data-compare-nav]')
for (const [version, { title }] of Object.entries(versions)) {
  const link = document.createElement('a')
  link.href = `?version=${encodeURIComponent(version)}`
  link.textContent = title
  if (version === current) link.setAttribute('aria-current', 'page')
  nav.append(link)
}
for (const frame of document.querySelectorAll('[data-compare-frame]')) {
  frame.src = `./${frame.dataset.compareFrame}.html?version=${encodeURIComponent(current)}`
}
