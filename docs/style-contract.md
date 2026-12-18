# Style contract

This document describes the standalone theme of File Uplift, as verified by the tests. It
covers:

- entry points, namespace and variants;
- light and dark theme, and sizes;
- tokens and Sass variables;
- accessibility and coexistence with the CSS of the application.

The behavior is in the [interaction contract](interaction-contract.md), methods and
resources in the [lifecycle contract](lifecycle-contract.md). The previews (phase M2) add
their parts here with the same rules.

## Entry point

Load **only one** CSS variant, in addition to the JavaScript:

| CSS under `dist/css/` | Purpose |
| --- | --- |
| `file-uplift.css` | Default theme, with logical properties |
| `file-uplift.rtl.css` | Default theme with RTL direction on the component |
| `themes/bootstrap/file-uplift.css` | Variant with the look of Bootstrap 5.3, without requiring Bootstrap |
| `themes/bootstrap/file-uplift.rtl.css` | Bootstrap variant with RTL direction |

Each variant has a `.min.css` version and a source map. None requires Bootstrap, a global
reset, an icon font or remote fonts. The icons (browse, remove, upload, cancel, file, error,
close) are embedded SVGs used as masks, painted with the color of the text. The package
exports of the CSS come with the distribution task (GH-10).

The Sass entry point is `scss/file-uplift.scss` (the `sass` export of the package):

```scss
@use "pkg:@shellrent/file-uplift" with (
  $primary: #12654a,
  $drop-zone-min-height: 6rem
);
```

Without the `NodePackageImporter` of Sass, use the path
`node_modules/@shellrent/file-uplift/scss/file-uplift`. The Bootstrap variant is
`scss/themes/bootstrap/bootstrap.scss`, configured the same way.

## Principles

- **Standalone theme.**
  - No global rules (`body`, `button`, `input`, reset).
  - No utilities or variables of a framework.
  - Only the generated elements are normalized: `box-sizing`, font, margins.
- **Namespace.**
  - Every generated class uses the `file-uplift-` prefix, states included.
  - `@keyframes` names start with `file-uplift-`, and custom properties with
    `--file-uplift-`.
  - A test on the compiled CSS verifies that every selector contains `file-uplift` and uses
    no generic class (`btn`, `form-control`, `progress`, `show`, `disabled`, `active`, `kv-*`,
    `file-input`).
  - It also verifies that every `var()` without a fallback refers to a declared token, and
    that no token refers to itself.
- **A token not documented here is not a supported option.** A test verifies that every token
  of the compiled CSS appears in this document.
- **Every configurable value is a Sass variable with `!default`** in `scss/_variables.scss`.
  When it has to change at runtime, it is also a custom property.

## Variants

- **Default.** The palette of Super Select: primary `#5856d6`, light buttons, radius
  `.375rem`, dashed drop zone.
- **Bootstrap.** The look of a Bootstrap 5.3 field (decision of 2026-12-17):
  - caption as `.form-control`: border `#dee2e6`, radius `.375rem`, padding `.375rem .75rem`;
  - browse button as `.btn-primary` (`#0d6efd`, hover `#0b5ed7`);
  - clear, upload and cancel buttons as `.btn-secondary` (`#6c757d`, hover `#5c636a`);
  - focus ring `rgb(13 110 253 / 25%)` of `.25rem`;
  - error box as `.alert-danger`;
  - progress as `.progress`, `1rem` high, with the bar `#0d6efd`, `#198754` at the end and
    `#dc3545` on error;
  - dark colors of Bootstrap 5.3 (`#212529`, `#dee2e6`, `#495057`, `#343a40`).

  It fits a Bootstrap 4.6 page as well: the field keeps its look, and the classes of
  the application (`browseClass: 'btn btn-primary'`…) add those of Bootstrap 4.
- **RTL.** The CSS uses logical properties: the `.rtl` entries only set `direction: rtl` on
  the component. A page with `dir="rtl"` gets the same result with the default entries. The
  icons need no mirroring.

Intentional differences of the default theme: the bar of the progress darkens the success
and danger colors by 20% (`color-mix`). White on `#1b9e3e` and on `#e55353` stays below
WCAG AA.

## Light and dark theme

The theme is light by default. `data-file-uplift-theme="light" | "dark" | "auto"` on an
ancestor sets `--file-uplift-color-scheme`. The colors use `light-dark()`, so `auto`
follows `prefers-color-scheme`. An error box placed in an element of the application
(`elErrorContainer`) declares its tokens, and follows the theme of its own ancestors.

## Sizes

- **Choosing the size.** `fieldSize: 'sm' | 'lg'` adds `file-uplift-sm` or `file-uplift-lg`
  to the host. Without the option, the Bootstrap size classes apply, as in Super Select:
  `form-control-sm` or `form-control-lg` on the input, or an `input-group-sm` or
  `input-group-lg` parent.
- **What changes.** The size changes the font size, the padding and the radius of the row of
  caption and buttons. The drop zone, the progress and the error box stay the same.

| Class | Font size | Padding | Radius |
| --- | --- | --- | --- |
| `file-uplift-sm` | `$field-font-size-sm` (`.875em`) | `$input-padding-y-sm` `$input-padding-x-sm` | `$border-radius-sm` |
| `file-uplift-lg` | `$field-font-size-lg` (`1.25em`) | `$input-padding-y-lg` `$input-padding-x-lg` | `$border-radius-lg` |

## Tokens

### Semantic tokens

They are read with a fallback value and can be set on any ancestor: they apply to the whole
component.

| Token | Use |
| --- | --- |
| `--file-uplift-primary` | Primary color: browse button, progress, focus, highlighted drop zone |
| `--file-uplift-danger`, `--file-uplift-success` | Errors and the end of the progress |
| `--file-uplift-body-color`, `--file-uplift-body-bg` | Text and background of the field |
| `--file-uplift-secondary-color` | Placeholder, drop zone title, borders of the drop zone |
| `--file-uplift-border-color` | Borders of caption, buttons and preview |
| `--file-uplift-disabled-bg` | Background of a disabled field |
| `--file-uplift-progress-track-bg` | Background of the progress track |
| `--file-uplift-focus-ring-width`, `--file-uplift-focus-ring-color` | Focus ring |
| `--file-uplift-font-family`, `--file-uplift-font-size` | Text of the component |
| `--file-uplift-color-scheme` | Color scheme, set by `data-file-uplift-theme` |

### Component tokens

Declared on `.file-uplift` (and on an error box in an element of the application) with the
value of the Sass variable. To change them at runtime, set them on the host or on a part,
for example with a class of `mainClass` or `browseClass`. On an ancestor they have no
effect, because the component declares them again: there, use the semantic tokens.

| Token | Sass variable | Use |
| --- | --- | --- |
| `--file-uplift-gap` | `$field-gap` | Space between preview, progress, row and errors |
| `--file-uplift-field-font-size` | `$field-font-size` | Font size of the row (sizes) |
| `--file-uplift-touch-target-size` | `$touch-target-size` | Minimum side of the controls on touch screens |
| `--file-uplift-icon-size` | `$icon-size` | Size of the icons |
| `--file-uplift-input-padding-y`, `--file-uplift-input-padding-x` | `$input-padding-y`, `$input-padding-x` | Padding of the caption |
| `--file-uplift-input-color`, `--file-uplift-input-bg` | `$input-color`, `$input-bg` | Text and background of the caption |
| `--file-uplift-input-border-width`, `--file-uplift-input-border-color` | `$input-border-width`, `$input-border-color` | Border of caption, buttons, preview and progress |
| `--file-uplift-input-border-radius` | `$border-radius` | Radius of the ends of the row |
| `--file-uplift-input-placeholder-color` | `$input-placeholder-color` | Placeholder of the caption |
| `--file-uplift-input-disabled-bg` | `$input-disabled-bg` | Background of the disabled caption and drop zone |
| `--file-uplift-focus-box-shadow` | `$focus-ring-box-shadow` | Focus ring of buttons, browse and drop zone title |
| `--file-uplift-caption-invalid-border-color` | `$caption-invalid-border-color` | Border of the caption with errors |
| `--file-uplift-caption-error-color` | `$caption-error-color` | Error icon of the caption |
| `--file-uplift-button-gap` | `$button-gap` | Space between icon and label |
| `--file-uplift-button-padding-y`, `--file-uplift-button-padding-x` | `$button-padding-y`, `$button-padding-x` | Padding of the buttons |
| `--file-uplift-button-color`, `--file-uplift-button-bg`, `--file-uplift-button-border-color` | `$button-color`, `$button-bg`, `$button-border-color` | Clear, upload and cancel buttons |
| `--file-uplift-button-hover-bg` | `$button-hover-bg` | Their background on hover |
| `--file-uplift-button-disabled-opacity` | `$button-disabled-opacity` | Opacity of a disabled button |
| `--file-uplift-browse-color`, `--file-uplift-browse-bg`, `--file-uplift-browse-border-color` | `$browse-color`, `$browse-bg`, `$browse-border-color` | Browse button |
| `--file-uplift-browse-hover-bg` | `$browse-hover-bg` | Its background on hover |
| `--file-uplift-preview-padding`, `--file-uplift-preview-border-color`, `--file-uplift-preview-border-radius` | `$preview-padding`, `$preview-border-color`, `$preview-border-radius` | Preview area |
| `--file-uplift-drop-zone-min-height`, `--file-uplift-drop-zone-padding` | `$drop-zone-min-height`, `$drop-zone-padding` | Size of the drop zone |
| `--file-uplift-drop-zone-border-width`, `--file-uplift-drop-zone-border-color`, `--file-uplift-drop-zone-border-radius` | `$drop-zone-border-width`, `$drop-zone-border-color`, `$drop-zone-border-radius` | Dashed border of the drop zone |
| `--file-uplift-drop-zone-title-color`, `--file-uplift-drop-zone-title-font-size` | `$drop-zone-title-color`, `$drop-zone-title-font-size` | Title of the drop zone |
| `--file-uplift-drop-zone-click-title-font-size` | `$drop-zone-click-title-font-size` | Invitation to click |
| `--file-uplift-drop-zone-highlight-bg`, `--file-uplift-drop-zone-highlight-border-color` | `$drop-zone-highlight-bg`, `$drop-zone-highlight-border-color` | Drop zone while dragging |
| `--file-uplift-error-padding-y`, `--file-uplift-error-padding-x` | `$error-padding-y`, `$error-padding-x` | Padding of the error box |
| `--file-uplift-error-color`, `--file-uplift-error-bg`, `--file-uplift-error-border-color`, `--file-uplift-error-border-radius` | `$error-color`, `$error-bg`, `$error-border-color`, `$error-border-radius` | Error box |
| `--file-uplift-error-close-size` | `$error-close-size` | Size of its close icon |
| `--file-uplift-progress-height`, `--file-uplift-progress-font-size`, `--file-uplift-progress-border-radius` | `$progress-height`, `$progress-font-size`, `$progress-border-radius` | Progress |
| `--file-uplift-progress-bg` | `$progress-bg` | Track of the progress |
| `--file-uplift-progress-bar-color`, `--file-uplift-progress-bar-bg` | `$progress-bar-color`, `$progress-bar-bg` | Bar while uploading |
| `--file-uplift-progress-bar-complete-bg`, `--file-uplift-progress-bar-error-bg`, `--file-uplift-progress-bar-paused-bg` | `$progress-bar-complete-bg`, `$progress-bar-error-bg`, `$progress-bar-paused-bg` | Bar at the end, on error and while paused |
| `--file-uplift-stats-color`, `--file-uplift-stats-font-size` | `$stats-color`, `$stats-font-size` | Remaining time and speed (GH-12) |
| `--file-uplift-browse-icon`, `--file-uplift-remove-icon`, `--file-uplift-upload-icon`, `--file-uplift-cancel-icon`, `--file-uplift-pause-icon`, `--file-uplift-resume-icon`, `--file-uplift-file-icon`, `--file-uplift-error-icon`, `--file-uplift-close-icon` | `$browse-icon`, `$remove-icon`, `$upload-icon`, `$cancel-icon`, `$pause-icon`, `$resume-icon`, `$file-icon`, `$error-icon`, `$close-icon` | SVG of the icons (masks) |
| `--file-uplift-thumbnails-gap` | `$thumbnails-gap` | Space between the frames (GH-6) |
| `--file-uplift-frame-padding`, `--file-uplift-frame-bg`, `--file-uplift-frame-border-color`, `--file-uplift-frame-border-radius`, `--file-uplift-frame-box-shadow` | `$frame-padding`, `$frame-bg`, `$frame-border-color`, `$frame-border-radius`, `$frame-box-shadow` | Frame of a file |
| `--file-uplift-frame-success-border-color`, `--file-uplift-frame-error-border-color` | `$frame-success-border-color`, `$frame-error-border-color` | Border of an uploaded and of a failed file |
| `--file-uplift-frame-content-width`, `--file-uplift-frame-content-height`, `--file-uplift-frame-content-bg` | `$frame-content-width`, `$frame-content-height`, `$frame-content-bg` | Box of the content (213 × 160 px, as the original; the whole width below 400 px) |
| `--file-uplift-frame-caption-font-size`, `--file-uplift-frame-size-color`, `--file-uplift-frame-size-font-size` | `$frame-caption-font-size`, `$frame-size-color`, `$frame-size-font-size` | Name and size of the file |
| `--file-uplift-frame-icon-size`, `--file-uplift-frame-icon-color` | `$frame-icon-size`, `$frame-icon-color` | Icon of a file without a content preview |
| `--file-uplift-frame-button-padding` | `$frame-button-padding` | Padding of the actions of a frame and of the close button of the preview |
| `--file-uplift-frame-indicator-new-color`, `--file-uplift-frame-indicator-success-color`, `--file-uplift-frame-indicator-error-color`, `--file-uplift-frame-indicator-loading-color`, `--file-uplift-frame-indicator-paused-color` | `$frame-indicator-new-color`, `$frame-indicator-success-color`, `$frame-indicator-error-color`, `$frame-indicator-loading-color`, `$frame-indicator-paused-color` | Status indicator of a frame |
| `--file-uplift-frame-progress-height` | `$frame-progress-height` | Progress of a frame |
| `--file-uplift-frame-dragging-opacity` | `$frame-dragging-opacity` | Frame while it is dragged |
| `--file-uplift-default-preview-color`, `--file-uplift-preview-status-color` | `$default-preview-color`, `$preview-status-color` | `defaultPreviewContent` and the status of the reading |
| `--file-uplift-zoom-width`, `--file-uplift-zoom-height`, `--file-uplift-zoom-padding` | `$zoom-width`, `$zoom-height`, `$zoom-padding` | Size of the zoom; the height is `zoomModalHeight` |
| `--file-uplift-zoom-bg`, `--file-uplift-zoom-color`, `--file-uplift-zoom-border-color`, `--file-uplift-zoom-border-radius`, `--file-uplift-zoom-backdrop` | `$zoom-bg`, `$zoom-color`, `$zoom-border-color`, `$zoom-border-radius`, `$zoom-backdrop` | Zoom dialog and its backdrop |
| `--file-uplift-zoom-heading-font-size` | `$zoom-heading-font-size` | Heading of the zoom |
| `--file-uplift-zoom-icon`, `--file-uplift-drag-icon`, `--file-uplift-retry-icon`, `--file-uplift-new-icon`, `--file-uplift-success-icon`, `--file-uplift-loading-icon` | `$zoom-icon`, `$drag-icon`, `$retry-icon`, `$new-icon`, `$success-icon`, `$loading-icon` | SVG of the actions and indicators of the frames |
| `--file-uplift-prev-icon`, `--file-uplift-next-icon`, `--file-uplift-header-icon`, `--file-uplift-fullscreen-icon`, `--file-uplift-borderless-icon`, `--file-uplift-download-icon` | `$prev-icon`, `$next-icon`, `$header-icon`, `$fullscreen-icon`, `$borderless-icon`, `$download-icon` | SVG of the buttons of the zoom |

The sizes declare again `--file-uplift-field-font-size`, the padding tokens and
`--file-uplift-input-border-radius` on `.file-uplift-sm` and `.file-uplift-lg`.

### Tokens written by the component

Do not set them by hand:

- `--file-uplift-progress`: the width of the bar, written by the component;
- `--file-uplift-icon-image`: the SVG of each icon, chosen by its class.

## Classes

| Class | Element |
| --- | --- |
| `file-uplift` | Host |
| `file-uplift-new`, `file-uplift-ajax-new`, `file-uplift-has-error`, `file-uplift-disabled`, `file-uplift-locked` | States of the host |
| `file-uplift-sm`, `file-uplift-lg` | Sizes of the host |
| `file-uplift-native`, `file-uplift-native-hidden` | The input in the browse button; the input hidden without it |
| `file-uplift-main`, `file-uplift-no-browse` | Row of caption and buttons; row without the browse button |
| `file-uplift-caption`, `file-uplift-caption-icon`, `file-uplift-caption-name`, `file-uplift-caption-error`, `file-uplift-caption-placeholder` | Caption, its icon, its text, the error icon, the placeholder state |
| `file-uplift-buttons`, `file-uplift-button`, `file-uplift-button-label` | Buttons and their labels |
| `file-uplift-browse`, `file-uplift-remove`, `file-uplift-upload`, `file-uplift-cancel`, `file-uplift-pause` | The buttons; the last one pauses and resumes |
| `file-uplift-icon`, `file-uplift-icon-<name>`, `file-uplift-icon-custom` | Icons of the theme; an icon option given as markup |
| `file-uplift-preview` | Preview area |
| `file-uplift-drop-zone`, `file-uplift-drop-zone-clickable`, `file-uplift-highlighted` | Drop zone, opening the dialog, while dragging |
| `file-uplift-drop-zone-title`, `file-uplift-drop-zone-click-title` | Its title and the invitation to click |
| `file-uplift-error`, `file-uplift-error-close`, `file-uplift-error-list`, `file-uplift-error-message` | Error box, close button, list and single message |
| `file-uplift-progress`, `file-uplift-progress-bar`, `file-uplift-progress-active`, `file-uplift-progress-complete`, `file-uplift-progress-error`, `file-uplift-progress-info`, `file-uplift-progress-paused` | Progress, bar and its states; the last two in a resumable upload |
| `file-uplift-stats`, `file-uplift-stats-time`, `file-uplift-stats-speed` | Statistics of the upload (GH-12) |
| `file-uplift-live` | Live region of the announcements |
| `file-uplift-preview-close`, `file-uplift-default-preview`, `file-uplift-default-preview-clickable`, `file-uplift-preview-status`, `file-uplift-hide-content` | Close button, default content and status of the preview; preview with `hideThumbnailContent` (GH-6) |
| `file-uplift-thumbnails`, `file-uplift-frame`, `file-uplift-frame-dragging` | List of the frames, a frame (its state in `data-file-uplift-status`: `new`, `loading`, `paused`, `success`, `error`; `initial` and `deleting` for a file on the server), a frame dragged |
| `file-uplift-frame-initial`, `file-uplift-frame-download` | Frame of a file on the server and its download link (GH-7) |
| `file-uplift-frame-content`, `file-uplift-content-<category>`, `file-uplift-frame-icon`, `file-uplift-preview-image`, `file-uplift-preview-text`, `file-uplift-preview-html`, `file-uplift-preview-pdf`, `file-uplift-preview-video`, `file-uplift-preview-audio`, `file-uplift-preview-object` | Content of a frame or of the zoom, by category |
| `file-uplift-frame-footer`, `file-uplift-frame-caption`, `file-uplift-frame-size`, `file-uplift-frame-progress`, `file-uplift-frame-indicator`, `file-uplift-frame-actions`, `file-uplift-frame-other` | Footer of a frame |
| `file-uplift-frame-button`, `file-uplift-frame-upload`, `file-uplift-frame-zoom`, `file-uplift-frame-remove`, `file-uplift-frame-drag` | Actions of a frame |
| `file-uplift-zoom`, `file-uplift-zoom-headerless`, `file-uplift-zoom-borderless` | Zoom dialog and its states |
| `file-uplift-zoom-header`, `file-uplift-zoom-heading`, `file-uplift-zoom-title`, `file-uplift-zoom-actions`, `file-uplift-zoom-body`, `file-uplift-zoom-content` | Parts of the zoom |
| `file-uplift-zoom-button`, `file-uplift-zoom-prev`, `file-uplift-zoom-next`, `file-uplift-zoom-toggleheader`, `file-uplift-zoom-fullscreen`, `file-uplift-zoom-borderless`, `file-uplift-zoom-close`, `file-uplift-zoom-download` | Buttons of the zoom |

The class options (`mainClass`, `browseClass`, `progressClass`…) add the classes of the
application to these classes.

## Accessibility

- **Contrast.** WCAG 2.2 AA is verified with axe in both variants, light and dark. The
  checks cover the fields at rest, the drop zone while dragging, the errors, the progress
  during the upload and at the end, a small and a large field and a disabled field.
- **High contrast** (`forced-colors: active`), as in Super Select:
  - icons painted with `ButtonText` and `CanvasText`, disabled ones with `GrayText`;
  - focus with a `Highlight` outline;
  - drop zone highlighted with a solid `Highlight` border;
  - borders of the errors `CanvasText`;
  - progress bar with `Highlight`, and `CanvasText` on error.
- **Reduced motion.** With `prefers-reduced-motion: reduce` there are no transitions, and the
  stripes of the progress stop.
- **Touch.** With `pointer: coarse` the buttons, the drop zone title and the close button of
  the errors are at least `--file-uplift-touch-target-size` (44 px).
- **Small window.** At 320 px the field stays inside the window without horizontal scroll of
  the page: the caption shrinks first.
- **Previews and zoom (GH-6).** axe covers the frames of every kind (image, text, HTML, icon,
  error) and the zoom dialog. The close buttons of the preview and of the errors are at
  least 24 × 24 px and never overlap (target size).

## Coexistence with the application

With the CSS of Bootstrap 5.3 (or 4.6) loaded first, caption, buttons, drop zone, error box
and progress have the same measurements and colors. The font follows the page. The rules of
the application on the `file-uplift-*` classes win at equal specificity when they come after
the theme.

## Verification

| Area | Tests |
| --- | --- |
| Namespace, fallbacks and cycles of the tokens, Sass and `pkg:` configuration, encoded SVGs, RTL, reduced motion, forced colors, touch, sizes, Bootstrap values, documented tokens | [styles.test.js](../tests/unit/styles.test.js) |
| The eight distributed CSS files, light, dark and auto themes, sizes, coexistence with Bootstrap 5.3 and 4.6, tokens at runtime, 320 px, touch, reduced motion, forced colors | [styles.spec.js](../tests/browser/styles.spec.js) |
| axe WCAG 2.2 AA in both variants, light and dark | [accessibility.spec.js](../tests/browser/accessibility.spec.js) |
| `fieldSize` and the size classes of Bootstrap | [field-dom.test.js](../tests/unit/field-dom.test.js) |

Limits of the verification:

- the coexistence with Bootstrap 4.6 is tested only where the copy of `npm run originals`
  exists, so not in CI;
- touch is emulated only in Chromium;
- WebKit emulates `forced-colors` without honoring `forced-color-adjust`.
