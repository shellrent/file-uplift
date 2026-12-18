import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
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

  it('configures the theme through the pkg: importer of Sass, as an application does (GH-5)', () => {
    // A package directory with a link to this repository, as node_modules would have it.
    const project = mkdtempSync(join(tmpdir(), 'file-uplift-sass-'))
    try {
      mkdirSync(join(project, 'node_modules', '@shellrent'), { recursive: true })
      symlinkSync(fileURLToPath(new URL('../../', import.meta.url)), join(project, 'node_modules', '@shellrent', 'file-uplift'), 'dir')
      const result = sass.compileString('@use "pkg:@shellrent/file-uplift" with ($primary: #125a42, $drop-zone-min-height: 6rem);', {
        importers: [new sass.NodePackageImporter(project)]
      })
      expect(result.css).toContain('#125a42')
      expect(result.css).toContain('--file-uplift-drop-zone-min-height: 6rem')
    } finally {
      rmSync(project, { recursive: true, force: true })
    }
  })

  const css = sass.compile(fileURLToPath(new URL(entries[0], directory))).css
  const bootstrap = sass.compile(fileURLToPath(new URL(entries[2], directory))).css

  it('embeds the SVG icons encoded, painted with masks (GH-5)', () => {
    const icons = [...css.matchAll(/--file-uplift-(browse|remove|file|error|close|upload|cancel)-icon: (url\([^;]+\))/g)]
    expect(icons.map(([, name]) => name).sort()).toEqual(['browse', 'cancel', 'close', 'error', 'file', 'remove', 'upload'])
    for (const [, , url] of icons) {
      expect(url).toMatch(/^url\("data:image\/svg\+xml,/)
      expect(url).not.toMatch(/[<>#]/)
    }
    expect(css).toMatch(/mask: var\(--file-uplift-icon-image\)/)
  })

  it('turns motion off, keeps the states with forced colors and enlarges the controls on touch (GH-5)', () => {
    const root = postcss.parse(css)
    const media = name => root.nodes.filter(node => node.type === 'atrule' && node.name === 'media' && node.params.includes(name)).map(node => node.toString()).join('\n')
    expect(media('prefers-reduced-motion: reduce')).toMatch(/transition: none[\s\S]*animation: none/)
    const forced = media('forced-colors: active')
    for (const selector of ['.file-uplift-icon', '.file-uplift-button:focus-visible', '.file-uplift-drop-zone.file-uplift-highlighted', '.file-uplift-progress-bar', '.file-uplift-progress-error']) {
      expect(forced).toContain(selector)
    }
    expect(media('pointer: coarse')).toContain('min-height: var(--file-uplift-touch-target-size)')
  })

  it('gives the sizes their tokens and the Bootstrap variant the values of Bootstrap 5.3 (GH-5)', () => {
    expect(css).toMatch(/\.file-uplift-sm \{[^}]*--file-uplift-input-padding-y: 0\.25rem/)
    expect(css).toMatch(/\.file-uplift-lg \{[^}]*--file-uplift-field-font-size: 1\.25em/)
    for (const value of ['#0d6efd', '#6c757d', '#0b5ed7', 'light-dark(#dee2e6, #495057)', '--file-uplift-progress-height: 1rem', 'rgba(13, 110, 253, 0.25)']) {
      expect(bootstrap).toContain(value)
    }
  })

  it('documents every token of the theme in the style contract (GH-5)', () => {
    const contract = readFileSync(new URL('../../docs/style-contract.md', import.meta.url), 'utf8')
    const all = css + bootstrap
    const declared = new Set([...all.matchAll(/(--file-uplift-[\w-]+):/g)].map(([, name]) => name))
    const used = new Set([...all.matchAll(/var\((--file-uplift-[\w-]+)/g)].map(([, name]) => name))
    const missing = [...new Set([...declared, ...used])].filter(name => !contract.includes(`\`${name}\``))
    expect(missing).toEqual([])
  })
})
