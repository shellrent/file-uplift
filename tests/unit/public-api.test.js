import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import * as api from '../../js/index.esm.js'

describe('public API', () => {
  it('exposes the package version from package.json', async () => {
    const metadata = JSON.parse(await readFile(new URL('../../package.json', import.meta.url), 'utf8'))
    expect(api.VERSION).toBe(metadata.version)
  })

  it('exposes only named exports', () => {
    expect(Object.keys(api)).not.toContain('default')
  })
})
