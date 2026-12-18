// Drag and drop of files (GH-2): what a drop contains, and the guard on the document that
// keeps the browser from opening a file dropped next to a drop zone, as bootstrap-fileinput
// does while one of its zones exists.

/** Whether a drag carries files (and not text or links). */
export const hasFiles = event => [...(event.dataTransfer?.types ?? [])].includes('Files')

/**
 * The files of a drop and the number of folders among them, which are refused
 * (`msgFoldersNotAllowed`). The folders are recognized from the entries of the items:
 * the original guessed them from an empty type and a size multiple of 4096. To be called
 * during the `drop` event, while the data of the drag can be read.
 */
export const readDrop = dataTransfer => {
  const items = [...(dataTransfer?.items ?? [])].filter(item => item.kind === 'file')
  if (!items.length || typeof items[0].webkitGetAsEntry !== 'function') {
    return { files: [...(dataTransfer?.files ?? [])], folders: 0 }
  }
  const files = []
  let folders = 0
  for (const item of items) {
    if (item.webkitGetAsEntry()?.isDirectory) {
      folders++
    } else {
      const file = item.getAsFile()
      if (file) files.push(file)
    }
  }
  return { files, folders }
}

// The drop zones in the page: the guard works only while there is one.
const zones = new Set()

/** Records a drop zone and returns the function that forgets it. */
export const registerZone = zone => {
  zones.add(zone)
  return () => zones.delete(zone)
}

/**
 * Listener of `dragover` and `drop` on the document: a file dropped outside a zone is not
 * opened by the browser. A drop already handled, a drag without files and a drop on a
 * native file field, which takes the files itself, are left alone.
 */
export const guardDrop = event => {
  // A zone removed from the page without dispose() does not keep the guard working.
  if (![...zones].some(zone => zone.isConnected) || event.defaultPrevented || !hasFiles(event)) {
    return
  }
  if (typeof event.target?.closest === 'function' && event.target.closest('input[type="file"]')) {
    return
  }
  event.preventDefault()
  if (event.type === 'dragover') {
    event.dataTransfer.dropEffect = 'none'
  }
}
