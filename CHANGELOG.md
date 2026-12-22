# Changelog

All notable changes to `@shellrent/file-uplift`. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[semantic versioning](https://semver.org/). `GH-n` refers to the
[GitHub issues](https://github.com/shellrent/file-uplift/issues).

## [Unreleased]

## [1.0.0] - 2026-12-22

First stable version. The component is the same as in 0.1.0-rc.2: from now on its options, methods
and events follow semantic versioning.

### Changed

- The package installs without `@next`, also from a CDN.
- Built with Rollup 5 and Sass 2. The JavaScript and the minified CSS are the same as in
  0.1.0-rc.2; the other CSS files change only in the spaces around `/`, and the source maps of the
  JavaScript also have the scopes and the original names.

## [0.1.0-rc.2] - 2026-12-22

Third release candidate, with a fix for the images resized before the upload.

### Fixed

- A choice no longer waits for ever when the browser never ends the decoding or the encoding of an
  image to resize: after 30 seconds the image is refused with its message.

## [0.1.0-rc.1] - 2026-12-18

Second release candidate, the first one published by the release workflow, with trusted
publishing and provenance. It adds the resumable and parallel uploads of bootstrap-fileinput 5.x.

### Added

- Resumable uploads, with the requests of bootstrap-fileinput 5.5.4: `enableResumableUpload` and
  `resumableUploadOptions` send the files in chunks, try again the failed ones and skip those
  already on the server (`testUrl`); the pause button (`showPause`), `pause()` and `resume()`, the
  events of the chunks, `uploadParamNames` (GH-12).
- Remaining time and speed of the upload (`showUploadStats`), and the `fileajaxprogress` event
  (GH-12).
- `maxMultipleFileSize`, the total size of a choice; the `fileuploadcancelled` event (GH-12).

### Changed

- With one request per file, at most 5 requests go at the same time (`maxAjaxThreads`), as
  bootstrap-fileinput 5.x; `maxAjaxThreads: 0` sends them all at once, as before (GH-12).

## [0.1.0-rc.0] - 2026-12-18

First release candidate, published on npm with the `next` dist-tag. It covers the features of
bootstrap-fileinput 4.4.7, with selected features of 5.x, the optional jQuery adapter and the
verified distribution. The resumable uploads of 5.x come later.

### Added

- Project setup: build, base theme, development page with simulated upload routes, tests and CI.
- `FileUplift` class for `<input type="file">`: configuration from
  JavaScript, `data-file-uplift-*` attributes and `data-file-uplift-config` with the option
  names of bootstrap-fileinput, English and Italian texts replaceable with `labels`, events
  named `<name>.file-uplift`, `init(root)` and automatic initialization (GH-1).
- The field: caption, browse and clear buttons, drop zone reachable with the keyboard,
  validation of counts, sizes, types, extensions and image dimensions with the messages of
  bootstrap-fileinput, error box announced to screen readers, selection events, `clear()`,
  `getFilesCount()` and `getFileStack()` (GH-2).
- Uploads with `XMLHttpRequest`: one request per file or one for all, extra data, request
  options (`uploadMethod`, `headers` with `X-Requested-With` by default, `withCredentials`,
  `beforeSend`, `parseResponse`), the answers of bootstrap-fileinput and `{ message }` with
  an HTTP error, progress bar, lock, cancel, retry, `autoUpload`, `clearOnUploadError`, the
  upload and cancel buttons, the upload events, `upload()`, `cancel()`, `lock()` and
  `unlock()` (GH-3).
- Forms and lifecycle: without an upload route the input holds the files waiting, so that
  the submit sends exactly them; reset of the form with `filereset`; `required` and
  `minFileCount` block the submit like a native field; `disabled` and `fieldset`;
  `reset()`, `refresh(options)`, `enable()`, `disable()`, `addToStack()`, `updateStack()`,
  `clearStack()` and `destroy()` (GH-4).
- The theme: Bootstrap 5.3 variant, sizes (`fieldSize` and the Bootstrap size classes),
  light and dark, RTL, forced colors, reduced motion, touch targets of 44 px, narrow fields,
  contrast checked with axe, and the style contract with every token (GH-5).
- Previews and zoom: a frame per file with the content of images, text, HTML (sanitized),
  PDF, audio and video, icons by extension, content templates through the sanitizer, status
  and progress of the upload, actions to upload, remove and zoom, sorting by drag and
  keyboard, a zoom in a native `<dialog>`, the zoom events, `getFrames()`, `getPreview()`,
  `readFiles()` and `zoom()` (GH-6).
- Files already on the server: `initialPreview` as markup or data, download, delete with
  `filebeforedelete` (also with an asynchronous confirmation), `filepredelete`,
  `filedeleted` and `filedeleteerror`, `deleteMethod`, `overwriteInitial`,
  `validateInitialCount`, `maxTotalFileCount`, and the preview of the stored files from the
  upload answer (GH-7).
- Images: resize before the upload (`resizeImage`, `resizePreference`, `resizeQuality`,
  `resizeDefaultImageType`, `resizeIfSizeMoreThan`) with `createImageBitmap` and a canvas,
  EXIF orientation of the preview and of the upload (`autoOrientImage`,
  `autoOrientImageInitial`, `rotatableFileExtensions`, `showExifErrorLog`) without piexif,
  `getExif()`, and the events `fileimageresized`, `fileimagesresized`,
  `fileimageresizeerror`, `fileimageresizeexception` and `fileimageoriented` (GH-8).
- Optional jQuery adapter, `@shellrent/file-uplift/jquery` or the bundle
  `file-uplift.jquery.js`: the `$.fn.fileUplift` plugin with every public method, the events
  for the jQuery handlers, `registerJQuery()`, `noConflict()` and
  `data-file-uplift-no-jquery`, for jQuery 3.7 and 4 (GH-9).
- [Migration guide](docs/migration.md) from bootstrap-fileinput (GH-9).
- TypeScript declarations with the payload of every event, for native listeners and jQuery
  handlers; the package checked as applications install it, integration examples for Vite,
  Alpine, Next.js, jQuery, a page without a bundler and a concatenated vendor script, and the
  [distribution contract](docs/distribution-contract.md) (GH-10).
- Documentation site with live demos at
  [file-uplift.shellrent.dev](https://file-uplift.shellrent.dev/) (GH-10).

[Unreleased]: https://github.com/shellrent/file-uplift/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/shellrent/file-uplift/compare/v0.1.0-rc.2...v1.0.0
[0.1.0-rc.2]: https://github.com/shellrent/file-uplift/compare/v0.1.0-rc.1...v0.1.0-rc.2
[0.1.0-rc.1]: https://github.com/shellrent/file-uplift/compare/v0.1.0-rc.0...v0.1.0-rc.1
[0.1.0-rc.0]: https://github.com/shellrent/file-uplift/releases/tag/v0.1.0-rc.0
