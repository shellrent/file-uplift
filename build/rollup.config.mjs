import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import terser from '@rollup/plugin-terser'
import banner from './banner.mjs'

const path = relative => fileURLToPath(new URL(relative, import.meta.url))
const metadataPath = path('../package.json')
const metadata = JSON.parse(readFileSync(metadataPath, 'utf8'))
// Rollup 5 adds the import attributes to the module ids: `package.json?attributes=…`.
const withoutAttributes = id => id.split('?')[0]
const version = () => ({
  name: 'package-version',
  load(id) { if (withoutAttributes(id) === metadataPath) return `export default ${JSON.stringify({ version: metadata.version })}` }
})
const outputOptions = minify => ({
  sourcemap: true,
  sourcemapPathTransform: withoutAttributes,
  banner: banner(),
  plugins: minify ? [terser({ format: { comments: /^!/ } })] : []
})

// ESM and CommonJS modules. The jQuery adapter (GH-9) is a separate entry that shares its
// chunks with the core, as in Super Select.
const modules = ['es', 'cjs'].flatMap(format => [false, true].map(minify => ({
  input: { 'file-uplift': path('../js/index.esm.js'), 'file-uplift.jquery': path('../js/jquery.js') },
  plugins: [version()],
  output: {
    dir: path('../dist/js'), format,
    entryFileNames: `[name]${format === 'es' ? '.esm' : ''}${minify ? '.min' : ''}.${format === 'es' ? 'mjs' : 'cjs'}`,
    chunkFileNames: `chunks/[name]-[hash].${format === 'es' ? 'mjs' : 'cjs'}`,
    ...outputOptions(minify)
  }
})))

// UMD builds for pages that load plain scripts: `file-uplift.js` exposes
// `window.fileUplift`; `file-uplift.jquery.js` has the core and the jQuery adapter, and
// exposes `window.fileUpliftJQuery`. jQuery itself is never in a bundle.
const umd = [
  { filename: 'file-uplift', entry: 'index.umd.js', name: 'fileUplift' },
  { filename: 'file-uplift.jquery', entry: 'index.jquery.umd.js', name: 'fileUpliftJQuery' }
].map(({ filename, entry, name }) => ({
  input: path(`../js/${entry}`),
  plugins: [version()],
  output: [false, true].map(minify => ({
    file: path(`../dist/js/${filename}${minify ? '.min' : ''}.js`),
    format: 'umd', name, exports: 'default',
    ...outputOptions(minify)
  }))
}))

export default [...modules, ...umd]
