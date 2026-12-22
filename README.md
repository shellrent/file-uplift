<p align="center" class="readme-logo">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/shellrent/file-uplift/main/docs/assets/file-uplift-logo-dark.svg">
    <img src="https://raw.githubusercontent.com/shellrent/file-uplift/main/docs/assets/file-uplift-logo.svg" alt="File Uplift" width="530">
  </picture>
</p>

<p align="center">
  File uploads, elevated. A JavaScript file upload field, without jQuery.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@shellrent/file-uplift"><img src="https://img.shields.io/npm/v/@shellrent/file-uplift" alt="npm version"></a>
  <a href="https://github.com/shellrent/file-uplift/actions/workflows/ci.yml"><img src="https://github.com/shellrent/file-uplift/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/shellrent/file-uplift" alt="MIT license"></a>
</p>

**[Documentation and demos](https://file-uplift.shellrent.dev/)**

File Uplift turns `<input type="file">` into an upload field with a caption, buttons, a drop
zone, previews and progress. It covers the features of
[bootstrap-fileinput](https://plugins.krajee.com/file-input) 4.4.7, with selected features of
5.x, and keeps its option and event names.

- **Asynchronous uploads,** one request per file or one for all, with progress, cancel,
  retry, remaining time, extra data and your own headers. Large files in chunks, with pause and
  resume. Or no upload at all: the files go with the form.
- **The native input stays in the page:** labels, `required`, `disabled`, reset, `FormData`
  and submit work without extra code.
- **Validation** of types, extensions, sizes, counts and image dimensions, with messages in
  English and Italian that you can replace.
- **Previews** of images, text, HTML, PDF, audio and video, with sorting and a zoom in a native
  `<dialog>`; download and delete of the files already on the server.
- **Images resized** and oriented in the browser before the upload, without plugins.
- **Accessible:** full keyboard support, announced errors and results, forced colors,
  reduced motion, touch targets of 44 pixels.
- **Safe:** names and messages are inserted as text; HTML goes through a sanitizer.
- **Standalone theme:** no Bootstrap CSS needed, Sass variables and CSS custom properties,
  light and dark, RTL, and a variant with the look of Bootstrap 5.3.
- **No dependencies;** an optional jQuery adapter and TypeScript declarations.

**Status:** stable. The versions follow [semantic versioning](https://semver.org/): options,
methods and events change in an incompatible way only with a new major version.

## Installation

```sh
npm install @shellrent/file-uplift
```

```js
import { FileUplift } from '@shellrent/file-uplift'
import '@shellrent/file-uplift/css'            // default theme
// import '@shellrent/file-uplift/css/bootstrap' // or the look of Bootstrap 5.3
```

Without a bundler, load the CSS and the UMD build, which exposes `window.fileUplift`:

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@shellrent/file-uplift/dist/css/file-uplift.min.css">
<script src="https://cdn.jsdelivr.net/npm/@shellrent/file-uplift/dist/js/file-uplift.min.js"></script>
```

## Usage

### From HTML

Inputs with `data-file-uplift` are initialized when the page is loaded. Options are
`data-file-uplift-*` attributes in kebab-case, or a JSON object in
`data-file-uplift-config`. For content added later, call `init(container)`.

```html
<!-- In a form: the file goes with the submit -->
<input type="file" name="contract" required data-file-uplift data-file-uplift-show-preview="false">

<!-- Uploaded as soon as it is chosen -->
<input type="file" name="document" data-file-uplift data-file-uplift-upload-url="/upload" data-file-uplift-auto-upload>

<!-- Many files, with previews, a drop zone that opens the dialog, and limits (sizes in KB) -->
<input type="file" name="photos[]" multiple data-file-uplift
  data-file-uplift-config='{"uploadUrl": "/upload", "browseOnZoneClick": true, "maxFileCount": 5, "maxFileSize": 9000, "allowedFileExtensions": ["jpg", "png"]}'>

<!-- Images reduced to 1600 pixels of width before the upload -->
<input type="file" name="gallery[]" multiple data-file-uplift
  data-file-uplift-config='{"uploadUrl": "/upload", "allowedFileTypes": ["image"], "resizeImage": true, "maxImageWidth": 1600}'>

<!-- Large files in chunks, with pause and resume -->
<input type="file" name="video" data-file-uplift
  data-file-uplift-config='{"uploadUrl": "/upload-chunk", "enableResumableUpload": true, "resumableUploadOptions": {"testUrl": "/upload-status", "chunkSize": 2048}}'>

<!-- A file already on the server, with download and delete -->
<input type="file" name="attachment" data-file-uplift
  data-file-uplift-config='{"uploadUrl": "/upload", "deleteUrl": "/delete", "initialPreview": ["Kept on the server."], "initialPreviewAsData": true, "initialPreviewConfig": [{"caption": "notes.txt", "type": "text", "size": 19, "key": 7, "downloadUrl": "/files/notes.txt"}]}'>
```

### From JavaScript

```js
import { FileUplift, init } from '@shellrent/file-uplift'

const documents = new FileUplift('#documents', {
  uploadUrl: '/upload',
  uploadExtraData: { ticket: '42' },
  headers: { 'X-CSRF-Token': 'token' },
  labels: { browseLabel: 'Choose files' }
})
const input = document.querySelector('#documents')

input.addEventListener('filepreupload.file-uplift', event => {
  if (event.file.name.startsWith('draft')) {
    event.preventDefault()                         // the file is not uploaded
    event.message = 'Drafts cannot be uploaded.'   // shown in the error box
  }
})
input.addEventListener(FileUplift.eventName('fileuploaded'), event => {
  console.log(event.file.name, event.response)
})
input.addEventListener(FileUplift.eventName('fileuploaderror'), event => {
  console.warn(event.message)
})

documents.refresh({ maxFileCount: 3 })          // changes part of the options
documents.upload()                              // uploads the files waiting
documents.clear()                               // empties the field

init(document.querySelector('#loaded-later'))   // content added after the page load
FileUplift.getInstance('#documents')?.dispose() // gives the input back
```

Events are named `<name>.file-uplift`, bubble from the input and carry their payload as
properties: `fileselect`, `filebatchselected`, `fileuploaded`, `fileuploaderror`,
`filebatchuploadcomplete`, `filedeleted` and more. Those before an action, such as `filepreupload`,
`filepreremove` and `filebeforedelete`, are cancelable.

### The upload route

Each file arrives as `multipart/form-data`, under the name of the input, with the extra
data, its index in `file_id` and the header `X-Requested-With: XMLHttpRequest`.

| Answer | Meaning |
| --- | --- |
| 2xx with `{}`, other JSON or an empty body | Uploaded; the JSON is in `event.response` |
| `{ "error": "Not a contract." }` | Refused, with that message |
| `{ "initialPreview": [...], "initialPreviewConfig": [...] }` | Uploaded, and shown as a file on the server |
| An HTTP error, also with `{ "message": "..." }` | Failed, with the message of the server |

`parseResponse` adapts the field to another convention. The requests of a file in chunks are in
the [interaction contract](docs/interaction-contract.md#resumable-uploads).

### With jQuery

The core contains no jQuery code. Load the adapter as well: with a global `jQuery` it
registers `$.fn.fileUplift` by itself, and the events reach the jQuery handlers too.

```js
import $ from 'jquery'
import { registerJQuery } from '@shellrent/file-uplift/jquery'

registerJQuery($)  // only for a jQuery that is not window.jQuery
$('#documents').fileUplift({ uploadUrl: '/upload' })
  .on('fileuploaded.file-uplift', (event, payload) => console.log(payload.response))
$('#documents').fileUplift('upload')
```

Without a bundler, `file-uplift.jquery.min.js` includes the core and the adapter, and exposes
`window.fileUpliftJQuery`. The [migration guide](docs/migration.md) translates the options,
texts, methods and events of bootstrap-fileinput.

### In frameworks

Create the instance after the input is in the page and call `dispose()` when the framework
removes it. The [integration examples](examples/integrations/) cover Vite, Alpine, Next.js
(React), jQuery, a page without a bundler and a concatenated vendor script; they are built for
production and tested in Chromium, Firefox and WebKit.

## Main options

Every option is in the [component contract](docs/component-contract.md#options), with the
types in the TypeScript declarations.

| Option | Purpose |
| --- | --- |
| `locale`, `labels` | Language of the texts (English and Italian included) and single texts |
| `uploadUrl`, `autoUpload`, `uploadAsync` | Where to upload; at the choice or with the button; one request per file or one for all |
| `uploadExtraData`, `headers`, `uploadMethod`, `withCredentials`, `beforeSend`, `parseResponse` | The request and the meaning of the answer |
| `enableResumableUpload`, `resumableUploadOptions`, `maxAjaxThreads`, `showUploadStats` | Files in chunks, parallel requests, remaining time |
| `clearOnUploadError`, `retryErrorUploads` | What happens to a file that failed |
| `allowedFileTypes`, `allowedFileExtensions`, `minFileSize`, `maxFileSize`, `minFileCount`, `maxFileCount`, `minImageWidth`… | Validation; sizes in KB |
| `showPreview`, `showCaption`, `showUpload`, `showRemove`, `browseOnZoneClick`, `dropZoneEnabled` | Parts of the field |
| `allowedPreviewTypes`, `fileActionSettings`, `previewFileIconSettings`, `previewContentTemplates` | Previews, their buttons, icons and markup |
| `initialPreview`, `initialPreviewConfig`, `overwriteInitial`, `deleteUrl` | Files already on the server |
| `resizeImage`, `maxImageWidth`, `maxImageHeight`, `resizeQuality`, `autoOrientImage` | Images before the upload |
| `browseClass`, `browseIcon`, `fieldSize` | Classes and icons of the application, size of the field |

## Theme

Import one CSS file: `@shellrent/file-uplift/css` (default), `/css/bootstrap` (look of Bootstrap
5.3, without Bootstrap) and their `/rtl` variants. Colors, sizes and spacing are CSS custom
properties `--file-uplift-*`, which can change at runtime, and Sass variables with
`!default`:

```scss
@use "pkg:@shellrent/file-uplift" with (
  $primary: #12654a,
  $border-radius: .25rem
);
```

`data-file-uplift-theme="light"`, `"dark"` or `"auto"` on an ancestor chooses the color
scheme. Tokens, variants and classes are in the [theme contract](docs/style-contract.md).

## Documentation

The [documentation site](https://file-uplift.shellrent.dev/) has these documents and
[live demos](https://file-uplift.shellrent.dev/demos).

- [Component contract](docs/component-contract.md): options, attributes, texts, events, jQuery.
- [Interaction contract](docs/interaction-contract.md): selection, validation, uploads, previews, files on the server.
- [Lifecycle contract](docs/lifecycle-contract.md): methods, forms, `refresh`, `dispose`.
- [Theme contract](docs/style-contract.md): variables, tokens, variants, accessibility.
- [Distribution contract](docs/distribution-contract.md): entry points, builds, types, integrations.
- [Migration guide](docs/migration.md) from bootstrap-fileinput.
- [Changelog](CHANGELOG.md).

Browsers: the current versions of Chromium, Firefox and Safari (`browserslist`
`defaults, not IE 11`).

## Development

Use Node.js 24 LTS (`.nvmrc`) and npm. Dependencies are pinned by `package-lock.json`.

```sh
nvm use
npm ci
npm run dev
```

Open [the development page](http://127.0.0.1:5173/examples/). The Vite server loads the
JS and SCSS sources directly and simulates the upload routes (`examples/mock-upload.mjs`).
After `npm run originals`, [the comparison page](http://127.0.0.1:5173/examples/compare/)
shows the same fields with bootstrap-fileinput 4.4.7 or 5.5.4 next to File Uplift: it is a
development tool, outside the CI tests.

| Command | Purpose |
| --- | --- |
| `npm run dev` / `npm start` | Local Vite server |
| `npm run lint` | JS and CSS/SCSS checks |
| `npm test` | Vitest unit tests (Node, and jsdom for the `*-dom.test.js` files) |
| `npm run test:coverage` | Unit tests with coverage of `js/src` (report in `coverage/`) |
| `npm run build` | Rebuilds `dist/` with JS, CSS, types, minified versions and source maps |
| `npm run test:browser` | Build and Playwright tests in Chromium |
| `npm run test:browser:all` | Build and tests in Chromium, Firefox and WebKit |
| `npm run test:types` | Build and TypeScript checks of the declarations (`tests/types/`) |
| `npm run test:package` | `npm pack`, installation in a temporary project and checks of the installed package |
| `npm run test:integrations` | Production builds of the integration examples and their tests in three engines |
| `npm run check` | Lint, unit tests, build, types, package, integrations and component tests in Chromium |
| `npm run docs:dev` | Documentation site with live reload ([VitePress](https://vitepress.dev/)) |
| `npm run docs:build` / `npm run docs:preview` | Builds the site into `.vitepress/dist` and serves it on port 4195 |
| `npm run test:site` | Builds the site and tests its pages and demos in three engines |
| `npm run originals` | Downloads the original plugin into `.cache/originals/`, to study it |
| `npm pack` | Build and a local npm archive |

Before the browser tests, install the engines with
`npx playwright install chromium firefox webkit`. The tests start their own servers: port
4193 for the components, 4194 for the integrations, 4195 for the site.

The build output and the release process are in the
[distribution contract](docs/distribution-contract.md).

## License

[MIT](LICENSE) © Tobia Zanarella. File Uplift is written from scratch; it takes inspiration
from the behaviour of bootstrap-fileinput by Kartik Visweswaran (BSD-3-Clause).
