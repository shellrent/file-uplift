# Project context and state for AI agents

Internal document. It collects decisions, state of the work and open problems, so that
agents can resume the work without depending on the history of a chat. The operating
instructions are in [AGENTS.md](../AGENTS.md); commands and build output in the
[README](../README.md); the features to replicate in the [requirements document](feature-parity.md).

## Goal and agreed decisions

File Uplift replaces in the Shellrent Manager, and in other projects, the jQuery plugin
[bootstrap-fileinput](https://plugins.krajee.com/file-input) by Kartik Visweswaran with
a component without jQuery. It is part of the frontend roadmap of the Manager
([manager-shellrent#6003](https://dev-git.shellrent.com/shellrent-development/manager-shellrent/-/work_items/6003)):
[manager-shellrent#6020](https://dev-git.shellrent.com/shellrent-development/manager-shellrent/-/work_items/6020)
is its adoption in the Manager.

### Decisions of 2026-12-17

Made by the maintainer when the repository was created.

| Topic | Decision |
| --- | --- |
| Own component | A new component of ours, like Super Select, instead of the plain Bootstrap file input: the Manager needs asynchronous uploads with progress, validation and a drop zone, which the native field does not offer |
| Reference | bootstrap-fileinput, so as to cover what the Manager uses today **and what it could use**: the whole 4.4.7 option set, plus selected 5.x features |
| Compatibility | Works with Bootstrap 4, Bootstrap 5 and later, without depending on Bootstrap |
| Model | [Super Select](https://github.com/shellrent/super-select) for style, structure, base code, build, theme, tests, CI and documentation |
| Repository | [github.com/shellrent/file-uplift](https://github.com/shellrent/file-uplift) (public since 2026-12-18); locally in `~/projects/github/file-uplift/` |
| License and author | MIT, Tobia Zanarella |
| Way of working | Developed in vibe coding, in other sessions and environments: the rules live in `AGENTS.md` and in these documents |

### Decisions of 2026-12-17: identity and conventions

Made by the maintainer on the proposals written when the repository was initialized.

| Topic | Decision |
| --- | --- |
| Package | `@shellrent/file-uplift`, public on npm in the `shellrent` organization, published with trusted publishing like Super Select; the repository becomes public at the first release |
| Identity | Class `FileUplift`, `NAME = 'file-uplift'`, UMD global `window.fileUplift` |
| Event names | **The names of bootstrap-fileinput** (`fileselect`, `filebatchselected`, `fileuploaded`, `fileuploaderror`…), dispatched as `<name>.file-uplift`, modernized only where needed: the payload is in properties of the event instead of positional jQuery arguments; the "before" events (`filepreupload`, `filebatchpreupload`, `filepreremove`, `filebeforedelete`, `filepredelete`…) are cancelable with `preventDefault()` instead of returning a value or an `abort` flag; events of parts that are replaced (the Bootstrap modal of the zoom) follow the new part. Each change of name or meaning is recorded in the requirements and in the migration guide |
| Option names | Those of bootstrap-fileinput where the concept is the same (`uploadUrl`, `maxFileCount`, `allowedFileExtensions`…) |
| Upload at selection | An `autoUpload` option, instead of an event handler in the application |
| Default header | `X-Requested-With: XMLHttpRequest` sent by default, as jQuery ajax does; it can be turned off |
| Zoom | Native `<dialog>` |
| Bootstrap variant | Palette and look of Bootstrap 5.3; Bootstrap 4 differences only where they matter |
| jQuery adapter | Optional `./jquery` entry with the `fileUplift` plugin, as Super Select |
| Resumable uploads | Last phase, after the release candidate used by the Manager |
| Documentation site | VitePress on GitHub Pages, `file-uplift.shellrent.dev`, as Super Select |

### Decisions of 2026-12-17: foundations (GH-1)

Made by the maintainer on the choices proposed in GH-1.

| Topic | Decision |
| --- | --- |
| Texts | Only in `labels`: the texts of the original (`browseLabel`, `msgSizeTooLarge`, `dropZoneTitle`…) are not options and keep their names inside `labels`. The jQuery adapter (GH-9) may move the top-level texts of an old configuration into `labels` |
| Plain texts | The markup of the texts of 4.4.7 is removed (`<b>`, `<br>`, `<pre>`, `&hellip;` → `…`); `flash` leaves `msgFileTypes`; the Italian texts left in English or ungrammatical in the original are translated (`msgAjaxProgressError`, `msgFileTypes`, `indicatorSuccessTitle`, `indicatorErrorTitle`, the zoom titles `toggleheader` and `fullscreen`) |
| Option defaults | Empty class options, `null` icons (SVG icons of the theme), `null` or empty option objects for the built-in values. Not options: `language` (`locale`), `theme`, `rtl` (computed direction), `purifyHtml` (`sanitize`), the ajax settings of jQuery. The options that replace `ajaxSettings` (headers, credentials, method, hooks) are defined by GH-3 |
| Cancelable events | `fileclear`, `filereset`, `filepreremove`, `filesuccessremove`, `filepreajax`, `filepreupload`, `filebatchpreupload`, `filebeforedelete`, `filepredelete`: the events whose return value or abort object stops the action in the original. The reason goes in `event.message` |
| README images | Relative paths (`docs/assets/…`), which work in the private repository; aligned to absolute `raw.githubusercontent.com` URLs, as in Super Select, when the repository becomes public (done on 2026-12-18) |

### Decisions of 2026-12-18: field and validation (GH-2)

Made by the maintainer on the choices proposed in GH-2.

| Topic | Decision |
| --- | --- |
| Input in the browse button | The native input covers the browse button, transparent, as in 4.4.7: the dialog opens without a script and the input keeps its labels and its form. The caption is text, not focusable: `focusCaptionOnBrowse` has nothing to move and `focusCaptionOnClear` focuses the input |
| Error box without the preview | With `showPreview: false` the errors go in a box after the row; the original had no box without the preview |
| Parity where 5.x changed | `minFileSize: 0` refuses empty files, as 4.4.7; the drop zone needs an upload route; with an upload route a refused file raises `fileuploaderror` |
| `minFileCount` and `required` | Checked at the upload (GH-3) and at the submit (GH-4), where the original checks them, not at the selection |
| Events of the selection | `fileselect` once per choice with the accepted files; no `filebatchselected` when every new file is refused; the payload of the errors `{ id, index, file, fileId, files, message }`, with `id` null until the previews |
| Icon options as content | `errorCloseButton` and `msgValidationErrorIcon` are the content of the theme's button and icon (`''` removes the close button); the label `closeTitle` names the close button |
| Guard of the document | While a drop zone exists, a shared listener on `dragover` and `drop` of `document` keeps the browser from opening files dropped next to it |

### Decisions of 2026-12-18: upload engine (GH-3)

Made by the maintainer on the choices proposed in GH-3.

| Topic | Decision |
| --- | --- |
| Request options | `uploadMethod` (`POST`), `withCredentials`, `headers` (an object or a function, over `X-Requested-With: XMLHttpRequest`; a null value removes a header, the default one included), `beforeSend(xhr, request)`, `parseResponse(answer)` returning `{ error, response }` or nothing. GH-7 reuses `headers` and `withCredentials` for the delete requests |
| Error messages | An HTTP error, an answer that is not JSON or a network error shows `msgAjaxError`, followed on a new line, with `showAjaxErrorDetails`, by the `message` of the JSON answer or the text of the server; `{ error }` refuses the file with any status; an empty body is a success |
| `clearOnUploadError` | Default false: on an error the field is emptied without `fileclear`, and the message stays (the behavior of the Manager) |
| Cancel | As the original: each aborted file raises `fileuploaderror` with `msgUploadAborted`, and the files stay for a new upload |
| Canceled "before" events | Without a message `filepreajax` and `filepreupload` skip their file, `filebatchpreupload` the upload; with a message the whole upload stops with `filecustomerror` |
| Lock | The lock disables the input without `filedisabled`; `clear()` during an upload stops it, with `fileunlock`; `dispose()` aborts without events |
| Final progress | `msgUploadError` when a file failed, also in the asynchronous mode |
| Caption after the upload | It keeps naming the files of the last choice until the field is cleared |

### Decisions of 2026-12-18: forms and lifecycle (GH-4)

Made by the maintainer on the choices proposed in GH-4.

| Topic | Decision |
| --- | --- |
| `required` | A custom validity of the input while the instance lives (`aria-required` plus `setCustomValidity`), counting the files waiting and, with an upload route, those uploaded since the last clear; without an upload route `minFileCount` blocks the submit too; `dispose()` gives the attribute back |
| Reset of the form | `reset()` with `filereset`; a canceled `filereset` keeps the files and puts them back in the input; `reset()` is `clear()` with `filereset` until the initial preview of GH-7 |
| `refresh(options)` | Merges the options, keeps the files waiting, the errors and the focus, stops an upload in progress, throws on an invalid configuration without changes |
| Methods of the stack | Without the checks of a selection, `File` objects only, `updateStack(index, null)` removes, the caption follows the stack |
| `disabled` changed by script | Interactions read it every time; the look follows `refresh()`, `enable()` and `disable()`, as in Super Select |
| Drop zone | Still with an upload route only: without it the files dropped go on the native input |
| Field removed without `dispose()` | The guard ignores its drop zone; its instance stays in the registry until `dispose()`, which the lifecycle contract asks for |

### Decisions of 2026-12-18: theme (GH-5)

Made by the maintainer on the choices proposed in GH-5.

| Topic | Decision |
| --- | --- |
| Bootstrap 5.3 variant | Browse button as `.btn-primary`, clear, upload and cancel buttons as `.btn-secondary`, caption as `.form-control`, errors as `.alert-danger`, progress as `.progress`, dashed drop zone `#adb5bd`, dark colors of Bootstrap 5.3 |
| Contrast of the default theme | The progress bar darkens the success and danger colors by 20% with `color-mix`; the Bootstrap variant keeps `#198754` and `#dc3545` |
| Sizes | Option `fieldSize: 'sm' \| 'lg'`, as in Super Select, otherwise `form-control-sm`/`-lg` on the input or `input-group-sm`/`-lg` on a parent; only the row of caption and buttons changes |
| Narrow fields | The row wraps: the buttons go on a second line below `$caption-min-width` (10rem); the labels stay visible |
| Disabled browse button | `aria-disabled="true"` on the browse span when the field is disabled: an inactive control |
| Touch targets | 44 px with `pointer: coarse`, also for the close button of the errors |
| devDependencies | `@axe-core/playwright` and `bootstrap` 5.3, the same versions as Super Select |

### Decisions of 2026-12-18: previews and zoom (GH-6)

Made by the maintainer on the choices proposed in GH-6.

| Topic | Decision |
| --- | --- |
| Default `allowedPreviewTypes` | Null: image, HTML, text, video, audio and PDF; `object`, `office` and `flash` are left out; `false` shows only icons |
| Templates | `previewContentTemplates`, and `previewTemplates` with the same meaning, replace the content of a frame, with escaped tokens and through the sanitizer (media elements and `title` allowed); `previewMarkupTags` is not supported; `pdfRendererTemplate` is replaced by `previewContentTemplates.pdf` |
| Frames of a refused choice | None without an upload route; with one, a frame with the error, as the original |
| Actions on every frame | Upload of a single file (`uploadUrlThumb`, without `filebatchpreupload`), removal and sorting (native drag of the handle and its arrows) on every frame; the label `msgMoved` announces the position |
| Zoom events | `filezoomshow`, `filezoomshown`, `filezoomhide`, `filezoomhidden`, `filezoomprev`, `filezoomnext` in place of `filezoom`, with `{ previewId, dialog }` |
| Zoom | Native `<dialog>` with download, toggle header (heading and name hidden, buttons kept), full screen with the Fullscreen API, borderless, the arrows between the files, Escape back to the zoom button |
| Last frame removed | With no file left the field starts again without `filereset` |
| `id` of the events of a file | The id of its frame, null without the preview |

### Decisions of 2026-12-18: files on the server (GH-7)

Made by the maintainer on the choices proposed in GH-7.

| Topic | Decision |
| --- | --- |
| Security | The markup of `initialPreview` passes through the sanitizer of the previews; the URLs of the data and of the downloads must be safe (`isSafeUrl` of the sanitizer), otherwise the frame shows the icon and has no download; `frameAttr` sets only `title`, `data-*` and `aria-*` |
| Delete request | Form-encoded `{ key, ...extra }`, with `deleteMethod` (POST) and the request options of GH-3; `deleteExtraData` as a function receives `(key, id)` |
| Asynchronous confirmation | `event.waitUntil(promise)` on `filebeforedelete`: a promise that resolves to `false`, or rejects, cancels |
| `overwriteInitial` | A new choice hides the files on the server, `clear()` leaves them hidden, `reset()` and the reset of the form show them again; without it they stay with `clear()` |
| Counts | `validateInitialCount` counts them in `maxFileCount`, `minFileCount` and `required` (without `overwriteInitial`); `maxTotalFileCount` always counts them, with the label `msgTotalFilesTooMany` |
| Preview from the upload answer | The uploaded files become files on the server in the place of their frames, also file by file in the asynchronous mode; `append: false` replaces the others |
| Download and delete buttons | `{key}` and `{filename}` in the download URL; a file without a delete URL or key keeps its remove button, disabled |

### Decisions of 2026-12-18: images (GH-8)

Made by the maintainer on the choices proposed in GH-8.

| Topic | Decision |
| --- | --- |
| Orientation of the upload | A JPEG with an EXIF orientation is uploaded upright, as its preview shows it. 4.4.7 with piexif turns it twice in today's browsers (checked on the comparison page in the three engines) |
| EXIF of the resized files | The resized file has no EXIF data (camera, date, GPS…): no piexif to copy them, and no orientation to apply twice |
| Images that fit | They keep their file, with name, quality and EXIF; 4.4.7 encoded them again at the same size, as an unnamed `Blob` |
| When | At the choice, before the frames and `fileselect`: `filebatchselected` and an upload started there already have the resized files |
| Errors | An image that cannot be decoded or redrawn is refused, with `msgImageResizeError` or `msgImageResizeException` and their events, as the other invalid files |
| Events and `getExif` | `fileimageoriented` for an orientation other than 1, with `previewId`, `file`, `orientation`; `getExif(previewId)` returns `{ orientation }`, not the piexif object |
| Orientation off | Without `autoOrientImage` the frame images have `image-orientation: none`, and a resized image is decoded from a copy of its bytes with orientation 1, because the browsers ignore `imageOrientation: 'none'`; `autoOrientImage` is `true` everywhere, without the iOS Safari check of 5.x |
| Test images | Generated by `tests/fixtures/images/generate.mjs` (Chromium draws them, the script adds the EXIF) and committed: 13 files, about 90 KB |

### Decisions of 2026-12-18: jQuery adapter and migration (GH-9)

Made by the maintainer on the choices proposed in GH-9.

| Topic | Decision |
| --- | --- |
| Old texts | The adapter moves the texts among the options (`browseLabel`, the titles in `fileActionSettings`…) into `labels`, which wins; `refresh` joins them to the current labels. The core reads only `labels` |
| Event names | The jQuery handlers need the suffix, `filebatchselected.file-uplift`, as in Super Select: no alias for the names of the original |
| Canceling from jQuery | `preventDefault()`, `return false` and `event.message` work from jQuery; the promises and abort objects returned by a handler are not read. `filebeforedelete` has the opposite meaning of 4.4.7, pointed out in the guide |
| Handlers that throw | A jQuery handler that throws does not stop the component: the error is reported to the window, as for native listeners (in Super Select it reaches the component) |
| Methods | `dispose` and `destroy` create no instance; a method that reads returns the value of the first element; an unknown one throws |
| jQuery versions | Tests with 4 and with 3.7.1, the lowest one supported (`~3.7.1`, because `^3.7.1` now installs 3.8) |
| Layout templates | `mainTemplate`, `layoutTemplates` and `customLayoutTags` are **not supported**, as `previewMarkupTags`: the options stay, without effect |
| Empty extra data from PHP | `uploadExtraData: []` keeps throwing `TypeError`; `FileField` writes `(object)`, as in the internal guide |

### Decisions of 2026-12-18: distribution (GH-10)

Made by the maintainer on the choices proposed in GH-10, with the repository made public on
the same day.

| Topic | Decision |
| --- | --- |
| Types of the events | `FileUpliftPayloadMap` has the payload of each event, for native listeners and jQuery handlers; `response` is `any`, as the JSON of the application |
| Integration examples | A form with a field that uploads at the choice and one that goes with the submit, sent for real to a page that lists what it received; in the vendor file jQuery, Bootstrap and File Uplift |
| README | Rewritten on the model of Super Select: usage first, build output and release process in the distribution contract. With the repository public it has the CI and license badges and absolute `raw.githubusercontent.com` images, which also work on npm; the npm badge comes with the first version |
| Site | As Super Select; the demos answer the uploads in the browser, so no file leaves it |
| Pages workflow | It runs only when GitHub Pages is enabled in the repository, so that `main` has no failing workflow before |

### Decisions of 2026-12-18: release (GH-11)

Made by the maintainer on the choices proposed in GH-11.

| Topic | Decision |
| --- | --- |
| Criteria of `1.0.0` | The component verified and correct, the issues finished and no open bug. It **does not wait for the adoption in the Manager**, which can come before or after |
| README of the release candidates | It installs `@next`, also from the CDN, until `1.0.0`; then the plain package name |

### Decisions of 2026-12-18: resumable and parallel uploads (GH-12)

Made by the maintainer on the choices proposed in GH-12.

| Topic | Decision |
| --- | --- |
| Parallel requests | At most 5 at a time by default, as 5.x. It changes the behavior of `0.1.0-rc.0`, which sent them all at once as 4.4.7; `maxAjaxThreads: 0` gives it back |
| Format of the chunks | That of 5.5.4, `fileId` included, so that the server does not change; without the `initialPreview*` fields repeated in every request |
| Last chunk | Sent alone, after the others, so that `fileuploaded` always has the answer of the complete file |
| Pause button | It becomes "Resume" while paused (new labels `resumeLabel` and `resumeTitle`, new event `fileuploadresumed`); the upload button is hidden meanwhile. In 5.5.4 the upload button resumed |
| Cancel | `cancel()` forgets the chunks sent, also while paused |
| Retries exceeded | `filemaxretries`, and also `fileuploaderror`, so that an application that handles the errors of an upload sees it |
| Statistics | Of the whole upload, under the bar; the speed is the average of the last seconds |
| Remaining 5.x rows | `maxMultipleFileSize` done here, because no task had it; `showDescriptionClose` **not supported**; `getFileList` not needed |

## How to port bootstrap-fileinput

The work is a port of behavior, not of code. For every task:

1. **Read the original.** `npm run originals`, then `.cache/originals/bootstrap-fileinput@4.4.7/js/fileinput.js`
   (unminified, about 4,300 lines: options at `$.fn.fileinput.defaults`, texts at
   `$.fn.fileinputLocales.en`, templates in `defaultLayoutTemplates` and the following
   objects) and the same file of 5.5.4 for the later features. The texts in Italian are in
   `js/locales/it.js`.
2. **See it run.** The comparison page (first task) shows the original with jQuery and
   Bootstrap from `.cache/originals/` next to File Uplift, on the simulated routes of
   `examples/mock-upload.mjs`. Reproduce the case of the task there first.
3. **Write the test from the original.** The behavior observed in the original becomes a
   Playwright or unit test, then the implementation follows.
4. **Implement with the standards of this repository:** base code from Super Select,
   own namespace, native APIs, sanitizer for HTML, texts in the labels, Sass variables and
   tokens for the look.
5. **Record:** mark the rows of the requirements as **Done** with the test, write the
   intended differences, update the contracts when a behavior is stable.

What **not** to port:

- jQuery, `$.ajax` and `ajaxSettings`: `XMLHttpRequest` with options and hooks.
- The Bootstrap modal of the zoom: a native `<dialog>`.
- Themes based on icon fonts (`fa`, `gly`, `explorer-fa`): SVG icons of the theme.
- The plugins `piexif` (orientation: `createImageBitmap`), `purify` (the sanitizer of the base
  code) and `sortable` (native drag with keyboard support; SortableJS only if really needed).
- `flash` among the allowed types; `showConsoleLogs` becomes an internal debug option at most.

### Base code from Super Select

Take from `~/projects/github/super-select` and adapt to the `file-uplift` namespace:

- `js/src/base-component.js`, `js/src/data-api.js`;
- `js/src/dom/`: `data.js`, `event-handler.js`, `manipulator.js`, `selector-engine.js`;
- `js/src/util/`: `config.js`, `host.js`, `resource-scope.js`, `sanitizer.js`, `labels.js`,
  `focus-state.js` and the used functions of `index.js`;
- `js/jquery.js` and the UMD jQuery entry, with the jQuery adapter task;
- the structure of the tests (`tests/unit/*-dom.test.js` in jsdom, `tests/browser/`), of the
  integrations, of the package check and of the site.

Read the section "Base code taken from Tick Tock Picker" of Super Select's project context:
the same differences apply here. Keep the base code separate from the component logic:
the three libraries may share it in a common package.

### Base code taken from Super Select

Taken with GH-1 from Super Select's `main` (after super-select#20) and adapted to the
`file-uplift` namespace: prefixes, attributes (`data-file-uplift-*`), the
`file-uplift-disabled` class, UID prefix and error messages. The Bootstrap attributions
(MIT) stay in each file. Behavior is unchanged, with these differences, which are not in the
base code shared by the three libraries but in the files that each library fills with its
own content:

- `util/labels.js` has the texts of bootstrap-fileinput 4.4.7. Four keys are groups
  (`msgFileTypes`, `ajaxOperations`, `fileActionSettings`, `previewZoomButtonTitles`), as
  in the original: `getLabels` merges them key by key and `validateLabels` checks their
  texts. `label(config, key)` has no third argument, because the texts are not options
  (see the GH-1 decisions), and `formatLabel(text, values)` fills the placeholders as
  text.
- `data-api.js` has `listenShared()` instead of `listenOutside()`: File Uplift has no menu
  to close, so it registers no document listener yet. `init()` calls it too, so that the
  listeners of later tasks are added at the first instance or the first `init()`.
- `FileUplift` goes through `BaseComponent#_renderView` with an empty view, so that
  registration, replacement of a previous instance and `dispose()` follow the same path as
  the interface of GH-2. Its `_getConfig` checks the element before reading the markup.

## Source map

| Path | Content |
| --- | --- |
| `js/index.esm.js` | ESM/CommonJS entry point: `FileUplift`, `init`, `VERSION`; starts the automatic initialization |
| `js/index.umd.js` | UMD entry point, `window.fileUplift` object |
| `js/jquery.js`, `js/index.jquery.umd.js` | Optional jQuery adapter (GH-9): plugin, event bridge, texts moved into `labels`; UMD entry with the core, `window.fileUpliftJQuery` |
| `js/src/file-uplift.js` | `FileUplift` class: identity, element check, configuration, events; the field, selection and validation flow (GH-2) |
| `js/src/field/view.js`, `js/src/field/drop.js` | DOM of the field (caption, buttons, drop zone, error box, live region); content of a drop and guard of the document (GH-2) |
| `js/src/util/validation.js`, `js/src/util/size.js` | Validation rules and size formatting, pure functions (GH-2) |
| `js/src/util/image.js`, `js/src/image/bitmap.js` | Images (GH-8): target size, type, which files are resized and oriented, the EXIF orientation read and reset without piexif (pure functions); decoding with `createImageBitmap` and the canvas of the resize |
| `js/src/upload/resumable.js`, `js/src/upload/stats.js` | Uploads in chunks with the format of 5.5.4, queue and retries; speed and remaining time (GH-12) |
| `js/src/upload/request.js` | Upload engine independent of the field: headers, body, `XMLHttpRequest`, meaning of the answers (GH-3) |
| `js/src/preview/` | Previews (GH-6): which preview a file gets (`types.js`), the DOM of the frames (`frame.js`), the list of frames with readings, statuses and sorting (`list.js`), the zoom in a `<dialog>` (`zoom.js`); the files on the server (`initial.js`, GH-7) |
| `js/src/options.js` | Option set with defaults and types, by group and task |
| `js/src/events.js` | Event names, "before" events, dispatch helpers |
| `js/src/data-api.js` | `init(root)`, automatic initialization, shared listeners |
| `js/src/base-component.js`, `js/src/dom/`, `js/src/util/` | Base code taken from Super Select (future shared package); `util/labels.js` holds the texts |
| `js/src/version.js` | Version from `package.json` |
| `types/` | Hand-written TypeScript declarations, copied to `dist/types/` by the build |
| `scss/file-uplift.scss`, `.rtl.scss` | Entry points of the theme |
| `scss/_variables.scss`, `scss/_base.scss` | Sass defaults and token fallbacks; normalization of the namespaced elements and theme attribute |
| `scss/_field.scss`, `scss/functions/` | Field, buttons, drop zone, error box and progress with their tokens, sizes and touch targets (GH-2, GH-3, GH-5); escape of the SVG icons, from Super Select |
| `scss/_forced-colors.scss` | Forced color modes (GH-5) |
| `scss/_preview.scss`, `scss/_zoom.scss` | Frames of the previews and zoom (GH-6) |
| `scss/themes/bootstrap/` | Variant with the look of Bootstrap 5.3 (GH-5) |
| `build/` | JS (Rollup), CSS (Sass, PostCSS), types, banner, release, download of the originals |
| `examples/` | Development page served by Vite, with the simulated upload routes (`mock-upload.mjs`); `examples/compare/` comparison with the originals (outside CI); `examples/integrations/` the integration examples (GH-10) |
| `.vitepress/`, `site/` | Documentation site (GH-10): configuration and theme; the demos, with the uploads simulated in the browser (`demo-api.js`) |
| `tests/types/`, `tests/package/`, `tests/integrations/`, `tests/site/` | Checks of the distribution (GH-10): declarations, installed archive, production builds of the examples, site |
| `docs/component-contract.md` | Contract of identity, configuration, texts, events and initialization |
| `docs/interaction-contract.md` | Contract of the field: structure, states, selection, validation, drag and drop, uploads, forms and their events (GH-2, GH-3, GH-4) |
| `docs/lifecycle-contract.md` | Contract of the methods, field state, forms and resources (GH-4) |
| `docs/style-contract.md` | Contract of the theme: entry points, variants, sizes, tokens, accessibility (GH-5) |
| `docs/distribution-contract.md` | Contract of the package: exports, builds, types, integrations, checks, site, publication (GH-10) |
| `docs/migration.md`, `docs/manager-migration.md` | Migration from bootstrap-fileinput: public guide, whose coverage of the requirements is tested, and internal guide for the Manager, left out of the package (GH-9) |
| `tests/browser/support/axe.js` | axe with the WCAG 2.2 AA rules, from Super Select (GH-5) |
| `docs/assets/` | Logo (light and dark), cover and favicon, for the README and the site |
| `tests/unit/support/fake-xhr.js` | Fake `XMLHttpRequest` of the upload tests (GH-3) |
| `tests/unit/`, `tests/browser/` | Vitest tests (the `*-dom.test.js` files in jsdom) and Playwright tests (`support/` with the test page) |
| `.github/` | CI, release with trusted publishing, Dependabot |

## Current state

- Repository initialized: tooling, build, base theme, development page with simulated
  upload routes, CI and documentation.
- GH-1 (foundations), on the branch `feat/1-foundations`: base code from Super Select,
  `FileUplift` class without interface, option set of 4.4.7 and of the selected 5.x
  features (checked, not yet used), texts in English and Italian, events, `init(root)`
  and automatic initialization, comparison page with the originals,
  [component contract](component-contract.md). Unit tests in Node and jsdom (new
  devDependency, as in Super Select), Playwright tests on the three engines, coverage
  thresholds. Checked locally on 2026-12-17: `npm run check` and `npm run test:browser:all`.
- GH-2 (field and validation), on the branch `feat/2-field-validation`, started from
  `feat/1-foundations` while its pull request waits: the input in the browse button,
  caption, clear button, drop zone with keyboard, validation of counts, sizes, types,
  extensions and image dimensions, error box and live region, selection events, `clear()`,
  `getFilesCount()`, `getFileStack()`, theme of the field,
  [interaction contract](interaction-contract.md). Checked locally on 2026-12-17: `npm run
  check`, `npm run test:browser:all`, comparison page with 4.4.7 and 5.5.4 in Chromium.
- GH-3 (upload engine), on the branch `feat/3-upload-engine`, started from
  `feat/2-field-validation` while the pull requests of GH-1 and GH-2 wait: asynchronous and
  batch uploads with `XMLHttpRequest`, extra data, request options, answers and errors,
  progress, lock, cancel, retry, `autoUpload`, `clearOnUploadError`, upload and cancel
  buttons, events and methods; simulated routes for echo, refused batch, invalid JSON,
  closed connection and slow upload. Checked locally on 2026-12-18: `npm run check`,
  `npm run test:browser:all`, comparison page with 4.4.7 and 5.5.4 in Chromium.
- GH-4 (forms and lifecycle), on the branch `feat/4-forms-lifecycle`, started from
  `feat/3-upload-engine` while the pull requests of GH-1 to GH-3 wait: the input holds the
  files waiting through `DataTransfer` without an upload route, reset of the form with
  `filereset`, `required` and `minFileCount` as a custom validity, `disabled` and
  `fieldset`, `reset()`, `refresh(options)`, `enable()`, `disable()`, the methods of the
  stack, `destroy()`, a removed drop zone ignored by the guard,
  [lifecycle contract](lifecycle-contract.md). Checked locally on 2026-12-18: `npm run
  check`, `npm run test:browser:all`.
- GH-5 (theme), on the branch `feat/5-theme`, started from `feat/4-forms-lifecycle` while
  the pull requests of GH-1 to GH-4 wait: Bootstrap 5.3 variant, sizes (`fieldSize` and the
  Bootstrap size classes), forced colors, touch targets, narrow fields, contrast of the
  progress, [style contract](style-contract.md) with every token; new devDependencies
  `@axe-core/playwright` and `bootstrap` 5.3, as in Super Select. Checked locally on
  2026-12-18: `npm run check`, `npm run test:browser:all` (axe in both variants, light and
  dark; coexistence with Bootstrap 4.6 from `.cache/originals/` and 5.3).
- GH-6 (previews and zoom), on the branch `feat/6-previews-zoom` from `main` (GH-1 to GH-5
  merged on 2026-12-18): frames of every type with object URLs and `FileReader`, limits,
  icons, templates through the sanitizer, actions, removal, sorting by drag and keyboard,
  zoom in a native `<dialog>`, statuses linked to the uploads, new zoom events and the
  label `msgMoved`. Checked locally on 2026-12-18: `npm run check`, `npm run
  test:browser:all` (axe on the previews and the zoom).
- GH-7 (initial preview and delete), on the branch `feat/7-initial-preview` from `main` (GH-6
  merged on 2026-12-18): files on the server as markup and as data, download, delete with
  its events and the request options of GH-3 (`deleteMethod`), `overwriteInitial`,
  `validateInitialCount`, `maxTotalFileCount` with the label `msgTotalFilesTooMany`, preview
  from the upload answer; simulated routes for delete and for an answer with a preview;
  `isSafeUrl` exported by the sanitizer. Checked locally on 2026-12-18: `npm run check`,
  `npm run test:browser:all`.
- GH-8 (images), on the branch `feat/8-images` from `main` (GH-7 merged on 2026-12-18):
  resize with `createImageBitmap` and a canvas, EXIF orientation read without piexif and
  applied by the browser, `getExif`, the image events; test images in
  `tests/fixtures/images/` with the script that generates them; a resize field on the
  comparison page, with piexif on the 4.4.7 side. Checked locally on 2026-12-18: `npm run
  check`, `npm run test:browser:all`, and the comparison with 4.4.7 in the three engines.
- GH-9 (jQuery adapter and migration guides), on the branch `feat/9-jquery-migration` from
  `main` (GH-8 merged on 2026-12-18): entry `./jquery` and bundle `file-uplift.jquery.js`,
  types, `jquery` 4 and `jquery3` (3.7.1) as devDependencies, `jquery` as an optional peer
  dependency; the two guides, with the examples of the Manager checked in its code. It also
  fixes `previewFileIcon`, described in GH-6 but without effect. Checked locally on
  2026-12-18: lint, unit tests, build, `npm run test:browser:all`.
- GH-10 (distribution), on the branch `feat/10-distribution` from `main` (GH-9 merged on
  2026-12-18): declarations with the payload of every event, checks of types, package,
  integrations and site, the README with the usage of every feature, the distribution
  contract, the VitePress site and the Pages workflow. Checked locally on 2026-12-18: `npm run
  check`, the component tests, the integrations and the site on the three engines.
- **Repository settings, 2026-12-18.** The repository is public. At the request of the maintainer:
  - GitHub Pages with "GitHub Actions" as the source and the domain
    `file-uplift.shellrent.dev`, with HTTPS enforced; the first deploy comes with the merge of
    GH-10;
  - private vulnerability reporting, which `SECURITY.md` points to;
  - the rulesets of Super Select. `main`: pull request, the seven checks of the CI and
    the CodeQL results, no deletion nor force push. `v*` tags: only the administrators create,
    move or delete them;
  - CodeQL (default setup, weekly and on every pull request), secret scanning with push
    protection, Dependabot alerts and security updates. The first analysis has one alert,
    `js/insecure-randomness` on the unique ids of the elements (`getUID()`), a false positive
    as in Super Select;
  - the `npm` environment of the release (GH-11), as in Super Select: approval of one of the two
    reviewers, only from `v*` tags.
- GH-11 (first release candidate): `0.1.0-rc.0` published on npm on 2026-12-18 by the maintainer,
  by hand from the archive of the workflow of the tag (same checksum), with the `next`
  dist-tag and, as the first version, `latest`. Checked after the publication: installation
  from the registry, imports in ESM and CommonJS, and an upload with the CDN files in the three
  engines. The trusted publisher (`release.yml`, environment `npm`) is configured; the next
  version is the first one released through the workflow. npm also shows `0.0.0-stage`, its own
  placeholder. The adoption in the Manager is now in GH-33 (see below), and GH-11 is closed.
- GH-12 (resumable and parallel uploads), on the branch `feat/12-resumable-uploads` from `main`:
  chunks, pause and resume, statistics, parallel requests, `maxMultipleFileSize`, the simulated
  routes that keep the chunks, a field on the comparison page with 5.5.4 and a demo on the
  site. With it every row of the requirements is Done, not supported or not needed. The same
  pull request has the version `0.1.0-rc.1`, the first one for the release workflow: after the
  merge, the tag on request of the maintainer (2026-12-18).
- `0.1.0-rc.1` published on 2026-12-18 by the release workflow: the first one with trusted
  publishing, approved on npmjs.com, with verified provenance and the `next` dist-tag.
- `0.1.0-rc.2` published on 2026-12-22 by the release workflow, with verified provenance; `latest`
  and `next` both point to it. An image that the browser never ends to decode or encode is
  refused after 30 seconds (`IMAGE_TIMEOUT` in `js/src/image/bitmap.js`). It happened once in
  Firefox, in the CI, and could not be reproduced: the cause in the browser is **not known**. If
  the site test fails there again, its message has the step at which the resize stopped.
- `overrides` in `package.json` gives VitePress 1.6.4 the version 6.4.6 of Vite, accepted by its
  Vue plugin: the 5.x it asks for has known vulnerabilities in its development server and no
  fix. Remove it when a stable VitePress uses a fixed Vite. It concerns only the site: the
  project itself uses Vite 8, and the package has no dependencies.
- The adoption in the Manager moved from GH-11 to
  [GH-33](https://github.com/shellrent/file-uplift/issues/33) on 2026-12-22, by decision of the
  maintainer: `1.0.0` does not wait for it. It starts from `0.1.0-rc.2` or later.
- `1.0.0`, prepared on 2026-12-22 on the branch `chore/release-1.0.0`, with the component of
  `0.1.0-rc.2` and the updates of GitHub pull requests 28 to 32:
  - Rollup 5 adds the import attributes to the module ids (`package.json?attributes=…`):
    `build/rollup.config.mjs` removes them in the `package-version` plugin and in the source maps;
  - Sass 2 is outside the range of the optional peer dependency of Vite 8 and Next.js 16, which ask
    for Sass 1: `npm ls` reports it as invalid, but `npm ci`, the development page and the examples
    work;
  - the archive compared with the published `0.1.0-rc.2`: same files, JavaScript, minified CSS,
    Sass sources and declarations identical; the other CSS files differ only in the spaces around
    `/`, and the source maps of the JavaScript have the new `scopes` and `ranges` fields;
  - in the examples `import.meta.hot` goes in a constant first: CodeQL does not parse a statement
    that starts with `import.meta`.

  After the merge, the tag on request of the maintainer; as a stable version it goes to `latest`,
  while `next` stays on `0.1.0-rc.2` until the next prerelease.
- The maintainer created on 2026-12-17 the DNS record of `file-uplift.shellrent.dev`, a CNAME
  to `shellrent.github.io`, for the documentation site of GH-10. Logo and cover are in
  `docs/assets/` (the cover is the version with "File uploads, elevated.").
- The whole plan is in the issues GH-1 to GH-12, all closed, and GH-33, assigned to the maintainer.

## Work plan

Tasks grouped into phases, marked in the title of the issues (`[M1]`, `[M2]`…). Every task
updates the requirements document, the tests and, when the behavior is stable, the related
contract in `docs/`. The issues are written in groups, on request of the maintainer; every task has its issue, GH-1 to GH-12.

| Phase | Tasks |
| --- | --- |
| M1 Foundations and the field | 1–5 |
| M2 Previews | 6–8 |
| M3 jQuery and distribution | 9–10 |
| M4 Release candidate and Manager | 11, GH-33 |
| M5 Later | 12 |

1. [GH-1](https://github.com/shellrent/file-uplift/issues/1) **Foundations:** base code from Super Select, class `FileUplift`, configuration from JS
   and attributes, `init(root)`, labels in English and Italian, comparison page with the
   originals.
2. [GH-2](https://github.com/shellrent/file-uplift/issues/2) **Field and validation:** caption, browse, clear, drop zone (click and keyboard),
   multiple selection, validation of types, extensions, sizes, counts and image
   dimensions, error box, selection events.
3. [GH-3](https://github.com/shellrent/file-uplift/issues/3) **Upload engine:** `XMLHttpRequest` with progress per file and in total, asynchronous
   and batch modes, extra data, headers, response adapters (`{}`, `{ error }`, HTTP errors
   with a message), cancel, retry, lock during the upload, upload at selection, events.
4. [GH-4](https://github.com/shellrent/file-uplift/issues/4) **Form and lifecycle:** upload at form submit through `DataTransfer`, reset, `required`,
   `disabled`, `label for`, methods (`clear`, `reset`, `refresh`, `enable`, `disable`, file
   stack), `dispose` without leftovers, content loaded later.
5. [GH-5](https://github.com/shellrent/file-uplift/issues/5) **Theme:** Sass variables and tokens of every part, Bootstrap variant (look of
   Bootstrap 5, checked also in a Bootstrap 4 page), light and dark, RTL, sizes, forced
   colors, axe.
6. [GH-6](https://github.com/shellrent/file-uplift/issues/6) **Previews and zoom:** thumbnails of images, text, PDF, audio, video and other files,
   icons by extension, action buttons of each file, zoom in a `<dialog>`, limits on size
   and types, sorting.
7. [GH-7](https://github.com/shellrent/file-uplift/issues/7) **Initial preview and delete:** files already on the server, download, delete with
   `deleteUrl`, `overwriteInitial`, preview updated by the upload response.
8. [GH-8](https://github.com/shellrent/file-uplift/issues/8) **Images:** resize before the upload and EXIF orientation.
9. [GH-9](https://github.com/shellrent/file-uplift/issues/9) **jQuery adapter and migration guide:** `fileUplift` plugin, event bridge, tests with
   jQuery 3.7 and 4, `docs/migration.md` (public) and `docs/manager-migration.md` (internal).
10. [GH-10](https://github.com/shellrent/file-uplift/issues/10) **Distribution:** types, installed package, integration examples (ESM, UMD concatenated
    in a vendor file, jQuery, Alpine, Next.js), documentation site, changelog.
11. [GH-11](https://github.com/shellrent/file-uplift/issues/11) **First release candidate**. The adoption in the
    Manager (manager-shellrent#6020) is in [GH-33](https://github.com/shellrent/file-uplift/issues/33).
12. [GH-12](https://github.com/shellrent/file-uplift/issues/12) **Later:** resumable uploads with pause and resume, parallel uploads (`maxAjaxThreads`),
    upload statistics (5.x).

## Use in the Manager

What the Manager does today, to cover without changing the server routes:

- **`FileField`** (`application/library/ViewEngine/ViewComponents/FormFields/FileField.php`,
  about 50 forms: tickets, contracts, PEC, server configuration, mailing lists…) renders
  `<input type="file" name="<name>[]" data-filefield='<JSON>'>`, with `multiple` when
  `setMultiUpload()` is used. The JSON has `uploadUrl`, `maxFileCount` (`setMaxFiles()`),
  `maxFileSize` in KB (`setMaxFileSize()`, default 9000), `allowedFileExtensions`
  (`setFileExtensions()`), `dropZoneEnabled` (`setDropArea()`, default true),
  `uploadExtraData` (`setExtraData()`), `browseClass` (`btn btn-default` or
  `btn btn-primary`), `showUploadedThumbs: false`, `allowedPreviewTypes: false`.
- **The activator in `PluginHandler`** adds: error class `alert alert-danger dark`, file icon,
  `showRemove`, `showUpload`, `showPreview` and `showZoom` false, folder icon on the browse
  button, the texts of the Manager, and two event handlers: `filebatchselected` starts
  the upload at once, `fileuploaderror` clears the field and shows the message of the
  server (`responseJSON.message`) as a toast.
- **The server** (`GenericSaveForm::importFile()`, called by an `ajax*` action) receives
  one file per request, as multipart POST under the field name, with the extra data and
  the `X-Requested-With: XMLHttpRequest` header (without it the router does not reach the
  `ajax*` actions). It stores the file in a temporary folder and appends its data to a
  session file; the form reads it at submit. Errors come back as JSON with `message`.
- **The Manager goes online with Bootstrap 5**, all at once with the new theme
  (manager-shellrent#6003): the Bootstrap variant should look right with Bootstrap 5.
- The API v3 of the Manager uses a separate upload flow (`ApiUpload`): it does not involve
  this component.

## How to maintain this documentation

- Move a proposal among the decisions only after the maintainer's confirmation, with the date.
- Update "Current state" when what is verified changes, without recording as done work
  that was not checked.
- When a behavior is stable, describe it in a contract in `docs/` and leave only a link here.
