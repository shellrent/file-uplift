import {
  FileUplift, init, VERSION,
  type FileUpliftAnswer, type FileUpliftEventName, type FileUpliftInitialFile, type FileUpliftLabels, type FileUpliftOptions,
  type FileUpliftPayloadMap, type FileUpliftRequestContext
} from '@shellrent/file-uplift'
import '@shellrent/file-uplift/css'
import '@shellrent/file-uplift/css/rtl'
import '@shellrent/file-uplift/css/bootstrap'
import '@shellrent/file-uplift/css/bootstrap/rtl'
import '@shellrent/file-uplift/dist/css/themes/bootstrap/file-uplift.min.css'

const input = document.createElement('input')

// Options of every group.
const stored: FileUpliftInitialFile[] = [{ caption: 'a.pdf', size: 1024, key: 7, url: '/delete', type: 'pdf', frameAttr: { 'data-id': '7' } }]
const options: FileUpliftOptions = {
  locale: 'it-IT', labels: { browseLabel: 'Scegli', msgFileTypes: { image: 'foto' } },
  showPreview: true, fieldSize: 'sm', elErrorContainer: document.createElement('div'), browseIcon: null,
  maxFileCount: 3, allowedFileExtensions: ['jpg', 'pdf'], slugCallback: name => name.trim() || false,
  fileTypeSettings: { drawing: (type, name) => type === 'image/svg+xml' || name.endsWith('.dxf') },
  uploadUrl: '/upload', uploadAsync: false, autoUpload: true, uploadMethod: 'PUT',
  uploadExtraData: (id, index, file) => ({ id, index, name: file?.name }),
  headers: request => ({ 'X-Batch': request.batch, 'X-Requested-With': null }),
  beforeSend: (xhr, request: FileUpliftRequestContext) => { xhr.timeout = request.files.length * 1000 },
  parseResponse: (answer: FileUpliftAnswer) => (answer.status >= 400 ? { error: answer.statusText } : null),
  preProcessUpload: (fileId, file) => new Blob([fileId, file]),
  allowedPreviewTypes: false, fileActionSettings: { showZoom: false, removeClass: 'btn' },
  previewFileExtSettings: { doc: extension => /^docx?$/.test(extension) }, customPreviewTags: { '{owner}': () => 'Ann' },
  previewSettings: { image: { width: '10rem' } }, usePdfRenderer: () => true,
  initialPreview: ['/a.pdf'], initialPreviewAsData: true, initialPreviewConfig: stored, deleteExtraData: (key, id) => ({ key, id }),
  resizeImage: true, maxImageWidth: 800, resizePreference: 'height'
}
const instance = new FileUplift(input, options)
// @ts-expect-error Unknown option.
new FileUplift(input, { maxFiles: 3 })
// @ts-expect-error resizePreference is 'width' or 'height'.
new FileUplift(input, { resizePreference: 'both' })
// @ts-expect-error Unknown label.
new FileUplift(input, { labels: { unknown: 'No' } })
// @ts-expect-error The texts are in `labels`.
new FileUplift(input, { browseLabel: 'Scegli' })

// Methods.
const files: File[] = instance.getFileStack()
const count: number = instance.getFilesCount()
const refreshed: boolean = instance.refresh({ maxFileCount: 2 })
const frames: HTMLElement[] = instance.getFrames('[data-file-uplift-status="success"]')
const orientation: number | undefined = instance.getExif('frame')?.orientation
const keys: Array<string | number | undefined> = instance.getPreview().config.map(file => file.key)
instance.readFiles(input.files ?? [])
instance.addToStack(new File([], 'a.txt'))
instance.updateStack(0, null)
for (const run of [instance.upload, instance.cancel, instance.clear, instance.reset, instance.lock, instance.unlock, instance.enable, instance.disable, instance.clearStack, instance.destroy]) {
  const method: () => void = run
  void method
}
instance.zoom('frame')
// @ts-expect-error addToStack() takes a File.
instance.addToStack('a.txt')
// @ts-expect-error Private state is not public API.
instance._config

// Native events carry their payload as properties.
input.addEventListener(FileUplift.eventName('fileuploaded'), event => {
  const file: File = event.file
  const status: number = event.status
  const url: string = event.response.url
  // @ts-expect-error The payload is not in event.detail.
  event.detail.response
  void [file, status, url, event.formData.get('ticket')]
})
input.addEventListener('filepreupload.file-uplift', event => {
  event.preventDefault()
  event.message = `No ${event.file.name}`
})
input.addEventListener('fileuploaderror.file-uplift', event => {
  const name: string | undefined = event.file?.name
  const status: number | undefined = event.status
  void [name, status, event.message.length]
})
input.addEventListener('filebeforedelete.file-uplift', event => event.waitUntil(Promise.resolve(event.key === 7)))
input.addEventListener('filezoomshown.file-uplift', event => event.dialog.close())
input.addEventListener('filecleared.file-uplift', event => {
  // @ts-expect-error No payload.
  event.files
})
// Every event has a payload.
const payloads = (name: FileUpliftEventName, payload: FileUpliftPayloadMap[FileUpliftEventName]) => [name, payload]

// Instances and initialization.
const existing: FileUplift | null = FileUplift.getInstance('#document')
FileUplift.getOrCreateInstance('#document', { showCaption: false }).dispose()
const names: readonly FileUpliftEventName[] = FileUplift.BEFORE_EVENTS
const label: keyof FileUpliftLabels = 'closeTitle'
init()
init(document.body)
init(document.createDocumentFragment())
// @ts-expect-error init() accepts a document, an element or a fragment, not a selector.
init('#form')
const version: string = VERSION + FileUplift.VERSION
void [files, count, refreshed, frames, orientation, keys, payloads, existing, names, label, version]
