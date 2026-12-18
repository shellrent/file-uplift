// Which preview a file gets (GH-6): category, content or icon, icons by extension and the
// content templates, as pure functions.
import { describe, expect, it } from 'vitest'
import { canPreview, categoryOf, DEFAULT_PREVIEW_TYPES, fillTemplate, iconFor, readsText } from '../../js/src/preview/types.js'
import { DEFAULT_FILE_TYPE_SETTINGS } from '../../js/src/util/validation.js'

const settings = DEFAULT_FILE_TYPE_SETTINGS
const file = (name, type = '', size = 10) => ({ name, type, size })

describe('categoryOf', () => {
  it('finds the category of the original, the allowed types first', () => {
    expect(categoryOf(file('a.png', 'image/png'), { settings })).toBe('image')
    expect(categoryOf(file('a.html', 'text/html'), { settings })).toBe('html')
    expect(categoryOf(file('a.txt', 'text/plain'), { settings })).toBe('text')
    expect(categoryOf(file('a', 'application/text-plain'), { settings })).toBe('text')
    expect(categoryOf(file('a.pdf', 'application/pdf'), { settings })).toBe('pdf')
    expect(categoryOf(file('a.mp4', 'video/mp4'), { settings })).toBe('video')
    expect(categoryOf(file('a.ogg', 'audio/ogg'), { settings })).toBe('audio')
    expect(categoryOf(file('a.docx', ''), { settings })).toBe('office')
    expect(categoryOf(file('a.zip', 'application/zip'), { settings })).toBe('other')
    // `object` matches every file: only when it is allowed.
    expect(categoryOf(file('a.zip', 'application/zip'), { settings, allowedPreviewTypes: ['object'] })).toBe('object')
    // The types allowed first: an HTML file read as text.
    expect(categoryOf(file('a.html', 'text/html'), { settings, allowedPreviewTypes: ['text'] })).toBe('text')
  })
})

describe('canPreview', () => {
  const can = (target, options = {}) => canPreview(target, categoryOf(target, { settings, allowedPreviewTypes: options.allowedPreviewTypes ?? null }), { maxFilePreviewSize: 25600, ...options })

  it('shows the content of the default types, not of the others', () => {
    expect(DEFAULT_PREVIEW_TYPES).toEqual(['image', 'html', 'text', 'video', 'audio', 'pdf'])
    expect(can(file('a.png', 'image/png'))).toBe(true)
    expect(can(file('a.docx'))).toBe(false)
    expect(can(file('a.zip', 'application/zip'))).toBe(false)
  })

  it('follows allowedPreviewTypes, MIME types and extensions', () => {
    expect(can(file('a.png', 'image/png'), { allowedPreviewTypes: false })).toBe(false)
    expect(can(file('a.png', 'image/png'), { allowedPreviewTypes: ['text'] })).toBe(false)
    expect(can(file('a.docx', 'application/msword'), { allowedPreviewTypes: true })).toBe(true)
    expect(can(file('a.png', 'image/png'), { allowedPreviewTypes: false, allowedPreviewMimeTypes: ['image/png'] })).toBe(true)
    expect(can(file('a.PNG', 'image/png'), { allowedPreviewTypes: false, allowedPreviewExtensions: ['png'] })).toBe(true)
  })

  it('refuses the disabled types, MIME types, extensions and the files too large, unless always previewed', () => {
    expect(can(file('a.png', 'image/png'), { disabledPreviewTypes: ['image'] })).toBe(false)
    expect(can(file('a.png', 'image/png'), { disabledPreviewMimeTypes: ['image/png'] })).toBe(false)
    expect(can(file('a.exe.png', 'image/png'), { disabledPreviewExtensions: ['png'] })).toBe(false)
    expect(can(file('a.png', 'image/png', 2048), { maxFilePreviewSize: 1 })).toBe(false)
    expect(can(file('a.png', 'image/png', 2048), { maxFilePreviewSize: 1, alwaysPreviewFileExtensions: ['PNG'] })).toBe(true)
    expect(can(file('a.png', 'image/png', 2048), { maxFilePreviewSize: 0 })).toBe(true)
    expect(canPreview(file('a.bin'), 'other', { alwaysPreviewFileExtensions: ['bin'] })).toBe(false)
  })
})

describe('icons and templates', () => {
  it('chooses the icon by extension', () => {
    const options = { previewFileIconSettings: { pdf: '<i>pdf</i>', doc: '<i>doc</i>' }, previewFileExtSettings: { doc: extension => /^docx?$/i.test(extension) } }
    expect(iconFor('a.pdf', options)).toBe('<i>pdf</i>')
    expect(iconFor('a.PDF', options)).toBe('<i>pdf</i>')
    expect(iconFor('a.DOCX', options)).toBe('<i>doc</i>')
    expect(iconFor('a.zip', options)).toBeNull()
    expect(iconFor('noextension', options)).toBeNull()
    expect(iconFor('a.pdf')).toBeNull()
  })

  it('reads text and HTML as text', () => {
    expect(['text', 'html', 'image', 'other'].map(readsText)).toEqual([true, true, false, false])
  })

  it('fills the tokens of a template with escaped values, raw ones as they are', () => {
    expect(fillTemplate('<b title="{caption}">{data}</b> {missing} {empty}', { caption: '"x" & <y>', data: { raw: '<i>ok</i>' }, empty: null }))
      .toBe('<b title="&quot;x&quot; &amp; &lt;y&gt;"><i>ok</i></b> {missing} {empty}')
  })
})
