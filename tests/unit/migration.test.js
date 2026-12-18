// The public migration guide covers the requirements (GH-9): every option, text, method and
// event of their tables, and everything the component has, is named in the guide.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { FileUplift } from '../../js/index.esm.js'
import { dictionaries } from '../../js/src/util/labels.js'

const read = name => readFileSync(new URL(`../../docs/${name}`, import.meta.url), 'utf8')
const guide = read('migration.md')
// `name`, `name(arguments)` or `name: value`.
const names = text => [...text.matchAll(/`([a-zA-Z]+)(?:\([^`]*\)|: [^`]*)?`/g)].map(match => match[1])
const named = new Set(names(guide))
const missing = list => [...new Set(list)].filter(name => !named.has(name))

describe('migration guide', () => {
  it('names every option, text, method and event of the requirements', () => {
    const tables = read('feature-parity.md').split('## Intended differences')[0]
    // The first cell of each row: the names, without the headers.
    const rows = [...tables.matchAll(/^\| ([^|]+) \|/gm)].map(match => match[1]).filter(cell => cell.includes('`'))
    expect(rows.length).toBeGreaterThan(90)
    expect(missing(rows.flatMap(names))).toEqual([])
  })

  it('names every text, method and event of the component', () => {
    expect(missing(Object.keys(dictionaries.en))).toEqual([])
    expect(missing(FileUplift.EVENTS)).toEqual([])
    const methods = Object.getOwnPropertyNames(FileUplift.prototype).filter(name => !name.startsWith('_') && name !== 'constructor')
    expect(missing(methods)).toEqual([])
    expect(missing(Object.keys(FileUplift.Default).filter(name => name !== 'labels'))).toEqual([])
  })

  it('does not mention the internal documents', () => {
    expect(guide).not.toMatch(/manager-migration|feature-parity|ai-project-context|\bManager\b/)
  })
})
