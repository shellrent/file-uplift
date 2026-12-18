import $ from 'jquery'
import { registerJQuery } from '@shellrent/file-uplift/jquery'
import { FileUplift } from '@shellrent/file-uplift'
registerJQuery($)
const field = $('#document')
// The texts of bootstrap-fileinput can stay among the options, only here.
field.fileUplift({ uploadUrl: '/upload', browseLabel: 'Choose', labels: { removeLabel: 'Clear' } }).fileUplift('upload').addClass('ready')
field.fileUplift('updateStack', 0, null).fileUplift('refresh', { msgSizeTooLarge: 'Too large' })
const files: File[] | undefined = field.fileUplift('getFileStack')
const count: number | undefined = field.fileUplift('getFilesCount')
const constructor: typeof FileUplift = $.fn.fileUplift.Constructor
const plugin = $.fn.fileUplift.noConflict()
plugin.call(field, 'clear')
field.on('fileuploaded.file-uplift', function (event, payload) {
  const name: string = event.file.name + payload.file.name + this.id
  void [name, event.response.url, payload.status]
})
field.one(FileUplift.eventName('filepreupload'), event => {
  event.preventDefault()
  event.message = 'Closed'
})
field.on('filepredelete.file-uplift', (_event, payload) => void payload.data.get('key'))
field.on('click', event => event.preventDefault())
// @ts-expect-error Only public instance methods are allowed.
field.fileUplift('_select')
// @ts-expect-error zoom needs the id of a frame.
field.fileUplift('zoom')
// @ts-expect-error Unknown options.
field.fileUplift('refresh', { maxFiles: 2 })
// @ts-expect-error No such property on this event.
field.on('filecleared.file-uplift', event => event.files)
void [files, count, constructor]
