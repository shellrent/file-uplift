/// <reference types="jquery" />
import type { FileUplift, FileUpliftEventName, FileUpliftLabelOverrides, FileUpliftOptions, FileUpliftPayloadMap } from './index.js'

/** A jQuery event of File Uplift: the payload is on the event and is the second argument of the handler. */
export type JQueryFileUpliftEvent<Name extends FileUpliftEventName, TElement = HTMLElement> =
  Omit<JQuery.TriggeredEvent<TElement>, keyof FileUpliftPayloadMap[Name]> & FileUpliftPayloadMap[Name]

/** The handler of an event. jQuery uses `event.data` for itself: read `payload.data`. */
export type JQueryFileUpliftHandler<Name extends FileUpliftEventName, TElement = HTMLElement> =
  (this: TElement, event: JQueryFileUpliftEvent<Name, TElement>, payload: FileUpliftPayloadMap[Name]) => unknown

/** The options of the plugin: also the texts of bootstrap-fileinput among the options, moved into `labels`. */
export type JQueryFileUpliftOptions = FileUpliftOptions & Omit<FileUpliftLabelOverrides, keyof FileUpliftOptions>

/**
 * `$.fn.fileUplift`: every public method of `FileUplift`. The methods that read a value
 * return the one of the first element, `undefined` on an empty collection; the others
 * return the jQuery object.
 */
export interface JQueryFileUpliftPlugin {
  (this: JQuery, method: 'getFileStack'): File[] | undefined
  (this: JQuery, method: 'getFilesCount'): number | undefined
  (this: JQuery, method: 'getFrames', selector?: string): HTMLElement[] | undefined
  (this: JQuery, method: 'getPreview'): ReturnType<FileUplift['getPreview']> | undefined
  (this: JQuery, method: 'getExif', previewId: string): ReturnType<FileUplift['getExif']> | undefined
  (this: JQuery, ...args:
    | [options?: JQueryFileUpliftOptions]
    | [method: 'upload' | 'cancel' | 'pause' | 'resume' | 'clear' | 'reset' | 'lock' | 'unlock' | 'enable' | 'disable' | 'clearStack' | 'dispose' | 'destroy']
    | [method: 'refresh', options?: JQueryFileUpliftOptions]
    | [method: 'addToStack', file: File]
    | [method: 'updateStack', index: number, file: File | null]
    | [method: 'readFiles', files: Iterable<File> | ArrayLike<File>]
    | [method: 'zoom', previewId: string]
  ): JQuery
  Constructor: typeof FileUplift
  noConflict(): JQueryFileUpliftPlugin
}

/** Registers `$.fn.fileUplift` on a jQuery instance that is not `window.jQuery`. */
export function registerJQuery(jQuery: JQueryStatic): void

declare global {
  interface JQuery<TElement = HTMLElement> {
    on<Name extends FileUpliftEventName>(events: `${Name}.file-uplift`, handler: JQueryFileUpliftHandler<Name, TElement>): this
    one<Name extends FileUpliftEventName>(events: `${Name}.file-uplift`, handler: JQueryFileUpliftHandler<Name, TElement>): this
    fileUplift: JQueryFileUpliftPlugin
  }
}
