import { FileUplift } from '@shellrent/file-uplift'
import '@shellrent/file-uplift/css'

const photos = document.querySelector('#photos')
const instances = [
  new FileUplift(photos, { uploadUrl: '/upload', autoUpload: true }),
  new FileUplift('#document', { showPreview: false })
]
photos.addEventListener(FileUplift.eventName('fileuploaded'), event => {
  document.querySelector('#value').textContent = `Uploaded: ${event.file.name}`
})
if (import.meta.hot) import.meta.hot.dispose(() => instances.forEach(instance => instance.dispose()))
