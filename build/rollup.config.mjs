import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import terser from '@rollup/plugin-terser'
import banner from './banner.mjs'

const path = relative => fileURLToPath(new URL(relative, import.meta.url))
const metadataPath = path('../package.json')
const metadata = JSON.parse(readFileSync(metadataPath, 'utf8'))
const version = () => ({
  name: 'package-version',
  load(id) { if (id === metadataPath) return `export default ${JSON.stringify({ version: metadata.version })}` }
})
const outputOptions = minify => ({
  sourcemap: true,
  banner: banner(),
  plugins: minify ? [terser({ format: { comments: /^!/ } })] : []
})

// ESM and CommonJS modules. Optional entries (the jQuery adapter, as in Super Select)
// are added to `input` when they exist, so that they share chunks with the core.
const modules = ['es', 'cjs'].flatMap(format => [false, true].map(minify => ({
  input: { 'file-uplift': path('../js/index.esm.js') },
  plugins: [version()],
  output: {
    dir: path('../dist/js'), format,
    entryFileNames: `[name]${format === 'es' ? '.esm' : ''}${minify ? '.min' : ''}.${format === 'es' ? 'mjs' : 'cjs'}`,
    chunkFileNames: `chunks/[name]-[hash].${format === 'es' ? 'mjs' : 'cjs'}`,
    ...outputOptions(minify)
  }
})))

// UMD build for pages that load plain scripts: exposes `window.fileUplift`.
const umd = [{ filename: 'file-uplift' }].map(({ filename }) => ({
  input: path('../js/index.umd.js'),
  plugins: [version()],
  output: [false, true].map(minify => ({
    file: path(`../dist/js/${filename}${minify ? '.min' : ''}.js`),
    format: 'umd', name: 'fileUplift', exports: 'default',
    ...outputOptions(minify)
  }))
}))

export default [...modules, ...umd]
