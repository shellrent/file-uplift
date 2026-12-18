// The concatenated vendor.js defines window.jQuery, window.bootstrap and window.fileUpliftJQuery;
// the adapter registered $.fn.fileUplift by itself.
const $ = window.jQuery
$('#photos').fileUplift({ uploadUrl: '/upload', autoUpload: true })
  .on('fileuploaded.file-uplift', event => $('#value').text(`Uploaded: ${event.file.name}`))
$('#document').fileUplift({ showPreview: false })
