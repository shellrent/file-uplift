# Migration guide from bootstrap-fileinput

This guide translates into File Uplift the calls of
[bootstrap-fileinput](https://plugins.krajee.com/file-input) 4.4.7, and of the 5.x features
that File Uplift has. The complete behavior is in the contracts of the
[component](component-contract.md), [interaction](interaction-contract.md),
[lifecycle](lifecycle-contract.md) and [theme](style-contract.md).

File Uplift can be used in three equivalent ways:

- **HTML:** `data-file-uplift` activates the component; the `data-file-uplift-*` attributes
  and `data-file-uplift-config` (JSON) configure it. Activation is automatic at
  `DOMContentLoaded`; for content loaded later there is `init(root)`.
- **Native API:** `new FileUplift(input, options)`, `FileUplift.getInstance(input)` and
  `FileUplift.getOrCreateInstance(input, options)`, then the methods of the instance.
- **jQuery:** the optional adapter (`@shellrent/file-uplift/jquery`, or the bundle
  `file-uplift.jquery.js`) registers `$.fn.fileUplift`, and the events also reach the jQuery
  handlers. See [jQuery](component-contract.md#optional-jquery).

## In short

| bootstrap-fileinput | File Uplift |
| --- | --- |
| `$(el).fileinput(options)` | `$(el).fileUplift(options)`, or `new FileUplift(el, options)` |
| `$(el).fileinput('method', args)` | `$(el).fileUplift('method', args)`, or `FileUplift.getInstance(el).method(args)` |
| `class="file"` on the input | `data-file-uplift` |
| `data-show-preview="false"`, `data-upload-url="…"` | `data-file-uplift-show-preview="false"`, `data-file-uplift-upload-url="…"`. The original attributes are not read |
| Options again on an active field | Not applied, as the original: use `refresh(options)` |
| `.on('fileuploaded', (event, data, previewId, index) => …)` | `.on('fileuploaded.file-uplift', (event, payload) => …)`, with names instead of positions. **The suffix is needed** |
| `return false`, or an abort object, from a handler | `event.preventDefault()`, with the reason in `event.message` |
| Texts among the options, `language: 'it'` and a locale file | `labels`, `locale: 'it-IT'`; English and Italian are included |
| `ajaxSettings` | `uploadMethod`, `headers`, `withCredentials`, `beforeSend`, `parseResponse` |
| `theme`, icon fonts, the CSS of Bootstrap | The CSS of File Uplift: standalone, or its Bootstrap variant. The icons are SVG |
| The plugins piexif, purify and sortable, the Bootstrap modal | Not needed |

```html
<!-- Before -->
<input id="docs" name="docs[]" type="file" multiple>
<script>
  $('#docs').fileinput({ language: 'it', uploadUrl: '/upload', maxFileCount: 3, browseLabel: 'Scegli' })
    .on('filebatchselected', function () { $(this).fileinput('upload') })
    .on('fileuploaderror', (event, data, message) => console.error(message))
</script>

<!-- After, with jQuery -->
<input id="docs" name="docs[]" type="file" multiple>
<script>
  $('#docs').fileUplift({ locale: 'it-IT', uploadUrl: '/upload', maxFileCount: 3, labels: { browseLabel: 'Scegli' }, autoUpload: true })
    .on('fileuploaderror.file-uplift', event => console.error(event.message))
</script>

<!-- After, without jQuery -->
<input id="docs" name="docs[]" type="file" multiple data-file-uplift
  data-file-uplift-config='{"locale":"it-IT","uploadUrl":"/upload","maxFileCount":3,"labels":{"browseLabel":"Scegli"},"autoUpload":true}'>
<script>
  document.getElementById('docs').addEventListener('fileuploaderror.file-uplift', event => console.error(event.message))
</script>
```

The server does not change: the requests have the same fields (the name of the input,
`file_id`, the extra data) and the `X-Requested-With` header, and the answers the same
meaning (`{}`, `{ error }`, `{ initialPreview, … }`).

## What to check first

These differences can go unnoticed, because nothing fails at once:

1. **Event names.** A jQuery handler of `fileuploaded`, without `.file-uplift`, is never
   called.
2. **`filebeforedelete` has the opposite meaning.** In the original a handler that returned
   `true`, or a promise of `true`, *stopped* the delete. Here the promise of
   `event.waitUntil(promise)` answers "go on?": `false` stops the delete. See
   [Events](#events).
3. **Unknown options are ignored,** so a text left among the options has no effect. Only
   the jQuery adapter moves the texts into `labels`; in HTML attributes and in the native
   API write `labels`.
4. **Types are checked.** An option with a wrong type throws `TypeError`. In JSON
   written by PHP an empty array is `[]`, while `uploadExtraData` and `deleteExtraData` want
   an object: write `(object) $data`.
5. **`required`** blocks the submit of the form with the validation of the browser.
6. **The errors are always visible,** also with `showPreview: false`. An application that
   shows `event.message` in its own notification shows it twice.

## Options

The options keep their names, unless the table says otherwise. As attributes they are
`data-file-uplift-<name-in-kebab-case>`.

### Field and layout

| bootstrap-fileinput | File Uplift |
| --- | --- |
| `showCaption`, `showBrowse`, `showPreview`, `showRemove`, `showUpload`, `showCancel`, `showClose`, `showUploadedThumbs` | Same |
| `browseOnZoneClick`, `dropZoneEnabled`, `dropZoneTitleClass` | Same. With `browseOnZoneClick` the title of the zone is a button, also for the keyboard |
| `dropZoneTitle`, `dropZoneClickTitle`, `msgPlaceholder` | Texts, in `labels`. The `placeholder` attribute of the input works too |
| `mainClass`, `captionClass`, `previewClass`, `frameClass`, `buttonLabelClass`, `inputGroupClass` | Same, empty by default: they add classes to those of the component |
| `browseClass`, `removeClass`, `uploadClass`, `cancelClass` | Same, empty by default: the buttons are already styled. `btn btn-primary` can stay |
| `browseIcon`, `removeIcon`, `uploadIcon`, `cancelIcon` | Same, as markup through the sanitizer. By default the SVG icons of the theme |
| `browseLabel`, `removeLabel`, `removeTitle`, `uploadLabel`, `uploadTitle`, `cancelLabel`, `cancelTitle` | Texts, in `labels` |
| `mainTemplate`, `layoutTemplates`, `customLayoutTags` | **Not supported:** the options have no effect. The structure is built by the component: change its look with the classes, the tokens of the theme and the `el*` options |
| `elCaptionContainer`, `elCaptionText`, `elPreviewContainer`, `elPreviewImage`, `elPreviewStatus`, `elErrorContainer` | Same: a selector or an element. The elements are given back on dispose |
| `initialCaption` | Same, with `overwriteInitial: false` |
| `theme` | Not an option: load the default CSS or the Bootstrap variant |
| `rtl` | Not an option: the direction of the page (`dir="rtl"`), or the `.rtl` files |
| Sizes with `input-group-sm`, `input-group-lg`, `form-control-sm`, `form-control-lg` | Same classes, or the `fieldSize` option (`sm`, `lg`) |
| `focusCaptionOnBrowse`, `focusCaptionOnClear`, `tabIndexConfig` (5.x) | Same. The caption is a text that takes no focus: the focus goes to the input |
| `showPause`, `pauseClass`, `pauseIcon`, `showUploadStats` (5.x) | Same. The pause button also resumes the upload |
| `showDescriptionClose` (5.x) | Not supported: the zoom has no description |

### Selection and validation

| bootstrap-fileinput | File Uplift |
| --- | --- |
| `multiple` on the input | Same |
| `maxFileCount`, `minFileCount`, `validateInitialCount`, `autoReplace`, `required` | Same |
| `maxTotalFileCount`, `bytesToKB` (5.x) | Same |
| `maxMultipleFileSize` (5.x) | Same |
| `maxFileSize`, `minFileSize` | Same, in KB |
| `fileSizeGetter` | Same. By default the numbers follow the language |
| `allowedFileTypes`, `fileTypeSettings` | Same, without the type `flash`. The rules given are added to the built-in ones |
| `allowedFileExtensions` | Same. It also sets `accept` on the input, so the dialog shows only those files |
| `minImageWidth`, `minImageHeight`, `maxImageWidth`, `maxImageHeight` | Same, checked also without previews |
| `slugCallback`, `generateFileId`, `textEncoding` | Same |
| `msgErrorClass`, `msgValidationErrorClass`, `msgValidationErrorIcon`, `errorCloseButton` | Same. The error box is styled by the theme; `errorCloseButton` is the content of the button, and `''` removes it |
| Folders dropped on the zone | Refused with `msgFoldersNotAllowed`, as the original |

### Upload

| bootstrap-fileinput | File Uplift |
| --- | --- |
| `uploadUrl` | Same. Without it the files go with the form |
| `uploadAsync`, `uploadExtraData`, `uploadUrlThumb`, `showAjaxErrorDetails`, `retryErrorUploads`, `removeFromPreviewOnError` | Same |
| `encodeUrl`, `preProcessUpload` (5.x) | Same |
| `ajaxSettings`, `mergeAjaxCallbacks` | See [Ajax settings](#ajax-settings) |
| A handler of `filebatchselected` that calls `upload` | `autoUpload: true` |
| A handler of `fileuploaderror` that calls `clear` | `clearOnUploadError: true`: it empties the field and keeps the message |
| `progressClass`, `progressCompleteClass`, `progressErrorClass`, `progressThumbClass` | Same, empty by default |
| `progressUploadThreshold` | Same |
| `progressInfoClass`, `progressPauseClass` (5.x) | Same, empty by default |
| `maxAjaxThreads`, `queueDelay`, `processDelay`, `progressDelay`, `bitrateUpdateDelay` (5.x) | Same. From 4.4.7: at most 5 requests at a time; `maxAjaxThreads: 0` sends them all at once |
| `enableResumableUpload`, `resumableUploadOptions`, `uploadParamNames` (5.x) | Same, with the same requests: the server does not change. `fallback` has no effect. See the [resumable uploads](interaction-contract.md#resumable-uploads) |

#### Ajax settings

`ajaxSettings` held jQuery settings. The requests are now plain `XMLHttpRequest`:

| jQuery setting | File Uplift |
| --- | --- |
| `type`, `method` | `uploadMethod`, and `deleteMethod` for the delete |
| `headers` | `headers`, an object or a function of the request. `X-Requested-With: XMLHttpRequest` is sent by default; `null` removes it |
| `xhrFields: { withCredentials: true }` | `withCredentials: true` |
| `beforeSend(jqXHR, settings)` | `beforeSend(xhr, request)`, with the native request |
| `dataFilter`, `converters`, `error` | `parseResponse({ status, statusText, text, response, xhr })`, which returns `{ error, response }` |
| `success`, `complete` | The events `fileuploaded`, `filebatchuploadsuccess` and `filebatchuploadcomplete` |
| `$.ajaxSetup()`, `$.ajaxPrefilter()`, `ajaxSend` | They do not apply: use `headers`, for example for a CSRF token |

```js
// Before
$('#docs').fileinput({ uploadUrl: '/upload', ajaxSettings: { headers: { 'X-CSRF-Token': token } } })
// After
$('#docs').fileUplift({ uploadUrl: '/upload', headers: { 'X-CSRF-Token': token } })
```

#### Answers of the server

| Answer | Meaning |
| --- | --- |
| 2xx with JSON, or with an empty body | Uploaded. The original refused an empty body |
| `{ "error": "…" }`, with any status | Refused, with that text |
| `errorkeys` in the answer of a batch | The files that were refused |
| `initialPreview`, `initialPreviewConfig`, `initialPreviewThumbTags`, `initialPreviewAsData`, `append` | The uploaded files become files on the server |
| HTTP error | `msgAjaxError`, then the `message` of a JSON answer, or the text of the server |

The messages are shown as text: markup in an `error` is not interpreted.

### Previews and zoom

| bootstrap-fileinput | File Uplift |
| --- | --- |
| `allowedPreviewTypes`, `allowedPreviewMimeTypes` | Same. The default leaves out `object`, `office` and `flash` |
| `allowedPreviewExtensions`, `disabledPreviewTypes`, `disabledPreviewExtensions`, `disabledPreviewMimeTypes`, `alwaysPreviewFileExtensions` (5.x) | Same |
| `previewFileType` | No effect, as in 4.4.7 |
| `previewFileIcon`, `previewFileIconClass`, `previewFileIconSettings`, `previewFileExtSettings`, `preferIconicPreview`, `preferIconicZoomPreview` | Same, as markup through the sanitizer |
| `previewSettings`, `previewSettingsSmall`, `previewZoomSettings` | Same: CSS properties for each type, over the sizes of the theme |
| `previewTemplates`, `previewContentTemplates` (5.x) | The content of a type, not the whole frame. The tokens are escaped and the result passes through the sanitizer |
| `previewThumbTags`, `customPreviewTags` | Same, in those templates |
| `previewMarkupTags` | Not supported: the frame keeps its structure |
| `maxFilePreviewSize`, `defaultPreviewContent`, `hideThumbnailContent`, `otherActionButtons` | Same |
| `fileActionSettings` | Same. The titles (`removeTitle`, `uploadTitle`, `zoomTitle`…) are texts, in `labels.fileActionSettings` |
| `previewZoomButtonClasses`, `previewZoomButtonIcons` | Same |
| `previewZoomButtonTitles`, `msgZoomModalHeading` | Texts, in `labels` |
| `zoomModalHeight` | Same. The zoom is a native `<dialog>`: there is no Bootstrap modal, and the template of the modal does not exist |
| `reversePreviewOrder`, `sanitizeZoomCache`, `usePdfRenderer`, `pdfRendererUrl` (5.x) | Same |
| `pdfRendererTemplate` (5.x) | `previewContentTemplates.pdf` |
| `purifyHtml` and the purify plugin | `sanitize`, `allowList` and `sanitizeFn`, only from JavaScript. The sanitizer is built in and on by default |
| Sorting with the sortable plugin | Built in, for every file, with the mouse and the keyboard; `fileActionSettings.showDrag` |

### Files on the server

| bootstrap-fileinput | File Uplift |
| --- | --- |
| `initialPreview`, `initialPreviewAsData`, `initialPreviewFileType`, `initialPreviewConfig`, `initialPreviewThumbTags`, `initialPreviewDelimiter` | Same. The markup passes through the sanitizer and the URLs must be safe; `frameAttr` sets only `title`, `data-*` and `aria-*` |
| `initialPreviewDownloadUrl`, `initialPreviewShowDelete` | Same. The URL accepts `{key}` and `{filename}` |
| `overwriteInitial` | Same |
| `deleteUrl`, `deleteExtraData` | Same: a form-encoded request with `key` and the extra data |
| `ajaxDeleteSettings`, `mergeAjaxDeleteCallbacks` | `deleteMethod`, and the options of the [Ajax settings](#ajax-settings) |

### Images

| bootstrap-fileinput | File Uplift |
| --- | --- |
| `resizeImage`, `resizePreference`, `resizeQuality`, `resizeDefaultImageType`, `resizeIfSizeMoreThan` | Same, without plugins. The images are resized before `fileselect`; those that already fit are sent as they are |
| `autoOrientImage`, `autoOrientImageInitial`, `rotatableFileExtensions`, `showExifErrorLog` | Same, without piexif. A resized image is upright and has no EXIF data |

## Texts

The texts keep their names and move into `labels`. They are plain text: the markup of
the original (`<b>`, `<br>`) would be shown as it is. An unknown name or an empty text throws
`RangeError`. To hide a label, use the CSS of the application.

```js
// Before
$('#docs').fileinput({ language: 'it', msgSizeTooLarge: 'File <b>{name}</b> troppo grande', fileActionSettings: { removeTitle: 'Elimina' } })
// After
$('#docs').fileUplift({ locale: 'it-IT', labels: { msgSizeTooLarge: 'File {name} troppo grande', fileActionSettings: { removeTitle: 'Elimina' } } })
```

With the jQuery adapter the texts of an old configuration can stay among the options: the
adapter moves them into `labels`, which wins when both have the same text. This also holds
for `refresh`.

| Texts | Notes |
| --- | --- |
| `fileSingle`, `filePlural`, `msgNo`, `msgNoFilesSelected`, `msgPlaceholder`, `msgSelected`, `msgLoading`, `msgProgress` | Field and caption |
| `browseLabel`, `removeLabel`, `removeTitle`, `cancelLabel`, `cancelTitle`, `pauseLabel`, `pauseTitle`, `uploadLabel`, `uploadTitle` | Buttons |
| `dropZoneTitle`, `dropZoneClickTitle`, `msgFoldersNotAllowed` | Drop zone |
| `msgSizeTooSmall`, `msgSizeTooLarge`, `msgMultipleSizeTooLarge`, `msgFilesTooLess`, `msgFilesTooMany`, `msgTotalFilesTooMany`, `msgFileRequired`, `msgInvalidFileName`, `msgInvalidFileType`, `msgInvalidFileExtension`, `msgValidationError` | Validation |
| `msgFileNotFound`, `msgFileSecured`, `msgFileNotReadable`, `msgFilePreviewAborted`, `msgFilePreviewError` | Reading of the files |
| `msgFileTypes` | The names of the types. `flash` is not a type: leave it out |
| `msgImageWidthSmall`, `msgImageWidthLarge`, `msgImageHeightSmall`, `msgImageHeightLarge`, `msgImageResizeError`, `msgImageResizeException` | Images |
| `msgUploadBegin`, `msgUploadThreshold`, `msgUploadEnd`, `msgUploadEmpty`, `msgUploadAborted`, `msgUploadError`, `msgUploadResume`, `msgPaused`, `msgPendingTime`, `msgCalculatingTime`, `msgResumableUploadRetriesExceeded`, `msgCancelled`, `msgAjaxError`, `msgAjaxProgressError`, `ajaxOperations` | Upload |
| `fileActionSettings`, `previewZoomButtonTitles`, `msgZoomModalHeading` | Titles of the buttons of the files and of the zoom |
| `closeTitle`, `msgMoved`, `resumeLabel`, `resumeTitle` | New: the close button of the errors, the announcement of a moved file, the pause button of a paused upload |

Other languages: pass the translated texts in `labels`. The locale files of the original
cannot be loaded.

## Methods

With jQuery the methods that read a value return the one of the **first** element (the
original returned a list when there were more elements); the others return the jQuery object.

| bootstrap-fileinput | File Uplift |
| --- | --- |
| `upload`, `cancel`, `clear`, `lock`, `unlock`, `enable`, `disable` | Same |
| `reset` | Same. The reset of the form does it too |
| `refresh(options, triggerChange)` | `refresh(options)`: it keeps the files waiting |
| `destroy` | Same, also as `dispose` |
| `getFileStack(skipNull)` | `getFileStack()`: an array without gaps |
| `getFilesCount`, `getPreview` | Same |
| `getFrames(cssFilter)` | `getFrames(selector)`: an array of elements. `$(…)` around it gives a jQuery object. The states are attributes: `[data-file-uplift-status="success"]` instead of `.file-preview-success` |
| `getExif(previewId)` | Same, but only `{ orientation }` |
| `addToStack(file)`, `updateStack(index, file)`, `clearStack` | Same. `null` removes the file at that index |
| `readFiles(files)`, `zoom(previewId)` | Same |
| `pause`, `resume` (5.x) | Same |
| `getFileList` (5.x) | `getFileStack()` |

## Events

The events keep their names, followed by `.file-uplift`. The data are properties of the
event, for the native and the jQuery handlers; the jQuery handlers also receive them in the
second argument, `(event, payload)`. There, read `payload.data` and not `event.data`, which
jQuery uses for itself.

| Arguments in bootstrap-fileinput | Properties in File Uplift |
| --- | --- |
| `fileselect` `(numFiles, label)` | `numFiles`, `label`. Once for each choice |
| `filebatchselected` `(files)` | `files`. Not raised when every new file is refused |
| `fileselectnone`, `filebrowse`, `filecleared`, `fileimagesloaded`, `fileimagesresized`, `filedisabled`, `fileenabled` | — |
| `fileclear`, `filereset` | —. Cancelable |
| `fileloaded` `(file, previewId, index, reader)` | `file`, `previewId`, `index`, `reader` |
| `fileimageloaded`, `fileimageloaderror` `(previewId)` | `previewId` |
| `fileimageresized` `(previewId, index)` | `previewId`, `index`, `file` |
| `fileimageoriented` `({ $img, file })` | `previewId`, `file`, `orientation` |
| `fileerror` `(data, message)`, `fileimageresizeerror`, `fileimageresizeexception` | `id`, `index`, `file`, `files`, `message` |
| `filefoldererror` `(folders, message)` | `folders`, `message` |
| `filepreajax` `(previewId, index)` | `id`, `index`. Cancelable |
| `filepreupload` `(data, previewId, index)` | `id`, `index`, `file`, `files`, `formData`, `extra`. Cancelable |
| `fileuploaded` `(data, previewId, index)` | `id`, `index`, `file`, `files`, `response`, `xhr`, `status`, `extra`, `formData` |
| `fileuploaderror` `(data, message)` | The same, and `message` |
| `filebatchpreupload` `(data)` | `files`, `extra`, `formData`. Cancelable |
| `filebatchuploadsuccess` `(data)` | `files`, `response`, `xhr`, `status`, `extra`, `formData` |
| `filebatchuploaderror` `(data, message)` | The same, and `message` |
| `filebatchuploadcomplete` `(files, extra)` | `files`, `extra` |
| `filecustomerror` `(data, message)` | `message`, and the properties of the canceled event |
| `filepreremove`, `filesuccessremove` `(id, index)` | `id`, `index`. Cancelable |
| `fileremoved` `(id, index)` | `id`, `index` |
| `filebeforedelete` `(key, extra)` | `id`, `key`, `extra`, `waitUntil(promise)`. Cancelable |
| `filepredelete` `(key, jqXHR, extra)` | `id`, `key`, `extra`, `data`. Cancelable |
| `filedeleted` `(key, jqXHR, extra)` | `id`, `key`, `extra`, `response`, `xhr`, `status` |
| `filedeleteerror` `(data, message)` | The same, and `message` |
| `filelock`, `fileunlock` `(files, extra)` | `files`, `extra` |
| `filesorted` `({ previewId, oldIndex, newIndex, stack })` | The same properties |
| `filezoomshow`, `filezoomshown`, `filezoomhide`, `filezoomhidden`, `filezoomprev`, `filezoomnext` `({ previewId, modal })` | `previewId`, `dialog` |
| `fileuploadpaused`, `fileuploadcancelled` `(fileManager, resumableManager)` (5.x) | `files`, and `percent` for the pause. `fileuploadresumed` is new |
| `fileajaxprogress` `(stats)` (5.x) | `percent`, `loaded`, `total`, `bps`, `elapsed`, `pendingBytes`, `pendingTime`, `file`, `index` |
| `filetestbeforesend`, `filetestsuccess`, `filetesterror`, `filetestajaxerror`, `filetestcomplete` `(id, fileManager, resumableManager, data)` (5.x) | `id`, `index`, `file`, `fileId`, `chunkCount`, `chunkSize`, `response`, `xhr`, `status` |
| `filechunkbeforesend`, `filechunksuccess`, `filechunkerror`, `filechunkajaxerror`, `filechunkcomplete` `(id, index, retry, fileManager, resumableManager, data)` (5.x) | The same, with `chunkIndex` and `retry`. `index` is the file, not the chunk |
| `filemaxretries` `(params, message)` (5.x) | `id`, `index`, `file`, `max`, `error`, `message`. `fileuploaderror` follows |

Where the original had `data.jqXHR.responseJSON`, there is `event.response`; where it had
`data.jqXHR.status`, `event.status`; `data.form` is `event.formData`.

**Canceling.**

```js
// Before: an abort object
$('#docs').on('filepreupload', () => ({ message: 'Uploads are closed.', data: {} }))
// After, also without jQuery
$('#docs').on('filepreupload.file-uplift', event => {
  event.preventDefault()
  event.message = 'Uploads are closed.'
})
```

**Confirming a delete.** The answer has the opposite meaning:

```js
// Before: true stops the delete
$('#docs').on('filebeforedelete', () => !window.confirm('Delete the file?'))
// After: preventDefault() stops it…
$('#docs').on('filebeforedelete.file-uplift', event => {
  if (!window.confirm('Delete the file?')) event.preventDefault()
})
// …or a promise that resolves to false
$('#docs').on('filebeforedelete.file-uplift', event => event.waitUntil(askUser('Delete the file?')))
```

## Styles

Load the CSS of File Uplift in place of `fileinput.css` and of the themes:

| Before | After |
| --- | --- |
| `fileinput.css`, `themes/*/theme.css` | `@shellrent/file-uplift/css`, or `@shellrent/file-uplift/css/bootstrap` for the look of Bootstrap 5.3 |
| `fileinput-rtl.css` | `@shellrent/file-uplift/css/rtl`, or `@shellrent/file-uplift/css/bootstrap/rtl` |
| Glyphicons, Font Awesome or Bootstrap Icons for the plugin | Not needed |
| `.file-input`, `.file-caption`, `.file-preview`, `.file-drop-zone`, `.file-preview-frame`, `.file-error-message`, `.kv-*` | `.file-uplift` and the `file-uplift-*` classes |

The rules written over the classes of the original do not apply any more. Classes, tokens
and Sass variables are in the [style contract](style-contract.md).
