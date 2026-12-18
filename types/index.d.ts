/** Package version, taken from package.json at build time. */
export declare const VERSION: string

/**
 * Interface texts: those of bootstrap-fileinput 4.4.7, as plain text, in English and
 * Italian. Placeholders such as `{name}`, `{size}`, `{n}` and `{files}` are filled as text.
 */
export interface FileUpliftLabels {
  fileSingle: string
  filePlural: string
  browseLabel: string
  removeLabel: string
  removeTitle: string
  closeTitle: string
  cancelLabel: string
  cancelTitle: string
  pauseLabel: string
  pauseTitle: string
  resumeLabel: string
  resumeTitle: string
  uploadLabel: string
  uploadTitle: string
  msgNo: string
  msgNoFilesSelected: string
  msgCancelled: string
  msgPaused: string
  msgPlaceholder: string
  msgZoomModalHeading: string
  msgFileRequired: string
  msgSizeTooSmall: string
  msgSizeTooLarge: string
  msgMultipleSizeTooLarge: string
  msgFilesTooLess: string
  msgFilesTooMany: string
  msgTotalFilesTooMany: string
  msgFileNotFound: string
  msgFileSecured: string
  msgFileNotReadable: string
  msgFilePreviewAborted: string
  msgFilePreviewError: string
  msgInvalidFileName: string
  msgInvalidFileType: string
  msgInvalidFileExtension: string
  msgFileTypes: {
    image: string
    html: string
    text: string
    video: string
    audio: string
    pdf: string
    object: string
  }
  msgUploadAborted: string
  msgUploadThreshold: string
  msgUploadBegin: string
  msgUploadResume: string
  msgUploadEnd: string
  msgUploadEmpty: string
  msgUploadError: string
  msgResumableUploadRetriesExceeded: string
  msgPendingTime: string
  msgCalculatingTime: string
  msgValidationError: string
  msgLoading: string
  msgProgress: string
  msgSelected: string
  msgMoved: string
  msgFoldersNotAllowed: string
  msgImageWidthSmall: string
  msgImageHeightSmall: string
  msgImageWidthLarge: string
  msgImageHeightLarge: string
  msgImageResizeError: string
  msgImageResizeException: string
  msgAjaxError: string
  msgAjaxProgressError: string
  ajaxOperations: {
    deleteThumb: string
    uploadThumb: string
    uploadBatch: string
    uploadExtra: string
  }
  dropZoneTitle: string
  dropZoneClickTitle: string
  fileActionSettings: {
    removeTitle: string
    uploadTitle: string
    uploadRetryTitle: string
    downloadTitle: string
    zoomTitle: string
    dragTitle: string
    indicatorNewTitle: string
    indicatorSuccessTitle: string
    indicatorErrorTitle: string
    indicatorLoadingTitle: string
    indicatorPausedTitle: string
  }
  previewZoomButtonTitles: {
    prev: string
    next: string
    toggleheader: string
    fullscreen: string
    borderless: string
    close: string
  }
}

/** Replacements for some labels; the groups are replaced key by key. */
export type FileUpliftLabelOverrides = {
  [Key in keyof FileUpliftLabels]?: FileUpliftLabels[Key] extends string ? string : Partial<FileUpliftLabels[Key]>
}

/** The options of the uploads in chunks, with the defaults of bootstrap-fileinput 5.5.4. */
export interface FileUpliftResumableOptions {
  /** Route that answers `{ chunksUploaded: [indexes] }`, the chunks already on the server. */
  testUrl?: string | null
  /** Size of a chunk in KB; 2048 by default. */
  chunkSize?: number
  /** Chunks sent at the same time, within `maxAjaxThreads`; 4 by default. */
  maxThreads?: number
  /** New attempts of a failed chunk; 3 by default. */
  maxRetries?: number
  /** Writes the failed chunks to the console; true by default. */
  showErrorLog?: boolean
  /** Keeps the errors shown until the field is cleared. */
  retainErrorHistory?: boolean
  /** A failed file leaves the stack and the upload goes on with the others. */
  skipErrorsAndProceed?: boolean
  /** Without effect: every supported browser can upload in chunks. */
  fallback?: unknown
}

/** A value of a template token: a text, or a function that returns it. */
export type FileUpliftToken = string | number | null | (() => unknown)

/** The actions of the frames: what to show, classes of the application and icons (markup). */
export interface FileUpliftActionSettings {
  showRemove?: boolean
  showUpload?: boolean
  showZoom?: boolean
  showDrag?: boolean
  showDelete?: boolean | null
  showDownload?: boolean | null
  removeClass?: string
  removeErrorClass?: string
  removeIcon?: string | null
  uploadClass?: string
  uploadIcon?: string | null
  uploadRetryIcon?: string | null
  downloadClass?: string
  downloadIcon?: string | null
  zoomClass?: string
  zoomIcon?: string | null
  dragClass?: string
  dragIcon?: string | null
  indicatorNew?: string | null
  indicatorSuccess?: string | null
  indicatorError?: string | null
  indicatorLoading?: string | null
  indicatorPaused?: string | null
}

/** A file already on the server, at the same position as its content in `initialPreview`. */
export interface FileUpliftInitialFile {
  caption?: string
  filename?: string
  size?: number
  key?: string | number
  /** Category of the content, with `initialPreviewAsData`: `image`, `pdf`, `video`… */
  type?: string
  filetype?: string
  previewAsData?: boolean
  /** Delete URL of this file, over `deleteUrl`. */
  url?: string
  extra?: Record<string, unknown> | ((key: string | number, id: string) => Record<string, unknown>)
  downloadUrl?: string | false
  frameClass?: string
  /** Only `title`, `data-*` and `aria-*`. */
  frameAttr?: Record<string, string>
  showDelete?: boolean
  showDownload?: boolean
  showZoom?: boolean
  showDrag?: boolean
  [property: string]: unknown
}

/**
 * Options: the names of bootstrap-fileinput where the concept is the same. Unless noted, the
 * defaults are in `FileUplift.Default`.
 */
export interface FileUpliftOptions {
  // Field and layout.
  showCaption?: boolean
  showBrowse?: boolean
  showPreview?: boolean
  showRemove?: boolean
  showUpload?: boolean
  showCancel?: boolean
  showClose?: boolean
  /** The pause button of a resumable upload; null shows it when `enableResumableUpload` is on. */
  showPause?: null | boolean
  showUploadedThumbs?: boolean
  /** Remaining time and speed under the progress bar. */
  showUploadStats?: boolean
  /** Not supported, without effect. */
  showDescriptionClose?: boolean
  browseOnZoneClick?: boolean
  dropZoneEnabled?: boolean
  dropZoneTitleClass?: string
  mainClass?: string
  captionClass?: string
  previewClass?: string
  frameClass?: string
  buttonLabelClass?: string
  inputGroupClass?: string
  browseClass?: string
  browseIcon?: null | string
  removeClass?: string
  removeIcon?: null | string
  cancelClass?: string
  cancelIcon?: null | string
  uploadClass?: string
  uploadIcon?: null | string
  pauseClass?: string
  pauseIcon?: null | string
  /** Not supported, without effect. */
  mainTemplate?: null | string
  /** Not supported, without effect. */
  layoutTemplates?: Record<string, unknown>
  /** Not supported, without effect. */
  customLayoutTags?: Record<string, unknown>
  elCaptionContainer?: null | string | Element
  elCaptionText?: null | string | Element
  elPreviewContainer?: null | string | Element
  elPreviewImage?: null | string | Element
  elPreviewStatus?: null | string | Element
  elErrorContainer?: null | string | Element
  initialCaption?: string
  focusCaptionOnBrowse?: boolean
  focusCaptionOnClear?: boolean
  /** Size of the row of caption and buttons; without it the Bootstrap size classes of the input or of a parent input group. */
  fieldSize?: null | 'sm' | 'lg'
  /** `tabindex` of the parts: `browse` (the input in the browse button), `remove`. */
  tabIndexConfig?: null | Partial<Record<'browse' | 'remove' | 'upload' | 'cancel' | 'pause' | 'modal', number | null>>
  // Selection and validation.
  autoReplace?: boolean
  required?: boolean
  minFileCount?: number
  maxFileCount?: number
  maxTotalFileCount?: number
  validateInitialCount?: boolean
  minFileSize?: number
  maxFileSize?: number
  /** Total size, in KB, of a choice of more than one file. */
  maxMultipleFileSize?: number
  bytesToKB?: number
  fileSizeGetter?: null | ((bytes: number) => string)
  allowedFileTypes?: string[] | null
  allowedFileExtensions?: string[] | null
  /** Rules that recognize a type from the MIME type and the name, over the built-in ones. */
  fileTypeSettings?: null | Record<string, (type: string, name: string) => boolean>
  minImageWidth?: null | number
  minImageHeight?: null | number
  maxImageWidth?: null | number
  maxImageHeight?: null | number
  /** The name shown for a file; false skips the file. */
  slugCallback?: null | ((name: string) => string | false)
  generateFileId?: null | ((file: File) => string | null)
  textEncoding?: string
  msgErrorClass?: string
  msgValidationErrorClass?: string
  msgValidationErrorIcon?: null | string
  errorCloseButton?: null | string
  // Upload.
  uploadUrl?: null | string
  /** HTTP method of the upload requests. */
  uploadMethod?: string
  /**
   * Headers of the requests, over `X-Requested-With: XMLHttpRequest`; a null or false value
   * removes a header. A function receives the request and returns the headers.
   */
  headers?: Record<string, string | number | boolean | null | undefined> | ((request: FileUpliftRequestContext) => Record<string, string | number | boolean | null | undefined> | null | undefined)
  withCredentials?: boolean
  /** Called after the headers, before the body is sent. */
  beforeSend?: null | ((xhr: XMLHttpRequest, request: FileUpliftRequestContext) => void)
  /**
   * Decides the meaning of an answer: an `error` that is not empty refuses the upload with
   * that message; nothing keeps the built-in meaning.
   */
  parseResponse?: null | ((answer: FileUpliftAnswer) => { error?: string | null, response?: unknown } | null | undefined | void)
  /** Empties the field when an upload fails, keeping the message. */
  clearOnUploadError?: boolean
  uploadUrlThumb?: null | string
  uploadAsync?: boolean
  autoUpload?: boolean
  uploadExtraData?: Record<string, unknown> | ((id: string | null, index: number | null, file: File | null) => Record<string, unknown>)
  /** Names of the fields of the resumable requests, and of `chunksUploaded` in the answer of `testUrl`. */
  uploadParamNames?: null | Partial<Record<'chunkCount' | 'chunkIndex' | 'chunkSize' | 'chunkSizeStart' | 'chunksUploaded' | 'fileBlob' | 'fileId' | 'fileName' | 'fileRelativePath' | 'fileSize' | 'retryCount', string>>
  encodeUrl?: boolean
  showAjaxErrorDetails?: boolean
  retryErrorUploads?: boolean
  removeFromPreviewOnError?: boolean
  preProcessUpload?: null | ((fileId: string, file: File) => Blob)
  progressClass?: string
  progressCompleteClass?: string
  progressErrorClass?: string
  progressThumbClass?: string
  /** Classes of the bar at the start of a resumable upload. */
  progressInfoClass?: string
  /** Classes of the bar while paused. */
  progressPauseClass?: string
  progressUploadThreshold?: number | boolean
  /** Requests at the same time; 0 for no limit. */
  maxAjaxThreads?: number
  /** Milliseconds before a file of the queue starts. */
  queueDelay?: number
  /** Milliseconds between two files of a resumable upload. */
  processDelay?: number
  /** Milliseconds between two updates of the progress; 0 for all of them. */
  progressDelay?: number
  /** Milliseconds between two updates of the speed. */
  bitrateUpdateDelay?: number
  /** Uploads in chunks, with pause and resume. */
  enableResumableUpload?: boolean
  resumableUploadOptions?: null | FileUpliftResumableOptions
  // Previews and zoom.
  allowedPreviewTypes?: string[] | boolean | null
  allowedPreviewMimeTypes?: string[] | null
  allowedPreviewExtensions?: string[] | null
  disabledPreviewTypes?: string[] | null
  disabledPreviewExtensions?: string[] | null
  disabledPreviewMimeTypes?: string[] | null
  alwaysPreviewFileExtensions?: string[]
  /** Not supported, without effect. */
  previewFileType?: string
  previewFileIcon?: null | string
  previewFileIconClass?: string
  previewFileIconSettings?: Record<string, string>
  previewFileExtSettings?: Record<string, (extension: string) => boolean>
  preferIconicPreview?: boolean
  preferIconicZoomPreview?: boolean
  previewSettings?: null | Record<string, Record<string, string>>
  previewSettingsSmall?: null | Record<string, Record<string, string>>
  previewZoomSettings?: null | Record<string, Record<string, string>>
  previewTemplates?: Record<string, string>
  previewContentTemplates?: Record<string, string>
  /** Not supported, without effect. */
  previewMarkupTags?: null | Record<string, unknown>
  previewThumbTags?: Record<string, FileUpliftToken>
  customPreviewTags?: Record<string, FileUpliftToken>
  maxFilePreviewSize?: number
  defaultPreviewContent?: null | string
  hideThumbnailContent?: boolean
  fileActionSettings?: FileUpliftActionSettings
  otherActionButtons?: string
  previewZoomButtonClasses?: Partial<Record<keyof FileUpliftLabels['previewZoomButtonTitles'], string>>
  previewZoomButtonIcons?: Partial<Record<keyof FileUpliftLabels['previewZoomButtonTitles'], string>>
  zoomModalHeight?: number
  sanitizeZoomCache?: null | ((html: string) => string)
  reversePreviewOrder?: boolean
  usePdfRenderer?: null | boolean | (() => boolean)
  pdfRendererUrl?: string
  /** Not supported, without effect. */
  pdfRendererTemplate?: null | string
  // Initial preview and delete.
  initialPreview?: string | string[]
  initialPreviewAsData?: boolean
  initialPreviewFileType?: string
  initialPreviewConfig?: FileUpliftInitialFile[]
  initialPreviewThumbTags?: Record<string, unknown>[]
  initialPreviewDelimiter?: string
  initialPreviewDownloadUrl?: string
  initialPreviewShowDelete?: boolean
  overwriteInitial?: boolean
  deleteUrl?: string
  /** HTTP method of the delete requests. */
  deleteMethod?: string
  deleteExtraData?: Record<string, unknown> | ((key: string | number, id: string) => Record<string, unknown>)
  // Images.
  resizeImage?: boolean
  resizePreference?: 'width' | 'height'
  resizeQuality?: number
  resizeDefaultImageType?: string
  resizeIfSizeMoreThan?: number
  autoOrientImage?: boolean
  autoOrientImageInitial?: boolean
  rotatableFileExtensions?: string[]
  showExifErrorLog?: boolean
  // Texts and sanitizer.
  locale?: string
  labels?: FileUpliftLabelOverrides
  sanitize?: boolean
  sanitizeFn?: ((html: string) => string) | null
  allowList?: Record<string, Array<string | RegExp>>
}

/** The events, dispatched on the input as `<name>.file-uplift`. */
export type FileUpliftEventName = 'filebrowse' | 'fileselect' | 'fileselectnone' | 'filebatchselected' | 'fileclear' | 'filecleared' | 'filereset' | 'filepreremove' | 'fileremoved' | 'filesuccessremove' | 'fileloaded' | 'fileimageloaded' | 'fileimagesloaded' | 'fileimageloaderror' | 'fileimageresized' | 'fileimagesresized' | 'fileimageresizeerror' | 'fileimageresizeexception' | 'fileimageoriented' | 'filepreajax' | 'filepreupload' | 'fileuploaded' | 'filebatchpreupload' | 'filebatchuploadsuccess' | 'filebatchuploadcomplete' | 'fileajaxprogress' | 'fileuploadpaused' | 'fileuploadresumed' | 'fileuploadcancelled' | 'filemaxretries' | 'filetestbeforesend' | 'filetestsuccess' | 'filetesterror' | 'filetestajaxerror' | 'filetestcomplete' | 'filechunkbeforesend' | 'filechunksuccess' | 'filechunkerror' | 'filechunkajaxerror' | 'filechunkcomplete' | 'fileerror' | 'fileuploaderror' | 'filebatchuploaderror' | 'filefoldererror' | 'filecustomerror' | 'filebeforedelete' | 'filepredelete' | 'filedeleted' | 'filedeleteerror' | 'filelock' | 'fileunlock' | 'filedisabled' | 'fileenabled' | 'filesorted' | 'filezoomshow' | 'filezoomshown' | 'filezoomhide' | 'filezoomhidden' | 'filezoomprev' | 'filezoomnext'

/** The events that a handler can cancel with `preventDefault()`. */
export type FileUpliftBeforeEventName = 'fileclear' | 'filereset' | 'filepreremove' | 'filesuccessremove' | 'filepreajax' | 'filepreupload' | 'filebatchpreupload' | 'filebeforedelete' | 'filepredelete'

/** The answer of the server, in the events of an upload and of a delete. */
export interface FileUpliftAnswerPayload {
  /** The body as JSON, null when it is not JSON. */
  response: any
  xhr: XMLHttpRequest
  status: number
  extra: Record<string, unknown>
}

/** The payload of an error: the file (null for an error about their number) and the message. */
export interface FileUpliftErrorPayload {
  /** Id of the frame of the file, null without the preview. */
  id: string | null
  index: number | null
  file: File | null
  fileId: string | null
  files: File[]
  message: string
}

/** A frame being removed. */
export interface FileUpliftFramePayload {
  id: string
  index: number
}

/** A file on the server being deleted. */
export interface FileUpliftDeletePayload {
  id: string
  key: string | number
  extra: Record<string, unknown>
}

/** The statistics of an upload: bytes, seconds, bytes per second. */
export interface FileUpliftStats {
  loaded: number
  total: number
  elapsed: number
  bps: number
  pendingBytes: number
  /** Null until the speed is known. */
  pendingTime: number | null
}

/** A file uploaded in chunks. */
export interface FileUpliftResumablePayload {
  id: string | null
  index: number
  file: File
  fileId: string | null
  chunkCount: number
  /** In bytes. */
  chunkSize: number
  formData: FormData
  extra: Record<string, unknown>
}

/** A chunk of a file: its index, and its attempt from 0. */
export interface FileUpliftChunkPayload extends FileUpliftResumablePayload {
  chunkIndex: number
  retry: number
}

/** A "before" event: a handler cancels it with `preventDefault()` and can say why in `message`. */
export interface FileUpliftBeforePayload {
  message: string | null
}

/** The payload of each event: the properties of the event, and the second argument of the jQuery handlers. */
export interface FileUpliftPayloadMap {
  filebrowse: {}
  fileselect: { numFiles: number, label: string }
  fileselectnone: {}
  filebatchselected: { files: File[] }
  fileclear: FileUpliftBeforePayload
  filecleared: {}
  filereset: FileUpliftBeforePayload
  filepreremove: FileUpliftFramePayload & FileUpliftBeforePayload
  fileremoved: FileUpliftFramePayload
  filesuccessremove: FileUpliftFramePayload & FileUpliftBeforePayload
  /** `reader` only for a text or HTML file. */
  fileloaded: { file: File, previewId: string, index: number, reader: FileReader | null }
  fileimageloaded: { previewId: string }
  fileimagesloaded: {}
  fileimageloaderror: { previewId: string }
  fileimageresized: { previewId: string | null, index: number, file: File }
  fileimagesresized: {}
  fileimageresizeerror: FileUpliftErrorPayload
  fileimageresizeexception: FileUpliftErrorPayload
  fileimageoriented: { previewId: string | null, file: File, orientation: number }
  filepreajax: { id: string | null, index: number } & FileUpliftBeforePayload
  filepreupload: { id: string | null, index: number, file: File, files: File[], formData: FormData, extra: Record<string, unknown> } & FileUpliftBeforePayload
  fileuploaded: { id: string | null, index: number, file: File, files: File[], formData: FormData } & FileUpliftAnswerPayload
  /** `formData` only when one request carries every file. */
  filebatchpreupload: { files: File[], formData?: FormData, extra: Record<string, unknown> } & FileUpliftBeforePayload
  filebatchuploadsuccess: { files: File[], formData: FormData } & FileUpliftAnswerPayload
  filebatchuploadcomplete: { files: File[], extra: Record<string, unknown> }
  /** Of the whole upload; `file` is the one that advanced, null for a batch. */
  fileajaxprogress: { id: string | null, index: number | null, file: File | null, percent: number } & FileUpliftStats
  fileuploadpaused: { files: File[], percent: number }
  fileuploadresumed: { files: File[], percent: number }
  fileuploadcancelled: { files: File[] }
  filemaxretries: FileUpliftErrorPayload & { max: number, error: string }
  filetestbeforesend: FileUpliftResumablePayload
  filetestsuccess: FileUpliftResumablePayload & FileUpliftAnswerPayload
  /** The answer has no list of chunks. */
  filetesterror: FileUpliftResumablePayload & FileUpliftAnswerPayload
  filetestajaxerror: FileUpliftResumablePayload & FileUpliftAnswerPayload
  filetestcomplete: FileUpliftResumablePayload & FileUpliftAnswerPayload
  filechunkbeforesend: FileUpliftChunkPayload
  filechunksuccess: FileUpliftChunkPayload & FileUpliftAnswerPayload
  /** The server refused the chunk with `{ error }`. */
  filechunkerror: FileUpliftChunkPayload & FileUpliftAnswerPayload & { message: string }
  /** The request of the chunk failed. */
  filechunkajaxerror: FileUpliftChunkPayload & FileUpliftAnswerPayload & { message: string }
  filechunkcomplete: FileUpliftChunkPayload & FileUpliftAnswerPayload & { message?: string }
  fileerror: FileUpliftErrorPayload
  /** The answer only for a failed request, not for a file refused at the choice. */
  fileuploaderror: FileUpliftErrorPayload & Partial<FileUpliftAnswerPayload> & { formData?: FormData }
  filebatchuploaderror: FileUpliftErrorPayload & FileUpliftAnswerPayload & { formData: FormData }
  filefoldererror: { folders: number, message: string }
  filecustomerror: FileUpliftErrorPayload & { extra: Record<string, unknown> }
  /** `waitUntil` takes a confirmation: false, or a rejection, stops the delete. */
  filebeforedelete: FileUpliftDeletePayload & FileUpliftBeforePayload & { waitUntil: (confirmation: Promise<unknown>) => void }
  filepredelete: FileUpliftDeletePayload & FileUpliftBeforePayload & { data: URLSearchParams }
  filedeleted: FileUpliftDeletePayload & FileUpliftAnswerPayload
  filedeleteerror: FileUpliftDeletePayload & FileUpliftAnswerPayload & { message: string }
  filelock: { files: File[], extra: Record<string, unknown> }
  fileunlock: { files: File[], extra: Record<string, unknown> }
  filedisabled: {}
  fileenabled: {}
  filesorted: { previewId: string, oldIndex: number, newIndex: number, stack: File[], initialPreviewConfig: FileUpliftInitialFile[] }
  filezoomshow: { previewId: string, dialog: HTMLDialogElement }
  filezoomshown: { previewId: string, dialog: HTMLDialogElement }
  filezoomhide: { previewId: string, dialog: HTMLDialogElement }
  filezoomhidden: { previewId: string, dialog: HTMLDialogElement }
  filezoomprev: { previewId: string, dialog: HTMLDialogElement }
  filezoomnext: { previewId: string, dialog: HTMLDialogElement }
}

/** A File Uplift event: a bubbling, cancelable `Event` with the payload as properties. */
export type FileUpliftEvent<Name extends FileUpliftEventName = FileUpliftEventName> = Event & FileUpliftPayloadMap[Name]

/** The request of an upload, as `headers` and `beforeSend` receive it. */
export interface FileUpliftRequestContext {
  /** Index of the file in an asynchronous upload, null for a batch. */
  index: number | null
  file: File | null
  files: File[]
  formData: FormData
  extra: Record<string, unknown>
  batch: boolean
  /** The chunk of a resumable upload, null for the request of `testUrl`; `start` and `size` in bytes. */
  chunk?: { index: number, count: number, size: number, start: number, retry: number } | null
}

/** An answer of the server, as `parseResponse` receives it. */
export interface FileUpliftAnswer {
  status: number
  statusText: string
  text: string
  /** The body as JSON (an empty body is `{}`), null when it is not JSON. */
  response: unknown
  xhr: XMLHttpRequest | null
}

export declare class FileUplift {
  constructor(element: HTMLInputElement | string, config?: FileUpliftOptions)
  static readonly NAME: 'file-uplift'
  static readonly DATA_KEY: 'file-uplift'
  static readonly EVENT_KEY: '.file-uplift'
  static readonly VERSION: string
  static readonly Default: Readonly<Required<FileUpliftOptions>>
  static readonly DefaultType: Readonly<Record<keyof FileUpliftOptions, string>>
  static readonly EVENTS: readonly FileUpliftEventName[]
  static readonly BEFORE_EVENTS: readonly FileUpliftBeforeEventName[]
  static eventName<Name extends string>(name: Name): `${Name}.file-uplift`
  static getInstance(element: Element | string | null): FileUplift | null
  static getOrCreateInstance(element: Element | string, config?: FileUpliftOptions): FileUplift
  /** Clears the selection and the errors, unless a handler cancels `fileclear`. */
  clear(): void
  /** The number of files waiting for the upload. */
  getFilesCount(): number
  /** The files waiting for the upload, in the order of selection. */
  getFileStack(): File[]
  /** Uploads the files waiting, or the extra data alone. */
  upload(): void
  /** Aborts the uploads in progress; a paused one is forgotten. */
  cancel(): void
  /** Pauses a resumable upload. */
  pause(): void
  /** Resumes a paused upload: only the missing chunks are sent. */
  resume(): void
  /** Locks the field, as during an upload. */
  lock(): void
  /** Unlocks the field. */
  unlock(): void
  /** Back to the initial state, unless `filereset` is canceled; the reset of the form does the same. */
  reset(): void
  /**
   * Rebuilds the field with the options over the current ones, keeping the files waiting.
   * An invalid configuration throws and leaves the instance as it was. False after dispose().
   */
  refresh(options?: FileUpliftOptions): boolean
  /** Enables the field (`fileenabled`). */
  enable(): void
  /** Disables the field (`filedisabled`). */
  disable(): void
  /** Adds a file to the files waiting, without the checks of a selection. */
  addToStack(file: File): void
  /** Replaces the file waiting at `index`, or removes it with null. */
  updateStack(index: number, file: File | null): void
  /** Removes every file waiting. */
  clearStack(): void
  /** The same as dispose(). */
  destroy(): void
  /** The frames of the preview, optionally those matching `.file-uplift-frame<selector>`. */
  getFrames(selector?: string): HTMLElement[]
  /** The EXIF data read from the image of a frame, or null. */
  getExif(previewId: string): { orientation: number } | null
  /** The files on the server, as they were given. */
  getPreview(): { content: string[], config: FileUpliftInitialFile[], tags: Record<string, unknown>[] }
  /** Chooses the files, as the dialog. */
  readFiles(files: Iterable<File> | ArrayLike<File>): void
  /** Opens the zoom on the frame with the given id. */
  zoom(previewId: string): void
  /** Gives the input back as it was and stops every request, without events. */
  dispose(): void
}

/**
 * Creates the missing instances for the elements with `data-file-uplift` inside root
 * (root included). Calling it again creates no duplicates.
 */
export declare function init(root?: Document | Element | DocumentFragment): void

/** The events with their `.file-uplift` suffix. */
export type FileUpliftEventMap = {
  [Name in FileUpliftEventName as `${Name}.file-uplift`]: FileUpliftEvent<Name>
}

declare global {
  /** Types the event of `addEventListener(FileUplift.eventName('fileuploaded'), …)`. */
  interface HTMLElementEventMap extends FileUpliftEventMap {}
}
