import $ from 'jquery'
import { FileUplift } from '@shellrent/file-uplift'
import { registerJQuery } from '@shellrent/file-uplift/jquery'
import '@shellrent/file-uplift/css'

// jQuery is not global in a module bundle: register the plugin on this instance.
registerJQuery($)
const photos = $('#photos').fileUplift({ uploadUrl: '/upload', autoUpload: true })
const attachment = $('#document').fileUplift({ showPreview: false })
photos.on(FileUplift.eventName('fileuploaded'), (event, payload) => {
  $('#value').text(`Uploaded: ${payload.file.name}`)
})
// A statement that starts with `import.meta` is a syntax error for CodeQL.
const hot = import.meta.hot
if (hot) hot.dispose(() => {
  photos.off(FileUplift.EVENT_KEY)
  photos.add(attachment).fileUplift('dispose')
})
