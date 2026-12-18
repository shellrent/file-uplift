// Drag and drop of files (GH-2): the content of a drop, the folders and the guard of the
// document, with objects shaped as the DataTransfer of the browsers.
import { describe, expect, it } from 'vitest'
import { guardDrop, hasFiles, readDrop, registerZone } from '../../js/src/field/drop.js'

const item = (file, directory = false) => ({ kind: 'file', getAsFile: () => file, webkitGetAsEntry: () => ({ isDirectory: directory }) })
const transfer = (items, files = items.map(entry => entry.getAsFile())) => ({ types: ['Files'], items, files })
const event = (type, { target = { closest: () => null }, dataTransfer = transfer([]), defaultPrevented = false } = {}) => ({
  type, target, dataTransfer, defaultPrevented, prevented: false,
  preventDefault() {
    this.prevented = true
  }
})

describe('readDrop', () => {
  it('separates the files from the folders', () => {
    const a = { name: 'a.txt' }
    const b = { name: 'b.txt' }
    expect(readDrop(transfer([item(a), item({ name: 'dir' }, true), item(b), item(null)]))).toEqual({ files: [a, b], folders: 1 })
  })

  it('ignores the items that are not files', () => {
    const a = { name: 'a.txt' }
    expect(readDrop(transfer([{ kind: 'string' }, item(a)], [a]))).toEqual({ files: [a], folders: 0 })
  })

  it('falls back on the files without entries', () => {
    const a = { name: 'a.txt' }
    expect(readDrop({ items: [{ kind: 'file', getAsFile: () => a }], files: [a] })).toEqual({ files: [a], folders: 0 })
    expect(readDrop({ files: [a] })).toEqual({ files: [a], folders: 0 })
    expect(readDrop(null)).toEqual({ files: [], folders: 0 })
  })

  it('tells drags of files from the others', () => {
    expect(hasFiles({ dataTransfer: { types: ['text/plain', 'Files'] } })).toBe(true)
    expect(hasFiles({ dataTransfer: { types: ['text/plain'] } })).toBe(false)
    expect(hasFiles({})).toBe(false)
  })
})

describe('guardDrop', () => {
  it('acts only while a drop zone exists', () => {
    const idle = event('drop')
    guardDrop(idle)
    expect(idle.prevented).toBe(false)
    const forget = registerZone({ isConnected: true })
    const dragover = event('dragover', { dataTransfer: { ...transfer([]), dropEffect: 'copy' } })
    guardDrop(dragover)
    expect([dragover.prevented, dragover.dataTransfer.dropEffect]).toEqual([true, 'none'])
    const drop = event('drop')
    guardDrop(drop)
    expect([drop.prevented, drop.dataTransfer.dropEffect]).toEqual([true, undefined])
    forget()
    const after = event('drop')
    guardDrop(after)
    expect(after.prevented).toBe(false)
    // A zone removed from the page without dispose() does not count (GH-4).
    const removed = registerZone({ isConnected: false })
    const orphan = event('drop')
    guardDrop(orphan)
    expect(orphan.prevented).toBe(false)
    removed()
  })

  it('leaves drops already handled, drags without files and native file fields alone', () => {
    const forget = registerZone({ isConnected: true })
    const handled = event('drop', { defaultPrevented: true })
    const text = event('drop', { dataTransfer: { types: ['text/plain'] } })
    const native = event('drop', { target: { closest: selector => (selector === 'input[type="file"]' ? {} : null) } })
    const plain = event('drop', { target: {} })
    for (const candidate of [handled, text, native, plain]) guardDrop(candidate)
    expect([handled, text, native, plain].map(candidate => candidate.prevented)).toEqual([false, false, false, true])
    forget()
  })
})
