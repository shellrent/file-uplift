// Production builds of the integration examples against the installed archive (GH-10):
// Vite (ES modules), jQuery and Alpine through Vite, Next.js with static export, a page
// with the UMD bundle and a vendor.js that concatenates jQuery, Bootstrap and the jQuery UMD
// bundle. The output goes to .cache/integrations, served by serve.mjs for the browser tests.
import { cp, mkdir, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { withConsumer, run, root } from '../package/consumer.mjs'

await withConsumer(async ({ directory }) => {
  for (const dependency of ['vite', 'jquery', 'alpinejs', 'next', 'react', 'react-dom']) {
    await symlink(join(root, 'node_modules', dependency), join(directory, 'node_modules', dependency), 'dir')
  }
  await cp(join(root, 'examples/integrations'), join(directory, 'examples'), { recursive: true })
  const vite = join(directory, 'vite.config.mjs')
  await writeFile(vite, `export default { base: '/vite/', build: { rollupOptions: { input: ['examples/vite/index.html', 'examples/alpine.html', 'examples/jquery.html'] } } }`)
  await run(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), 'build', '--config', vite], directory)
  const nextDirectory = join(directory, 'examples/next')
  await writeFile(join(nextDirectory, 'package.json'), JSON.stringify({ name: 'file-uplift-next-example', private: true }))
  await run(process.execPath, [join(root, 'node_modules/next/dist/bin/next'), 'build', '--webpack', nextDirectory], directory, { NEXT_TELEMETRY_DISABLED: '1' })

  // Serve only fresh production artifacts from the ignored cache directory.
  const output = join(root, '.cache/integrations')
  const installed = join(directory, 'node_modules/@shellrent/file-uplift')
  await rm(output, { recursive: true, force: true })
  await mkdir(output, { recursive: true })
  await cp(join(directory, 'dist'), join(output, 'vite'), { recursive: true })
  await cp(join(installed, 'dist'), join(output, 'dist'), { recursive: true })
  await cp(join(nextDirectory, 'out'), join(output, 'next'), { recursive: true })
  const pages = join(output, 'umd')
  await mkdir(pages)
  for (const file of ['vanilla.html', 'vanilla.js', 'vendor.html', 'vendor-page.js']) {
    await cp(join(root, 'examples/integrations', file), join(pages, file))
  }
  // A vendor bundle as applications build it: minified UMD files joined in one script.
  const vendor = await Promise.all([
    join(root, 'node_modules/jquery/dist/jquery.min.js'),
    join(root, 'node_modules/bootstrap/dist/js/bootstrap.bundle.min.js'),
    join(installed, 'dist/js/file-uplift.jquery.min.js')
  ].map(file => readFile(file, 'utf8')))
  await writeFile(join(pages, 'vendor.js'), vendor.map(source => source.replace(/\n\/\/# sourceMappingURL=.*$/m, '')).join('\n;\n'))
  console.log('Integrations: production Vite, jQuery, Alpine and Next.js builds and the UMD pages are ready against the installed archive.')
})
