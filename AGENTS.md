# Instructions for AI agents

These instructions apply to the whole repository. Before making changes, read
[the project context](docs/ai-project-context.md) (with the porting guide), the
[README](README.md) and, for any feature, the [requirements document](docs/feature-parity.md).

## Goal and identity

- Build a JavaScript file upload component **without jQuery** that covers what
  [bootstrap-fileinput](https://plugins.krajee.com/file-input) by Kartik Visweswaran does
  today in the Shellrent Manager (version 4.4.7), and what the Manager could use: the
  whole option set of 4.4.7, plus the features of 5.x listed in the requirements.
- npm name: `@shellrent/file-uplift`, public on npm. Project name: File Uplift.
- Author: Tobia Zanarella. Project license: MIT.
- Repository [github.com/shellrent/file-uplift](https://github.com/shellrent/file-uplift)
  (`git@github.com:shellrent/file-uplift.git`), public since 2026-12-18, default branch `main`.
- [Super Select](https://github.com/shellrent/super-select) (locally
  `~/projects/github/super-select`) is the model for structure, base code, build, theme,
  tests, CI, release and documentation. When a convention is unclear, follow Super
  Select's and record the choice in the project context.
- No npm token in the repository or in the secrets: the [release workflow](.github/workflows/release.yml)
  starts only from `vX.Y.Z[-pre]` tags, uses trusted publishing (OIDC) and runs
  `build/release.mjs`, as in Super Select. Do not create release tags, publish or approve
  versions without an explicit request from the maintainer.

## Planned work and decisions

- Work is planned in the [GitHub issues](https://github.com/shellrent/file-uplift/issues)
  and, until they are written, in the [plan in the project context](docs/ai-project-context.md#work-plan).
  Before making changes, read the issue, including its comments, and respect its
  acceptance criteria and dependencies.
- Decisions are in the project context. **Proposals to confirm** are not decisions: ask
  the maintainer for confirmation before building on them.
- GitHub issues are cited as `GH-n` in commits, sources and documents; `#n` is used only
  in the text of issues and pull requests on GitHub.
- One branch per issue (`<type>/<number>-<description>`, for example
  `feat/2-upload-engine`) and a pull request to `main`. Close an issue only after
  verifying all its acceptance criteria, with a comment that reports commits and checks.
- Pull requests: "closes #n" in the title and in the description; no labels; the
  maintainer as assignee and reviewer. The description reports what changes, the checks
  run and the **choices to confirm**, which enter the project context after confirmation.

## Way of working

- Check the branch and `git status` before making changes and respect the work already
  there. Proceed in small tasks and commits.
- Limit changes to the requested task. Record problems that belong to later tasks
  without widening the change.
- Code, identifiers, documentation, commit messages, issues and pull requests in English;
  conversations with the maintainer in Italian.
- Public documents (README, contracts, migration guide, changelog, the site) do
  not mention the Shellrent Manager: its references and examples stay in the internal
  documents (project context, requirements, a future `docs/manager-migration.md`) and in
  the issues.
- Use `package.json` and `package-lock.json` as the reference for dependencies and
  commands; update the lockfile when dependencies change. Add a runtime dependency only
  when it is really needed, preferring native browser APIs.
- Do not edit by hand or version `dist/`, `node_modules/`, `.cache/`, reports or caches.
- Keep README, project context and requirements up to date when commands, architecture,
  decisions or status change. In the [requirements document](docs/feature-parity.md) mark
  a feature as **Done** only when it is implemented **and** covered by a test.
- When a part of the behavior is stable, describe it in a contract in `docs/`
  (components, lifecycle, interaction, theme, distribution), as in Super Select.

## Original plugin

Agents can and should study the original plugin to replicate its behavior faithfully:

- `npm run originals` downloads into `.cache/originals/<name>@<version>/` bootstrap-fileinput
  4.4.7 (the version in the Manager) and 5.5.4 (the latest), with jQuery 3.7.1 and
  Bootstrap 4.6.2 and 5.3.9 for the comparison page (`build/originals.mjs`). The folder is
  ignored by git. It contains unminified sources (`js/fileinput.js`), the English and
  Italian texts (`js/locales/`), CSS/LESS, themes and examples.
- The originals are **only a reference**: they are not imported, included in the build,
  published or committed. They can be opened in a local page to compare behavior and
  look with File Uplift, with jQuery and Bootstrap loaded only in that page.
- Code is written from scratch following the standards of this repository and of Super
  Select. Replicating means obtaining the same behavior, not copying the code.
  bootstrap-fileinput is under the **BSD-3-Clause** license: if a non-trivial fragment is
  taken from it, keep its copyright notice and license text in the file and point it out
  in the pull request.
- Intended differences from the original are recorded in the requirements document.

## Technical guidelines

- **No jQuery dependency**, and no framework dependencies. As in Super Select, the core
  contains nothing jQuery; an optional adapter `js/jquery.js` (entry `./jquery`) registers
  the `fileUplift` plugin when `window.jQuery` exists, and bridges the events.
- **Base code** (`BaseComponent`, `EventHandler`, `Data`, `Manipulator`, `SelectorEngine`,
  `Config`, `ResourceScope`, sanitizer, labels, data API) taken from Super Select and
  adapted to the `file-uplift` namespace, in `js/src/dom/` and `js/src/util/`, separate
  from the component logic: it is the same base code that Tick Tock Picker and Super
  Select may share in a common package.
- **Identity:** class `FileUplift`, `NAME = 'file-uplift'`. Events keep the names of
  bootstrap-fileinput and are dispatched as `<name>.file-uplift` (`fileuploaded.file-uplift`)
  on the element, bubbling, with the payload as properties of the event; the "before"
  events (`filepreupload`, `filebatchpreupload`, `filepreremove`, `filepredelete`, …) are
  cancelable with `preventDefault()`. Modernize a name or a meaning only where needed, and
  record it in the requirements.
  `data-file-uplift` activates the component, `data-file-uplift-*` and
  `data-file-uplift-config` (JSON) configure it. `init(root)` for content loaded later,
  automatic initialization at `DOMContentLoaded`.
- **The native `<input type="file">` stays in the DOM.** With asynchronous upload it is the
  browse control and is emptied after each upload; without it (upload at form submit) it
  holds the selected files through `DataTransfer`, so that `FormData`, submit and reset
  work without extra code.
- **Uploads** with `XMLHttpRequest` (it reports upload progress, `fetch` does not), one
  request per file or one per batch, with `abort()` on cancel and on `dispose()`.
  Adapters for URL, field name, extra data, headers and response: the success and error
  conventions of bootstrap-fileinput (`{}`, `{ error }`, `{ initialPreview, … }`) and an
  application error such as `{ message }` with an HTTP error status. Configurable extra
  headers (the Manager requires `X-Requested-With: XMLHttpRequest`).
- **Security:** file names, server messages and captions are inserted as text. HTML that
  comes from options or from the server (templates, initial preview, custom buttons)
  passes through the sanitizer. Object URLs of previews are revoked when no longer shown.
- **Previews** without plugins: `URL.createObjectURL`, `<img>`, `<video>`, `<audio>`,
  `<object>` or `<iframe>` for PDF, text read with `FileReader` and inserted as text; zoom
  with a native `<dialog>`, not the Bootstrap modal. Image orientation and resizing with
  `createImageBitmap` and `<canvas>`, without piexif.
- **Keyboard and accessibility:** the drop zone is reachable by keyboard and opens the file
  dialog, every action button has an accessible name, the file list is a list, progress
  uses `progress` semantics, results and errors are announced in an `aria-live` region,
  `prefers-reduced-motion` is respected.
- **Bootstrap 4, 5 and later:** the component does not depend on Bootstrap's JS or CSS. It
  uses its own `file-uplift-*` classes; the Bootstrap variant of the theme reproduces the
  look. Options that take CSS classes (`browseClass`, `removeClass`, …) add classes of the
  host application, such as Bootstrap's `btn btn-primary`, without the component needing them.

## Styles

- Standalone theme as in Super Select: no global reset, no framework utilities or
  variables, no dependency on Bootstrap's CSS. Normalize only the generated elements.
- All generated classes use the `file-uplift-` prefix, states included; all custom
  properties use `--file-uplift-`. No generic classes such as `btn`, `form-control`,
  `progress`, `show`, `active`, or the `kv-*` and `file-*` classes of the original.
- Every configurable value is a Sass variable with `!default` in `scss/_variables.scss`
  and, where it needs to change at runtime, a custom property with a fallback. Add the
  variables of a component together with the CSS that uses them. The default, Bootstrap
  and RTL variants must compile on their own.
- Light and dark theme with `light-dark()` and the `data-file-uplift-theme` attribute
  (`light`, `dark`, `auto`). Icons are inline SVG, never an icon font.

## Checks

- Recommended environment: Node.js 24 LTS (`.nvmrc`); reproducible install with `npm ci`.
- `npm run lint`: ESLint and Stylelint.
- `npm test`: Vitest unit tests in `tests/unit/`. `npm run test:coverage` adds coverage of
  `js/src`. Thresholds are introduced with the first component, just below the measured
  values, and raised when coverage grows: never lower them to make a change pass.
- `npm run build`: JS and CSS build with minified versions and source maps.
- `npm run test:browser` (Chromium) and `npm run test:browser:all` (Chromium, Firefox,
  WebKit): Playwright tests on the `examples/` page, port 4193, with the simulated upload
  routes of `examples/mock-upload.mjs`. Add routes there when a task needs a new server
  answer, with a unit test of `answer()`.
- `npm run test:types` (declarations, `tests/types/`), `npm run test:package` (the archive
  installed in a temporary project), `npm run test:integrations` (the examples of
  `examples/integrations/` built for production, port 4194) and `npm run test:site` (the
  VitePress site with its demos, port 4195). The last two run on the three engines.
- `npm run check`: lint, unit tests, build, types, package, integrations and component tests in
  Chromium.
- A new option, label, method or event also goes in `types/index.d.ts`
  (`tests/unit/types-contract.test.js`) and in `docs/migration.md`
  (`tests/unit/migration.test.js`). The examples of the README run in
  `tests/browser/readme.spec.js`.
- Every feature of the requirements document has at least one test: a unit test for pure
  logic (validation, size formatting, response adapters), Playwright for interaction,
  drag and drop, uploads, forms and events.
- Choose the checks according to the change; for documentation-only changes, verify
  links, commands and `git diff --check`.
- In the final report, state what changed, which checks were run and any limits or
  problems still open.
