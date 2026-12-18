import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import * as api from '../../js/index.esm.js'
import umd from '../../js/index.umd.js'
import jqueryUmd from '../../js/index.jquery.umd.js'
import { registerJQuery } from '../../js/jquery.js'
import metadata from '../../package.json' with { type: 'json' }

const EXPORTS = ['FileUplift', 'VERSION', 'init']
const root = new URL('../../', import.meta.url).pathname
const files = directory => readdirSync(directory).flatMap(name => {
  const path = join(directory, name)
  return statSync(path).isDirectory() ? files(path) : [path]
})

describe('public API', () => {
  it('can be imported without a DOM; instances and init() need one', () => {
    expect(typeof window).toBe('undefined')
    expect(typeof document).toBe('undefined')
    expect(api.VERSION).toBe(metadata.version)
    expect(api.FileUplift.VERSION).toBe(metadata.version)
    expect(() => new api.FileUplift('#field')).toThrow(/File Uplift requires a browser DOM to create an instance/)
    expect(() => api.init()).toThrow(/File Uplift requires a browser DOM to initialize the markup/)
  })

  it('derives the identity from NAME', () => {
    const { FileUplift } = api
    expect([FileUplift.NAME, FileUplift.DATA_KEY, FileUplift.EVENT_KEY, FileUplift.eventName('fileuploaded')])
      .toEqual(['file-uplift', 'file-uplift', '.file-uplift', 'fileuploaded.file-uplift'])
  })

  it('exports the same API from ESM and from the UMD container, named exports only', () => {
    expect(Object.keys(api).sort()).toEqual(EXPORTS)
    expect(Object.keys(umd).sort()).toEqual(EXPORTS)
    for (const name of EXPORTS) {
      expect(umd[name]).toBe(api[name])
    }
  })

  it('keeps the jQuery adapter in an entry of its own, which can be imported without a DOM', () => {
    expect(Object.keys(jqueryUmd).sort()).toEqual([...EXPORTS, 'registerJQuery'])
    expect(jqueryUmd.FileUplift).toBe(api.FileUplift)
    expect(() => registerJQuery({})).toThrow(/A jQuery instance is required/)
    const jQuery = Object.assign(() => {}, { fn: { jquery: '4.0.0' }, Event: () => {} })
    expect(() => registerJQuery(jQuery)).toThrow(/requires a browser DOM/)
    expect(metadata.exports['./jquery'].import.default).toBe('./dist/js/file-uplift.jquery.esm.mjs')
    expect(metadata.peerDependenciesMeta.jquery.optional).toBe(true)
    expect(metadata.dependencies).toBeUndefined()
  })

  it('keeps the core free of jQuery', () => {
    const core = [...files(join(root, 'js/src')), join(root, 'js/index.esm.js'), join(root, 'js/index.umd.js')]
    expect(core.filter(file => /jquery/i.test(readFileSync(file, 'utf8'))).map(file => file.slice(root.length))).toEqual([])
  })
})
