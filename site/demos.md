---
title: Demos
outline: [2, 2]
---

<script setup>
import { nextTick, onBeforeUnmount, onMounted } from 'vue'
import { FileUplift, init } from '../js/index.esm.js'
import { formatSize } from '../js/src/util/size.js'
import { installDemoApi } from './demo-api.js'

// The fields are rendered on the client only (<ClientOnly>), then initialized from their
// data-file-uplift attributes with init(), as for content added after the page load.
// Leaving the page disposes every instance and restores XMLHttpRequest.
let restore = null
const root = () => document.querySelector('.demos')
const listeners = []

const listen = (id, name, handler) => {
  const target = document.getElementById(id)
  const type = name === 'submit' ? name : FileUplift.eventName(name)
  target.addEventListener(type, handler)
  listeners.push(() => target.removeEventListener(type, handler))
}
const show = (id, text) => {
  root().querySelector(`output[for="${id}"]`).value = text
}

onMounted(async () => {
  restore = installDemoApi()
  await nextTick()
  init(root())
  listen('demo-auto', 'fileuploaded', event => show('demo-auto', `Uploaded: ${event.file.name}`))
  listen('demo-multiple', 'filebatchuploadcomplete', event => show('demo-multiple', `Upload finished, ${event.files.length} files waiting`))
  listen('demo-chunks', 'fileuploaded', event => show('demo-chunks', `Uploaded: ${event.file.name}, ${event.response.received} chunks`))
  listen('demo-stored', 'filebeforedelete', event => {
    if (!window.confirm('Delete this file?')) event.preventDefault()
  })
  listen('demo-stored', 'filedeleted', event => show('demo-stored', `Deleted: ${event.key}`))
  listen('demo-resize', 'fileimageresized', async event => {
    const { file } = event
    const { width, height } = await createImageBitmap(file)
    show('demo-resize', `${file.name}: ${width} × ${height} px, ${formatSize(file.size)}`)
  })
  listen('demo-order', 'submit', event => {
    event.preventDefault()
    const files = [...new FormData(event.target)].filter(([, value]) => value.name).map(([, value]) => value.name)
    show('demo-form', `The form sends: ${files.join(', ')}`)
  })
})

onBeforeUnmount(() => {
  for (const remove of listeners.splice(0)) remove()
  for (const input of root()?.querySelectorAll('input[type="file"]') ?? []) {
    FileUplift.getInstance(input)?.dispose()
  }
  restore?.()
})
</script>

# Demos

Every field below is a real File Uplift instance, with the default theme in light or dark
mode as the site. **No file leaves your browser:** there is no server behind this page, and
the uploads are simulated.

<ClientOnly>
<div class="demos">

## Upload at the choice

The file is uploaded as soon as it is chosen, with its progress. Without the preview the
field is one row.

<div class="demo vp-raw">
  <label for="demo-auto">Document</label>
  <input id="demo-auto" type="file" name="document" data-file-uplift data-file-uplift-upload-url="/demo-api/upload" data-file-uplift-auto-upload data-file-uplift-show-preview="false">
  <output for="demo-auto"></output>
</div>

```html
<input type="file" name="document" data-file-uplift data-file-uplift-upload-url="/upload"
  data-file-uplift-auto-upload data-file-uplift-show-preview="false">
```

## Many files with previews

Drop the files on the zone, or click it. Each file has its preview, with the buttons to
upload, remove, zoom and move it; "Upload" sends them all, one request per file.

<div class="demo vp-raw">
  <label for="demo-multiple">Attachments</label>
  <input id="demo-multiple" type="file" name="attachments[]" multiple data-file-uplift data-file-uplift-upload-url="/demo-api/upload" data-file-uplift-browse-on-zone-click data-file-uplift-max-file-count="5">
  <output for="demo-multiple"></output>
</div>

```html
<input type="file" name="attachments[]" multiple data-file-uplift data-file-uplift-upload-url="/upload"
  data-file-uplift-browse-on-zone-click data-file-uplift-max-file-count="5">
```

## Large files in chunks

The file is cut in chunks of 256 KB. Pause the upload and resume it: only the missing chunks are
sent. Under the bar, the remaining time and the speed. Try a file of some megabytes.

<div class="demo vp-raw">
  <label for="demo-chunks">Video</label>
  <input id="demo-chunks" type="file" name="video" data-file-uplift data-file-uplift-config='{"uploadUrl": "/demo-api/upload-chunk?delay=250", "enableResumableUpload": true, "showPreview": false, "resumableUploadOptions": {"testUrl": "/demo-api/upload-chunk-test", "chunkSize": 256, "maxThreads": 2}}'>
  <output for="demo-chunks"></output>
</div>

```html
<input type="file" name="video" data-file-uplift
  data-file-uplift-config='{"uploadUrl": "/upload-chunk", "enableResumableUpload": true, "resumableUploadOptions": {"testUrl": "/upload-status", "chunkSize": 256}}'>
```

## Validation

Only JPEG and PNG images, up to 500 KB and at least 100 pixels wide. Try another file.

<div class="demo vp-raw">
  <label for="demo-rules">Photo</label>
  <input id="demo-rules" type="file" name="photo" data-file-uplift data-file-uplift-config='{"allowedFileExtensions": ["jpg", "jpeg", "png"], "maxFileSize": 500, "minImageWidth": 100}'>
</div>

```html
<input type="file" name="photo" data-file-uplift
  data-file-uplift-config='{"allowedFileExtensions": ["jpg", "jpeg", "png"], "maxFileSize": 500, "minImageWidth": 100}'>
```

## Errors of the server

The server refuses the file with `{ "error": "…" }`, or fails with an HTTP error. The file
can be uploaded again.

<div class="demo vp-raw">
  <label for="demo-refused">Refused</label>
  <input id="demo-refused" type="file" name="refused" data-file-uplift data-file-uplift-upload-url="/demo-api/upload-error" data-file-uplift-auto-upload data-file-uplift-show-preview="false">
  <label for="demo-failed">Failed</label>
  <input id="demo-failed" type="file" name="failed" data-file-uplift data-file-uplift-upload-url="/demo-api/upload-failure" data-file-uplift-auto-upload data-file-uplift-show-preview="false">
</div>

```html
<input type="file" name="refused" data-file-uplift data-file-uplift-upload-url="/upload"
  data-file-uplift-auto-upload data-file-uplift-show-preview="false">
```

## Files already on the server

The files stored before, with download and delete. New files join them. A handler asks for
a confirmation before the delete.

<div class="demo vp-raw">
  <label for="demo-stored">Gallery</label>
  <input id="demo-stored" type="file" name="gallery[]" multiple data-file-uplift data-file-uplift-config='{"initialPreview": ["/file-uplift-cover.webp", "Notes kept on the server."], "initialPreviewAsData": true, "initialPreviewConfig": [{"caption": "cover.webp", "size": 76086, "key": "cover", "downloadUrl": "/file-uplift-cover.webp"}, {"caption": "notes.txt", "type": "text", "size": 25, "key": "notes"}], "deleteUrl": "/demo-api/delete", "overwriteInitial": false, "uploadUrl": "/demo-api/upload"}'>
  <output for="demo-stored"></output>
</div>

```js
const gallery = new FileUplift('#gallery', {
  uploadUrl: '/upload',
  deleteUrl: '/delete',
  overwriteInitial: false,
  initialPreview: ['/files/cover.webp', 'Notes kept on the server.'],
  initialPreviewAsData: true,
  initialPreviewConfig: [
    { caption: 'cover.webp', size: 76086, key: 'cover', downloadUrl: '/files/cover.webp' },
    { caption: 'notes.txt', type: 'text', size: 25, key: 'notes' }
  ]
})
document.querySelector('#gallery').addEventListener('filebeforedelete.file-uplift', event => {
  if (!window.confirm('Delete this file?')) event.preventDefault()
})
```

## Images resized before the upload

A large image is reduced to 400 pixels of width in the browser, and follows its EXIF
orientation. The size under the field is the one of the file that would be sent.

<div class="demo vp-raw">
  <label for="demo-resize">Image</label>
  <input id="demo-resize" type="file" name="image" data-file-uplift data-file-uplift-config='{"uploadUrl": "/demo-api/upload", "allowedFileTypes": ["image"], "resizeImage": true, "maxImageWidth": 400}'>
  <output for="demo-resize"></output>
</div>

```html
<input type="file" name="image" data-file-uplift
  data-file-uplift-config='{"uploadUrl": "/upload", "allowedFileTypes": ["image"], "resizeImage": true, "maxImageWidth": 400}'>
```

## In a form, without an upload route

Without `uploadUrl` the files stay in the input and go with the form. The field is
required, and the reset of the form empties it.

<div class="demo vp-raw">
  <form id="demo-order">
    <label for="demo-form">Signed contract</label>
    <input id="demo-form" type="file" name="contract" required data-file-uplift data-file-uplift-show-preview="false" data-file-uplift-show-upload="false">
    <div class="demo-actions"><button type="submit">Send</button><button type="reset">Reset</button></div>
  </form>
  <output for="demo-form"></output>
</div>

```html
<form method="post" enctype="multipart/form-data">
  <label for="contract">Signed contract</label>
  <input id="contract" type="file" name="contract" required data-file-uplift
    data-file-uplift-show-preview="false" data-file-uplift-show-upload="false">
  <button type="submit">Send</button>
</form>
```

</div>
</ClientOnly>

The options, texts and events are in the [component contract](/docs/component-contract);
selection, uploads and previews in the [interaction contract](/docs/interaction-contract).
