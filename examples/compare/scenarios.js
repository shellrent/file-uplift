// Comparison page (development only): the same fields with bootstrap-fileinput, loaded
// from .cache/originals/ (`npm run originals`), and with File Uplift. The originals are
// never imported by the library; this page loads them as plain scripts, in an iframe of
// their own, with jQuery 3.7.1 and the Bootstrap version each one was made for.
const ORIGINALS = '/.cache/originals'
const jquery = `${ORIGINALS}/jquery@3.7.1/dist/jquery.js`

export const versions = {
  '4.4.7': {
    title: 'bootstrap-fileinput 4.4.7 with Bootstrap 4.6.2',
    styles: [`${ORIGINALS}/bootstrap@4.6.2/dist/css/bootstrap.css`, `${ORIGINALS}/bootstrap-fileinput@4.4.7/css/fileinput.css`],
    scripts: [jquery, `${ORIGINALS}/bootstrap@4.6.2/dist/js/bootstrap.bundle.js`,
      `${ORIGINALS}/bootstrap-fileinput@4.4.7/js/fileinput.js`, `${ORIGINALS}/bootstrap-fileinput@4.4.7/js/locales/it.js`]
  },
  '5.5.4': {
    title: 'bootstrap-fileinput 5.5.4 with Bootstrap 5.3.9',
    styles: [`${ORIGINALS}/bootstrap@5.3.9/dist/css/bootstrap.css`, `${ORIGINALS}/bootstrap-fileinput@5.5.4/css/fileinput.css`],
    scripts: [jquery, `${ORIGINALS}/bootstrap@5.3.9/dist/js/bootstrap.bundle.js`,
      `${ORIGINALS}/bootstrap-fileinput@5.5.4/js/fileinput.js`, `${ORIGINALS}/bootstrap-fileinput@5.5.4/js/locales/it.js`]
  }
}

export const DEFAULT_VERSION = '4.4.7'

// The fields, with the options of bootstrap-fileinput: File Uplift takes the same names.
// `autoUpload` stands for the handler of `filebatchselected` that uploads at selection.
// The upload routes are simulated by the development server (examples/mock-upload.mjs).
const manager = { showUpload: false, showRemove: false, showPreview: false, maxFileSize: 9000 }

export const fields = [
  {
    id: 'single', name: 'document[]', label: 'Document, uploaded at selection',
    options: { ...manager, uploadUrl: '/examples/api/upload' }, autoUpload: true
  },
  {
    id: 'multiple', name: 'attachments[]', multiple: true, label: 'Attachments with preview and drop zone, at most 3',
    options: { uploadUrl: '/examples/api/upload?delay=800', maxFileCount: 3, uploadExtraData: { ticket: '42' } }
  },
  {
    id: 'rules', name: 'images[]', multiple: true, label: 'Images (jpg, png), up to 2 MB each',
    options: { uploadUrl: '/examples/api/upload', allowedFileExtensions: ['jpg', 'jpeg', 'png'], maxFileSize: 2048 }
  },
  {
    id: 'refused', name: 'refused[]', label: 'Refused by the server ({ error })',
    options: { ...manager, uploadUrl: '/examples/api/upload-error' }, autoUpload: true
  },
  {
    id: 'failure', name: 'failed[]', label: 'Server failure (500 with { message })',
    options: { ...manager, uploadUrl: '/examples/api/upload-failure' }, autoUpload: true
  }
]

export const versionFromLocation = () => {
  const version = new URLSearchParams(location.search).get('version')
  return Object.hasOwn(versions, version) ? version : DEFAULT_VERSION
}

// The events written under each field, the same on both sides; the last lines stay.
export const LOGGED_EVENTS = ['fileselect', 'filebatchselected', 'fileerror', 'filefoldererror', 'fileuploaded', 'fileuploaderror']

export const appendLog = (log, line) => {
  log.textContent = [...log.textContent.split('\n').filter(Boolean), line].slice(-4).join('\n')
}
