// A page without a bundler: the UMD build exposes window.fileUplift and initializes the fields
// with data-file-uplift when the page is ready.
const { FileUplift } = window.fileUplift
document.querySelector('#photos').addEventListener(FileUplift.eventName('fileuploaded'), event => {
  document.querySelector('#value').textContent = `Uploaded: ${event.file.name}`
})
