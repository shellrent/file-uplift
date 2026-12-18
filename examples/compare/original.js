import { appendLog, fieldsOf, versionFromLocation, versions } from './scenarios.js'

const root = document.querySelector('[data-frame]')
const version = versions[versionFromLocation()]
const fields = fieldsOf(versionFromLocation())

// Classic scripts, one after the other: the original expects a global jQuery.
const load = src => new Promise((resolve, reject) => {
  const script = document.createElement('script')
  script.src = src
  script.onload = resolve
  script.onerror = () => reject(new Error(src))
  document.head.append(script)
})

const available = async () => {
  try {
    const responses = await Promise.all([...version.styles, ...version.scripts].map(url => fetch(url, { method: 'HEAD' })))
    // A missing file can come back as the HTML fallback of the development server.
    return responses.every(response => response.ok && !response.headers.get('content-type')?.includes('text/html'))
  } catch {
    return false
  }
}

const fieldMarkup = ({ id, name, multiple, label }) => `<div class="frame-field">
  <label for="${id}">${label}</label>
  <input id="${id}" type="file" name="${name}"${multiple ? ' multiple' : ''}>
  <p class="frame-log" data-log="${id}" aria-live="polite"></p>
</div>`

if (await available()) {
  for (const href of version.styles) {
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = href
    document.head.append(link)
  }
  for (const src of version.scripts) {
    await load(src)
  }
  const $ = window.jQuery
  root.innerHTML = `<form class="frame-fields">${fields.map(fieldMarkup).join('')}</form>`
  for (const { id, options, autoUpload } of fields) {
    const $input = $(`#${id}`)
    const log = root.querySelector(`[data-log="${id}"]`)
    $input.fileinput({ language: 'it', ...options })
    // The upload at selection of the application File Uplift was born for.
    if (autoUpload) {
      $input.on('filebatchselected', () => $input.fileinput('upload'))
    }
    // The messages of the original contain markup: the log shows their text.
    const plain = html => Object.assign(document.createElement('div'), { innerHTML: html }).textContent
    $input.on('fileselect', (event, numFiles, label) => appendLog(log, `fileselect: ${numFiles}, ${label}`))
    $input.on('filebatchselected', (event, files) => appendLog(log, `filebatchselected: ${files.length} file(s)`))
    $input.on('fileerror', (event, data, message) => appendLog(log, `fileerror: ${plain(message)}`))
    $input.on('filefoldererror', (event, folders, message) => appendLog(log, `filefoldererror: ${plain(message)}`))
    $input.on('fileuploaded', (event, data, previewId, index) => {
      appendLog(log, `fileuploaded: file ${index}, response ${JSON.stringify(data.response)}`)
    })
    $input.on('filedeleted', (event, key) => appendLog(log, `filedeleted: ${key}`))
    $input.on('filedeleteerror', (event, data, message) => appendLog(log, `filedeleteerror: ${plain(message)}`))
    $input.on('fileuploaderror', (event, data, message) => {
      appendLog(log, `fileuploaderror: ${data.jqXHR?.responseJSON?.message ?? plain(message)}`)
    })
  }
} else {
  root.innerHTML = `<div class="frame-missing" role="status">
    <p><strong>The original plugin has not been downloaded.</strong></p>
    <p>Run <code>npm run originals</code> in the project folder: it downloads bootstrap-fileinput 4.4.7 and 5.5.4,
    jQuery 3.7.1 and Bootstrap 4.6.2 and 5.3.9 into <code>.cache/originals/</code>. Then reload the page.</p>
  </div>`
}
