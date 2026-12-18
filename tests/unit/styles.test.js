import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import * as sass from 'sass'
import postcss from 'postcss'

const directory = new URL('../../scss/', import.meta.url)
const entries = ['file-uplift.scss', 'file-uplift.rtl.scss', 'themes/bootstrap/bootstrap.scss', 'themes/bootstrap/bootstrap.rtl.scss']

describe('standalone styles', () => {
  for (const entry of entries) {
    it(`${entry} compiles only scoped selectors and resolved namespaced variables`, () => {
      const result = sass.compile(fileURLToPath(new URL(entry, directory)), { sourceMap: true })
      const root = postcss.parse(result.css)
      const properties = new Set()
      root.walkRules(rule => {
        // The steps of an animation have no selector: the name of the animation is namespaced.
        if (rule.parent?.type === 'atrule' && /keyframes$/.test(rule.parent.name)) {
          expect(rule.parent.params).toMatch(/^file-uplift-/)
          return
        }
        expect(rule.selector).toMatch(/file-uplift/)
        expect(rule.selector).not.toMatch(/\.(?:btn|form-control|progress|show|disabled|active|file-input|kv-[\w-]+)(?![\w-])/)
      })
      root.walkDecls(declaration => {
        if (declaration.prop.startsWith('--')) {
          expect(declaration.prop).toMatch(/^--file-uplift-/)
          properties.add(declaration.prop)
        }
      })
      root.walkDecls(declaration => {
        for (const [, variable, ending] of declaration.value.matchAll(/var\((--[\w-]+)\s*([,)])/g)) {
          expect(variable).toMatch(/^--file-uplift-/)
          if (ending === ')') {
            expect(properties.has(variable), `Missing default or fallback for ${variable}`).toBe(true)
          }
        }
      })
      expect(result.css).not.toMatch(/--(?:bs|cui)-/)
      expect(result.sourceMap.sources.length).toBeGreaterThan(0)
    })
  }

  it('declares no custom property in terms of itself', () => {
    const root = postcss.parse(sass.compile(fileURLToPath(new URL(entries[0], directory))).css)
    root.walkDecls(/^--/, declaration => {
      expect(declaration.value, declaration.prop).not.toMatch(new RegExp(`var\\(${declaration.prop}[,)]`))
    })
  })

  it('allows Sass configuration of the defaults', () => {
    const result = sass.compileString('@use "file-uplift" with ($primary: #125a42, $line-height: 1.25);', {
      loadPaths: [fileURLToPath(directory)]
    })
    expect(result.css).toContain('line-height: 1.25')
  })

  it('gives the RTL entries their direction', () => {
    const ltr = sass.compile(fileURLToPath(new URL(entries[0], directory))).css
    const rtl = sass.compile(fileURLToPath(new URL(entries[1], directory))).css
    expect(ltr).not.toContain('direction: rtl')
    expect(rtl).toContain('direction: rtl')
  })
})
