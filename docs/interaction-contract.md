# Interaction contract

This document describes what the field does and how it reacts, as verified by the tests:
structure, selection, validation, drag and drop, keyboard, focus, accessibility, the
uploads and their events. Identity, configuration, texts and initialization are in the
[component contract](component-contract.md); methods, field state and resources in the
[lifecycle contract](lifecycle-contract.md). The previews are added by the tasks that build
them.

## Structure

The component builds a host `div.file-uplift` in place of the `<input type="file">` and
puts the input inside it. The host contains, in this order:

1. **Preview area** (`file-uplift-preview`, `showPreview`). Until the previews exist it shows
   only the drop zone and the errors. Without a drop zone it stays hidden while there is no
   error to show.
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

- `uploadAsync` (default) sends one request per file, all at once. Otherwise one request
  carries every file.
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
- at the end `msgUploadEnd` (`progressCompleteClass`), `msgUploadError` when a file failed,
  or `msgCancelled` (`progressErrorClass`).

`progressClass` styles the bar while uploading. The stripes stop with
`prefers-reduced-motion`.

**Lock.** During an upload the field is locked:

- the input is disabled;
- the clear button is hidden and the cancel button shown;
- the drop zone takes no files.

`lock()` and `unlock()` do it by hand too, with `filelock` and `fileunlock`. At the end the
input is emptied when no file is left waiting.

**Cancel.** `cancel()` and the cancel button abort every request. Each aborted file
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
| `upload()` | Uploads the files waiting, or the extra data alone |
| `cancel()` | Aborts the uploads in progress |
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
| `filereset` | Before a reset, also of the form; cancelable, with `message` | — |
| `filedisabled`, `fileenabled` | After `disable()` and `enable()` | — |
| `filecleared` | After a clear | — |

## Events of the upload

All carry the extra data (`extra`). The events of an answer also carry `response` (the
JSON), `xhr`, `status` and `formData`.

| Event | When | Properties |
| --- | --- | --- |
| `filelock`, `fileunlock` | The field is locked or unlocked | `files`, `extra` |
| `filebatchpreupload` | Before the requests; cancelable, with `message` | `files`, `extra`, and `formData` for a batch |
| `filepreajax` | Before the request of a file; cancelable | `id`, `index` |
| `filepreupload` | Before the request of a file is sent; cancelable, with `message` | `id`, `index`, `file`, `files`, `formData`, `extra` |
| `fileuploaded` | A file uploaded (asynchronous mode) | `id`, `index`, `file`, `files` (still waiting), and those of the answer |
| `fileuploaderror` | A file failed (asynchronous mode), or a check of `upload()` | `id`, `index`, `file`, `fileId`, `files`, `message`, and those of the answer |
| `filebatchuploadsuccess` | The batch uploaded | `files`, and those of the answer |
| `filebatchuploaderror` | The batch failed | `files` (still waiting), `message`, and those of the answer |
| `filecustomerror` | A "before" event canceled with a message | `message`, and the properties of that event |
| `filebatchuploadcomplete` | After every request of an upload | `files` (still waiting), `extra` |

- **Count errors.** For an error about the number of files, `index` and `file` are null.
- **`id`.** The `id` of the preview frame is null until the previews exist.
- **Not every refusal raises `filebatchselected`.** When every new file of a choice is
  refused, `filebatchselected` is not raised. The original raised it with the refused
  files.
