// The options of File Uplift: the option set of bootstrap-fileinput 4.4.7, with its names
// where the concept is the same, plus the 5.x options in the requirements and the
// options of this repository (`autoUpload`, `locale`, `labels`, the sanitizer). GH-1 only
// merges and type-checks them: each group does something from the task in its comment.
//
// Differences from the defaults of the original:
//
// - class options (`browseClass`, `progressClass`…) are empty: they add classes of the
//   host application (for example Bootstrap's `btn btn-primary`) to the `file-uplift-*`
//   classes, which carry the look;
// - icon options are null: the theme draws inline SVG icons; a string replaces them with
//   markup that passes through the sanitizer;
// - option objects that the original fills with its own defaults (`previewSettings`,
//   `fileTypeSettings`, `uploadParamNames`…) are null or empty: the built-in values, and
//   the given keys over them;
// - not options: the texts (in `labels`), `language` (`locale`), `theme` (Sass theme),
//   `rtl` (computed direction), `purifyHtml` (`sanitize`), and the ajax settings of the
//   original (`ajaxSettings`, `ajaxDeleteSettings`, `mergeAjaxCallbacks`,
//   `mergeAjaxDeleteCallbacks`), replaced by the request options of GH-3 (`uploadMethod`,
//   `headers`, `withCredentials`, `beforeSend`, `parseResponse`) and GH-7.
import { DefaultAllowlist } from './util/sanitizer.js'

const STRING = 'string'
const BOOLEAN = 'boolean'
const NUMBER = 'number'
const ICON = '(null|string)'
const FUNCTION = '(null|function)'
const SETTINGS = '(null|object)'
const HOST_ELEMENT = '(null|string|element)'

// [default, type] for each option, by group.
const GROUPS = {
  // Field and layout (GH-2, GH-5).
  layout: {
    showCaption: [true, BOOLEAN],
    showBrowse: [true, BOOLEAN],
    showPreview: [true, BOOLEAN],
    showRemove: [true, BOOLEAN],
    showUpload: [true, BOOLEAN],
    showCancel: [true, BOOLEAN],
    showClose: [true, BOOLEAN],
    showPause: [null, '(null|boolean)'],
    showUploadedThumbs: [true, BOOLEAN],
    showUploadStats: [true, BOOLEAN],
    showDescriptionClose: [true, BOOLEAN],
    browseOnZoneClick: [false, BOOLEAN],
    dropZoneEnabled: [true, BOOLEAN],
    dropZoneTitleClass: ['', STRING],
    mainClass: ['', STRING],
    captionClass: ['', STRING],
    previewClass: ['', STRING],
    frameClass: ['', STRING],
    buttonLabelClass: ['', STRING],
    inputGroupClass: ['', STRING],
    browseClass: ['', STRING],
    browseIcon: [null, ICON],
    removeClass: ['', STRING],
    removeIcon: [null, ICON],
    cancelClass: ['', STRING],
    cancelIcon: [null, ICON],
    uploadClass: ['', STRING],
    uploadIcon: [null, ICON],
    pauseClass: ['', STRING],
    pauseIcon: [null, ICON],
    mainTemplate: [null, '(null|string)'],
    layoutTemplates: [{}, 'object'],
    customLayoutTags: [{}, 'object'],
    elCaptionContainer: [null, HOST_ELEMENT],
    elCaptionText: [null, HOST_ELEMENT],
    elPreviewContainer: [null, HOST_ELEMENT],
    elPreviewImage: [null, HOST_ELEMENT],
    elPreviewStatus: [null, HOST_ELEMENT],
    elErrorContainer: [null, HOST_ELEMENT],
    initialCaption: ['', STRING],
    focusCaptionOnBrowse: [true, BOOLEAN],
    focusCaptionOnClear: [true, BOOLEAN],
    // Size of the row, 'sm' or 'lg', as `fieldSize` of Super Select (GH-5); without it the
    // size classes of Bootstrap on the input or on a parent input group.
    fieldSize: [null, '(null|string)'],
    tabIndexConfig: [null, SETTINGS]
  },
  // Selection and validation (GH-2).
  validation: {
    autoReplace: [false, BOOLEAN],
    required: [false, BOOLEAN],
    minFileCount: [0, NUMBER],
    maxFileCount: [0, NUMBER],
    maxTotalFileCount: [0, NUMBER],
    validateInitialCount: [false, BOOLEAN],
    minFileSize: [0, NUMBER],
    maxFileSize: [0, NUMBER],
    maxMultipleFileSize: [0, NUMBER],
    bytesToKB: [1024, NUMBER],
    fileSizeGetter: [null, FUNCTION],
    allowedFileTypes: [null, '(null|array)'],
    allowedFileExtensions: [null, '(null|array)'],
    fileTypeSettings: [null, SETTINGS],
    minImageWidth: [null, '(null|number)'],
    minImageHeight: [null, '(null|number)'],
    maxImageWidth: [null, '(null|number)'],
    maxImageHeight: [null, '(null|number)'],
    slugCallback: [null, FUNCTION],
    generateFileId: [null, FUNCTION],
    textEncoding: ['UTF-8', STRING],
    msgErrorClass: ['', STRING],
    msgValidationErrorClass: ['', STRING],
    msgValidationErrorIcon: [null, ICON],
    errorCloseButton: [null, ICON]
  },
  // Upload (GH-3); resumable uploads and parallel requests (GH-12). `uploadMethod`,
  // `headers`, `withCredentials`, `beforeSend` and `parseResponse` replace the ajax settings
  // of the original; `clearOnUploadError` empties the field when an upload fails.
  upload: {
    uploadUrl: [null, '(null|string)'],
    uploadMethod: ['POST', STRING],
    headers: [{}, '(object|function)'],
    withCredentials: [false, BOOLEAN],
    beforeSend: [null, FUNCTION],
    parseResponse: [null, FUNCTION],
    clearOnUploadError: [false, BOOLEAN],
    uploadUrlThumb: [null, '(null|string)'],
    uploadAsync: [true, BOOLEAN],
    autoUpload: [false, BOOLEAN],
    uploadExtraData: [{}, '(object|function)'],
    uploadParamNames: [null, SETTINGS],
    encodeUrl: [true, BOOLEAN],
    showAjaxErrorDetails: [true, BOOLEAN],
    retryErrorUploads: [true, BOOLEAN],
    removeFromPreviewOnError: [false, BOOLEAN],
    preProcessUpload: [null, FUNCTION],
    progressClass: ['', STRING],
    progressCompleteClass: ['', STRING],
    progressErrorClass: ['', STRING],
    progressThumbClass: ['', STRING],
    progressInfoClass: ['', STRING],
    progressPauseClass: ['', STRING],
    progressUploadThreshold: [99, '(number|boolean)'],
    maxAjaxThreads: [5, NUMBER],
    queueDelay: [10, NUMBER],
    processDelay: [100, NUMBER],
    progressDelay: [0, NUMBER],
    bitrateUpdateDelay: [500, NUMBER],
    enableResumableUpload: [false, BOOLEAN],
    resumableUploadOptions: [null, SETTINGS]
  },
  // Previews and zoom (GH-6).
  preview: {
    allowedPreviewTypes: [null, '(null|boolean|array)'],
    allowedPreviewMimeTypes: [null, '(null|array)'],
    allowedPreviewExtensions: [null, '(null|array)'],
    disabledPreviewTypes: [null, '(null|array)'],
    disabledPreviewExtensions: [['msi', 'exe', 'com', 'zip', 'rar', 'app', 'vb', 'scr'], '(null|array)'],
    disabledPreviewMimeTypes: [null, '(null|array)'],
    alwaysPreviewFileExtensions: [[], 'array'],
    previewFileType: ['image', STRING],
    previewFileIcon: [null, ICON],
    previewFileIconClass: ['', STRING],
    previewFileIconSettings: [{}, 'object'],
    previewFileExtSettings: [{}, 'object'],
    preferIconicPreview: [false, BOOLEAN],
    preferIconicZoomPreview: [false, BOOLEAN],
    previewSettings: [null, SETTINGS],
    previewSettingsSmall: [null, SETTINGS],
    previewZoomSettings: [null, SETTINGS],
    previewTemplates: [{}, 'object'],
    previewContentTemplates: [{}, 'object'],
    previewMarkupTags: [null, SETTINGS],
    previewThumbTags: [{}, 'object'],
    customPreviewTags: [{}, 'object'],
    maxFilePreviewSize: [25600, NUMBER],
    defaultPreviewContent: [null, '(null|string)'],
    hideThumbnailContent: [false, BOOLEAN],
    fileActionSettings: [{}, 'object'],
    otherActionButtons: ['', STRING],
    previewZoomButtonClasses: [{}, 'object'],
    previewZoomButtonIcons: [{}, 'object'],
    zoomModalHeight: [480, NUMBER],
    sanitizeZoomCache: [null, FUNCTION],
    reversePreviewOrder: [false, BOOLEAN],
    usePdfRenderer: [null, '(null|boolean|function)'],
    pdfRendererUrl: ['', STRING],
    pdfRendererTemplate: [null, '(null|string)']
  },
  // Initial preview and delete (GH-7).
  initialPreview: {
    initialPreview: [[], '(array|string)'],
    initialPreviewAsData: [false, BOOLEAN],
    initialPreviewFileType: ['image', STRING],
    initialPreviewConfig: [[], 'array'],
    initialPreviewThumbTags: [[], 'array'],
    initialPreviewDelimiter: ['*$$*', STRING],
    initialPreviewDownloadUrl: ['', STRING],
    initialPreviewShowDelete: [true, BOOLEAN],
    overwriteInitial: [true, BOOLEAN],
    deleteUrl: ['', STRING],
    // HTTP method of the delete requests, as `uploadMethod` (GH-7).
    deleteMethod: ['POST', STRING],
    deleteExtraData: [{}, '(object|function)']
  },
  // Images (GH-8).
  images: {
    resizeImage: [false, BOOLEAN],
    resizePreference: ['width', STRING],
    resizeQuality: [0.92, NUMBER],
    resizeDefaultImageType: ['image/jpeg', STRING],
    resizeIfSizeMoreThan: [0, NUMBER],
    autoOrientImage: [true, BOOLEAN],
    autoOrientImageInitial: [true, BOOLEAN],
    rotatableFileExtensions: [['jpg', 'jpeg', 'png', 'gif'], 'array'],
    showExifErrorLog: [false, BOOLEAN]
  },
  // Texts and sanitizer (GH-1).
  texts: {
    locale: ['default', STRING],
    labels: [{}, 'object'],
    sanitize: [true, BOOLEAN],
    sanitizeFn: [null, FUNCTION],
    allowList: [DefaultAllowlist, 'object']
  }
}

const entries = Object.values(GROUPS).flatMap(group => Object.entries(group))

// The default arrays and objects are shared by every instance: frozen, so that no
// instance can change them for the others.
const deepFreeze = value => {
  if (value && typeof value === 'object' && !(value instanceof RegExp) && !Object.isFrozen(value)) {
    Object.freeze(value)
    for (const item of Object.values(value)) deepFreeze(item)
  }
  return value
}

export const Default = deepFreeze(Object.fromEntries(entries.map(([name, [value]]) => [name, value])))

export const DefaultType = Object.fromEntries(entries.map(([name, [, type]]) => [name, type]))

/** The option names of each group, for the contract and the tests. */
export const OPTION_GROUPS = Object.fromEntries(Object.entries(GROUPS).map(([name, group]) => [name, Object.keys(group)]))
