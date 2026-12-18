// @vitest-environment jsdom
// The field (GH-2) without a browser: structure, options, parts in elements of the
// application, selection, validation, events and dispose. The three engines repeat the
// interaction in tests/browser/field.spec.js.
import { afterEach, describe, expect, it } from 'vitest'
import { FileUplift } from '../../js/index.esm.js'

const render = html => {
  document.body.innerHTML = `<main id="app">${html}</main>`
  return document.getElementById('app')
}

const create = (config = {}, attributes = '') => {
  const app = render(`<label for="field">Attachment</label><input id="field" type="file" ${attributes}>`)
  const input = app.querySelector('#field')
  const html = app.innerHTML
  const instance = new FileUplift(input, { locale: 'en-US', ...config })
  return { app, input, html, instance, host: input.closest('.file-uplift') }
}

const file = (name, size = 10, type = 'text/plain') => new File([new Uint8Array(size)], name, { type })

// A choice in the dialog: jsdom cannot fill a file input.
const choose = async (input, files) => {
  Object.defineProperty(input, 'files', { configurable: true, value: files })
  input.dispatchEvent(new Event('change'))
  await new Promise(resolve => setTimeout(resolve))
}

const drop = async (target, files, { folders = 0, types = ['Files'] } = {}) => {
  const event = new Event('drop', { bubbles: true, cancelable: true })
  const items = [...files.map(entry => ({ kind: 'file', getAsFile: () => entry, webkitGetAsEntry: () => ({ isDirectory: false }) })),
    ...Array.from({ length: folders }, () => ({ kind: 'file', getAsFile: () => null, webkitGetAsEntry: () => ({ isDirectory: true }) }))]
  Object.defineProperty(event, 'dataTransfer', { value: { types, items, files } })
  target.dispatchEvent(event)
  await new Promise(resolve => setTimeout(resolve))
  return event
}

const record = (input, names) => {
  const events = []
  for (const name of names) {
    input.addEventListener(`${name}.file-uplift`, event => events.push([name, event]))
  }
  return events
}

const caption = host => host.querySelector('.file-uplift-caption-name').textContent

afterEach(() => {
  for (const element of document.querySelectorAll('input')) {
    FileUplift.getInstance(element)?.dispose()
  }
  document.body.innerHTML = ''
})

describe('structure', () => {
  it('puts the input in the browse button, describes it with the caption and gives the markup back', () => {
    const { app, input, html, instance, host } = create({}, 'aria-describedby="hint" accept=".txt"')
    expect(host.parentElement).toBe(app)
    expect(input.parentElement.classList.contains('file-uplift-browse')).toBe(true)
    expect([...host.children].map(node => node.className)).toEqual(['file-uplift-preview', 'file-uplift-progress', 'file-uplift-stats', 'file-uplift-main', 'file-uplift-live'])
    // Without an upload route and without errors the preview area has nothing to show.
    expect(host.querySelector('.file-uplift-preview').hidden).toBe(true)
    expect(host.querySelector('.file-uplift-drop-zone')).toBeNull()
    expect(input.getAttribute('aria-describedby')).toBe(`hint ${instance._uid}-caption ${instance._uid}-error`)
    // The label of the page names the input: no aria-labelledby.
    expect(input.hasAttribute('aria-labelledby')).toBe(false)
    expect(input.getAttribute('accept')).toBe('.txt')
    expect(caption(host)).toBe('Select file...')
    expect(host.querySelector('.file-uplift-remove').hidden).toBe(true)
    expect(host.classList.contains('file-uplift-new')).toBe(true)
    instance.dispose()
    expect(app.innerHTML).toBe(html)
  })

  it('names an unlabelled input with the browse label and reads the placeholder of the input', () => {
    const input = render('<input id="field" type="file" multiple placeholder="Your files">').querySelector('#field')
    const instance = new FileUplift(input, { locale: 'it-IT' })
    const host = input.closest('.file-uplift')
    expect(input.getAttribute('aria-labelledby')).toBe(`${instance._uid}-browse-label`)
    expect(document.getElementById(`${instance._uid}-browse-label`).textContent).toBe('Sfoglia…')
    expect(caption(host)).toBe('Your files')
    expect(host.querySelector('.file-uplift-caption').classList.contains('file-uplift-caption-placeholder')).toBe(true)
  })

  it('writes the allowed extensions in accept and gives the attribute back', () => {
    const { input, instance } = create({ allowedFileExtensions: ['jpg', 'png'] })
    expect(input.getAttribute('accept')).toBe('.jpg,.png')
    instance.dispose()
    expect(input.hasAttribute('accept')).toBe(false)
  })

  it('shows the drop zone with an upload route, with a title button when a click opens the dialog', () => {
    const { host, input } = create({ uploadUrl: '/upload', browseOnZoneClick: true, dropZoneTitleClass: 'app-title' }, 'multiple')
    const zone = host.querySelector('.file-uplift-drop-zone')
    expect(zone.classList.contains('file-uplift-drop-zone-clickable')).toBe(true)
    const title = zone.querySelector('.file-uplift-drop-zone-title')
    expect([title.localName, title.type, title.className, title.textContent])
      .toEqual(['button', 'button', 'file-uplift-drop-zone-title app-title', 'Drag & drop files here … (or click to select files)'])
    expect(host.classList.contains('file-uplift-ajax-new')).toBe(true)
    let opened = 0
    input.addEventListener('click', event => {
      opened++
      event.preventDefault()
    })
    title.click()
    zone.click()
    expect(opened).toBe(2)
    const plain = create({ uploadUrl: '/upload' }).host.querySelector('.file-uplift-drop-zone-title')
    expect([plain.localName, plain.textContent]).toEqual(['div', 'Drag & drop files here …'])
  })

  it('leaves the zone out without preview or with dropZoneEnabled false', () => {
    expect(create({ uploadUrl: '/upload', showPreview: false }).host.querySelector('.file-uplift-preview')).toBeNull()
    expect(create({ uploadUrl: '/upload', dropZoneEnabled: false }).host.querySelector('.file-uplift-drop-zone')).toBeNull()
  })
})

describe('options of the layout', () => {
  it('adds the classes of the application to the parts', () => {
    const { host } = create({
      mainClass: 'app-main', inputGroupClass: 'app-group', captionClass: 'app-caption', previewClass: 'app-preview',
      browseClass: 'btn btn-primary', removeClass: 'btn btn-default', buttonLabelClass: 'app-label', msgErrorClass: 'alert alert-danger'
    })
    expect(host.querySelector('.file-uplift-main').className).toBe('file-uplift-main app-main app-group')
    expect(host.querySelector('.file-uplift-caption').className).toContain('app-caption')
    expect(host.querySelector('.file-uplift-preview').className).toBe('file-uplift-preview app-preview')
    expect(host.querySelector('.file-uplift-browse').className).toBe('file-uplift-button file-uplift-browse btn btn-primary')
    expect(host.querySelector('.file-uplift-remove').className).toBe('file-uplift-button file-uplift-remove btn btn-default')
    expect([...host.querySelectorAll('.app-label')].map(node => node.textContent)).toEqual(['Remove', 'Upload', 'Browse …'])
    expect(host.querySelector('.file-uplift-error').className).toBe('file-uplift-error alert alert-danger')
  })

  it('replaces the icons with sanitized markup', () => {
    const { host } = create({ browseIcon: '<i class="fa fa-folder" onclick="alert(1)"></i><script>alert(1)</script>', removeIcon: '<b>x</b>' })
    expect(host.querySelector('.file-uplift-browse .file-uplift-icon-custom').innerHTML).toBe('<i class="fa fa-folder"></i>')
    expect(host.querySelector('.file-uplift-remove .file-uplift-icon-custom').innerHTML).toBe('<b>x</b>')
  })

  it('builds the row without caption, without browse button and without clear button', () => {
    const noCaption = create({ showCaption: false }).host
    expect(noCaption.querySelector('.file-uplift-caption')).toBeNull()
    const noBrowse = create({ showBrowse: false, tabIndexConfig: { browse: 3 } })
    expect(noBrowse.host.querySelector('.file-uplift-browse')).toBeNull()
    expect(noBrowse.host.querySelector('.file-uplift-main').classList.contains('file-uplift-no-browse')).toBe(true)
    expect(noBrowse.input.parentElement).toBe(noBrowse.host)
    expect(noBrowse.input.className).toBe('file-uplift-native file-uplift-native-hidden')
    expect(noBrowse.input.getAttribute('tabindex')).toBe('-1')
    noBrowse.instance.dispose()
    expect(noBrowse.input.hasAttribute('tabindex')).toBe(false)
    expect(noBrowse.input.hasAttribute('class')).toBe(false)
    expect(create({ showRemove: false }).host.querySelector('.file-uplift-remove')).toBeNull()
    const nothing = create({ showRemove: false, showUpload: false, showBrowse: false, showCaption: false }).host
    expect(nothing.querySelector('.file-uplift-main').children).toHaveLength(0)
  })

  it('sizes the row from fieldSize, from the size classes of the input or from an input group (GH-5)', () => {
    expect(create({ fieldSize: 'sm' }).host.classList.contains('file-uplift-sm')).toBe(true)
    expect(create({}, 'class="form-control form-control-lg"').host.classList.contains('file-uplift-lg')).toBe(true)
    // The option wins over the classes.
    const both = create({ fieldSize: 'sm' }, 'class="form-control-lg"').host
    expect([both.classList.contains('file-uplift-sm'), both.classList.contains('file-uplift-lg')]).toEqual([true, false])
    const group = render('<div class="input-group input-group-sm"><input id="grouped" type="file"></div>').querySelector('#grouped')
    new FileUplift(group)
    expect(group.closest('.file-uplift').classList.contains('file-uplift-sm')).toBe(true)
    expect(create().host.className).not.toMatch(/file-uplift-(sm|lg)/)
    expect(() => new FileUplift(render('<input id="bad" type="file">').querySelector('#bad'), { fieldSize: 'xl' })).toThrow(RangeError)
  })

  it('applies tabIndexConfig to the browse input and the clear button', () => {
    const { host, input } = create({ tabIndexConfig: { browse: 5, remove: 6 } })
    expect([input.getAttribute('tabindex'), host.querySelector('.file-uplift-remove').getAttribute('tabindex')]).toEqual(['5', '6'])
  })

  it('shows initialCaption only when the initial files are kept, as the original', () => {
    expect(caption(create({ initialCaption: 'contract.pdf' }).host)).toBe('Select file...')
    const { host } = create({ initialCaption: 'contract.pdf', overwriteInitial: false })
    expect(caption(host)).toBe('contract.pdf')
    expect(host.querySelector('.file-uplift-caption-icon').hidden).toBe(false)
  })

  it('places caption, caption text and errors in elements of the application, and gives them back', async () => {
    const app = render(`<div id="caption-box"><em>keep</em></div><input id="caption-text" value="old" placeholder="none">
      <p id="status">status</p><div id="errors" class="app-errors"><span>initial</span></div>
      <input id="field" type="file">`)
    const html = app.innerHTML
    const input = app.querySelector('#field')
    const instance = new FileUplift(input, {
      locale: 'en-US', elCaptionContainer: '#caption-box', elCaptionText: '#caption-text', elErrorContainer: '#errors', msgErrorClass: 'app-alert', maxFileSize: 1
    })
    const host = input.closest('.file-uplift')
    const errors = app.querySelector('#errors')
    expect(app.querySelector('#caption-box .file-uplift-caption')).not.toBeNull()
    expect(host.querySelector('.file-uplift-error')).toBeNull()
    expect([errors.className, errors.hidden]).toEqual(['app-errors file-uplift-error app-alert', true])
    expect([app.querySelector('#caption-text').value, app.querySelector('#caption-text').placeholder]).toEqual(['', 'Select file...'])
    expect(input.getAttribute('aria-describedby')).toBe(`${instance._uid}-caption errors`)
    await choose(input, [file('big.bin', 2048)])
    expect(errors.hidden).toBe(false)
    expect(errors.querySelector('.file-uplift-error-message').textContent).toContain('"big.bin" (2 KB)')
    await choose(input, [file('a.txt')])
    expect([errors.hidden, errors.innerHTML]).toEqual([true, '<span>initial</span>'])
    expect(app.querySelector('#caption-text').value).toBe('a.txt')
    const textCaption = render('<p id="text">old</p><input id="other" type="file">')
    const other = new FileUplift(textCaption.querySelector('#other'), { locale: 'en-US', elCaptionText: '#text', showCaption: false })
    expect(textCaption.querySelector('#text').textContent).toBe('Select file...')
    other.dispose()
    expect(textCaption.querySelector('#text').textContent).toBe('old')
    document.body.append(app)
    instance.dispose()
    expect(app.innerHTML).toBe(html)
  })
})

describe('selection without an upload route', () => {
  it('shows the name of one file, the number of several, and raises the selection events', async () => {
    const { input, host, instance } = create({}, 'multiple')
    const events = record(input, ['fileselect', 'filebatchselected', 'fileerror'])
    const a = file('a b.txt')
    await choose(input, [a])
    expect(caption(host)).toBe('a b.txt')
    expect(host.querySelector('.file-uplift-caption').title).toBe('a b.txt')
    expect(instance.getFileStack()).toEqual([a])
    expect(host.classList.contains('file-uplift-new')).toBe(false)
    expect(host.querySelector('.file-uplift-remove').hidden).toBe(false)
    await choose(input, [file('b.txt'), file('c.txt')])
    expect(caption(host)).toBe('2 files selected')
    // A new choice replaces the previous one.
    expect(instance.getFilesCount()).toBe(2)
    expect(events.map(([name, event]) => [name, event.numFiles, event.label, event.files?.length])).toEqual([
      ['fileselect', 1, 'a b.txt', undefined], ['filebatchselected', undefined, undefined, 1],
      ['fileselect', 2, 'b.txt', undefined], ['filebatchselected', undefined, undefined, 2]
    ])
  })

  it('keeps only the first file of a single field and cleans the names with slugCallback', async () => {
    const { input, host, instance } = create({ slugCallback: name => name.toUpperCase() })
    await choose(input, [file('a.txt'), file('b.txt')])
    expect(instance.getFilesCount()).toBe(1)
    expect(caption(host)).toBe('A.TXT')
  })

  it('skips a file when slugCallback returns false', async () => {
    const { input, instance } = create({ slugCallback: name => (name.startsWith('.') ? false : name) }, 'multiple')
    await choose(input, [file('.hidden'), file('b.txt')])
    expect(instance.getFileStack().map(entry => entry.name)).toEqual(['b.txt'])
  })

  it('refuses the whole selection at the first invalid file and empties the input', async () => {
    const { input, host, instance } = create({ allowedFileExtensions: ['pdf'] }, 'multiple')
    const events = record(input, ['fileerror', 'fileuploaderror', 'fileselect', 'filebatchselected'])
    const bad = file('notes.txt')
    await choose(input, [file('ok.pdf'), bad, file('other.txt')])
    expect(instance.getFilesCount()).toBe(0)
    expect(input.value).toBe('')
    expect(events.map(([name]) => name)).toEqual(['fileerror', 'fileselect'])
    const [, error] = events[0]
    expect([error.index, error.file, error.fileId, error.files.length, error.message])
      .toEqual([1, bad, '10-notestxt', 3, 'Invalid extension for file "notes.txt". Only "pdf" files are supported.'])
    expect(caption(host)).toBe('No files selected')
    expect(host.querySelector('.file-uplift-caption').title).toBe('Validation Error')
    expect(host.querySelector('.file-uplift-caption-error')).not.toBeNull()
    expect(host.classList.contains('file-uplift-has-error')).toBe(true)
    expect(input.getAttribute('aria-invalid')).toBe('true')
    const box = host.querySelector('.file-uplift-error')
    expect([box.hidden, box.querySelector('.file-uplift-error-message').textContent]).toEqual([false, error.message])
    expect(host.querySelector('.file-uplift-preview').hidden).toBe(false)
    await new Promise(resolve => setTimeout(resolve, 150))
    expect(host.querySelector('.file-uplift-live').textContent).toBe(error.message)
  })

  it('refuses too many files', async () => {
    const { input, host } = create({ maxFileCount: 1 }, 'multiple')
    const events = record(input, ['fileerror'])
    await choose(input, [file('a.txt'), file('b.txt')])
    expect(events[0][1]).toMatchObject({ index: null, file: null, message: 'Number of files selected for upload (2) exceeds maximum allowed limit of 1.' })
    expect(caption(host)).toBe('No files selected')
  })

  it('clears the field when the choice is empty, and after an error when browsing again', async () => {
    const { input, instance } = create({ maxFileSize: 1 })
    const events = record(input, ['fileclear', 'filecleared', 'fileselectnone', 'filebrowse'])
    await choose(input, [file('a.txt')])
    await choose(input, [])
    expect(instance.getFilesCount()).toBe(0)
    await choose(input, [file('big.bin', 4096)])
    input.addEventListener('click', event => event.preventDefault())
    input.click()
    expect(instance._errors).toEqual([])
    expect(events.map(([name]) => name)).toEqual(['fileclear', 'filecleared', 'fileselectnone', 'filebrowse', 'fileclear', 'filecleared'])
  })
})

describe('selection with an upload route', () => {
  it('adds the choices to the stack, without duplicates', async () => {
    const { input, host, instance } = create({ uploadUrl: '/upload' }, 'multiple')
    const a = file('a.txt')
    await choose(input, [a, file('a.txt')])
    await choose(input, [file('a.txt'), file('b.txt', 20)])
    expect(instance.getFileStack().map(entry => entry.name)).toEqual(['a.txt', 'b.txt'])
    expect(caption(host)).toBe('2 files selected')
    expect(host.querySelector('.file-uplift-drop-zone-title').hidden).toBe(true)
    expect(host.classList.contains('file-uplift-ajax-new')).toBe(false)
  })

  it('keeps the valid files, lists the errors and raises fileuploaderror', async () => {
    const { input, host, instance } = create({ uploadUrl: '/upload', maxFileSize: 1 }, 'multiple')
    const events = record(input, ['fileuploaderror', 'fileerror', 'filebatchselected'])
    await choose(input, [file('big.bin', 4096), file('a.txt'), file('huge.bin', 8192)])
    expect(instance.getFileStack().map(entry => entry.name)).toEqual(['a.txt'])
    expect(events.map(([name, event]) => [name, event.index ?? event.files.length])).toEqual([
      ['fileuploaderror', 0], ['fileuploaderror', 2], ['filebatchselected', 1]
    ])
    expect([...host.querySelectorAll('.file-uplift-error-list li')].map(node => node.textContent)).toEqual([
      'File "big.bin" (4 KB) exceeds maximum allowed upload size of 1 KB.',
      'File "huge.bin" (8 KB) exceeds maximum allowed upload size of 1 KB.'
    ])
    expect(caption(host)).toBe('a.txt')
    expect(host.querySelector('.file-uplift-caption').title).toBe('Validation Error')
    // Closing the errors keeps the files; without files it clears the field.
    host.querySelector('.file-uplift-error-close').click()
    expect([host.querySelector('.file-uplift-error').hidden, instance.getFilesCount()]).toEqual([true, 1])
    await choose(input, [file('big2.bin', 4096)])
    instance.clear()
    await choose(input, [file('big3.bin', 4096)])
    host.querySelector('.file-uplift-error-close').click()
    expect(host.classList.contains('file-uplift-ajax-new')).toBe(true)
  })

  it('raises no filebatchselected when every new file is refused', async () => {
    const { input } = create({ uploadUrl: '/upload', allowedFileTypes: ['image'] })
    const events = record(input, ['fileuploaderror', 'fileselect', 'filebatchselected'])
    await choose(input, [file('a.txt')])
    expect(events.map(([name]) => name)).toEqual(['fileuploaderror', 'fileselect'])
    expect(events[0][1].message).toBe('Invalid type for file "a.txt". Only "image" files are supported.')
  })

  it('counts the files waiting against maxFileCount, or replaces them with autoReplace', async () => {
    const strict = create({ uploadUrl: '/upload', maxFileCount: 2 }, 'multiple')
    await choose(strict.input, [file('a.txt'), file('b.txt')])
    await choose(strict.input, [file('c.txt')])
    expect(strict.instance.getFilesCount()).toBe(2)
    expect(strict.host.querySelector('.file-uplift-error-list').textContent).toBe('Number of files selected for upload (3) exceeds maximum allowed limit of 2.')
    const replace = create({ uploadUrl: '/upload', maxFileCount: 2, autoReplace: true }, 'multiple')
    await choose(replace.input, [file('a.txt'), file('b.txt')])
    await choose(replace.input, [file('c.txt')])
    expect(replace.instance.getFileStack().map(entry => entry.name)).toEqual(['c.txt'])
    await choose(replace.input, [file('d.txt'), file('e.txt'), file('f.txt')])
    expect(replace.host.querySelector('.file-uplift-error-list').textContent).toBe('Number of files selected for upload (3) exceeds maximum allowed limit of 2.')
  })

  it('replaces the file of a single field', async () => {
    const { input, instance } = create({ uploadUrl: '/upload' })
    await choose(input, [file('a.txt')])
    await choose(input, [file('b.txt')])
    expect(instance.getFileStack().map(entry => entry.name)).toEqual(['b.txt'])
  })

  it('takes dropped files, refuses folders and highlights the zone while dragging', async () => {
    const { input, host, instance } = create({ uploadUrl: '/upload' }, 'multiple')
    const zone = host.querySelector('.file-uplift-drop-zone')
    const events = record(input, ['filefoldererror', 'fileselectnone', 'filebatchselected'])
    const over = new Event('dragover', { cancelable: true })
    Object.defineProperty(over, 'dataTransfer', { value: { types: ['Files'], dropEffect: 'none' } })
    zone.dispatchEvent(over)
    expect([over.defaultPrevented, over.dataTransfer.dropEffect, zone.classList.contains('file-uplift-highlighted')]).toEqual([true, 'copy', true])
    zone.dispatchEvent(new Event('dragleave'))
    expect(zone.classList.contains('file-uplift-highlighted')).toBe(false)
    const text = new Event('dragenter', { cancelable: true })
    Object.defineProperty(text, 'dataTransfer', { value: { types: ['text/plain'], dropEffect: 'copy' } })
    zone.dispatchEvent(text)
    expect([text.dataTransfer.dropEffect, zone.classList.contains('file-uplift-highlighted')]).toEqual(['none', false])
    await drop(zone, [file('a.txt')], { folders: 2 })
    expect(instance.getFilesCount()).toBe(1)
    expect(events.map(([name, event]) => [name, event.folders ?? event.files.length])).toEqual([['filefoldererror', 2], ['filebatchselected', 1]])
    expect(host.querySelector('.file-uplift-error-list').textContent).toBe('Drag & drop files only! 2 folder(s) dropped were skipped.')
    await drop(zone, [], { folders: 1 })
    expect(events.map(([name]) => name).slice(2)).toEqual(['filefoldererror', 'fileselectnone'])
    await drop(zone, [file('b.txt')], { types: ['text/plain'] })
    expect(instance.getFilesCount()).toBe(1)
  })

  it('ignores drags, drops and clicks on a disabled field', async () => {
    const { input, host, instance } = create({ uploadUrl: '/upload', browseOnZoneClick: true }, 'disabled')
    const zone = host.querySelector('.file-uplift-drop-zone')
    expect(host.classList.contains('file-uplift-disabled')).toBe(true)
    expect(host.querySelector('.file-uplift-remove').disabled).toBe(true)
    const over = new Event('dragover', { cancelable: true })
    Object.defineProperty(over, 'dataTransfer', { value: { types: ['Files'], dropEffect: 'copy' } })
    zone.dispatchEvent(over)
    expect(over.dataTransfer.dropEffect).toBe('none')
    await drop(zone, [file('a.txt')])
    expect(instance.getFilesCount()).toBe(0)
    let clicks = 0
    input.addEventListener('click', () => clicks++)
    zone.click()
    expect(clicks).toBe(0)
  })
})

describe('clear and dispose', () => {
  it('clears unless fileclear is canceled, and shows the reason', async () => {
    const { input, host, instance } = create({}, 'multiple')
    await choose(input, [file('a.txt')])
    let reason = null
    input.addEventListener('fileclear.file-uplift', event => {
      if (reason) {
        event.preventDefault()
        event.message = reason
      }
    })
    reason = 'Not now.'
    instance.clear()
    expect(instance.getFilesCount()).toBe(1)
    expect(host.querySelector('.file-uplift-error-message').textContent).toBe('Not now.')
    reason = ''
    instance.clear()
    expect(instance.getFilesCount()).toBe(0)
    expect(caption(host)).toBe('Select files...')
    expect(host.classList.contains('file-uplift-new')).toBe(true)
  })

  it('gives the focus back to the field after the clear button', async () => {
    const { input, host } = create()
    await choose(input, [file('a.txt')])
    const remove = host.querySelector('.file-uplift-remove')
    remove.focus()
    remove.click()
    expect(document.activeElement).toBe(input)
    const other = create({ focusCaptionOnClear: false })
    await choose(other.input, [file('a.txt')])
    other.host.querySelector('.file-uplift-remove').click()
    expect(document.activeElement).not.toBe(other.input)
  })

  it('keeps the focus of the input when the field is created, and stops after dispose', async () => {
    const input = render('<input id="field" type="file">').querySelector('#field')
    input.focus()
    const instance = new FileUplift(input)
    expect(document.activeElement).toBe(input)
    instance.dispose()
    expect([instance.getFilesCount(), instance.getFileStack()]).toEqual([0, []])
    instance.clear()
  })

  it('stops a selection disposed while it was running', async () => {
    const { input, instance } = create({ maxFileSize: 1 })
    input.addEventListener('fileerror.file-uplift', () => instance.dispose())
    const events = record(input, ['fileselect'])
    await choose(input, [file('big.bin', 4096)])
    expect(events).toEqual([])
  })
})
