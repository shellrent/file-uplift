import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { dictionaries, formatLabel, getLabels, label, validateLabels } from '../../js/src/util/labels.js'

// The keys of the original 4.4.7, from the sources when `npm run originals` has run.
const ORIGINAL = new URL('../../.cache/originals/bootstrap-fileinput@4.4.7/js/', import.meta.url)
const originalKeys = async () => {
  try {
    const source = await readFile(new URL('locales/it.js', ORIGINAL), 'utf8')
    return [...source.matchAll(/^ {8,12}'?(\w+)'?:/gm)].map(match => match[1])
  } catch {
    return null
  }
}

describe('interface labels', () => {
  it('has the same keys and groups in English and Italian, all plain non-empty texts', () => {
    const { en, it: italian } = dictionaries
    expect(Object.keys(italian)).toEqual(Object.keys(en))
    for (const [key, value] of Object.entries(en)) {
      if (typeof value === 'object') {
        expect(Object.keys(italian[key]), key).toEqual(Object.keys(value))
      }
    }
    const texts = [en, italian].flatMap(dictionary => Object.values(dictionary).flatMap(value => (typeof value === 'object' ? Object.values(value) : [value])))
    for (const text of texts) {
      expect(text.trim()).not.toBe('')
      // No markup or entities of the original: the texts are inserted as text.
      expect(text).not.toMatch(/<[a-z/]|&[a-z]+;/i)
    }
  })

  it('covers every text of the Italian locale of bootstrap-fileinput 4.4.7', async () => {
    const keys = await originalKeys()
    if (!keys) return // The originals are downloaded only locally (npm run originals).
    const own = Object.entries(dictionaries.it).flatMap(([key, value]) => [key, ...(typeof value === 'object' ? Object.keys(value) : [])])
    // `flash` is not a file type of File Uplift.
    expect(keys.filter(key => !own.includes(key))).toEqual(['flash'])
  })

  it('selects Italian and falls back to English for other locales', () => {
    expect(getLabels({ locale: 'it-CH' }).browseLabel).toBe('Sfoglia…')
    expect(getLabels({ locale: 'it' }).msgFileTypes.image).toBe('immagine')
    expect(getLabels({ locale: 'fr-FR' }).browseLabel).toBe('Browse …')
    expect(getLabels({ locale: 'en-US' }).msgSelected).toBe('{n} {files} selected')
    expect(label({ locale: 'it-IT' }, 'removeLabel')).toBe('Rimuovi')
  })

  it('replaces single keys and single texts of a group, isolated from later changes of the input object', () => {
    const input = { locale: 'it-IT', labels: { browseLabel: 'Scegli…', msgFileTypes: { image: 'foto' } } }
    const config = validateLabels(input)
    input.labels.browseLabel = 'Changed'
    input.labels.msgFileTypes.image = 'Changed'
    const labels = getLabels(config)
    expect(labels.browseLabel).toBe('Scegli…')
    expect(labels.msgFileTypes).toEqual({ ...dictionaries.it.msgFileTypes, image: 'foto' })
    expect(labels.removeLabel).toBe('Rimuovi')
    expect(getLabels({ ...config, locale: 'en-US' }).msgFileTypes.text).toBe('text')
    // The dictionaries are not changed.
    expect(dictionaries.it.msgFileTypes.image).toBe('immagine')
  })

  it('rejects unknown, empty and non-string labels and invalid locales', () => {
    for (const labels of [{ unknown: 'x' }, { browseLabel: '' }, { browseLabel: '  ' }, { removeLabel: 42 },
      { msgFileTypes: 'image' }, { msgFileTypes: { flash: 'flash' } }, { ajaxOperations: { uploadThumb: '' } }, { browseLabel: { a: 'b' } }]) {
      expect(() => validateLabels({ locale: 'it-IT', labels })).toThrow(RangeError)
    }
    expect(() => validateLabels({ locale: 'not a locale', labels: {} })).toThrow(RangeError)
    expect(validateLabels({ locale: 'default' }).labels).toEqual({})
  })
})

describe('placeholders', () => {
  it('fills the named placeholders as text and leaves the others', () => {
    expect(formatLabel(dictionaries.en.msgSizeTooLarge, { name: '<img src=x onerror=alert(1)>.png', size: 9100.5, maxSize: 9000 }))
      .toBe('File "<img src=x onerror=alert(1)>.png" (9100.5 KB) exceeds maximum allowed upload size of 9000 KB.')
    expect(formatLabel('{n} {files} selected', { n: 0, files: 'files' })).toBe('0 files selected')
    expect(formatLabel('{n} of {m} {unknown}', { n: 1, m: null, unknown: undefined })).toBe('1 of {m} {unknown}')
    expect(formatLabel('{constructor} {toString}', {})).toBe('{constructor} {toString}')
    expect(formatLabel('{name}', { name: '{size}', size: 1 })).toBe('{size}')
    expect(formatLabel('Done')).toBe('Done')
  })
})
