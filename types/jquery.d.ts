/// <reference types="jquery" />
import type { FileUplift, FileUpliftEventMap, FileUpliftLabelOverrides, FileUpliftOptions } from './index.js'

/** A jQuery event of File Uplift: the payload is on the event and is the second argument of the handler. */
export type JQueryFileUpliftEvent<TElement = HTMLElement> =
  JQuery.TriggeredEvent<TElement> & { message?: string | null, [property: string]: any }

/** The payload of an event, the second argument of the jQuery handlers. */
export type FileUpliftPayload = Record<string, any>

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
    | [method: 'upload' | 'cancel' | 'clear' | 'reset' | 'lock' | 'unlock' | 'enable' | 'disable' | 'clearStack' | 'dispose' | 'destroy']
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
    on<Name extends keyof FileUpliftEventMap>(events: Name, handler: (this: TElement, event: JQueryFileUpliftEvent<TElement>, payload: FileUpliftPayload) => unknown): this
    one<Name extends keyof FileUpliftEventMap>(events: Name, handler: (this: TElement, event: JQueryFileUpliftEvent<TElement>, payload: FileUpliftPayload) => unknown): this
    fileUplift: JQueryFileUpliftPlugin
  }
}
