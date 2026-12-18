# Component identity and wiring contract

This document describes the runtime contract of `FileUplift` verified by the tests:
identity, instances, HTML attributes, configuration, texts, events and initialization.
The field, the selection and the uploads are in the [interaction contract](interaction-contract.md),
the methods and the forms in the [lifecycle contract](lifecycle-contract.md), the theme in the
[style contract](style-contract.md), the package and its builds in the
[distribution contract](distribution-contract.md).

## Identity, instances and exports

| Class | `NAME` | `DATA_KEY` | `EVENT_KEY` | Optional jQuery plugin |
| --- | --- | --- | --- | --- |
| `FileUplift` | `file-uplift` | `file-uplift` | `.file-uplift` | `$.fn.fileUplift` |

`BaseComponent` derives `DATA_KEY` from `NAME`, `EVENT_KEY` from `DATA_KEY` and
`eventName(name)` by appending `EVENT_KEY`: `FileUplift.eventName('fileuploaded')` is
`fileuploaded.file-uplift`. `VERSION` comes from `package.json` through `js/src/version.js`.

`getInstance(elementOrSelector)` returns the registered instance or `null`;
`getOrCreateInstance(elementOrSelector, config)` returns the existing one (without
applying the given configuration) or creates one. `dispose()` removes the registration and
clears the instance: it can be called more than once, and a later creation uses a new
instance. The constructor called directly on an element that already has an instance
replaces it, destroying the previous one after preparing the new one. A selector that
matches no element produces an object without an element, as in Bootstrap.

Only one component per element is allowed: if another class (for example a subclass with a
different `NAME`) has already registered the element, construction throws `TypeError`
before modifying the DOM.

The only allowed element is `<input type="file">`. With any other element, or with an
invalid configuration, construction throws without touching the DOM and without
registering the instance: `TypeError` for the element, the JSON of the markup and the
option types, `RangeError` for labels and `locale`. Without a DOM (for example in Node) the
import works, while construction and `init()` throw an explicit error.

The ESM and CommonJS entry points export `FileUplift`, `init` and `VERSION`, as named
exports only; the UMD build exposes the same object as `window.fileUplift`. The module of the
jQuery adapter exports `registerJQuery`; its UMD bundle exposes `window.fileUpliftJQuery`, the
core API with `registerJQuery`. The TypeScript
declarations describe the options (`FileUpliftOptions`), the texts (`FileUpliftLabels`)
and the events (`FileUpliftEventName`, `FileUpliftEventMap`).

## HTML attributes and configuration

`data-file-uplift` activates the component; `data-file-uplift-*` and
`data-file-uplift-config` (JSON) configure it.

```html
<input type="file" name="document[]"
  data-file-uplift
  data-file-uplift-config='{"uploadUrl":"/upload","maxFileSize":9000,"labels":{"browseLabel":"Choose…"}}'
  data-file-uplift-locale="it-IT">
```

Precedence, from lowest to highest, is the same as in Super Select:

1. component defaults;
2. JSON object in `data-file-uplift-config`;
3. individual `data-file-uplift-*` attributes;
4. object passed from JavaScript.

`Manipulator` converts names to camelCase (`maxFileSize` ↔ `data-file-uplift-max-file-size`)
and normalizes values: `true`/`false`, numbers, JSON (also with a `%`, as in
`{"id":"%QUERY"}`); the string `null` becomes `null`.

**Empty attribute.** As with HTML boolean attributes, an attribute without a value
indicates that the option is present: `data-file-uplift-auto-upload` turns on
`autoUpload`. The value depends on the declared type of the option: `true` if it accepts a
boolean; otherwise `null` if it accepts `null`, or the empty string if it accepts only
strings. For other options (for example `labels`) the empty attribute fails the type check.

**Invalid JSON.** `data-file-uplift-config` must contain a JSON object. Missing or empty
means `{}`; text that is not JSON or JSON that is not an object throws `TypeError` with the
name of the attribute and the reason, without creating the instance.

`data-file-uplift` and `data-file-uplift-config` do not become options. The sanitizer
options (`sanitize`, `sanitizeFn`, `allowList`) are ignored in the markup and accepted only
from JavaScript.

**Types.** After the merge every option is checked against its declared type, and a wrong
type throws `TypeError` with the name of the option
(`FILE-UPLIFT: Option "maxFileSize" provided type "string" but expected type "number".`).
A wrong value in the markup can be replaced from JavaScript. The defaults shared by every
instance are frozen.

### Options

The option set is that of bootstrap-fileinput 4.4.7, with its names, plus selected options
of 5.x and the options of File Uplift. `FileUplift.Default` and `FileUplift.DefaultType` list
them all; the [TypeScript declarations](../types/index.d.ts) give their types, and the
[migration guide](migration.md#options) says which ones have no effect.

| Group | Options |
| --- | --- |
| Field and layout (GH-2, GH-5) | `showCaption`, `showBrowse`, `showPreview`, `showRemove`, `showUpload`, `showCancel`, `showClose`, `showPause`, `showUploadedThumbs`, `showUploadStats`, `showDescriptionClose`, `browseOnZoneClick`, `dropZoneEnabled`, the `*Class` and `*Icon` options of the parts and buttons, `mainTemplate`, `layoutTemplates` and `customLayoutTags` (not supported, without effect), the `el*` host elements, `initialCaption`, `focusCaptionOnBrowse`, `focusCaptionOnClear`, `fieldSize` (GH-5), `tabIndexConfig` |
| Selection and validation (GH-2) | `autoReplace`, `required`, `minFileCount`, `maxFileCount`, `maxTotalFileCount`, `validateInitialCount`, `minFileSize`, `maxFileSize`, `maxMultipleFileSize`, `bytesToKB`, `fileSizeGetter`, `allowedFileTypes`, `allowedFileExtensions`, `fileTypeSettings`, image dimensions, `slugCallback`, `generateFileId`, `textEncoding`, the error box options |
| Upload (GH-3, GH-12) | `uploadUrl`, `uploadMethod`, `headers`, `withCredentials`, `beforeSend`, `parseResponse`, `clearOnUploadError`, `uploadUrlThumb`, `uploadAsync`, `autoUpload`, `uploadExtraData`, `uploadParamNames`, `encodeUrl`, `showAjaxErrorDetails`, `retryErrorUploads`, `removeFromPreviewOnError`, `preProcessUpload`, the progress classes and `progressUploadThreshold`, `showUploadStats`, `maxAjaxThreads`, `queueDelay`, `processDelay`, `progressDelay`, `bitrateUpdateDelay`, `enableResumableUpload`, `resumableUploadOptions`, `pauseClass`, `pauseIcon` |
| Previews and zoom (GH-6) | allowed and disabled preview types, extensions and MIME types, icons, sizes, templates, `maxFilePreviewSize`, `fileActionSettings`, zoom buttons and height, `reversePreviewOrder`, PDF renderer |
| Initial preview and delete (GH-7) | `initialPreview*`, `overwriteInitial`, `deleteUrl`, `deleteMethod`, `deleteExtraData` |
| Images (GH-8) | `resizeImage`, `resizePreference`, `resizeQuality`, `resizeDefaultImageType`, `resizeIfSizeMoreThan`, `autoOrientImage`, `autoOrientImageInitial`, `rotatableFileExtensions`, `showExifErrorLog` |
| Texts and sanitizer (GH-1) | `locale`, `labels`, `sanitize`, `sanitizeFn`, `allowList` |

Differences from the defaults of the original: class options are empty (they add classes
of the host application, such as Bootstrap's `btn btn-primary`, to the `file-uplift-*`
classes); icon options are `null` (the theme draws SVG icons); option objects that the
original fills with its own values (`previewSettings`, `fileTypeSettings`,
`uploadParamNames`…) are `null` or empty, meaning the built-in values.

Not options: the texts (in `labels`), `language` (replaced by `locale`), `theme`, `rtl`
(the computed direction), `purifyHtml` (replaced by `sanitize`) and the jQuery ajax settings
(`ajaxSettings`, `ajaxDeleteSettings`, `mergeAjaxCallbacks`, `mergeAjaxDeleteCallbacks`),
which the request options of GH-3 and GH-7 replace.

## Texts

The texts are those of bootstrap-fileinput 4.4.7 in English and Italian, with the same keys
(`browseLabel`, `msgSizeTooLarge`, `dropZoneTitle`…). `locale` (default `default`, the
language of the runtime; any BCP 47 tag known to `Intl`) chooses Italian for `it` and
English for every other language. The `labels` option replaces single texts:

```js
new FileUplift(input, { locale: 'it-IT', labels: { browseLabel: 'Scegli…', msgFileTypes: { image: 'foto' } } })
```

Four keys are groups, as in the original, and are replaced key by key: `msgFileTypes`,
`ajaxOperations`, `fileActionSettings` (the titles of the buttons of each file) and
`previewZoomButtonTitles`. An unknown key, an empty text or a value that is not a string
(or, for a group, an object of strings) throws `RangeError` with the name of the label;
an invalid `locale` throws `RangeError` too.

The texts are plain text: the markup of the original (`<b>`, `<br>`, `<pre>`, `&hellip;`)
is gone. Placeholders keep the names of the original (`{name}`, `{size}`, `{maxSize}`,
`{n}`, `{m}`, `{files}`…) and are filled as text: a value is never read as markup, and a
placeholder without a value stays as it is.

## Events

The events keep the names of bootstrap-fileinput and are dispatched on the
`<input type="file">` as `<name>.file-uplift`: `Event` objects that bubble, with the
payload as properties of the event instead of positional jQuery arguments.

```js
input.addEventListener(FileUplift.eventName('fileuploaded'), event => {
  console.log(event.target, event.index, event.response)
})
```

The names, in `FileUplift.EVENTS`:

| Area | Events |
| --- | --- |
| Selection | `filebrowse`, `fileselect`, `fileselectnone`, `filebatchselected` |
| Clear, reset and removal | `fileclear`, `filecleared`, `filereset`, `filepreremove`, `fileremoved`, `filesuccessremove` |
| Reading and images | `fileloaded`, `fileimageloaded`, `fileimagesloaded`, `fileimageloaderror`, `fileimageresized`, `fileimagesresized`, `fileimageresizeerror`, `fileimageresizeexception`, `fileimageoriented` |
| Upload | `filepreajax`, `filepreupload`, `fileuploaded`, `filebatchpreupload`, `filebatchuploadsuccess`, `filebatchuploadcomplete`, `fileajaxprogress`, `fileuploadcancelled` |
| Resumable uploads | `fileuploadpaused`, `fileuploadresumed`, `filemaxretries`, `filetestbeforesend`, `filetestsuccess`, `filetesterror`, `filetestajaxerror`, `filetestcomplete`, `filechunkbeforesend`, `filechunksuccess`, `filechunkerror`, `filechunkajaxerror`, `filechunkcomplete` |
| Errors | `fileerror`, `fileuploaderror`, `filebatchuploaderror`, `filefoldererror`, `filecustomerror` |
| Delete of the initial files | `filebeforedelete`, `filepredelete`, `filedeleted`, `filedeleteerror` |
| States, sorting and zoom | `filelock`, `fileunlock`, `filedisabled`, `fileenabled`, `filesorted`, `filezoomshow`, `filezoomshown`, `filezoomhide`, `filezoomhidden`, `filezoomprev`, `filezoomnext` |

The "before" events, in `FileUplift.BEFORE_EVENTS`, can stop their action: `fileclear`,
`filereset`, `filepreremove`, `filesuccessremove`, `filepreajax`, `filepreupload`,
`filebatchpreupload`, `filebeforedelete`, `filepredelete`. Where the original expected a
handler to return `false` or to set an abort object, a handler calls `preventDefault()` and
can explain why in `event.message`, a non-empty string that the component shows:

```js
input.addEventListener('filepreupload.file-uplift', event => {
  event.preventDefault()
  event.message = 'Uploads are closed.'
})
```

`event.message` counts only when the event is canceled. The payload of each event, and when
it is dispatched, are in the [interaction contract](interaction-contract.md#events-of-the-selection),
with the uploads [after the selection](interaction-contract.md#events-of-the-upload).

## Initialization

`init(root = document)` creates the missing instances for the elements with
`data-file-uplift` inside `root`, and for `root` itself when it has the attribute; `root`
can be a document, an element or a document fragment, otherwise `init` throws `TypeError`.
Existing instances are kept, so calling it again creates no duplicates. An element that
cannot be initialized does not stop the others: the errors are thrown at the end, alone or
together in an `AggregateError`. There is no DOM observer: content added later is
initialized by calling `init()` on it.

Importing an entry point initializes the document at `DOMContentLoaded`, or at once when the
document has already been parsed (a slow image does not delay it), unless
`data-file-uplift-no-auto-init` is on `<html>` or `<body>`: then only `init()` does it.

The library adds no listener to `document` or `window` at import, apart from the one-off
`DOMContentLoaded` listener while the document is still loading. The listeners shared by
every instance are registered once, with the first instance or the first `init()`: today
the guard of the drop zones, on `dragover` and `drop` of `document` (GH-2). Nothing is
added to `window`.

## Optional jQuery

The core contains nothing jQuery: a test looks for the word in its sources and in its
built files. Without the adapter, jQuery in the page changes nothing: no plugin and no jQuery
events.

The adapter (GH-9) is `@shellrent/file-uplift/jquery` (source `js/jquery.js`), or the bundle
`file-uplift.jquery.js`, which includes the core and is loaded in its place. jQuery 3.7.1 or
later, or 4, is an optional peer dependency and is in no bundle.

- **Registration.** In a page with `window.jQuery` it registers `$.fn.fileUplift` at once. If
  jQuery comes later in the page, it registers at `DOMContentLoaded`.
- **`registerJQuery($)`** registers on an instance that is not global. It can be called more
  than once, and throws `TypeError` when the argument is not jQuery. The events go to the
  last registered instance.
- **`data-file-uplift-no-jquery`** on the `<body>` prevents the plugin and the events.

```js
$('#docs').fileUplift({ uploadUrl: '/upload' })
  .on('fileuploaded.file-uplift', (event, payload) => console.log(payload.response))
$('#docs').fileUplift('upload')
const files = $('#docs').fileUplift('getFileStack')
```

**The plugin.**

- `$(el).fileUplift(options)` creates the instances. On an element that already has one the
  options are not applied: `refresh` changes them.
- `$(el).fileUplift('method', ...args)` calls a public method, creating the instance when there
  is none (`dispose` and `destroy` create nothing). A private or unknown method throws
  `TypeError`.
- `getFileStack`, `getFilesCount`, `getFrames`, `getPreview` and `getExif` return the value of
  the first element, `undefined` on an empty collection. The others return the jQuery object.
- jQuery objects among the options become the element they wrap.
- The texts among the options, as in bootstrap-fileinput (`browseLabel`, the titles in
  `fileActionSettings`…), move into `labels`, which wins over them. With `refresh` they join
  the current labels.
- `$.fn.fileUplift.Constructor` is `FileUplift`; `$.fn.fileUplift.noConflict()` gives the
  previous plugin back and returns this one.

**The events.** Every event reaches the jQuery handlers, delegated ones included, before the
native listeners, once each.

- The payload is on the event and in the second argument, `(event, payload)`. jQuery uses
  `event.data` for itself: the `data` of `filepredelete` is in `payload.data`.
- The handlers are bound with the suffix, `fileuploaded.file-uplift`. Without it they are not
  called.
- `preventDefault()` and `event.message` work from both sides; so does `event.waitUntil()` of
  `filebeforedelete`. `return false` cancels and stops the propagation, as always in jQuery.
- `stopPropagation()` in a jQuery handler also stops the native event.
- A handler that throws does not stop the component: the error is reported to the window, as
  for a native listener. The jQuery handlers after it are not called.
- After `dispose()` no event is raised. The handlers belong to the page: they stay, and
  receive the events of a new instance.

The tests are in [jquery.spec.js](../tests/browser/jquery.spec.js), with jQuery 4 and 3.7 on
the three engines. The calls of bootstrap-fileinput are translated in the
[migration guide](migration.md).
