# Interaction contract

This document describes what the field does and how it reacts, as verified by the tests:
structure, selection, validation, drag and drop, keyboard, focus, accessibility and the
events of the selection. Identity, configuration, texts and initialization are in the
[component contract](component-contract.md). The uploads, the form and the previews are
added by the tasks that build them.

## Structure

The component builds a host `div.file-uplift` in place of the `<input type="file">` and
puts the input inside it. The host contains, in this order:

1. **Preview area** (`file-uplift-preview`, `showPreview`). Until the previews exist it shows
   only the drop zone and the errors. Without a drop zone it stays hidden while there is no
   error to show.
2. **Row** (`file-uplift-main`), like the input group of the original:
   - the caption (`file-uplift-caption`, `showCaption`);
   - the clear button (`file-uplift-remove`, `showRemove`);
   - the browse button (`file-uplift-browse`, `showBrowse`).
3. **Error box** (`file-uplift-error`), here only when there is no preview area.
4. **Live region** (`file-uplift-live`), visually hidden.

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
| `file-uplift-disabled` | The input is disabled, also by a `<fieldset>` |

**Caption.** What the caption shows depends on the state:

- **One file:** its name, after `slugCallback`.
- **Several files:** `msgSelected` ("2 files selected").
- **An empty field:** the placeholder, which is the `placeholder` of the input or
  `msgPlaceholder`. `initialCaption` is shown instead only when `overwriteInitial` is
  false, as in the original.
- **With errors:** the error icon and the files still waiting, or `msgNoFilesSelected`.
  Its title is `msgValidationError`.

The clear button is hidden on an empty field. On a disabled field the clear button is
disabled, and the drop zone ignores drags, drops and clicks.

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

## Methods

| Method | Behavior |
| --- | --- |
| `clear()` | Clears the selection and the errors, unless `fileclear` is canceled |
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

- **Count errors.** For an error about the number of files, `index` and `file` are null.
- **`id`.** The `id` of the preview frame is null until the previews exist.
- **Not every refusal raises `filebatchselected`.** When every new file of a choice is
  refused, `filebatchselected` is not raised. The original raised it with the refused
  files.
