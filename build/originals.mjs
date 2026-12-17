// Downloads read-only copies of the original plugin that File Uplift replaces into
// .cache/originals/ (ignored by git): bootstrap-fileinput 4.4.7, the version in use in the
// application that File Uplift was born for, and 5.5.4, the latest, for the features that
// came later. jQuery and Bootstrap 4 and 5 are there only for the comparison page. They
// are a reference to study behaviour, options and markup: they are never imported,
// bundled, published or committed. See AGENTS.md, "Original plugin".
import { execFile } from 'node:child_process'
import { mkdir, readdir, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const run = promisify(execFile)

export const originals = [
  { name: 'bootstrap-fileinput', version: '4.4.7' },
  { name: 'bootstrap-fileinput', version: '5.5.4' },
  { name: 'jquery', version: '3.7.1' },
  { name: 'bootstrap', version: '4.6.2' },
  { name: 'bootstrap', version: '5.3.9' }
]

async function main() {
  const root = join(fileURLToPath(import.meta.url), '../..')
  const directory = join(root, '.cache/originals')
  await mkdir(directory, { recursive: true })

  for (const { name, version } of originals) {
    const destination = join(directory, `${name}@${version}`)
    await rm(destination, { recursive: true, force: true })
    await mkdir(destination, { recursive: true })
    // The public registry is used on purpose, whatever the local npm configuration.
    const { stdout } = await run('npm', [
      'pack', `${name}@${version}`, '--registry', 'https://registry.npmjs.org/',
      '--pack-destination', destination, '--silent'
    ], { cwd: directory })
    const archive = stdout.trim().split('\n').pop()
    // Extract the archive without running any of its scripts.
    await run('tar', ['-xzf', join(destination, archive), '-C', destination, '--strip-components=1'])
    await rm(join(destination, archive))
    console.log(`${name}@${version}: ${(await readdir(destination)).length} entries in ${destination}`)
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    await main()
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
