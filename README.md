<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/file-uplift-logo-dark.svg">
    <img src="docs/assets/file-uplift-logo.svg" alt="File Uplift" width="530">
  </picture>
</p>

<p align="center">
  File uploads, elevated. A JavaScript file upload field, without jQuery.
</p>

# File Uplift

`@shellrent/file-uplift`: a file upload field in JavaScript, without jQuery and without
framework dependencies. Asynchronous uploads with progress, drag and drop, client-side
validation, previews and a theme that you configure with Sass variables or CSS custom
properties. It works with Bootstrap 4, Bootstrap 5 or no CSS framework at all.

Author: Tobia Zanarella. License: MIT.

## Status

In development, no version published yet. The `FileUplift` class exists with its
identity, configuration from JavaScript and HTML attributes, English and Italian texts,
events and initialization from HTML, as described in the
[component contract](docs/component-contract.md). It builds the field: caption, browse and
clear buttons, drop zone, validation of the chosen files and error box, and uploads the
files with `XMLHttpRequest`, one request per file or one for all, with progress, cancel and
the error conventions of bootstrap-fileinput, as described in the
[interaction contract](docs/interaction-contract.md). Without an upload route the files go
with the form; reset, `required`, `disabled` and the methods are in the
[lifecycle contract](docs/lifecycle-contract.md). Each file gets a preview, with its actions,
sorting and a zoom in a native `<dialog>`; the files already on the server show with
download and delete. An optional [jQuery adapter](docs/component-contract.md#optional-jquery)
adds the `fileUplift` plugin, and the [migration guide](docs/migration.md) translates the calls
of bootstrap-fileinput. Images can be resized before the upload and follow their EXIF
orientation, with the browser's own APIs.

```html
<input type="file" name="document[]" data-file-uplift
  data-file-uplift-config='{"uploadUrl":"/upload","maxFileSize":9000}'>
```

```js
import { FileUplift, init } from '@shellrent/file-uplift'

// The markup with data-file-uplift is initialized at DOMContentLoaded; content added
// later with init(root).
init(document.querySelector('#dialog'))
const uploader = new FileUplift('#attachments', { locale: 'it-IT', maxFileCount: 3 })
document.querySelector('#attachments').addEventListener(FileUplift.eventName('fileuploaded'), event => {
  console.log(event)
})
```

## Goal

File Uplift covers the features of [bootstrap-fileinput](https://plugins.krajee.com/file-input)
(version 4.4.7, with selected features of 5.x) with a native, jQuery-free implementation:

- a field with a caption, a browse button and an optional drop zone;
- validation of file types, extensions, sizes, counts and image dimensions;
- asynchronous uploads, one request per file or in a batch, with progress, cancel and retry;
- previews of images, text, PDF, audio and video, with zoom;
- an initial preview of files already on the server, with delete;
- images resized and oriented before the upload, without plugins;
- texts in English and Italian, replaceable through options;
- events and a programmatic API, an optional jQuery plugin.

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

| Command | What it does |
| --- | --- |
| `npm run dev` / `npm start` | Local Vite server |
| `npm run lint` | JS and CSS/SCSS checks |
| `npm test` | Vitest unit tests (Node, and jsdom for the `*-dom.test.js` files) |
| `npm run test:coverage` | Unit tests with coverage of `js/src` (report in `coverage/`) |
| `npm run build` | Rebuilds `dist/` with JS, CSS, minified versions and source maps |
| `npm run test:browser` | Build and Playwright tests in Chromium |
| `npm run test:browser:all` | Build and tests in Chromium, Firefox and WebKit |
| `npm run check` | Lint, unit tests, build and Chromium tests |
| `npm run originals` | Downloads the original plugin into `.cache/originals/`, to study it |
| `npm pack` | Build and a local npm archive |

Before the browser tests, install the engines:

```sh
npx playwright install chromium firefox webkit
```

The tests start their own server on port 4193.

## Build output

- `dist/js/file-uplift.esm.mjs` and `dist/js/file-uplift.cjs`: ESM and CommonJS modules, named exports `FileUplift`, `init` and `VERSION`.
- `dist/js/file-uplift.js`: UMD, exposes the same API as `window.fileUplift`.
- `dist/js/file-uplift.jquery.esm.mjs` and `.cjs`: the optional jQuery adapter (`@shellrent/file-uplift/jquery`), exports `registerJQuery`.
- `dist/js/file-uplift.jquery.js`: UMD with the core and the adapter, to load in place of `file-uplift.js`; exposes `window.fileUpliftJQuery`.
- `dist/types/`: ESM and CommonJS declarations.
- `dist/css/file-uplift.css` and `.rtl.css`: standalone theme in both directions.
- `dist/css/themes/bootstrap/`: variant with a Bootstrap palette, which does not require Bootstrap.
- Every JS and CSS output also has a `.min` version and a source map.

## Customization with Sass

The Sass entry point is `scss/file-uplift.scss`. Defaults have `!default` in
`scss/_variables.scss` and are configured before the module is first loaded:

```scss
@use "pkg:@shellrent/file-uplift" with (
  $primary: #12654a,
  $border-radius: .25rem
);
```

Generated classes use the `file-uplift-` prefix and custom properties `--file-uplift-`:
they can also be changed at runtime, without recompiling. The variants (default and
Bootstrap 5.3, LTR and RTL), the light and dark theme, the sizes and every token are in the
[style contract](docs/style-contract.md).

## License

[MIT](LICENSE). File Uplift is written from scratch; it takes inspiration from the
behaviour of bootstrap-fileinput by Kartik Visweswaran (BSD-3-Clause).
