import '../../scss/themes/bootstrap/bootstrap.scss'
import { FileUplift, init } from '../../js/index.esm.js'
import { fields } from './scenarios.js'

const root = document.querySelector('[data-frame]')

const fieldMarkup = ({ id, name, multiple, label, options, autoUpload }) => {
  const config = JSON.stringify({ locale: 'it-IT', ...options, ...(autoUpload ? { autoUpload } : {}) })
  return `<div class="frame-field">
    <label for="${id}">${label}</label>
    <input id="${id}" type="file" name="${name}"${multiple ? ' multiple' : ''} data-file-uplift data-file-uplift-config='${config}'>
    <p class="frame-log" data-log="${id}" aria-live="polite"></p>
  </div>`
}

root.innerHTML = `<form class="frame-fields">${fields.map(fieldMarkup).join('')}</form>
  <p class="frame-note">The interface, validation and uploads come with GH-2 and GH-3: for now each field is the native
  control, and below it the options the instance has read from the markup.</p>`

// The fields are added after the automatic initialization of the document: init() does it.
init(root)
for (const { id } of fields) {
  const instance = FileUplift.getInstance(`#${id}`)
  const options = Object.fromEntries(Object.entries(instance?._config ?? {})
    .filter(([name, value]) => JSON.stringify(value) !== JSON.stringify(FileUplift.Default[name])))
  root.querySelector(`[data-log="${id}"]`).textContent = instance ? JSON.stringify(options) : 'no instance'
}
