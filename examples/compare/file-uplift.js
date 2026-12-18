import '../../scss/themes/bootstrap/bootstrap.scss'
import { FileUplift, init } from '../../js/index.esm.js'
import { appendLog, fieldsOf, LOGGED_EVENTS, versionFromLocation } from './scenarios.js'

const fields = fieldsOf(versionFromLocation())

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
  <p class="frame-note">Field, validation, uploads, previews and the files on the server are in place.
  Below each field, the events as on the side of the original.</p>`

const describe = (name, event) => ({
  fileselect: () => `${event.numFiles}, ${event.label}`,
  filebatchselected: () => `${event.files.length} file(s)`,
  fileuploaded: () => `file ${event.index}, response ${JSON.stringify(event.response)}`,
  filedeleted: () => event.key
}[name]?.() ?? event.message)

// The fields are added after the automatic initialization of the document: init() does it.
init(root)
for (const { id } of fields) {
  const input = root.querySelector(`#${id}`)
  const log = root.querySelector(`[data-log="${id}"]`)
  if (!FileUplift.getInstance(input)) {
    log.textContent = 'no instance'
    continue
  }
  for (const name of LOGGED_EVENTS) {
    input.addEventListener(FileUplift.eventName(name), event => appendLog(log, `${name}: ${describe(name, event)}`))
  }
}
