# Distribution and integration contract

This document defines the supported entry points of the package, how it behaves on the
server and in the browser, how it integrates with applications and frameworks, and how it
is published. The [component](component-contract.md), [interaction](interaction-contract.md),
[lifecycle](lifecycle-contract.md) and [theme](style-contract.md) contracts keep applying
inside the integrations.

## Exports and package content

The package is `@shellrent/file-uplift`, public on the npm registry. It has no
dependencies. jQuery (3.7.1 or later, or 4) is an optional peer dependency, used only by the
adapter. Alpine, React, Next.js and TypeScript are development dependencies, used to verify
the examples and the declarations.

| Supported import or path | Content |
| --- | --- |
| `@shellrent/file-uplift` | Named exports `FileUplift`, `init`, `VERSION`; Sass entry point through the `sass` condition |
| `@shellrent/file-uplift/jquery` | Optional adapter: automatic registration on `window.jQuery`, `registerJQuery($)` for a jQuery that is not global; no runtime import of jQuery |
| `@shellrent/file-uplift/css` | Default theme, LTR |
| `@shellrent/file-uplift/css/rtl` | Default theme, RTL |
| `@shellrent/file-uplift/css/bootstrap` | Standalone Bootstrap variant, LTR |
| `@shellrent/file-uplift/css/bootstrap/rtl` | Standalone Bootstrap variant, RTL |
| `@shellrent/file-uplift/dist/css/*.css` | Full CSS paths, including variants and minified files |
| `@shellrent/file-uplift/dist/js/*.js` | UMD builds for script tags |
| `@shellrent/file-uplift/scss/*` | Configurable Sass entry points and partials |
| `@shellrent/file-uplift/package.json` | Metadata |

- **Formats.** The conditional exports select ESM (`.mjs`) or CommonJS (`.cjs`) and the
  matching `.d.mts` or `.d.cts` declarations. `main` points to CommonJS; `module`, `types`,
  `style` and `sass` stay for the tools that read them. There is no default ESM export, and
  the sources in `js/src/` are not entry points.
- **CSS and Sass.** The CSS exports have a declaration for side-effect imports, also with
  `noUncheckedSideEffectImports`. The `sass` condition supports
  `@use "pkg:@shellrent/file-uplift"` with the Sass `NodePackageImporter`.
- **Shared chunks.** The ESM and CommonJS builds share chunks between the core and the
  adapter: ship the whole package, or let the bundler follow the imports.
- **One format per page.** Do not mix ESM, CommonJS and UMD in the same page, nor the two UMD
  files: each has its own registry of the instances.
- **Side effects.** The entry point starts the initialization of the markup, and the CSS
  imports must be kept: the package does not declare `sideEffects: false`.

The archive contains `dist/` (JavaScript, CSS, declarations, source maps with embedded
sources), the Sass sources, the public documents of `docs/`, `README.md`, `CHANGELOG.md` and
`LICENSE`. It does not contain tests, build scripts, examples, JavaScript sources or internal
documents. Links from the contracts to tests and examples refer to the repository. The
runtime version and the banner come from `package.json`.

| UMD file | Global | Content |
| --- | --- | --- |
| `file-uplift.js`, `.min.js` | `window.fileUplift` | Core |
| `file-uplift.jquery.js`, `.min.js` | `window.fileUpliftJQuery` | Core and the jQuery adapter, with `registerJQuery`; loaded in place of `file-uplift.js` |

The UMD files can be concatenated with other scripts in a single vendor file. They work also
when older scripts left global `module` or `define` variables (without `define.amd`).

## Server and browser imports

Importing the core and the adapter works without `window` and `document`, in ESM and in
CommonJS: the import creates no element and registers no listener. Creating an instance or
calling `init()` requires a browser and throws an explicit error without a DOM, so server
rendering must create the instances on the client.

In the browser the entry point initializes the elements with `data-file-uplift` at
`DOMContentLoaded`, or at once if the document is already parsed, unless
`data-file-uplift-no-auto-init` is on `<html>` or `<body>`. Content added later is initialized
with `init(root)` (see the [component contract](component-contract.md#initialization)).
Applications that create the instances from JavaScript do not put `data-file-uplift` on those
elements, or use the opt-out.

## TypeScript

The declarations describe the options, the texts, the methods and the events.
`FileUpliftPayloadMap` has the payload of each event. It also types the native listeners, through
`HTMLElementEventMap`, and the jQuery handlers:

```ts
input.addEventListener(FileUplift.eventName('fileuploaded'), event => {
  event.file      // File
  event.response  // the JSON of the server
})
```

For the adapter install `@types/jquery` in the application.

## Integration examples

The [examples](../examples/integrations/) show a form with a field that uploads at the choice
and one that goes with the form:

- [JavaScript without a bundler](../examples/integrations/vanilla.html): the UMD build and the
  initialization from HTML.
- [Vendor script](../examples/integrations/vendor.html): jQuery, Bootstrap and the jQuery UMD
  build concatenated in one `vendor.js`, in a page where older scripts left global `module`
  and `define` variables.
- [Vite](../examples/integrations/vite/index.html): imports from the package name and CSS,
  `dispose()` in the HMR cleanup.
- [jQuery](../examples/integrations/jquery.html): `registerJQuery($)` with a module jQuery,
  chaining and events with the payload.
- [Alpine](../examples/integrations/alpine.html): instances kept out of the reactive proxy,
  fields in an `x-ignore` block and `dispose()` in `destroy`.
- [Next.js App Router](../examples/integrations/next/app/order.jsx): a `'use client'`
  component that creates the instances in `useEffect` and disposes them, with their
  listeners, in the cleanup; the CSS is imported by the layout.

In frameworks, create the instance after the element is in the document and call `dispose()`
when the framework removes it. `dispose()` puts the input back where it was, so the framework
finds its DOM unchanged. Do not pass instances through reactive proxies.

## Checks and CI

`npm run check` runs lint, unit tests, build, types, the installed package, the integration
examples in Chromium and the component tests in Chromium. `npm run test:browser:all`,
`npm run test:integrations` and `npm run test:site` use the three engines. `test:package` and
`test:integrations` use the current build.

| Check | What it proves |
| --- | --- |
| [public-api.test.js](../tests/unit/public-api.test.js) | Server imports, version, same exports in ESM and UMD, no jQuery in the core sources |
| [types-contract.test.js](../tests/unit/types-contract.test.js) | The declarations list every option, label, public method and event, and nothing else |
| [tests/types](../tests/types/core.mts) | ESM and CommonJS, NodeNext and Bundler resolution, options, event payloads, jQuery plugin and handlers, and the expected type errors |
| [tests/package](../tests/package/check.mjs) | A real archive installed in a temporary project: metadata, content, export targets, Sass entries with configuration, imports without a DOM, declarations, no jQuery in the core |
| [tests/integrations](../tests/integrations/browser.spec.js) | Production builds of every example from the installed archive: upload, reset, submit, and unmount and mount again in Alpine and Next.js |
| [readme.spec.js](../tests/browser/readme.spec.js) | The usage examples of the README run without errors |
| [tests/site](../tests/site/site.spec.js) | The documentation site: pages, links, demos, dark mode and cleanup |
| [jquery.spec.js](../tests/browser/jquery.spec.js) | The adapter with jQuery 3.7 and 4 |

The [CI workflow](../.github/workflows/ci.yml) runs on pull requests and on `main` with Node 24
and `npm ci`; the jobs are in the shared [checks workflow](../.github/workflows/checks.yml):

- **Lint, unit tests and build:** lint, unit tests with coverage, build, types, installed
  package and the npm archive; `dist/` and the archive are the `build` artifact.
- **Components:** the component tests in Chromium, Firefox and WebKit.
- **Integrations:** the examples built from the installed archive and the documentation
  site, in the three engines.

## Documentation site

The site at [file-uplift.shellrent.dev](https://file-uplift.shellrent.dev/) is built with
VitePress from the repository (`.vitepress/config.mjs`):

- the README is the home page, with the cover instead of the logo;
- the public documents are its pages: the contracts, the migration guide and the changelog;
- relative links to files that are not pages (tests, examples, workflows) are rewritten to
  GitHub, so the same Markdown works in both places. Any other dead link fails the build;
- the [demos](https://file-uplift.shellrent.dev/demos) (`site/demos.md`) run from the sources.
  The uploads are answered in the browser by the same function as the development server
  (`answer()` of `examples/mock-upload.mjs`): no file leaves the browser.

The [Pages workflow](../.github/workflows/pages.yml) builds and deploys the site at every push
to `main`, once GitHub Pages is enabled in the settings of the repository.

## Publication

Releases start only from `vX.Y.Z[-pre]` tags. The [release workflow](../.github/workflows/release.yml)
runs the same checks and then `build/release.mjs` in the `npm` environment, with trusted
publishing (OIDC) and no token:

- the tag must match the version of `package.json`, and the version must not exist yet;
- prereleases go to the `next` dist-tag, stable versions to `latest`;
- the verified archive of the `build` job is staged with `npm stage publish`, and it goes
  live only when an owner of the npm organization approves it with 2FA; npm adds the
  provenance.

**A release:**

1. In a pull request, change the version without creating the tag, for example
   `npm version prerelease --preid rc --no-git-tag-version` (from `0.1.0-rc.2` to `0.1.0-rc.3`),
   and move the `Unreleased` entries of the [changelog](../CHANGELOG.md) under the version.
2. After the merge, create the `v<version>` tag from `main` and push it.
3. The workflow repeats the checks and stages the archive.
4. An owner of the npm organization approves the version in the *Staged Packages* tab of the
   package on npmjs.com (or with `npm stage approve <id>`), with 2FA.

**The first publication.** A trusted publisher can only be configured on a package that
exists, so an owner publishes the first version by hand, with 2FA, from the archive verified by
the workflow of the tag:

```sh
# gh extracts the artifact only into an empty folder.
rm -rf .cache/packages /tmp/file-uplift-build && mkdir -p .cache/packages
gh run download <run-id> -n build -D /tmp/file-uplift-build
cp /tmp/file-uplift-build/.cache/packages/*.tgz .cache/packages/
npm login
RELEASE_TAG=v<version> node build/release.mjs --direct --dry-run
RELEASE_TAG=v<version> node build/release.mjs --direct
npm logout
```

The `Stage on npm` job of that first run fails with `E401`, because there is no trusted publisher
yet. Then, in the *Settings* of the package on npmjs.com: GitHub Actions trusted publisher
(`shellrent`, `file-uplift`, workflow `release.yml`, environment `npm`) and *Require two-factor
authentication and disallow tokens*.
