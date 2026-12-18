// The package as an application installs it (GH-10): `npm pack`, installation of the archive
// in a temporary project, then metadata, content, exports, Sass entries, server-side
// imports in ESM and CommonJS, consumer types and the absence of jQuery from the core.
import assert from 'node:assert/strict'
import { access, copyFile, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import * as sass from 'sass'
import { withConsumer, run, root } from './consumer.mjs'

const NAME = '@shellrent/file-uplift'

await withConsumer(async ({ directory, pack, metadata }) => {
  assert.equal(metadata.name, NAME)
  assert.equal(metadata.publishConfig.access, 'public')
  assert.equal(metadata.publishConfig.registry, undefined, 'The public npm registry is the default one')
  assert.equal(metadata.repository.url, 'git+https://github.com/shellrent/file-uplift.git')
  assert.equal(metadata.sideEffects, undefined, 'The data API and the CSS have needed side effects')

  const files = pack.files.map(file => file.path)
  for (const required of [
    'README.md', 'LICENSE', 'CHANGELOG.md', 'docs/migration.md', 'docs/component-contract.md', 'docs/interaction-contract.md',
    'docs/lifecycle-contract.md', 'docs/style-contract.md', 'docs/distribution-contract.md',
    'dist/types/index.d.mts', 'dist/types/index.d.cts', 'dist/types/jquery.d.mts', 'dist/types/jquery.d.cts', 'dist/types/style.d.ts',
    'dist/js/file-uplift.min.js', 'dist/js/file-uplift.jquery.min.js', 'dist/css/file-uplift.min.css', 'scss/file-uplift.scss'
  ]) {
    assert.ok(files.includes(required), `Missing ${required}`)
  }
  for (const internal of ['docs/ai-project-context.md', 'docs/feature-parity.md', 'docs/manager-migration.md', '.npmrc', 'AGENTS.md', 'CLAUDE.md']) {
    assert.ok(!files.includes(internal), `${internal} must not be packed`)
  }
  assert.ok(!files.some(path => /^(node_modules|tests|build|examples|types|js|\.cache|\.github)\//.test(path)), 'Only dist/, scss/ and docs/ are packed')

  // Every export target exists in the installed package.
  const installed = join(directory, 'node_modules', NAME)
  const visit = async value => {
    if (typeof value === 'string') {
      if (!value.includes('*')) await access(join(installed, value))
    } else for (const child of Object.values(value)) await visit(child)
  }
  await visit(metadata.exports)

  // The Sass entries through the pkg: importer, as an application compiles them.
  for (const entry of ['', '/scss/file-uplift.rtl.scss', '/scss/themes/bootstrap/bootstrap.scss', '/scss/themes/bootstrap/bootstrap.rtl.scss']) {
    const configurable = !entry.includes('.rtl.scss')
    const result = sass.compileString(`@use "pkg:${NAME}${entry}"${configurable ? ' with ($primary: #125a42)' : ''};`, {
      importers: [new sass.NodePackageImporter(directory)]
    })
    assert.ok(result.css.includes('.file-uplift-browse'), `${entry || 'root'} does not compile the theme`)
    if (configurable) assert.ok(result.css.includes('#125a42'), `${entry || 'root'} ignores the Sass configuration`)
  }

  // Server-side imports: no DOM, the exports only; instances and init() need a browser.
  for (const [file, module] of [['consumer.mjs', true], ['consumer.cjs', false]]) {
    await writeFile(join(directory, file), `
      ${module
        ? `import assert from 'node:assert/strict'; import * as api from '${NAME}'; import * as adapter from '${NAME}/jquery';`
        : `const assert = require('node:assert/strict'); const api = require('${NAME}'); const adapter = require('${NAME}/jquery');`}
      assert.equal(typeof window, 'undefined'); assert.equal(typeof document, 'undefined');
      assert.deepEqual(Object.keys(api).sort(), ['FileUplift', 'VERSION', 'init']);
      assert.deepEqual(Object.keys(adapter), ['registerJQuery']);
      assert.equal(api.VERSION, ${JSON.stringify(metadata.version)});
      assert.equal(api.FileUplift.VERSION, ${JSON.stringify(metadata.version)});
      assert.throws(() => api.init(), /browser DOM/);
      assert.throws(() => new api.FileUplift('#document'), /browser DOM/);
      ${module ? '' : `assert.throws(() => require('${NAME}/js/src/file-uplift.js'), { code: 'ERR_PACKAGE_PATH_NOT_EXPORTED' });`}
    `)
    await run(process.execPath, [file], directory)
  }

  // The application of a package without jQuery installs nothing else.
  assert.equal(metadata.dependencies, undefined)
  assert.equal(metadata.peerDependenciesMeta.jquery.optional, true)
  await assert.rejects(access(join(directory, 'node_modules/jquery')), 'The optional jQuery must not be installed')

  // The declarations as a TypeScript project consumes them.
  for (const file of ['core.mts', 'core.cts']) await copyFile(join(root, 'tests/types', file), join(directory, file))
  await writeFile(join(directory, 'tsconfig.json'), JSON.stringify({
    compilerOptions: { strict: true, noEmit: true, noUncheckedSideEffectImports: true, module: 'NodeNext', moduleResolution: 'NodeNext', target: 'ES2022', types: [], lib: ['ES2022', 'DOM', 'DOM.Iterable'] },
    include: ['*.mts', '*.cts']
  }))
  await run(process.execPath, [join(root, 'node_modules/typescript/bin/tsc'), '-p', join(directory, 'tsconfig.json')], directory)

  // The core artifacts and the chunks they share with the adapter contain no jQuery code.
  const coreFiles = ['file-uplift.js', 'file-uplift.min.js', 'file-uplift.esm.mjs', 'file-uplift.esm.min.mjs', 'file-uplift.cjs', 'file-uplift.min.cjs',
    ...files.filter(path => /^dist\/js\/chunks\/.*\.(mjs|cjs)$/.test(path)).map(path => path.slice('dist/js/'.length))]
  for (const file of coreFiles) {
    assert.ok(!/jquery/i.test(await readFile(join(installed, 'dist/js', file), 'utf8')), `jQuery code found in the core artifact ${file}`)
  }
  console.log('Package: installed archive, exports, Sass entries, ESM/CommonJS server imports, consumer types and jQuery-free core passed.')
})
