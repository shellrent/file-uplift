# Lifecycle contract

This document describes the methods, the state of the field and the resources of File
Uplift (GH-4), as verified by the tests. Identity, configuration and events are in the
[component contract](component-contract.md); structure, selection, uploads and forms in
the [interaction contract](interaction-contract.md).

## Principle

The `<input type="file">` stays the field of the form. File Uplift keeps the files waiting in
its stack:

- **Without an upload route**, it writes the stack into the input through `DataTransfer`, so
  that the submit and `FormData` send exactly the files shown.
- **With an upload route**, the input is only the browse control and is emptied after the
  uploads.

## Methods

| Method | Behavior |
| --- | --- |
| `clear()` | Empties the stack, the input, the errors and the progress, unless `fileclear` is canceled (with `message`, shown in the error box); stops an upload in progress; raises `filecleared` |
| `reset()` | Brings the field back to its initial state, unless `filereset` is canceled: the files on the server show again (GH-7) |
| `refresh(options)` | Merges the options with the current ones and rebuilds the field, keeping the files waiting, the errors and the focus. An invalid configuration throws `TypeError` or `RangeError` and leaves the instance as it was. An upload in progress stops. Returns `true`, or `false` after `dispose()` |
| `enable()`, `disable()` | Change `disabled` of the input and the state of the field, with `fileenabled` and `filedisabled`. During an upload the new state applies when the lock ends |
| `upload()`, `cancel()`, `pause()`, `resume()`, `lock()`, `unlock()` | See the [uploads](interaction-contract.md#uploads) |
| `getFileStack()`, `getFilesCount()` | The files waiting and their number |
| `addToStack(file)` | Adds a `File` without the checks of a selection, as the original |
| `updateStack(index, file)` | Replaces the file at `index`, or removes it when `file` is null; an index out of the stack is ignored |
| `clearStack()` | Removes every file waiting |
| `dispose()`, `destroy()` | Give the input back and release the resources, see below. `destroy()` is the name of the original |

After a change of the stack the caption shows the files waiting. Without an upload route the
input holds them.

Every method does nothing after `dispose()`: the reading methods return an empty stack,
`refresh()` returns `false`.

## Changes made by script

The component reads `disabled` at each interaction: a click, a drop or `upload()` on a
disabled field does nothing. This holds also for a disabled `<fieldset>`.

The look of the field (classes and buttons) follows the state at each change of the field.
After a script changes `disabled` of the input or of a `<fieldset>`, call `refresh()`, or
use `enable()` and `disable()`.

## Field state

- **Disabled.** It comes from `disabled` of the input or of a `<fieldset>` that contains it
  (`:disabled`).
  - The host has `file-uplift-disabled` and the buttons are disabled; the browse button, a
    span around the input, has `aria-disabled="true"` (GH-5).
  - The drop zone ignores drags, drops and clicks.
  - A disabled field is not sent with the form.
- **Required.** `required` of the input, or the `required` option, makes the field required.
  - **Custom validity instead of the attribute.** While the instance lives, the attribute
    becomes `aria-required="true"` plus a custom validity of the input
    (`setCustomValidity`). That validity counts the files waiting and, with an upload
    route, also the files uploaded since the last clear.
  - **What blocks the submit.** With no file, the browser blocks the submit with
    `msgFileRequired`. Without an upload route, fewer files than `minFileCount` block it
    with `msgFilesTooLess`, as `_submitForm` of the original.
  - **When the submit is blocked.** The `invalid` event shows the message in the error box,
    and the browser moves the focus to the input in the browse button.
  - `dispose()` gives the attribute back and removes the custom validity.
- **Tab order.** The input is the control in the browse button, so its `tabindex`,
  `autofocus` and `<label for>` work as on a native field. `tabIndexConfig.browse` replaces
  `tabindex`. Without the browse button the input has `tabindex="-1"`, and the title of a
  clickable drop zone is the control.

## Forms

- **Submit.** Without an upload route, `FormData` and the submit contain the files waiting
  under the name of the input. This covers files chosen, files left out by `slugCallback`
  or by a field without `multiple`, and files added, replaced or removed with the methods
  of the stack. An empty field sends an empty part, as a native field.
- **Upload route.** The input is emptied after each upload, so the form does not send the
  files again.
- **Reset.** The reset of the form (a `reset` button or `form.reset()`) brings the field
  back to its initial state, right after the browser has emptied the input. It raises
  `filereset`:
  - a canceled `filereset` keeps the files and puts them back in the input;
  - a reset canceled on the form changes nothing.

  The listener is on the form of the input at the last rendering: after moving the field
  to another form, call `refresh()`.

## Resources

The resources of a view are in a `ResourceScope`: the listeners on the input, buttons,
drop zone, error box and form, and the timers. They are released on every new view
(`refresh()`) and with `dispose()`.

`dispose()`:

- stops a selection that is still reading images;
- aborts the requests in progress without events;
- unlocks the input;
- removes the host, the progress, the live region and the parts placed in elements of the
  application, giving their content back;
- puts the input back where it was, with its own attributes and classes (`required`
  included) and without the custom validity.

It is repeatable. Afterwards `getOrCreateInstance()` creates a new instance, and creates no
duplicate while one exists.

- **Document listeners.** The only listeners on `document` are the shared guard of the drop
  zones (`dragover`, `drop`), registered once. There are none on `window`. A field adds
  none.
- **A field removed from the page without `dispose()`** keeps no listener on the document.
  The guard ignores its drop zone. Its instance stays in the registry until `dispose()`:
  call it before removing content, or rely on `init(root)` for the content loaded again.
- **Content loaded again.** `init(root)` creates the instances of the new fields.

## Verification

| Area | Tests |
| --- | --- |
| Submit with files, files removed or added before the submit, reset and canceled reset, `required` and `minFileCount`, `required` with an upload route, `disabled` and `fieldset`, label, `tabindex` and `autofocus`, `refresh` valid and refused, the methods of the stack, `destroy` and recreation, content loaded again without listeners | [forms.spec.js](../tests/browser/forms.spec.js) |
| The same cases without layout, `refresh` during an upload, `enable` and `disable` during a lock, methods after `dispose()` | [forms-dom.test.js](../tests/unit/forms-dom.test.js) |
| `dispose()` during an upload | [upload.spec.js](../tests/browser/upload.spec.js), [upload-dom.test.js](../tests/unit/upload-dom.test.js) |
| Guard of a removed drop zone | [drop.test.js](../tests/unit/drop.test.js) |
