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
| Repository | [github.com/shellrent/file-uplift](https://github.com/shellrent/file-uplift), private for now; locally in `~/projects/github/file-uplift/` |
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

## Source map

| Path | Content |
| --- | --- |
| `js/index.esm.js` | ESM/CommonJS entry point, named exports only (today `VERSION`) |
| `js/index.umd.js` | UMD entry point, `window.fileUplift` object |
| `js/src/version.js` | Version from `package.json` |
| `types/` | Hand-written TypeScript declarations, copied to `dist/types/` by the build |
| `scss/file-uplift.scss`, `.rtl.scss` | Entry points of the theme |
| `scss/_variables.scss`, `scss/_base.scss` | Sass defaults and token fallbacks; normalization of the namespaced elements and theme attribute |
| `scss/themes/bootstrap/` | Variant with a Bootstrap palette |
| `build/` | JS (Rollup), CSS (Sass, PostCSS), types, banner, release, download of the originals |
| `examples/` | Development page served by Vite, with the simulated upload routes (`mock-upload.mjs`) |
| `tests/unit/`, `tests/browser/` | Vitest and Playwright tests |
| `.github/` | CI, release with trusted publishing, Dependabot |

## Current state

- Repository initialized: tooling, build, base theme, development page with simulated
  upload routes, CI and documentation.
- Checked locally on 2026-12-17: `npm run lint`, `npm test`, `npm run build` and the
  Playwright tests on the three engines pass.
- The component does not exist yet; no version published. The GitHub CI is green on `main`.
- The whole plan is in the issues GH-1 to GH-12, assigned to the maintainer.
- The npm package does not exist yet: trusted publishing can only be configured on an
  existing package, so the first version is published by hand with `build/release.mjs
  --direct`, as Super Select did.

## Work plan

Tasks grouped into phases, marked in the title of the issues (`[M1]`, `[M2]`…). Every task
updates the requirements document, the tests and, when the behavior is stable, the related
contract in `docs/`. The issues are written in groups, on request of the maintainer; every task has its issue, GH-1 to GH-12.

| Phase | Tasks |
| --- | --- |
| M1 Foundations and the field | 1–5 |
| M2 Previews | 6–8 |
| M3 jQuery and distribution | 9–10 |
| M4 Release candidate and Manager | 11 |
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
11. [GH-11](https://github.com/shellrent/file-uplift/issues/11) **First release candidate and adoption in the Manager** (manager-shellrent#6020).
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
