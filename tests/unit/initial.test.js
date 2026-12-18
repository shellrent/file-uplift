// The files already on the server (GH-7), as pure functions: entries, URLs, tags, attributes.
import { describe, expect, it } from 'vitest'
import { contentsOf, deleteTargetOf, downloadUrlFor, fillTags, frameAttributes, initialEntries, initialEntry, isSafeUrl, previewOf } from '../../js/src/preview/initial.js'

describe('initial entries', () => {
  it('reads initialPreview as an array or as a string split by the delimiter', () => {
    expect(contentsOf(['a', null, 2])).toEqual(['a', '', '2'])
    expect(contentsOf('a*$$*b')).toEqual(['a', 'b'])
    expect(contentsOf('a|b', '|')).toEqual(['a', 'b'])
    expect(contentsOf('')).toEqual([])
    expect(contentsOf(null)).toEqual([])
  })

  it('builds an entry with its configuration, tags, name, category and data mode', () => {
    expect(initialEntry('<img>', { caption: 'a.png', key: 1 }, { '{x}': 'y' })).toMatchObject({
      initial: true, file: null, content: '<img>', name: 'a.png', asData: false, category: 'image', tags: { '{x}': 'y' }, status: 'initial'
    })
    expect(initialEntry('t', { filename: 'b.txt', type: 'text', previewAsData: true }, null, { asData: false })).toMatchObject({ name: 'b.txt', category: 'text', asData: true, tags: null })
    expect(initialEntry('x', 'nope')).toMatchObject({ config: {}, name: '' })
    const entries = initialEntries({ initialPreview: ['a', '', 'c'], initialPreviewConfig: [{ caption: 'A' }], initialPreviewAsData: true, initialPreviewFileType: 'pdf' })
    expect(entries.map(entry => [entry.content, entry.name, entry.asData, entry.category])).toEqual([['a', 'A', true, 'pdf'], ['c', '', true, 'pdf']])
    expect(previewOf(entries)).toEqual({ content: ['a', 'c'], config: [{ caption: 'A' }, {}], tags: [{}, {}] })
  })
})

describe('URLs', () => {
  const entry = config => initialEntry('x', config)

  it('fills the download URL with the key and the file name, and refuses unsafe ones', () => {
    expect(downloadUrlFor(entry({ key: 'a b', filename: 'c d.pdf' }), { initialPreviewDownloadUrl: '/files/{key}/{filename}' })).toBe('/files/a%20b/c%20d.pdf')
    expect(downloadUrlFor(entry({ downloadUrl: '/own', key: 1 }), { initialPreviewDownloadUrl: '/global' })).toBe('/own')
    expect(downloadUrlFor(entry({ downloadUrl: false }), { initialPreviewDownloadUrl: '/global' })).toBeNull()
    expect(downloadUrlFor(entry({}))).toBeNull()
    expect(downloadUrlFor(entry({ downloadUrl: 'javascript:alert(1)' }))).toBeNull()
    expect(isSafeUrl('data:image/png;base64,AAAA')).toBe(true)
    expect(isSafeUrl('data:text/html;base64,AAAA')).toBe(false)
    expect(isSafeUrl(7)).toBe(false)
  })

  it('deletes with the URL of the file or deleteUrl, and its key', () => {
    expect(deleteTargetOf(entry({ key: 0, url: '/del' }))).toEqual({ url: '/del', key: 0 })
    expect(deleteTargetOf(entry({ key: 'k' }), { deleteUrl: '/global' })).toEqual({ url: '/global', key: 'k' })
    expect(deleteTargetOf(entry({ url: '/del' }))).toBeNull()
    expect(deleteTargetOf(entry({ key: 1 }))).toBeNull()
  })
})

describe('tags and attributes', () => {
  it('fills the thumb tags escaped', () => {
    expect(fillTags('<b>{title}</b> {title} {other}', { '{title}': '<i>"x"</i>' })).toBe('<b>&lt;i&gt;&quot;x&quot;&lt;/i&gt;</b> &lt;i&gt;&quot;x&quot;&lt;/i&gt; {other}')
    expect(fillTags('a', null)).toBe('a')
  })

  it('keeps only title, data-* and aria-* among frameAttr', () => {
    expect(frameAttributes({ frameAttr: { title: 'T', 'data-id': 3, 'aria-label': 'L', onclick: 'x()', style: 'color:red', 'data-file-uplift-x': 1 } }))
      .toEqual([['title', 'T'], ['data-id', '3'], ['aria-label', 'L']])
    expect(frameAttributes({})).toEqual([])
  })
})
