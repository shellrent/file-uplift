import Alpine from 'alpinejs'
import { FileUplift } from '@shellrent/file-uplift'
import '@shellrent/file-uplift/css'

Alpine.data('order', () => {
  // Keep the imperative instances outside Alpine's reactive proxy; the fields are in an
  // x-ignore block, so Alpine does not touch the markup the component builds.
  let instances = []
  let photos
  let onUploaded
  return {
    value: '',
    init() {
      photos = this.$el.querySelector('#photos')
      instances = [
        new FileUplift(photos, { uploadUrl: '/upload', autoUpload: true }),
        new FileUplift(this.$el.querySelector('#document'), { showPreview: false })
      ]
      onUploaded = event => { this.value = `Uploaded: ${event.file.name}` }
      photos.addEventListener(FileUplift.eventName('fileuploaded'), onUploaded)
    },
    destroy() {
      photos.removeEventListener(FileUplift.eventName('fileuploaded'), onUploaded)
      instances.forEach(instance => instance.dispose())
    }
  }
})
Alpine.start()
