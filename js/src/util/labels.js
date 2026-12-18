// Interface texts in English and Italian, chosen by `locale` and replaced key by key with
// the `labels` option, as in Tick Tock Picker and Super Select. The keys and the texts are
// those of bootstrap-fileinput 4.4.7 (`$.fn.fileinputLocales.en`, the defaults of
// `fileActionSettings` and `js/locales/it.js`), with these differences:
//
// - the texts are plain text: the HTML of the original (`<b>`, `<br>`, `<pre>`, `&hellip;`)
//   is gone, because the component inserts texts and placeholders as text;
// - four groups keep the nested objects of the original (`msgFileTypes`, `ajaxOperations`,
//   `fileActionSettings`, `previewZoomButtonTitles`) and are replaced key by key too;
// - `flash` is not among the file types, and the Italian texts left in English or
//   ungrammatical in the original are translated;
// - `closeTitle` names the close button of the error box, which the original labelled
//   "Close" in English in every language (GH-2);
// - `msgMoved` announces the new position of a preview sorted with the keyboard (GH-6);
// - `msgTotalFilesTooMany` is the text of 5.x for `maxTotalFileCount` (GH-7);
// - the texts of the resumable uploads, of their statistics and of `maxMultipleFileSize` are
//   those of 5.x; `resumeLabel` and `resumeTitle` name the pause button of a paused upload
//   (GH-12).
//
// Placeholders are named, as in the original (`{name}`, `{size}`, `{n}`…), and
// `formatLabel` fills them as text.
const en = {
  fileSingle: 'file',
  filePlural: 'files',
  browseLabel: 'Browse …',
  removeLabel: 'Remove',
  removeTitle: 'Clear selected files',
  closeTitle: 'Close',
  cancelLabel: 'Cancel',
  cancelTitle: 'Abort ongoing upload',
  pauseLabel: 'Pause',
  pauseTitle: 'Pause ongoing upload',
  resumeLabel: 'Resume',
  resumeTitle: 'Resume the paused upload',
  uploadLabel: 'Upload',
  uploadTitle: 'Upload selected files',
  msgNo: 'No',
  msgNoFilesSelected: 'No files selected',
  msgCancelled: 'Cancelled',
  msgPaused: 'Paused',
  msgPlaceholder: 'Select {files}...',
  msgZoomModalHeading: 'Detailed Preview',
  msgFileRequired: 'You must select a file to upload.',
  msgSizeTooSmall: 'File "{name}" ({size} KB) is too small and must be larger than {minSize} KB.',
  msgSizeTooLarge: 'File "{name}" ({size} KB) exceeds maximum allowed upload size of {maxSize} KB.',
  msgMultipleSizeTooLarge: 'Files "{name}" ({size}) exceed the maximum allowed upload size of {maxSize}.',
  msgFilesTooLess: 'You must select at least {n} {files} to upload.',
  msgFilesTooMany: 'Number of files selected for upload ({n}) exceeds maximum allowed limit of {m}.',
  msgTotalFilesTooMany: 'You can upload a maximum of {m} files ({n} files detected).',
  msgFileNotFound: 'File "{name}" not found!',
  msgFileSecured: 'Security restrictions prevent reading the file "{name}".',
  msgFileNotReadable: 'File "{name}" is not readable.',
  msgFilePreviewAborted: 'File preview aborted for "{name}".',
  msgFilePreviewError: 'An error occurred while reading the file "{name}".',
  msgInvalidFileName: 'Invalid or unsupported characters in file name "{name}".',
  msgInvalidFileType: 'Invalid type for file "{name}". Only "{types}" files are supported.',
  msgInvalidFileExtension: 'Invalid extension for file "{name}". Only "{extensions}" files are supported.',
  msgFileTypes: {
    image: 'image',
    html: 'HTML',
    text: 'text',
    video: 'video',
    audio: 'audio',
    pdf: 'PDF',
    object: 'object'
  },
  msgUploadAborted: 'The file upload was aborted',
  msgUploadThreshold: 'Processing...',
  msgUploadBegin: 'Initializing...',
  msgUploadResume: 'Resuming upload…',
  msgUploadEnd: 'Done',
  msgUploadEmpty: 'No valid data available for upload.',
  msgUploadError: 'Error',
  msgResumableUploadRetriesExceeded: 'Upload aborted beyond {max} retries for file "{file}"! Error details: {error}',
  msgPendingTime: '{time} remaining',
  msgCalculatingTime: 'calculating time remaining',
  msgValidationError: 'Validation Error',
  msgLoading: 'Loading file {index} of {files} …',
  msgProgress: 'Loading file {index} of {files} - {name} - {percent}% completed.',
  msgSelected: '{n} {files} selected',
  msgMoved: '"{name}" moved to position {n} of {total}.',
  msgFoldersNotAllowed: 'Drag & drop files only! {n} folder(s) dropped were skipped.',
  msgImageWidthSmall: 'Width of image file "{name}" must be at least {size} px.',
  msgImageHeightSmall: 'Height of image file "{name}" must be at least {size} px.',
  msgImageWidthLarge: 'Width of image file "{name}" cannot exceed {size} px.',
  msgImageHeightLarge: 'Height of image file "{name}" cannot exceed {size} px.',
  msgImageResizeError: 'Could not get the image dimensions to resize.',
  msgImageResizeException: 'Error while resizing the image. {errors}',
  msgAjaxError: 'Something went wrong with the {operation} operation. Please try again later!',
  msgAjaxProgressError: '{operation} failed',
  ajaxOperations: {
    deleteThumb: 'file delete',
    uploadThumb: 'file upload',
    uploadBatch: 'batch file upload',
    uploadExtra: 'form data upload'
  },
  dropZoneTitle: 'Drag & drop files here …',
  dropZoneClickTitle: '(or click to select {files})',
  fileActionSettings: {
    removeTitle: 'Remove file',
    uploadTitle: 'Upload file',
    uploadRetryTitle: 'Retry upload',
    downloadTitle: 'Download file',
    zoomTitle: 'View Details',
    dragTitle: 'Move / Rearrange',
    indicatorNewTitle: 'Not uploaded yet',
    indicatorSuccessTitle: 'Uploaded',
    indicatorErrorTitle: 'Upload Error',
    indicatorLoadingTitle: 'Uploading ...',
    indicatorPausedTitle: 'Upload paused'
  },
  previewZoomButtonTitles: {
    prev: 'View previous file',
    next: 'View next file',
    toggleheader: 'Toggle header',
    fullscreen: 'Toggle full screen',
    borderless: 'Toggle borderless mode',
    close: 'Close detailed preview'
  }
}

const it = {
  fileSingle: 'file',
  filePlural: 'file',
  browseLabel: 'Sfoglia…',
  removeLabel: 'Rimuovi',
  removeTitle: 'Rimuovi i file selezionati',
  closeTitle: 'Chiudi',
  cancelLabel: 'Annulla',
  cancelTitle: 'Annulla i caricamenti in corso',
  pauseLabel: 'Pausa',
  pauseTitle: 'Metti in pausa il caricamento',
  resumeLabel: 'Riprendi',
  resumeTitle: 'Riprendi il caricamento in pausa',
  uploadLabel: 'Carica',
  uploadTitle: 'Carica i file selezionati',
  msgNo: 'No',
  msgNoFilesSelected: 'Nessun file selezionato',
  msgCancelled: 'Annullato',
  msgPaused: 'In pausa',
  msgPlaceholder: 'Seleziona {files}...',
  msgZoomModalHeading: 'Anteprima dettagliata',
  msgFileRequired: 'Devi selezionare un file da caricare.',
  msgSizeTooSmall: 'Il file "{name}" ({size} KB) è troppo piccolo, deve essere almeno di {minSize} KB.',
  msgSizeTooLarge: 'Il file "{name}" ({size} KB) eccede la dimensione massima di caricamento di {maxSize} KB.',
  msgMultipleSizeTooLarge: 'I file "{name}" ({size}) superano la dimensione massima di {maxSize}.',
  msgFilesTooLess: 'Devi selezionare almeno {n} {files} da caricare.',
  msgFilesTooMany: 'Il numero di file selezionati per il caricamento ({n}) eccede il numero massimo di file accettati {m}.',
  msgTotalFilesTooMany: 'Puoi caricare al massimo {m} file ({n} file rilevati).',
  msgFileNotFound: 'File "{name}" non trovato!',
  msgFileSecured: 'Restrizioni di sicurezza impediscono la lettura del file "{name}".',
  msgFileNotReadable: 'Il file "{name}" non è leggibile.',
  msgFilePreviewAborted: 'Generazione anteprima per "{name}" annullata.',
  msgFilePreviewError: 'Errore durante la lettura del file "{name}".',
  msgInvalidFileName: 'Carattere non valido o non supportato nel file "{name}".',
  msgInvalidFileType: 'Tipo non valido per il file "{name}". Sono ammessi solo file di tipo "{types}".',
  msgInvalidFileExtension: 'Estensione non valida per il file "{name}". Sono ammessi solo file con estensione "{extensions}".',
  msgFileTypes: {
    image: 'immagine',
    html: 'HTML',
    text: 'testo',
    video: 'video',
    audio: 'audio',
    pdf: 'PDF',
    object: 'oggetto'
  },
  msgUploadAborted: 'Il caricamento del file è stato interrotto',
  msgUploadThreshold: 'In lavorazione...',
  msgUploadBegin: 'Inizializzazione...',
  msgUploadResume: 'Ripresa del caricamento…',
  msgUploadEnd: 'Fatto',
  msgUploadEmpty: 'Dati non disponibili',
  msgUploadError: 'Errore',
  msgResumableUploadRetriesExceeded: 'Caricamento del file "{file}" interrotto dopo {max} nuovi tentativi. Dettagli dell\'errore: {error}',
  msgPendingTime: 'tempo rimanente: {time}',
  msgCalculatingTime: 'calcolo del tempo rimanente',
  msgValidationError: 'Errore di convalida',
  msgLoading: 'Caricamento file {index} di {files}…',
  msgProgress: 'Caricamento file {index} di {files} - {name} - {percent}% completato.',
  msgSelected: '{n} {files} selezionati',
  msgMoved: '"{name}" spostato in posizione {n} di {total}.',
  msgFoldersNotAllowed: 'Trascina solo file! Ignorata/e {n} cartella/e.',
  msgImageWidthSmall: 'La larghezza dell\'immagine "{name}" deve essere di almeno {size} px.',
  msgImageHeightSmall: 'L\'altezza dell\'immagine "{name}" deve essere di almeno {size} px.',
  msgImageWidthLarge: 'La larghezza dell\'immagine "{name}" non può superare {size} px.',
  msgImageHeightLarge: 'L\'altezza dell\'immagine "{name}" non può superare {size} px.',
  msgImageResizeError: 'Impossibile ottenere le dimensioni dell\'immagine per ridimensionare.',
  msgImageResizeException: 'Errore durante il ridimensionamento dell\'immagine. {errors}',
  msgAjaxError: 'Qualcosa non ha funzionato con l\'operazione {operation}. Per favore riprova più tardi!',
  msgAjaxProgressError: '{operation} non riuscito',
  ajaxOperations: {
    deleteThumb: 'eliminazione file',
    uploadThumb: 'caricamento file',
    uploadBatch: 'caricamento file in batch',
    uploadExtra: 'upload dati del form'
  },
  dropZoneTitle: 'Trascina i file qui…',
  dropZoneClickTitle: '(o clicca per selezionare {files})',
  fileActionSettings: {
    removeTitle: 'Rimuovere il file',
    uploadTitle: 'Caricare un file',
    uploadRetryTitle: 'Riprova il caricamento',
    downloadTitle: 'Scarica file',
    zoomTitle: 'Guarda i dettagli',
    dragTitle: 'Muovi / Riordina',
    indicatorNewTitle: 'Non ancora caricato',
    indicatorSuccessTitle: 'Caricato',
    indicatorErrorTitle: 'Errore di caricamento',
    indicatorLoadingTitle: 'Caricamento ...',
    indicatorPausedTitle: 'Caricamento in pausa'
  },
  previewZoomButtonTitles: {
    prev: 'Vedi il file precedente',
    next: 'Vedi il file seguente',
    toggleheader: 'Mostra o nascondi l\'intestazione',
    fullscreen: 'Attiva o disattiva lo schermo intero',
    borderless: 'Abilita modalità senza bordi',
    close: 'Chiudi'
  }
}

const isGroup = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value)

// The labels of every language, by language subtag.
export const dictionaries = Object.freeze({ en, it })

// `locale` accepts every BCP 47 tag known to Intl and 'default', the runtime language.
const language = locale => new Intl.DateTimeFormat(locale).resolvedOptions().locale.split('-')[0]

// The groups are merged key by key: `labels: { msgFileTypes: { image: 'picture' } }`
// keeps the other types.
const merge = (...sources) => {
  const result = {}
  for (const source of sources) {
    for (const [key, value] of Object.entries(source)) {
      result[key] = isGroup(value) ? { ...result[key], ...value } : value
    }
  }
  return result
}

export const getLabels = config => merge(en, language(config.locale) === 'it' ? it : {}, config.labels ?? {})

export const label = (config, key) => getLabels(config)[key]

/**
 * Fills the `{placeholder}` of a text with the given values, as text: a value is never
 * read as markup, and a placeholder without a value stays as it is.
 */
export const formatLabel = (text, values = {}) =>
  String(text).replace(/\{(\w+)\}/g, (match, key) => (Object.hasOwn(values, key) && values[key] !== undefined && values[key] !== null ? String(values[key]) : match))

const validText = value => typeof value === 'string' && value.trim() !== ''

export const validateLabels = config => {
  language(config.locale)
  const labels = config.labels ?? {}
  const copy = {}
  for (const [key, value] of Object.entries(labels)) {
    if (!Object.hasOwn(en, key)) {
      throw new RangeError(`Invalid label "${key}".`)
    }
    if (isGroup(en[key])) {
      if (!isGroup(value)) {
        throw new RangeError(`Invalid label "${key}": an object of texts is expected.`)
      }
      for (const [name, text] of Object.entries(value)) {
        if (!Object.hasOwn(en[key], name) || !validText(text)) {
          throw new RangeError(`Invalid label "${key}.${name}".`)
        }
      }
      copy[key] = { ...value }
    } else if (validText(value)) {
      copy[key] = value
    } else {
      throw new RangeError(`Invalid label "${key}".`)
    }
  }
  return { ...config, labels: copy }
}
