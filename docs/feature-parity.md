# Requirements: parity with bootstrap-fileinput

Internal document. It lists everything File Uplift must do, taken from the sources and
the documentation of bootstrap-fileinput (`npm run originals` downloads them into
`.cache/originals/`): version **4.4.7**, the one in the Shellrent Manager, and the
additions of **5.5.4**. It is the checklist of the tasks: a row moves from **To do** to
**Done** only when the feature is implemented and covered by a test, with a reference to
the test.

- **Parity of behavior, not of API.** File Uplift does not copy jQuery names and the
  `kv-*`/`file-*` classes: attributes, classes and events follow the conventions of this
  repository (see the [project context](ai-project-context.md)). Option and event names
  stay those of bootstrap-fileinput where the concept is the same, to ease migration.
- **Priority.** The *Manager* column marks with ✓ what the Shellrent Manager uses today
  (`FileField` and the activator in `PluginHandler`, see
  [use in the Manager](ai-project-context.md#use-in-the-manager)): these come first. The
  other 4.4.7 rows are part of the goal anyway, because the Manager could use them. The
  *5.x* rows are planned as indicated in the *Version* column.
- **Intended differences:** *Notes* column, and the final section.

Initial status of every row: **To do**. The public [migration guide](migration.md) names
every option, text, method and event of these tables, with its counterpart or the recorded
difference (GH-9, `tests/unit/migration.test.js`).

## 1. Field and layout

The field of GH-2 is described in the [interaction contract](interaction-contract.md); its
tests are `tests/unit/field-dom.test.js` (jsdom) and `tests/browser/field.spec.js` (three
engines).

| Option | Behavior | Version | Manager | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| `showCaption` | Caption with the names of the selected files | 4.4.7 | ✓ | Done | GH-2, `field-dom.test.js`, `field.spec.js` |
| `showBrowse` | Browse button | 4.4.7 | ✓ | Done | The native input covers the button (GH-2, `field-dom.test.js`, `field.spec.js`) |
| `showPreview` | Preview area | 4.4.7 | ✓ (`false`) | Done | Frames of the files, drop zone and errors (GH-2, GH-6, `preview-dom.test.js`, `previews.spec.js`) |
| `showRemove` | Button that clears the selection | 4.4.7 | ✓ (`false`) | Done | GH-2, `field-dom.test.js`, `field.spec.js` |
| `showUpload` | Button that starts the upload | 4.4.7 | ✓ (`false`) | Done | Without an upload route it submits the form (GH-3, `upload-dom.test.js`, `upload.spec.js`) |
| `showCancel` | Button that aborts the upload | 4.4.7 | | Done | Shown during the upload (GH-3, `upload-dom.test.js`, `upload.spec.js`) |
| `showClose` | Close icon of the preview | 4.4.7 | | Done | It clears the field (GH-6, `preview-dom.test.js`, `previews.spec.js`) |
| `showUploadedThumbs` | Keeps the thumbnails of uploaded files | 4.4.7 | ✓ (`false`) | Done | GH-6, `preview-dom.test.js` |
| `showPause` | Pause button (resumable uploads) | 5.x | | Done | It becomes "Resume" while paused (GH-12, `resumable.test.js`, `resumable-dom.test.js`, `resumable.spec.js`) |
| `showUploadStats` | Speed and remaining time during the upload | 5.x | | Done | Of the whole upload, under the bar (GH-12, `resumable.test.js`, `resumable-dom.test.js`, `resumable.spec.js`) |
| `showDescriptionClose` | Close button of the description in the zoom | 5.x | | Not supported | The zoom has no description |
| `browseOnZoneClick` | Clicking the drop zone opens the file dialog | 4.4.7 | | Done | The title is a button: Tab, Enter and Space (GH-2, `field-dom.test.js`, `field.spec.js`) |
| `dropZoneEnabled` | Drop zone in the preview area | 4.4.7 | ✓ (`setDropArea()`) | Done | With an upload route and the preview, as the original (GH-2, `field-dom.test.js`, `field.spec.js`) |
| `dropZoneTitle`, `dropZoneClickTitle` | Texts of the drop zone | 4.4.7 | ✓ | Done | In the labels (GH-2, `field-dom.test.js`, `field.spec.js`) |
| `mainClass`, `captionClass`, `previewClass`, `buttonLabelClass`, `inputGroupClass` (5.x), `dropZoneTitleClass` | Extra classes of the parts | 4.4.7 / 5.x | | Done | Added to the `file-uplift-*` classes (GH-2, `field-dom.test.js`) |
| `frameClass` | Extra class of the preview frames | 4.4.7 | | Done | GH-6, `preview-dom.test.js`, `previews.spec.js` |
| `browseClass`, `browseIcon`, `browseLabel` | Browse button | 4.4.7 | ✓ (`btn btn-default` or `btn btn-primary`, folder icon) | Done | Icon as SVG or markup from the sanitizer (GH-2, `field-dom.test.js`, `field.spec.js`) |
| `removeClass`, `removeIcon`, `removeLabel`, `removeTitle` | Clear button | 4.4.7 | | Done | GH-2, `field-dom.test.js`, `field.spec.js` |
| `uploadClass`, `uploadIcon`, `uploadLabel`, `uploadTitle` | Upload button | 4.4.7 | | Done | GH-3, `upload-dom.test.js`, `upload.spec.js` |
| `cancelClass`, `cancelIcon`, `cancelLabel`, `cancelTitle` | Cancel button | 4.4.7 | | Done | GH-3, `upload-dom.test.js`, `upload.spec.js` |
| `pauseClass`, `pauseIcon` | Pause button | 5.x | | Done | GH-12, `resumable-dom.test.js` |
| `mainTemplate`, `layoutTemplates`, `customLayoutTags` | Markup of the parts | 4.4.7 | | Not supported | The component builds its structure: classes, tokens and the `el*` options change its look (decision of 2026-12-18, GH-9) |
| `elCaptionContainer`, `elCaptionText`, `elErrorContainer` | Parts placed in host elements | 4.4.7 | | Done | Given back on dispose (GH-2, `field-dom.test.js`) |
| `elPreviewContainer`, `elPreviewImage`, `elPreviewStatus` | Preview parts placed in host elements | 4.4.7 | | Done | Given back on dispose (GH-6, `preview-dom.test.js`, `previews.spec.js`) |
| `initialCaption` | Caption before any selection | 4.4.7 | | Done | Only with `overwriteInitial: false`, as the original (GH-2, `field-dom.test.js`) |
| `msgPlaceholder` | Placeholder of the caption | 4.4.7 | | Done | Or the `placeholder` of the input, as in the Manager (GH-2, `field-dom.test.js`) |
| `theme` | Theme of the original (icons) | 4.4.7 | | Done | Replaced by the Sass theme, its Bootstrap 5.3 variant and the SVG icons; see the [style contract](style-contract.md) (GH-5, `styles.test.js`, `styles.spec.js`, `accessibility.spec.js`) |
| `rtl` | Right-to-left layout | 4.4.7 | | Done | Logical properties: the page direction, or the `.rtl` entries (GH-5, `styles.test.js`, `styles.spec.js`) |
| Sizes | `form-control-sm`/`-lg` and `input-group-sm`/`-lg` of Bootstrap | — | | Done | Also the `fieldSize` option, as Super Select (GH-5, `field-dom.test.js`, `styles.spec.js`) |
| `focusCaptionOnBrowse`, `focusCaptionOnClear`, `tabIndexConfig` | Focus management | 5.x | | Done | The caption is not focusable: the focus stays on, or comes back to, the input in the browse button; `tabIndexConfig` for `browse` and `remove`, the other keys with their buttons (GH-2, `field-dom.test.js`, `field.spec.js`) |

## 2. Selection and validation

| Option | Behavior | Version | Manager | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| Multiple selection | `multiple` on the input | 4.4.7 | ✓ (`setMultiUpload()`) | Done | Without `multiple` one file (GH-2, `field-dom.test.js`, `field.spec.js`) |
| `maxFileCount` | Number of files | 4.4.7 | ✓ (`setMaxFiles()`) | Done | With the files waiting (GH-2, `validation.test.js`, `field-dom.test.js`, `field.spec.js`) |
| `minFileCount` | Minimum number of files | 4.4.7 | | Done | Checked at the upload and, without an upload route, at the submit, as the original (GH-3, GH-4, `upload-dom.test.js`, `forms-dom.test.js`, `forms.spec.js`) |
| `maxTotalFileCount` | Total files, initial ones included | 5.x | | Done | With the 5.x text `msgTotalFilesTooMany` (GH-7, `initial-dom.test.js`, `initial.spec.js`) |
| `validateInitialCount` | Counts the files of the initial preview | 4.4.7 | | Done | Without `overwriteInitial`, in `maxFileCount`, `minFileCount` and `required` (GH-7, `initial-dom.test.js`, `initial.spec.js`) |
| `maxFileSize`, `minFileSize` | Size in KB | 4.4.7 | ✓ (`setMaxFileSize()`) | Done | Numbers with `Intl.NumberFormat`; `minFileSize: 0` refuses empty files as 4.4.7 (GH-2, `validation.test.js`, `field.spec.js`) |
| `maxMultipleFileSize` | Total size of a selection | 5.x | | Done | With the text `msgMultipleSizeTooLarge`; it refuses the whole choice (GH-12, `resumable-dom.test.js`) |
| `bytesToKB` | Unit of the sizes | 5.x | | Done | GH-2, `validation.test.js` |
| `fileSizeGetter` | Formatting of the sizes | 4.4.7 | | Done | `formatSize` with `Intl.NumberFormat`, in the footer of the frames (GH-2, GH-6, `validation.test.js`, `preview-dom.test.js`, `previews.spec.js`) |
| `allowedFileTypes` | Allowed types: `image`, `html`, `text`, `video`, `audio`, `flash`, `object` | 4.4.7 | | Done | `flash` dropped (GH-2, `validation.test.js`, `field.spec.js`) |
| `allowedFileExtensions` | Allowed extensions | 4.4.7 | ✓ (`setFileExtensions()`) | Done | Also sets `accept` on the input (GH-2, `validation.test.js`, `field-dom.test.js`, `field.spec.js`) |
| `fileTypeSettings` | Rules that recognize a type | 4.4.7 | | Done | The given rules over the built-in ones (GH-2, `validation.test.js`) |
| `maxImageWidth`, `maxImageHeight`, `minImageWidth`, `minImageHeight` | Image dimensions | 4.4.7 | | Done | `createImageBitmap`, without previews (GH-2, `validation.test.js`, `field.spec.js`) |
| `required` | At least one file | 4.4.7 | | Done | Option or attribute: a custom validity that blocks the submit, and the check of `upload()` (GH-3, GH-4, `upload-dom.test.js`, `forms-dom.test.js`, `forms.spec.js`) |
| `autoReplace` | A new selection replaces the old one when the maximum is reached | 4.4.7 | | Done | GH-2, `validation.test.js`, `field-dom.test.js` |
| Folders | Dropping a folder is refused (`msgFoldersNotAllowed`) | 4.4.7 | | Done | From the entries of the drop (GH-2, `drop.test.js`, `field.spec.js`) |
| `slugCallback` | Cleans the file name for display | 4.4.7 | | Done | GH-2, `validation.test.js`, `field-dom.test.js` |
| `generateFileId` | Identifier of each file | 4.4.7 | | Done | Used against duplicates (GH-2, `validation.test.js`, `field-dom.test.js`) |
| `textEncoding` | Encoding of the text previews | 4.4.7 | | Done | `FileReader.readAsText` (GH-6, `preview-dom.test.js`, `previews.spec.js`) |
| `msgErrorClass`, `msgValidationErrorClass`, `msgValidationErrorIcon`, `errorCloseButton` | Error box | 4.4.7 | ✓ (`alert alert-danger dark`) | Done | Error box of the theme, extra classes from the option, announced in a live region (GH-2, `field-dom.test.js`, `field.spec.js`) |

## 3. Upload

The uploads of GH-3 are described in the [interaction contract](interaction-contract.md#uploads);
their tests are `tests/unit/upload-request.test.js` (the engine, with a fake
`XMLHttpRequest`), `tests/unit/upload-dom.test.js` (the field, in jsdom) and
`tests/browser/upload.spec.js` (three engines, simulated routes).

| Option | Behavior | Version | Manager | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| `uploadUrl` | Upload route; without it, the files go with the form submit | 4.4.7 | ✓ | Done | Asynchronous upload with `XMLHttpRequest` (GH-3, `upload-dom.test.js`, `upload.spec.js`); without it the input holds the files waiting through `DataTransfer` (GH-4, `forms-dom.test.js`, `forms.spec.js`) |
| `uploadAsync` | One request per file (`true`) or one per batch | 4.4.7 | ✓ (default `true`) | Done | At most `maxAjaxThreads` requests at a time (GH-3, GH-12, `upload-dom.test.js`, `upload.spec.js`) |
| Upload at selection | The Manager calls `upload` on `filebatchselected` | — | ✓ | Done | `autoUpload` option (decision of 2026-12-17; GH-3, `upload-dom.test.js`, `upload.spec.js`) |
| `uploadExtraData` | Extra fields, object or function | 4.4.7 | ✓ (`setExtraData()`) | Done | Function of `(id, index, file)`; alone when there are no files (GH-3, `upload-request.test.js`, `upload-dom.test.js`, `upload.spec.js`) |
| `ajaxSettings`, `mergeAjaxCallbacks` | jQuery ajax settings | 4.4.7 | | Done | Replaced by `uploadMethod`, `headers`, `withCredentials`, `beforeSend` and `parseResponse` (GH-3, `upload-request.test.js`, `upload-dom.test.js`, `upload.spec.js`) |
| `uploadUrlThumb` | Upload of a single thumbnail | 4.4.7 | | Done | The upload button of a frame (GH-6, `preview-dom.test.js`, `previews.spec.js`) |
| `uploadParamNames` | Names of the request fields | 5.x | | Done | Those of the chunks; `file_id` is sent as 4.4.7 (GH-12, `resumable.test.js`, `resumable-dom.test.js`) |
| `encodeUrl` | URL encoding | 5.x | | Done | `encodeURI`, default `true` as 5.x (GH-3, `upload-request.test.js`, `upload-dom.test.js`) |
| `maxAjaxThreads`, `queueDelay`, `processDelay`, `progressDelay`, `bitrateUpdateDelay` | Parallel requests and timings | 5.x | | Done | 5 requests at a time by default, as 5.x; 0 for all at once, as 4.4.7 (GH-12, `resumable.test.js`, `resumable-dom.test.js`, `resumable.spec.js`) |
| `retryErrorUploads` | Failed files can be uploaded again | 4.4.7 | | Done | Without it the failed files leave the stack (GH-3, `upload-dom.test.js`, `upload.spec.js`) |
| `removeFromPreviewOnError` | A refused file leaves the preview | 4.4.7 | | Done | At the selection and at the upload (GH-6, `preview-dom.test.js`, `previews.spec.js`) |
| `preProcessUpload` | Hook before each request | 5.x | | Done | `preProcessUpload(fileId, file)` gives what is sent (GH-3, `upload-dom.test.js`) |
| Clear on error | The Manager clears the field when an upload fails and shows the message | — | ✓ | Done | `clearOnUploadError` option (GH-3, `upload-dom.test.js`, `upload.spec.js`) |
| `enableResumableUpload`, `resumableUploadOptions` | Chunked, resumable uploads with pause | 5.x | | Done | The request format of 5.5.4; `fallback` is not needed (GH-12, `resumable.test.js`, `resumable-dom.test.js`, `resumable.spec.js`) |
| `progressClass`, `progressCompleteClass`, `progressErrorClass`, `progressUploadThreshold` | Progress bar | 4.4.7 | ✓ (default) | Done | `role="progressbar"` with `aria-valuenow` and `aria-valuetext` (GH-3, `upload-dom.test.js`, `upload.spec.js`) |
| `progressThumbClass` | Progress of the previews | 5.x | | Done | GH-6, `preview-dom.test.js`, `previews.spec.js` |
| `progressInfoClass`, `progressPauseClass` | Start and pause of a resumable upload | 5.x | | Done | GH-12, `resumable-dom.test.js` |
| Response | `{}` = success; `{ error }` = refused; `initialPreview*` in the answer updates the preview | 4.4.7 | ✓ | Done | The answer is in `response`; with `initialPreview` the uploaded files become files on the server (GH-3, GH-7, `upload-request.test.js`, `upload.spec.js`, `initial-dom.test.js`, `initial.spec.js`) |
| HTTP error | Message of the server, `showAjaxErrorDetails` | 4.4.7 | ✓ (`{ message }` of the Manager) | Done | `msgAjaxError` followed by the `message` of the answer or its text; `parseResponse` for another convention (GH-3, `upload-request.test.js`, `upload.spec.js`) |
| Header `X-Requested-With` | Sent by jQuery ajax | 4.4.7 | ✓ | Done | Sent by default, removed with `headers: { 'X-Requested-With': null }` (decision of 2026-12-17; GH-3, `upload-request.test.js`, `upload.spec.js`) |

## 4. Previews and zoom

The previews and the zoom of GH-6 are described in the [interaction contract](interaction-contract.md#previews);
their tests are `tests/unit/preview-types.test.js`, `tests/unit/preview-dom.test.js` and
`tests/browser/previews.spec.js`, with axe in `tests/browser/accessibility.spec.js`.

| Option | Behavior | Version | Manager | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| `allowedPreviewTypes`, `allowedPreviewMimeTypes`, `allowedPreviewExtensions` (5.x) | Which files get a content preview | 4.4.7 / 5.x | ✓ (`false`, `[]`) | Done | Null: image, HTML, text, video, audio, PDF; `false`: icons only (GH-6, `preview-types.test.js`, `preview-dom.test.js`, `previews.spec.js`) |
| `disabledPreviewTypes`, `disabledPreviewExtensions`, `disabledPreviewMimeTypes`, `alwaysPreviewFileExtensions` | Exclusions | 5.x | | Done | GH-6, `preview-types.test.js` |
| `previewFileType` | Default type of preview | 4.4.7 | | Not needed | 4.4.7 reads it nowhere; the option stays, without effect |
| `previewFileIcon`, `previewFileIconClass`, `previewFileIconSettings`, `previewFileExtSettings` | Icons by extension | 4.4.7 | ✓ (icon, `file-icon-2x`) | Done | Markup through the sanitizer, the file icon of the theme by default (GH-6, `preview-types.test.js`, `preview-dom.test.js`, `previews.spec.js`) |
| `preferIconicPreview`, `preferIconicZoomPreview` | Icon instead of content | 4.4.7 | | Done | GH-6, `preview-dom.test.js`, `previews.spec.js` |
| `previewSettings`, `previewSettingsSmall`, `previewZoomSettings` | Sizes of the previews | 4.4.7 | ✓ (`other: 0 × 0`) | Done | Tokens of the theme (213 × 160 px), the options as CSS properties over them (GH-6, `preview-dom.test.js`, `previews.spec.js`) |
| `previewTemplates`, `previewThumbTags`, `customPreviewTags`, `previewContentTemplates` (5.x) | Markup of the previews | 4.4.7 / 5.x | | Done | Templates of the content, escaped tokens, through the sanitizer (GH-6, `preview-types.test.js`, `preview-dom.test.js`, `previews.spec.js`) |
| `previewMarkupTags` | Markup around the frames | 4.4.7 | | Not supported | The frame keeps its accessible structure |
| `maxFilePreviewSize` | Above this size no content preview | 4.4.7 | | Done | GH-6, `preview-types.test.js`, `previews.spec.js` |
| `defaultPreviewContent` | Content when nothing is selected | 4.4.7 | | Done | Sanitized; opens the dialog with `browseOnZoneClick` (GH-6, `preview-dom.test.js`, `previews.spec.js`) |
| `hideThumbnailContent` | Thumbnails without content | 4.4.7 | | Done | GH-6, `preview-dom.test.js`, `previews.spec.js` |
| `fileActionSettings` | Buttons of each file (remove, upload, zoom, drag, indicators) | 4.4.7 | ✓ (remove and upload hidden, `showZoom: false`) | Done | `showDownload` and `showDelete` for the files on the server (GH-6, GH-7, `preview-dom.test.js`, `previews.spec.js`, `initial-dom.test.js`) |
| `otherActionButtons` | Extra buttons of each file | 4.4.7 | | Done | Through the sanitizer, with `{previewId}` (GH-6, `preview-dom.test.js`, `previews.spec.js`) |
| `previewZoomButtonClasses`, `previewZoomButtonIcons`, `previewZoomButtonTitles` | Buttons of the zoom | 4.4.7 | | Done | GH-6, `preview-dom.test.js`, `previews.spec.js` |
| `zoomModalHeight`, `msgZoomModalHeading` | Zoom window | 4.4.7 | | Done | Native `<dialog>` (GH-6, `preview-dom.test.js`, `previews.spec.js`) |
| `sanitizeZoomCache` | Clean HTML of the zoom | 5.x | | Done | Applied after the sanitizer (GH-6) |
| `reversePreviewOrder` | Order of the previews | 5.x | | Done | GH-6, `preview-dom.test.js`, `previews.spec.js` |
| `usePdfRenderer`, `pdfRendererUrl` | PDF.js viewer | 5.x | | Done | An `<iframe>` on `pdfRendererUrl?file=<url>`; `pdfRendererTemplate` is replaced by `previewContentTemplates.pdf` (GH-6) |
| `purifyHtml` | Clean HTML previews (DOMPurify plugin) | 4.4.7 | | Done | Built-in sanitizer, no plugin (GH-6, `previews.spec.js`) |
| Sorting | Reorder previews by drag (Sortable plugin), `filesorted` | 4.4.7 | | Done | Native drag of the handle and its arrows, for every frame (4.4.7 sorted only the initial preview) (GH-6, `preview-dom.test.js`, `previews.spec.js`) |

## 5. Initial preview and delete

The files on the server of GH-7 are described in the [interaction contract](interaction-contract.md#files-on-the-server);
their tests are `tests/unit/initial.test.js`, `tests/unit/initial-dom.test.js` and
`tests/browser/initial.spec.js`.

| Option | Behavior | Version | Manager | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| `initialPreview`, `initialPreviewAsData`, `initialPreviewFileType`, `initialPreviewConfig`, `initialPreviewThumbTags`, `initialPreviewDelimiter` | Files already on the server | 4.4.7 | | Done | Markup through the sanitizer, data from safe URLs; `frameAttr` limited to `title`, `data-*` and `aria-*` (GH-7, `initial.test.js`, `initial-dom.test.js`, `initial.spec.js`) |
| `initialPreviewDownloadUrl`, `initialPreviewShowDelete` | Download and delete of the initial files | 4.4.7 | | Done | `{key}` and `{filename}` in the download URL (GH-7, `initial.test.js`, `initial-dom.test.js`, `initial.spec.js`) |
| `overwriteInitial` | A new selection replaces the initial files | 4.4.7 | | Done | `clear()` keeps them without it, `reset()` brings them back (GH-7, `initial-dom.test.js`, `initial.spec.js`) |
| `deleteUrl`, `deleteExtraData` | Delete request | 4.4.7 | | Done | `{ key, ...extra }` form-encoded, `deleteMethod`, the request options of GH-3 (GH-7, `initial-dom.test.js`, `initial.spec.js`) |
| `ajaxDeleteSettings`, `mergeAjaxDeleteCallbacks` | jQuery ajax settings of the delete | 4.4.7 | | Done | Replaced by `deleteMethod`, `headers`, `withCredentials`, `beforeSend` and `parseResponse` (GH-7, `initial-dom.test.js`) |

## 6. Images

| Option | Behavior | Version | Manager | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| `resizeImage`, `resizePreference`, `resizeQuality`, `resizeDefaultImageType`, `resizeIfSizeMoreThan` | Resize before the upload | 4.4.7 | | Done (GH-8, `image.test.js`, `image-dom.test.js`, `images.spec.js`) | `createImageBitmap` and a canvas (`OffscreenCanvas` where there is one); the minimum dimensions are checked before, the maximum ones not, as 4.4.7 |
| `autoOrientImage`, `autoOrientImageInitial`, `rotatableFileExtensions`, `showExifErrorLog` | EXIF orientation | 4.4.7 / 5.x | | Done (GH-8, `image.test.js`, `image-dom.test.js`, `images.spec.js`) | The orientation of the browser; the EXIF read without piexif; without orientation, `image-orientation: none` and a copy of the bytes with orientation 1 |

## 7. Texts

All the texts of 4.4.7 (`js/locales/en.js`, `js/locales/it.js`), included in English and
Italian and replaceable through the `labels` option, as in Super Select. The Manager
passes its own texts for the ones marked.

**Status: Done** for the texts of 4.4.7 (GH-1, `tests/unit/labels.test.js`): dictionaries,
choice by `locale`, replacement with `labels` and placeholders filled as text. Each text
is shown by the task of its part.

| Texts | Manager |
| --- | --- |
| `browseLabel`, `dropZoneTitle` | ✓ |
| `msgCancelled`, `msgSizeTooLarge`, `msgFilesTooMany`, `msgFileNotFound`, `msgFileSecured`, `msgFileNotReadable`, `msgInvalidFileType`, `msgInvalidFileExtension` | ✓ |
| `fileSingle`, `filePlural`, `removeLabel`, `removeTitle`, `cancelLabel`, `cancelTitle`, `uploadLabel`, `uploadTitle`, `dropZoneClickTitle`, `msgNo`, `msgNoFilesSelected`, `msgPlaceholder`, `msgSelected`, `msgProgress`, `msgLoading`, `msgZoomModalHeading`, `previewZoomButtonTitles` | |
| `msgSizeTooSmall`, `msgFilesTooLess`, `msgFileRequired`, `msgFileTypes`, `msgFoldersNotAllowed`, `msgInvalidFileName`, `msgImageWidthSmall`, `msgImageWidthLarge`, `msgImageHeightSmall`, `msgImageHeightLarge`, `msgImageResizeError`, `msgImageResizeException`, `msgValidationError` | |
| `msgUploadAborted`, `msgUploadBegin`, `msgUploadEnd`, `msgUploadEmpty`, `msgUploadError`, `msgUploadThreshold`, `msgAjaxError`, `msgAjaxProgressError`, `ajaxOperations`, `msgFilePreviewAborted`, `msgFilePreviewError` | |
| Texts added in 5.x: `pauseLabel`, `pauseTitle`, `msgPaused`, `msgUploadResume`, `msgPendingTime`, `msgCalculatingTime`, `msgResumableUploadRetriesExceeded`, `msgMultipleSizeTooLarge`, `msgTotalFilesTooMany` (GH-7, GH-12) | |

## 8. Methods

| Method | Behavior | Version | Manager | Status |
| --- | --- | --- | --- | --- |
| `upload` | Uploads the selected files | 4.4.7 | ✓ | Done (GH-3, `upload-dom.test.js`, `upload.spec.js`) |
| `cancel` | Aborts the uploads in progress | 4.4.7 | | Done (GH-3, `upload-dom.test.js`, `upload.spec.js`) |
| `clear` | Clears the selection and the preview | 4.4.7 | ✓ | Done (GH-2, `field-dom.test.js`, `field.spec.js`) |
| `reset` | Back to the initial state | 4.4.7 | | Done (GH-4, `forms-dom.test.js`, `forms.spec.js`); the initial preview with GH-7 |
| `refresh(options)` | Rebuilds with new options | 4.4.7 | | Done (GH-4, `forms-dom.test.js`, `forms.spec.js`) |
| `destroy` | Removes the component (`dispose()`) | 4.4.7 | | Done (GH-4, `forms-dom.test.js`, `forms.spec.js`) |
| `lock`, `unlock` | Locked state during the upload | 4.4.7 | | Done (GH-3, `upload-dom.test.js`, `upload.spec.js`) |
| `disable`, `enable` | Disabled state | 4.4.7 | | Done (GH-4, `forms-dom.test.js`, `forms.spec.js`) |
| `getFileStack`, `getFilesCount` | Files waiting for upload | 4.4.7 | | Done (GH-2, `field-dom.test.js`, `field.spec.js`) |
| `addToStack`, `clearStack`, `updateStack` | Changes to the files waiting | 4.4.7 | | Done (GH-4, `forms-dom.test.js`, `forms.spec.js`) |
| `getPreview`, `getFrames`, `readFiles`, `zoom` | Previews and reading | 4.4.7 | | Done (GH-6, `preview-dom.test.js`, `previews.spec.js`); `getPreview` returns the initial preview of the options, GH-7 the files on the server |
| `getExif` | EXIF data of an image | 4.4.7 | | Done (GH-8, `image-dom.test.js`): `{ orientation }` only |
| `pause`, `resume` | Resumable uploads | 5.x | | Done (GH-12, `resumable.test.js`, `resumable-dom.test.js`, `resumable.spec.js`) |
| `getFileList` | The files waiting | 5.x | | Not needed: `getFileStack()` |

Every method also works through the optional jQuery plugin, `$(el).fileUplift('method')`
(GH-9, `tests/browser/jquery.spec.js`).

## 9. Events

The events keep the names of the original and are dispatched as `<name>.file-uplift`, with
the payload in properties of the event and `preventDefault()` on the "before" events
(decision of 2026-12-17). With the jQuery adapter each one also reaches the jQuery handlers
(GH-9, `tests/browser/jquery.spec.js`). Changes of name or meaning go in the *Notes* of the tasks that
implement them.

| Events | When | Version | Manager | Status |
| --- | --- | --- | --- | --- |
| `fileselect`, `fileselectnone`, `filebatchselected`, `filebrowse` | Selection | 4.4.7 | ✓ (`filebatchselected`) | Done (GH-2, `field-dom.test.js`, `field.spec.js`) |
| `fileclear`, `filecleared` | Clear | 4.4.7 | | Done (GH-2, `field-dom.test.js`, `field.spec.js`) |
| `filereset` | Reset, also of the form | 4.4.7 | | Done (GH-4, `forms-dom.test.js`, `forms.spec.js`) |
| `filepreremove`, `fileremoved`, `filesuccessremove` | Removal of a file | 4.4.7 | | Done (GH-6, `preview-dom.test.js`, `previews.spec.js`, `previews.spec.js`) |
| `fileloaded`, `fileimageloaded`, `fileimagesloaded`, `fileimageloaderror` | Reading and images | 4.4.7 | | Done (GH-6, `preview-dom.test.js`, `previews.spec.js`, `previews.spec.js`) |
| `fileimageresized`, `fileimagesresized`, `fileimageresizeerror`, `fileimageresizeexception`, `fileimageoriented` | Resizing and orientation | 4.4.7 | | Done (GH-8, `image-dom.test.js`, `images.spec.js`) |
| `filepreajax`, `filepreupload`, `fileuploaded`, `filebatchpreupload`, `filebatchuploadsuccess`, `filebatchuploadcomplete` | Upload | 4.4.7 | | Done (GH-3, `upload-dom.test.js`, `upload.spec.js`) |
| `fileerror`, `filefoldererror` | Errors of the selection | 4.4.7 | | Done (GH-2, `field-dom.test.js`, `field.spec.js`) |
| `fileuploaderror`, `filebatchuploaderror`, `filecustomerror` | Errors of the upload | 4.4.7 | ✓ (`fileuploaderror`) | Done (GH-3, `upload-dom.test.js`, `upload.spec.js`) |
| `filebeforedelete`, `filepredelete`, `filedeleted`, `filedeleteerror` | Delete of initial files | 4.4.7 | | Done: `filebeforedelete` waits for a confirmation with `event.waitUntil(promise)` (GH-7, `initial-dom.test.js`, `initial.spec.js`) |
| `filelock`, `fileunlock` | Lock | 4.4.7 | | Done (GH-3, `upload-dom.test.js`) |
| `filedisabled`, `fileenabled` | Disabled state | 4.4.7 | | Done (GH-4, `forms-dom.test.js`, `forms.spec.js`) |
| `filesorted`, `filezoomshow`, `filezoomshown`, `filezoomhide`, `filezoomhidden`, `filezoomprev`, `filezoomnext` | Sorting, zoom | 4.4.7 | | Done: the zoom events follow the `<dialog>` (the original raised `filezoom` + the event of the Bootstrap modal) (GH-6, `preview-dom.test.js`, `previews.spec.js`, `previews.spec.js`) |
| `fileuploadpaused`, `fileuploadresumed`, `fileuploadcancelled`, `filemaxretries`, `fileajaxprogress` | Pause, cancel, retries and progress | 5.x | | Done; `fileuploadresumed` is new (GH-12, `resumable.test.js`, `resumable-dom.test.js`, `resumable.spec.js`) |
| `filechunkbeforesend`, `filechunksuccess`, `filechunkerror`, `filechunkajaxerror`, `filechunkcomplete`, `filetestbeforesend`, `filetestsuccess`, `filetesterror`, `filetestajaxerror`, `filetestcomplete` | Chunks and test of the chunks on the server | 5.x | | Done (GH-12, `resumable.test.js`, `resumable-dom.test.js`, `resumable.spec.js`) |

## Intended differences

In addition to the notes in the tables:

- No dependency on jQuery, Bootstrap JS, Font Awesome, piexif, DOMPurify or Sortable.
- Own namespace for classes, custom properties, attributes and events (`file-uplift`).
- Zoom in a native `<dialog>` instead of the Bootstrap modal.
- Icons as SVG of the theme, not an icon font.
- The theme (GH-5), see the [style contract](style-contract.md):
  - standalone, in a default variant and in a variant with the look of Bootstrap 5.3, light
    and dark, with forced colors, reduced motion and touch targets of 44 px;
  - in a narrow field the buttons go on a second line, under the caption;
  - the progress bar of the default theme darkens the success and danger colors, for the
    contrast of its white text;
  - the browse button of a disabled field has `aria-disabled="true"`.
- Uploads with `XMLHttpRequest`, configured with options instead of jQuery `ajaxSettings`.
- Texts in the `labels` option, not among the options, and chosen by `locale` instead of
  `language`. They are plain text, without the markup of the original; `flash` is not a
  file type; some Italian texts of the original are translated or corrected (GH-1).
- Events with the payload as properties of the event; the "before" events are canceled
  with `preventDefault()` and explain why in `event.message` (GH-1).
- Class options empty by default and icon options `null`: the look comes from the
  `file-uplift-*` classes and the SVG icons of the theme (GH-1).
- The field (GH-2), see the [interaction contract](interaction-contract.md):
  - the caption is text, not a focusable read-only input: the focus stays on the native
    input in the browse button, which keeps its labels; `focusCaptionOnBrowse` has nothing
    to move and `focusCaptionOnClear` focuses the input;
  - without a preview area the error box goes after the row, so that the errors are
    always visible (the original had no box without the preview);
  - `errorCloseButton` is the content of the close button, `''` removes it;
    `msgValidationErrorIcon` is the content of the error icon;
  - the close button of the error box has the accessible name `closeTitle`, a new label;
  - folders are recognized from the entries of the drop, not from an empty type and a size
    multiple of 4096;
  - the dimensions of the images are checked without previews, before the file is
    accepted, with `createImageBitmap`;
  - without an upload route the first refused file refuses the whole choice and empties
    the stack too (4.4.7 left the files read before it);
  - `fileselect` is raised once per choice, with the files accepted (4.4.7 raised it for
    each file read); `filebatchselected` is not raised when every new file is refused;
  - a click inside the error box does not open the dialog; elsewhere in the drop zone it
    does (4.4.7 ignored the whole zone while an error was shown);
  - the `audio` rule of `fileTypeSettings` reads the MIME type, where 4.4.7 read the name
    twice;
  - `allowedFileExtensions` also sets `accept` on the input, when the page has not set it.
- The uploads (GH-3), see the [interaction contract](interaction-contract.md#uploads):
  - `XMLHttpRequest` with `uploadMethod`, `headers`, `withCredentials`, `beforeSend` and
    `parseResponse` instead of jQuery `ajaxSettings`; an empty answer is a success;
  - an HTTP error shows `msgAjaxError` and, with `showAjaxErrorDetails`, the `message` of
    the answer or its text, as text (4.4.7 showed the status text and the answer in `<pre>`);
  - a "before" event canceled without a message skips its file (`filepreajax`,
    `filepreupload`) or the upload (`filebatchpreupload`); with a message it stops the upload
    with `filecustomerror`, as the abort object of the original;
  - the progress ends with `msgUploadError` when a file failed (4.4.7 ended with "Done" in the
    asynchronous mode);
  - `clear()` during an upload stops it, and `dispose()` aborts it without events;
  - the caption keeps naming the files of the last choice after the upload;
  - `clearOnUploadError` replaces the handler of `fileuploaderror` that cleared the field.
- Forms and lifecycle (GH-4), see the [lifecycle contract](lifecycle-contract.md):
  - without an upload route the input holds the files waiting through `DataTransfer`, so
    that the submit sends exactly them (the original left the native selection);
  - `required` becomes a custom validity of the input, which with an upload route also
    counts the files uploaded: the browser blocks the submit with `msgFileRequired`;
  - the reset of the form calls `reset()` with `filereset` (4.4.7 called `clear()`);
  - `refresh(options)` keeps the files waiting and the errors (4.4.7 destroyed and
    rebuilt the plugin);
  - `addToStack()` accepts only `File` objects; `updateStack(index, null)` removes the file.
- Previews and zoom (GH-6), see the [interaction contract](interaction-contract.md#previews):
  - the frames form a list, built as DOM: names as text, HTML through the sanitizer; the
    templates replace the content of a frame, not its structure (`previewMarkupTags` is not
    supported);
  - the default `allowedPreviewTypes` leaves out `object`, `office` and `flash`, whose
    previews would show nothing useful or download the file;
  - without an upload route a refused choice leaves no frames (4.4.7 showed the refused
    file and those before it, already left out of the input);
  - the upload button of a frame, the removal and the sorting (native drag and keyboard)
    work on every frame; 4.4.7 sorted only the initial preview, with the Sortable plugin;
  - the zoom is a native `<dialog>` with download and the arrows of the keyboard; its
    events follow the dialog;
  - when the last frame is removed and no file is left, the field starts again without
    `filereset` (4.4.7 called `reset()`).
- Files on the server (GH-7), see the [interaction contract](interaction-contract.md#files-on-the-server):
  - the markup of `initialPreview` passes through the sanitizer, the URLs of the data and of
    the downloads must be safe, and `frameAttr` sets only `title`, `data-*` and `aria-*`;
  - the delete body is form-encoded as jQuery sent it; `deleteMethod` (POST) and the request
    options of GH-3 replace `ajaxDeleteSettings`;
  - `filebeforedelete` waits for an asynchronous confirmation with
    `event.waitUntil(promise)` instead of a returned Promise;
  - the download URL accepts `{key}` and `{filename}` (5.x);
  - an uploaded file with `initialPreview` in its answer takes the place of its frame as a
    file on the server, also in the asynchronous mode (4.4.7 rebuilt the whole preview at
    the end of a batch).
- Images (GH-8), see the [interaction contract](interaction-contract.md#images), checked on
  the comparison page against 4.4.7 with piexif, with the images of `tests/fixtures/images`,
  in Chromium, Firefox and WebKit:
  - without EXIF orientation the resized files have the size, type and pixels of 4.4.7;
  - a JPEG with an EXIF orientation is uploaded upright, as its preview: 4.4.7 drew the
    `<img>` that the browsers now orient, then put the original EXIF back with piexif, so
    the upload was turned twice;
  - the resized file has no EXIF data (4.4.7 copied them with piexif), and keeps the name
    and the date of the original (4.4.7 put a `Blob` without a name in the stack);
  - an image that already fits keeps its file (4.4.7 encoded it again at the same size);
  - the images are prepared at the choice, before the frames and `fileselect`: the files of
    `filebatchselected` are already resized (4.4.7 resized them after their preview, so an
    upload at `filebatchselected` could send the original);
  - an image that cannot be resized is refused as the other invalid files (4.4.7 marked its
    frame and left the file in the stack);
  - the orientation is shown by the browser, without the `rotate-*` classes of 4.4.7;
    `fileimageoriented` is raised for an orientation other than 1, with `previewId`, `file`
    and `orientation` instead of `$img`;
  - `getExif()` returns `{ orientation }`, not the piexif object;
  - `autoOrientImage` is `true` everywhere (5.x left it out in Safari on iOS, which oriented
    images by itself);
  - `fileimageresized` carries `previewId`, `index` and `file`.
- jQuery (GH-9), see the [component contract](component-contract.md#optional-jquery):
  - the plugin is an optional adapter, `$.fn.fileUplift`, with the events suffixed by
    `.file-uplift` and the payload as properties and second argument;
  - a method that reads a value returns the one of the first element (4.4.7 returned a list
    for more elements); an unknown method throws;
  - the value returned by a handler counts only when it is `false`: promises and abort objects
    become `event.waitUntil()` and `event.message`. In `filebeforedelete` of 4.4.7 `true`
    stopped the delete; here the promise answers whether to go on;
  - the texts among the options move into `labels` only through the adapter.
- Parallel and resumable uploads (GH-12), see the [interaction contract](interaction-contract.md#resumable-uploads),
  checked on the comparison page against 5.5.4: the requests have the same fields, and an upload
  begun by 5.5.4 is finished by File Uplift with the missing chunks only:
  - `initialPreview`, `initialPreviewConfig` and `initialPreviewThumbTags` are not sent with each
    request, and the request of the test has the right `fileName` (5.5.4 sent `undefined`);
  - the last chunk goes alone, after the others, so that the answer of the complete file is the one
    in `fileuploaded`; a chunk counts as received also when the answer does not repeat its
    index;
  - an empty file is sent, as one empty chunk (5.5.4 raised `fileuploaded` without a request);
  - `filebatchpreupload`, `filepreajax` and `filepreupload` are raised once for a file, and the
    fields added to their `formData` go with every chunk (5.5.4 raised `filepreajax` for each
    request and not the others); `preProcessUpload` applies to the file before it is cut;
  - a file that exceeds the retries raises `filemaxretries` and also `fileuploaderror`;
  - the pause button resumes a paused upload; `fileuploadresumed` is new;
  - the speed is the average of the last seconds (5.5.4 multiplied a sorted log by 64), and the
    statistics are those of the whole upload, not repeated in each frame;
  - `queueDelay`, which 5.5.4 declares and does not use, is the wait before a queued file starts;
    `progressDelay` limits the updates without delaying the first one;
  - a wrong number in `resumableUploadOptions` throws `RangeError`, instead of turning the chunks
    off with a message in the console.
