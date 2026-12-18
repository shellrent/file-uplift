# Interaction contract

This document describes what the field does and how it reacts, as verified by the tests:
structure, selection, validation, drag and drop, keyboard, focus, accessibility, the
uploads, the previews, the zoom and their events. Identity, configuration, texts and initialization are in the
[component contract](component-contract.md); methods, field state and resources in the
[lifecycle contract](lifecycle-contract.md).

## Structure

The component builds a host `div.file-uplift` in place of the `<input type="file">` and
puts the input inside it. The host contains, in this order:

1. **Preview area** (`file-uplift-preview`, `showPreview`): the frames of the files (see
   [Previews](#previews)), inside the drop zone when there is one, the default content and
   the errors. It stays hidden while it has nothing to show.
2. **Progress** (`file-uplift-progress`), hidden until the first upload (GH-3).
3. **Row** (`file-uplift-main`), like the input group of the original:
   - the caption (`file-uplift-caption`, `showCaption`);
   - the clear button (`file-uplift-remove`, `showRemove`);
   - the cancel button (`file-uplift-cancel`, `showCancel`, only with an upload route);
   - the upload button (`file-uplift-upload`, `showUpload`);
   - the browse button (`file-uplift-browse`, `showBrowse`).
4. **Error box** (`file-uplift-error`), here only when there is no preview area.
5. **Live region** (`file-uplift-live`), visually hidden.

The error box of the theme goes inside the drop zone when there is one, as in the original.
Otherwise it goes in the preview area, or after the row when there is no preview area.

- **The input in the browse button.** The native input stays in the DOM, inside the browse
  button. It covers the button and is transparent.
  - A click, the keyboard and the `<label for>` of the page reach the file dialog of the
    browser without a script.
  - The input keeps its name and its labels, so the form, `FormData` and `required` work as
    usual.
  - The focus ring is drawn on the browse button (`:focus-visible` of the input).
- **Without the browse button** (`showBrowse: false`) the input stays in the host. It is
  visually hidden and has `tabindex="-1"`.
- **The application's options** add their classes to the theme classes:
  `mainClass` and `inputGroupClass` on the row, `captionClass`, `previewClass`,
  `browseClass`, `removeClass`, `buttonLabelClass`, `dropZoneTitleClass` and
  `msgErrorClass`.
- **Icons** are the SVG icons of the theme. An icon option (`browseIcon`, `removeIcon`,
  `msgValidationErrorIcon`, `errorCloseButton`) given as a string replaces the icon with its
  markup, after the sanitizer.
- **`errorCloseButton`** is the content of the close button of the error box. An empty
  string removes the button.
- **Parts in elements of the application:**
  - `elCaptionContainer` receives the caption;
  - `elCaptionText` receives the caption text: as its value for a form field, as its text
    otherwise;
  - `elErrorContainer` replaces the error box: it receives the messages, the
    `file-uplift-error` class, the `msgErrorClass` classes and `hidden` while there are no
    errors.

  These elements get back their content, attributes and classes when the view is released.

The component sets these attributes on the input:

- `aria-describedby`: the attribute of the page, then the caption and the error box.
- `aria-labelledby`: the label of the browse button, only when the input has no label,
  `aria-label`, `aria-labelledby` or `title` of its own.
- `aria-invalid="true"` while there are errors.
- `accept`: from `allowedFileExtensions` (`.jpg,.png`), when the page has not set one.
- `tabindex`: from `tabIndexConfig.browse`. `tabIndexConfig.remove` goes on the clear
  button. The default is no `tabindex`.

`dispose()` gives the input back in its place, with its own attributes and classes, and
removes the host.

## States

The host carries the states of the original as classes:

| Class | When |
| --- | --- |
| `file-uplift-new` | Nothing chosen since the start or the last clear, without an upload route |
| `file-uplift-ajax-new` | The same, with an upload route |
| `file-uplift-has-error` | The last selection has errors |
| `file-uplift-disabled` | The input is disabled, also by a `<fieldset>` or by the lock |
| `file-uplift-locked` | An upload is in progress (`lock()`) |

**Caption.** What the caption shows depends on the state:

- **One file:** its name, after `slugCallback`.
- **Several files:** `msgSelected` ("2 files selected").
- **After the upload:** the files of the last choice, as in the original, until the field is
  cleared.
- **An empty field:** the placeholder, which is the `placeholder` of the input or
  `msgPlaceholder`. `initialCaption` is shown instead only when `overwriteInitial` is
  false, as in the original.
- **With errors:** the error icon and the files still waiting, or `msgNoFilesSelected`.
  Its title is `msgValidationError`.

The clear and upload buttons are hidden on an empty field; the clear button also during an
upload, when the cancel button is shown instead. On a disabled field the clear and upload
buttons are disabled, and the drop zone ignores drags, drops and clicks.

## Selection and validation

The upload route (`uploadUrl`) decides how choices behave, as `isAjaxUpload` does in the
original.

**Without an upload route**, the files go with the form:

- A choice replaces the previous one.
- The first refused file refuses the whole choice. The input is emptied, so the form does
  not send the file.
- An empty choice clears the field.

**With an upload route**, the files wait for the upload:

- The choices add up in the stack. A file counts once, by its identifier (`generateFileId`,
  by default the size and the name).
- A refused file does not stop the others: each error is an item of a list.
- A field without `multiple` keeps one file, and a new choice replaces it.

The checks of each file, in the order of the original:

1. **Name:** the name after `slugCallback` must not be empty. `false` skips the file.
2. **Size:** `maxFileSize`, then `minFileSize`, in kilobytes of `bytesToKB` (1024).
   - `minFileSize` refuses files up to that size, so the default 0 refuses empty files, as
     in 4.4.7. A negative value disables the check.
   - Sizes in messages are formatted with `Intl.NumberFormat` in the language of the
     component.
3. **Type or extension:**
   - `allowedFileTypes` uses the rules of `fileTypeSettings`, which are those of the
     original without `flash`.
   - Without types, `allowedFileExtensions` is checked, case-insensitive.
4. **Image dimensions** (`minImageWidth`, `minImageHeight`, `maxImageWidth`,
   `maxImageHeight`):
   - only for images, and only when a limit is set;
   - read with `createImageBitmap` without showing the image;
   - the maximum limits do not apply with `resizeImage`;
   - an image that cannot be decoded is not checked.
5. **Resizing and orientation** of an image that passed the checks (see
   [Images](#images)): a failed resize refuses the file.

`maxMultipleFileSize` limits, in KB, the total size of a choice of more than one file, and refuses
the whole choice (`msgMultipleSizeTooLarge`).

`maxFileCount` counts the new files together with those waiting. With `autoReplace` the
new files replace the old ones, unless they are too many on their own.

The messages are those of the original (`msgSizeTooLarge`, `msgInvalidFileType`…). They
are shown in the error box and announced in the live region.

**Clearing.** The clear button and `clear()` empty the stack, the input and the errors,
unless a handler cancels `fileclear`. A message of the canceled event is shown in the error
box. After the clear button the focus returns to the input (`focusCaptionOnClear`).

**Closing the errors.** The close button of the error box hides the errors. Without
files waiting it clears the field, as in the original.

After an error without an upload route, a new click on the browse button starts from an
empty field.

## Images

An image that passed the checks is prepared before its frame and before `fileselect`, so
that the files waiting, the preview and `filebatchselected` already have the result.

**Orientation.** The browsers show a JPEG as its EXIF orientation says, in `<img>` and in
`createImageBitmap`. With `autoOrientImage` and an extension of `rotatableFileExtensions`
the preview, the zoom and the resized file follow the EXIF orientation:

- the orientation (1–8) is read from the first bytes of a JPEG, without piexif, and
  `getExif(previewId)` returns it as `{ orientation }`;
- `fileimageoriented` is dispatched for an orientation other than 1;
- without `autoOrientImage`, or for another extension, the images of the frame have
  `image-orientation: none` and a resized image keeps the stored pixels (the orientation is
  reset in a copy of the bytes before it is decoded, because the browsers no longer honor
  `imageOrientation: 'none'`);
- `autoOrientImageInitial` does the same for the images of the files on the server;
- `showExifErrorLog` writes to the console the EXIF that cannot be read.

**Resizing.** With `resizeImage`, a raster image (JPEG, PNG, GIF, WebP, BMP, AVIF) larger
than `resizeIfSizeMoreThan` kilobytes, and with a limit (`maxImageWidth`, `maxImageHeight`):

- it is decoded with `createImageBitmap`, oriented, and redrawn on a canvas
  (`OffscreenCanvas` where there is one) within the limits;
- `resizePreference` (`width` or `height`) says which limit is applied first, as the
  original: the other one only when the first side fits;
- the result has the type of the file (`resizeDefaultImageType` without one), the quality
  `resizeQuality`, the same name and date, and replaces the file in the stack;
- an image that already fits keeps its file;
- the resized file has no EXIF data;
- an image that cannot be decoded is refused with `msgImageResizeError`
  (`fileimageresizeerror`), one that cannot be redrawn with `msgImageResizeException`
  (`fileimageresizeexception`), as the other refused files. The same when the browser does not
  answer within 30 seconds.

## Drag and drop

The drop zone (`file-uplift-drop-zone`) needs an upload route, `showPreview` and
`dropZoneEnabled`, as in the original.

- **Title.** It shows `dropZoneTitle` until the first choice. With `browseOnZoneClick` it
  also shows `dropZoneClickTitle`, and the title is a button: it is reachable with Tab and
  opens the dialog with Enter and Space.
- **Click.** A click on the zone opens the dialog, except inside the error box.
- **Dragging.** A drag of files highlights the zone (`file-uplift-highlighted`). A drag
  without files gets `dropEffect: 'none'`.
- **Folders** dropped are refused with `msgFoldersNotAllowed`. They are recognized from the
  entries of the drop.
- **Guard.** While a zone exists, a listener on the document stops the browser from opening
  a file dropped next to it. Drops on native file fields are not stopped. The listener is
  shared by every instance and registered once.

## Uploads

The upload button, `upload()` and `autoUpload` send the files waiting to `uploadUrl`, with
`XMLHttpRequest`. Without an upload route the upload button submits the form, as in the
original.

**Before the upload.** `upload()` does nothing without an upload route, on a disabled
field and during another upload. It refuses, with the message in the error box:

- `required` without files (`msgFileRequired`, `fileuploaderror`);
- fewer files than `minFileCount` (`msgFilesTooLess`, `fileerror`, as the original);
- no files and no extra data (`msgUploadEmpty`).

With no files but some `uploadExtraData`, the extra data are sent alone.

**Requests.**

- `uploadAsync` (default) sends one request per file, at most `maxAjaxThreads` (5) at a time;
  the others wait, and start `queueDelay` milliseconds after one ends. With 0 they all start at
  once. Otherwise one request carries every file.
- The body is a `FormData`:
  - each file under the name of the input (`name[]` included, `file_data` without a name),
    with the name of `slugCallback`; `preProcessUpload(fileId, file)` can replace the file;
  - `file_id` with the index of the file, in the asynchronous mode;
  - the extra data of `uploadExtraData`, an object or a function of `(id, index, file)`.
    Arrays become one field per item, objects become JSON.
- The request uses `uploadMethod` (`POST`) and `withCredentials`. The URL is encoded with
  `encodeURI` when `encodeUrl` is on.
- **Headers.** `X-Requested-With: XMLHttpRequest` is sent by default. `headers` adds
  headers or replaces them, as an object or a function of the request; a null or false
  value removes a header, the default one included.
- `beforeSend(xhr, request)` runs before the body is sent.

**Answers.**

| Answer | Meaning |
| --- | --- |
| 2xx with JSON without `error`, or an empty body | Success; the JSON is `response` |
| `{ error }`, with any status | The file is refused with that message |
| HTTP error, body that is not JSON, network error | `msgAjaxError` for the operation, followed on a new line, with `showAjaxErrorDetails`, by the `message` of a JSON answer or by the text of the server |
| Aborted request | `msgUploadAborted` |

`parseResponse(answer)` can decide instead. It receives `{ status, statusText, text,
response, xhr }` and returns `{ error, response }`, where an empty `error` is a success.
When it returns nothing, the built-in meaning is kept. No answer throws an exception.

**Errors.** The messages go in the error box and the live region. In an asynchronous
upload of several files, a failed request (but not a refusal) names its file, as the
original. Failed files keep waiting, so a new upload tries them again
(`retryErrorUploads`). Without `retryErrorUploads` they leave the stack.

A refused batch keeps the files named by the `errorkeys` of the answer, or all its files
without `errorkeys`. The other files have been uploaded.

`clearOnUploadError` empties the field when an upload fails: the stack, the input and the
caption. The message stays. No `fileclear` event is raised.

**Progress.** The bar has `role="progressbar"`, `aria-valuenow` and `aria-valuetext`. It
shows:

- `msgUploadBegin` at the start, then the percent of the upload, the average of the files
  in the asynchronous mode;
- `msgUploadThreshold` past `progressUploadThreshold` (99), until the answers arrive;
- the remaining time and the speed under the bar (`showUploadStats`), the average of the last
  seconds, updated every `bitrateUpdateDelay` milliseconds;
- at the end `msgUploadEnd` (`progressCompleteClass`), `msgUploadError` when a file failed,
  or `msgCancelled` (`progressErrorClass`).

`progressDelay` limits how often the progress is shown; each update raises `fileajaxprogress`.
`progressClass` styles the bar while uploading. The stripes stop with
`prefers-reduced-motion`.

**Lock.** During an upload the field is locked:

- the input is disabled;
- the clear button is hidden and the cancel button shown;
- the drop zone takes no files.

`lock()` and `unlock()` do it by hand too, with `filelock` and `fileunlock`. At the end the
input is emptied when no file is left waiting.

**Cancel.** `cancel()` and the cancel button raise `fileuploadcancelled` and abort every
request; the files still in the queue wait again. Each aborted file
reports `msgUploadAborted` with `fileuploaderror`, as the original, and the progress says
`msgCancelled`.

**Stopping without events.**

- `clear()` during an upload stops it without the events of the requests, then unlocks
  the field.
- `dispose()` aborts the requests without any event and gives the input back enabled.

**Canceled "before" events.**

- `filepreajax` or `filepreupload` canceled without a message skips that file.
- `filebatchpreupload` canceled without a message stops the whole upload.
- With a message (`event.message`), any of them stops the whole upload. The message is shown
  and `filecustomerror` is raised, as the abort object of the original.

## Resumable uploads

With `enableResumableUpload` and an upload route, each file is cut in chunks, sent one request
each to `uploadUrl`. The files go one after the other, `processDelay` milliseconds apart;
`uploadAsync` does not count.

```js
new FileUplift('#video', {
  uploadUrl: '/upload-chunk',
  enableResumableUpload: true,
  resumableUploadOptions: { testUrl: '/upload-status', chunkSize: 2048, maxThreads: 4, maxRetries: 3 }
})
```

**The request of a chunk** has the fields of bootstrap-fileinput 5.5.4, which `uploadParamNames`
can rename, followed by the extra data:

| Field | Value |
| --- | --- |
| `fileId` | Size and name of the file (`1048576_video.mp4`), or the result of `generateFileId` |
| `fileName`, `fileSize`, `fileRelativePath` | The file |
| `chunkIndex`, `chunkCount` | The chunk, from 0, and their number |
| `chunkSize`, `chunkSizeStart` | Size of the chunks and position of this one, in bytes |
| `retryCount` | 0 at the first attempt |
| `fileBlob` | The content |

The server stores the chunks by `fileId` and joins them when it has `chunkCount` of them. The
answers have the same meaning as those of an upload. The last chunk goes alone, after the
others: its answer is the `response` of `fileuploaded`, and can carry `initialPreview`.

**`fileId` is not a secret and not unique:** two users can send files with the same name and size.
The server must keep the chunks of each user apart, or the application give its own identifier
with `generateFileId`.

**Chunks already on the server.** With `testUrl`, a first request asks which chunks are there. It
has the fields of the file, `chunkSize` and `chunkCount`, and the answer is
`{ "chunksUploaded": [0, 1, 4] }`. Only the others are sent: so an upload goes on after a reload
of the page, when the same file is chosen again.

**Pause and resume.** The pause button (`showPause`) and `pause()` stop the requests and unlock the
field; the progress says `msgPaused`. The same button, then named `resumeLabel`, and `resume()`
send the missing chunks. `upload()` resumes too. `cancel()` forgets the chunks sent, also while
the upload is paused.

**Failed chunks.**

- A failed chunk is sent again after the others, up to `maxRetries` times. `showErrorLog` writes
  each failure to the console.
- Past them the file fails with `msgResumableUploadRetriesExceeded`, `filemaxretries` and
  `fileuploaderror`, and the upload stops. A new upload sends only the missing chunks.
- With `skipErrorsAndProceed` the failed file leaves the stack and the others go on.
- `retainErrorHistory` keeps the errors shown until the field is cleared.

**Limits.** `maxThreads` chunks go at the same time, within `maxAjaxThreads`. `chunkSize` is in KB
of `bytesToKB`. A wrong number throws `RangeError` at the creation. `preProcessUpload` applies to
the file before it is cut. `headers` and `beforeSend` receive the chunk in `request.chunk`.

## Previews

With `showPreview` (default) each file gets a frame in the preview area: inside the drop
zone with an upload route, otherwise in the area itself.

**The list.**

- The frames form a list (`ul.file-uplift-thumbnails`), in the order of the files
  waiting, or the reverse with `reversePreviewOrder`.
- A frame holds the content, the name (after `slugCallback`, as text), the size
  (`formatSize`, with `fileSizeGetter`), the progress of its upload, a status indicator
  (`new`, `loading`, `success`, `error`, titled with `fileActionSettings`) and the
  actions.

**Which frames stay.**

- Without an upload route a new choice replaces the frames. A refused choice leaves none.
- With an upload route the frames of the files waiting stay. A refused file gets a frame
  with its error and only the remove action, unless `removeFromPreviewOnError`.
- When the new files join no others waiting, the previous frames leave, except those
  uploaded with `showUploadedThumbs`.

**Content.** The category of a file comes from `fileTypeSettings`, the allowed types first.
Its content is shown when 5.x allows it (`allowedPreviewTypes`, `allowedPreviewMimeTypes`,
`allowedPreviewExtensions`, the `disabledPreview*` options, `maxFilePreviewSize` in KB,
`alwaysPreviewFileExtensions`):

| Category | Content |
| --- | --- |
| `image` | `<img>` with an object URL, `alt` the name |
| `text` | A read-only `<textarea>` with the text read with `FileReader` (`textEncoding`) |
| `html` | The HTML read with `FileReader`, through the sanitizer, in a labelled region |
| `pdf` | `<object type="application/pdf">`, or the viewer of `pdfRendererUrl` in an `<iframe>` with `usePdfRenderer` |
| `video`, `audio` | `<video>` and `<audio>` with their controls |
| `object` | `<object>`, only when `allowedPreviewTypes` lists it |
| the others | The icon of the extension (`previewFileIconSettings`, `previewFileExtSettings`), `previewFileIcon`, or the file icon of the theme; `previewFileIconClass` on it |

- `allowedPreviewTypes` null shows `image`, `html`, `text`, `video`, `audio` and `pdf`;
  `false` shows only icons; `true` every category.
- `preferIconicPreview` and `preferIconicZoomPreview` show the icon of an extension that has
  one.
- `previewSettings`, `previewSettingsSmall` (below 400 px) and `previewZoomSettings` set
  CSS properties on the content of a category, over the tokens of the theme.
- `hideThumbnailContent` hides the contents and keeps the footers.

**Templates.** `previewContentTemplates`, and `previewTemplates` with the same meaning,
replace the content of a category.

- **Tokens.** The tokens are `{data}`, `{caption}`, `{type}`, `{previewId}`, `{fileindex}`,
  `{template}`, plus `customPreviewTags` and `previewThumbTags` (strings, or functions that
  return them).
- **Escaping.** Every value is escaped, except the sanitized HTML of an `html` file.
- **Sanitizer.** The result passes through the sanitizer, whose allow list gets the media
  elements (`img`, `video`, `audio`, `source`, `object`, `iframe`, `textarea`, `button`)
  and `title`.
- `otherActionButtons` adds markup to the actions, with `{previewId}`, through the same
  sanitizer.
- `previewMarkupTags` is not supported: the frame keeps its structure.

**Resources.** The object URLs are revoked, the readings aborted and the media paused when a
frame leaves: on removal, clear, reset, a new view and `dispose()`.

**Default content and status.**

- `defaultPreviewContent` (HTML, sanitized) fills an empty preview. Without an upload route
  and with `browseOnZoneClick`, a click on it opens the dialog.
- The status of the reading (`msgProgress`) appears under the frames until every file is
  read.
- `showClose` adds a button that clears the field, at the end of the preview.

**Parts in elements of the application.** `elPreviewContainer` receives the preview area,
`elPreviewImage` the list of frames, `elPreviewStatus` the status. All of them are given back
on dispose.

### Actions of a frame

`fileActionSettings` shows or hides the actions (`showUpload`, `showZoom`, `showRemove`,
`showDrag`) and gives them classes (`removeClass`, `removeErrorClass`, `uploadClass`,
`zoomClass`, `dragClass`) and icons (markup through the sanitizer). The titles are in the
labels. Each button is named by its title and described by the name of the file.

- **Upload.** It sends the file alone, to `uploadUrlThumb` when it is set, as `_uploadSingle`
  of the original: `filepreajax` and `filepreupload`, without `filebatchpreupload`. A failed
  file shows `Retry upload` with `retryErrorUploads`, and hides the button without it.
- **Remove.**
  - A file waiting, or refused, raises `filepreremove` (cancelable, with `message`), leaves
    the stack and the input, then raises `fileremoved` with `{ id, index }`.
  - An uploaded file raises `filesuccessremove` (cancelable).
  - The focus goes to the next frame, or to the field.
  - When no frame and no file is left, the field starts again.
- **Zoom.** It opens the zoom on the frame.
- **Drag handle.**
  - Dragged with the mouse (native drag), it moves its frame.
  - With the focus, the arrows move it one place, following the direction of the page.
  - The files waiting (and, without an upload route, the input) follow the order.
    `filesorted` reports `{ previewId, oldIndex, newIndex, stack }`, and the live region
    announces the new position (`msgMoved`).

During an upload the actions are disabled.

### Zoom

The zoom is a native modal `<dialog>` (decision of 2026-12-17), named by its heading
(`msgZoomModalHeading`) and the name of the file. It shows the content of the file with
`previewZoomSettings`, at the height of `zoomModalHeight`. `sanitizeZoomCache` can
transform the sanitized HTML of an `html` file.

**Buttons.** Download (the object URL with the name of the file), toggle header, full
screen, borderless and close, and previous and next beside the content.

- `previewZoomButtonTitles` (labels), `previewZoomButtonClasses` and `previewZoomButtonIcons`
  style them.
- The toggles report `aria-pressed`.
- Previous and next are hidden with one file, disabled at the ends.

**Keyboard.** The left and right arrows move between the files, unless the focus is in a
text, a media control or an HTML region. Escape closes. The focus goes back to the zoom
button.

**Events.** `filezoomshow` and `filezoomshown` open it, `filezoomhide` and `filezoomhidden`
close it, `filezoomprev` and `filezoomnext` move it. Each carries `{ previewId, dialog }`.

`zoom(previewId)` opens it from a script. A frame removed while it is shown closes it.

## Files on the server

The files already on the server (GH-7) come from `initialPreview`: an array, or a string split
by `initialPreviewDelimiter`. `initialPreviewConfig[i]` and `initialPreviewThumbTags[i]`
belong to the item at the same position. Each file gets a frame among the others, with the
state `initial` and the class `file-uplift-frame-initial`.

**Content.**

- **Markup by default.** The markup passes through the sanitizer of the previews. The keys of
  its tags (`{title}`…) are filled with escaped values.
- **Data** (`initialPreviewAsData`, or `previewAsData` of a file). The content of the
  category `type` (by default `initialPreviewFileType`): a URL for images, PDF and media, or
  the text itself for `text` and `html`. A URL that is not safe (`javascript:`, a `data:`
  URL that is not an image, video or audio) gives the icon.

**Configuration of a file.**

- `caption` (or `filename`) is the name and `size` the size.
- `frameClass` adds classes. `frameAttr` sets `title`, `data-*` and `aria-*` (the other
  attributes are left out).
- `filetype` is the MIME type.
- `showDelete`, `showDownload`, `showZoom` and `showDrag` go over `fileActionSettings`. The
  delete also follows `initialPreviewShowDelete`.

**Download.** A link to `downloadUrl` of the file, or `initialPreviewDownloadUrl`, with
`{key}` and `{filename}` filled. There is no link with `downloadUrl: false` or for a URL
that is not safe. The zoom downloads from the same URL.

**A new choice.**

- **`overwriteInitial` (default).** A new choice hides the files on the server. `clear()`
  leaves them hidden and `reset()` (also the reset of the form) shows them again.
- **Without `overwriteInitial`.** The new files join them, and `clear()` keeps them.
- **Counting.** `validateInitialCount` (without `overwriteInitial`) counts the files on the
  server in `maxFileCount`, `minFileCount` and `required`. `maxTotalFileCount` counts the
  files on the server, those waiting and the new ones, with `msgTotalFilesTooMany`.
- **Caption.** It counts the files on the server, or shows `initialCaption`.

**Delete.** The remove button of a file on the server deletes it on the server, as the
original.

- **Target.** It needs a URL, `url` of the file or `deleteUrl`, and a `key`. Without them
  the button is disabled.
- **Before the request.**
  - `filebeforedelete` comes first, with `{ id, key, extra }`. It is cancelable, with
    `message`. A handler can wait for a confirmation with `event.waitUntil(promise)`: a
    promise that resolves to `false`, or rejects, cancels.
  - Then `filepredelete`, cancelable, with the body in `data`.
- **The request.**
  - The body is `key` and the extra data, form-encoded. The extra data are `extra` of the
    file, or `deleteExtraData`, an object or a function of `(key, id)`.
  - The method is `deleteMethod` (POST), with the request options of the uploads: `headers`
    with `X-Requested-With`, `withCredentials`, `beforeSend`, `parseResponse`.
  - The answer is read with the same conventions, for the operation `deleteThumb`.
  - During the delete the frame has the state `deleting` and its buttons are disabled.
- **Success.** The frame leaves and `filedeleted` comes with
  `{ id, key, extra, response, xhr, status }`. With nothing left, the field starts again.
- **Failure.** The frame stays, its remove button gets `removeErrorClass`, and the message
  shows with `filedeleteerror`.
- `dispose()` aborts a delete in progress without events.

**Preview from the upload answer.** An answer with `initialPreview` (and
`initialPreviewConfig`, `initialPreviewThumbTags`, `initialPreviewAsData`) turns the uploaded
files into files on the server, in the place of their frames.

- With `append: false` the answer replaces the other files on the server.
- `getPreview()` returns the files on the server in the order of their frames.
- `filesorted` carries their configurations in `initialPreviewConfig`.

## Forms

Without an upload route the files go with the form. The input holds the files waiting,
written through `DataTransfer` after each change of the stack. The submit and `FormData`
therefore send exactly the files shown.

- **Reset.** The reset of the form brings the field back to its initial state, with
  `filereset`.
- **Required.** `required` and `minFileCount` block the submit like a native field, with the
  messages of the original.
- **Disabled.** `disabled` of the input or of a `<fieldset>` disables the field.

The details are in the [lifecycle contract](lifecycle-contract.md#forms).

## Methods

The methods of the field state and of the stack (`reset`, `refresh`, `enable`, `disable`,
`addToStack`, `updateStack`, `clearStack`, `destroy`) are in the
[lifecycle contract](lifecycle-contract.md#methods).

| Method | Behavior |
| --- | --- |
| `clear()` | Clears the selection and the errors, unless `fileclear` is canceled |
| `getFrames(selector)` | The frames of the preview, optionally those matching `.file-uplift-frame<selector>` |
| `getExif(previewId)` | The EXIF data read from the image of a frame, `{ orientation }`, or null |
| `getPreview()` | The files on the server, `{ content, config, tags }` |
| `readFiles(files)` | Chooses the files, as the dialog |
| `zoom(previewId)` | Opens the zoom on a frame |
| `upload()` | Uploads the files waiting, or the extra data alone |
| `cancel()` | Aborts the uploads in progress; a paused one is forgotten |
| `pause()`, `resume()` | Pause and resume a [resumable upload](#resumable-uploads); without one they do nothing |
| `lock()`, `unlock()` | Locks and unlocks the field, with `filelock` and `fileunlock` |
| `getFilesCount()` | The number of files waiting |
| `getFileStack()` | The files waiting, as `File` objects in the order of selection |

## Events of the selection

All are dispatched on the input, with the payload as properties of the event.

| Event | When | Properties |
| --- | --- | --- |
| `filebrowse` | Click on the input: browse button, label, drop zone | — |
| `fileselect` | After each choice that is not empty | `numFiles` (accepted files of the choice), `label` (name of the first file waiting) |
| `fileselectnone` | Empty choice, or only folders dropped | — |
| `filebatchselected` | After `fileselect`, when the choice added files | `files` (the files waiting) |
| `fileerror` | A file refused without an upload route | `id`, `index`, `file`, `fileId`, `files`, `message` |
| `fileuploaderror` | A file refused with an upload route, as in the original | as `fileerror` |
| `filefoldererror` | Folders in a drop | `folders`, `message` |
| `fileclear` | Before a clear; cancelable, with `message` | — |
| `filecleared` | After a clear | — |
| `filebeforedelete` | Before the delete of a file on the server; cancelable, with `message` and `waitUntil(promise)` | `id`, `key`, `extra` |
| `filepredelete` | Before its request is sent; cancelable, with `message` | `id`, `key`, `extra`, `data` |
| `filedeleted`, `filedeleteerror` | The file deleted, or not | `id`, `key`, `extra`, `response`, `xhr`, `status`; `message` on error |
| `filereset` | Before a reset, also of the form; cancelable, with `message` | — |
| `filedisabled`, `fileenabled` | After `disable()` and `enable()` | — |
| `fileloaded` | A file of a choice read for its preview | `file`, `previewId`, `index`, `reader` (text and HTML) |
| `fileimageloaded`, `fileimageloaderror` | The image of a frame loaded or broken | `previewId` |
| `fileimagesloaded` | Every image of a choice loaded | — |
| `fileimageoriented` | An image of the choice has an EXIF orientation other than 1 | `previewId`, `file`, `orientation` |
| `fileimageresized` | An image of the choice considered for resizing, resized or not | `previewId`, `index`, `file` (the file waiting) |
| `fileimagesresized` | After the images of a choice considered for resizing | — |
| `fileimageresizeerror`, `fileimageresizeexception` | An image that cannot be decoded, or redrawn | as `fileerror` |
| `filepreremove` | Before a frame is removed; cancelable, with `message` | `id`, `index` |
| `fileremoved` | After a frame is removed | `id`, `index` |
| `filesuccessremove` | Before the frame of an uploaded file is removed; cancelable | `id`, `index` |
| `filesorted` | A frame moved | `previewId`, `oldIndex`, `newIndex`, `stack` |
| `filezoomshow`, `filezoomshown`, `filezoomhide`, `filezoomhidden`, `filezoomprev`, `filezoomnext` | The zoom | `previewId`, `dialog` |

The `id` of the events of a file (`fileerror`, `fileuploaded`…) is the id of its frame, null
without the preview.

## Events of the upload

All carry the extra data (`extra`). The events of an answer also carry `response` (the
JSON), `xhr`, `status` and `formData`.

| Event | When | Properties |
| --- | --- | --- |
| `filelock`, `fileunlock` | The field is locked or unlocked | `files`, `extra` |
| `filebatchpreupload` | Before the requests; cancelable, with `message` | `files`, `extra`, and `formData` for a batch |
| `filepreajax` | Before the request of a file; cancelable | `id`, `index` |
| `filepreupload` | Before the request of a file is sent; cancelable, with `message` | `id`, `index`, `file`, `files`, `formData`, `extra`. In a resumable upload, once for a file: `formData` has the extra fields of every chunk |
| `fileuploaded` | A file uploaded (asynchronous mode) | `id`, `index`, `file`, `files` (still waiting), and those of the answer |
| `fileuploaderror` | A file failed (asynchronous mode), or a check of `upload()` | `id`, `index`, `file`, `fileId`, `files`, `message`, and those of the answer |
| `filebatchuploadsuccess` | The batch uploaded | `files`, and those of the answer |
| `filebatchuploaderror` | The batch failed | `files` (still waiting), `message`, and those of the answer |
| `filecustomerror` | A "before" event canceled with a message | `message`, and the properties of that event |
| `filebatchuploadcomplete` | After every request of an upload, not after a pause | `files` (still waiting), `extra` |
| `fileajaxprogress` | The upload advances | `percent`, `loaded`, `total`, `bps`, `elapsed`, `pendingBytes`, `pendingTime` of the whole upload, in bytes and seconds; `id`, `index`, `file` of the file that advanced |
| `fileuploadcancelled` | `cancel()`, before the requests stop | `files` |
| `fileuploadpaused`, `fileuploadresumed` | A resumable upload paused, resumed | `files`, `percent` |
| `filetestbeforesend`, `filetestsuccess`, `filetesterror`, `filetestajaxerror`, `filetestcomplete` | The request of `testUrl`: before it, answered with the list, without it, failed, ended | `id`, `index`, `file`, `fileId`, `chunkCount`, `chunkSize`, `formData`, and those of the answer |
| `filechunkbeforesend`, `filechunksuccess`, `filechunkerror`, `filechunkajaxerror`, `filechunkcomplete` | A chunk: before its request, received, refused by the server, failed, ended | the same, with `chunkIndex`, `retry`, and `message` on error |
| `filemaxretries` | A chunk failed too many times, before `fileuploaderror` | `id`, `index`, `file`, `fileId`, `files`, `max`, `error`, `message` |

- **Count errors.** For an error about the number of files, `index` and `file` are null.
- **`id`.** The `id` is the id of the frame of the file, null without the preview (GH-6).
- **Not every refusal raises `filebatchselected`.** When every new file of a choice is
  refused, `filebatchselected` is not raised. The original raised it with the refused
  files.
