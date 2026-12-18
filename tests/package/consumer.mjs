import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const root = fileURLToPath(new URL('../../', import.meta.url))
export const run = async (command, args, cwd = root, env = {}) => {
  try {
    const result = await promisify(execFile)(command, args, {
      cwd, env: { ...process.env, ...env }, maxBuffer: 8 * 1024 * 1024
    })
    return result.stdout
  } catch (error) {
    throw new Error(`${command} ${args.join(' ')} failed:\n${error.stdout || ''}\n${error.stderr || ''}`, { cause: error })
  }
}

export async function withConsumer(callback) {
  const directory = await mkdtemp(join(tmpdir(), 'file-uplift-consumer-'))
  try {
    const [pack] = JSON.parse(await run('npm', ['pack', '--ignore-scripts', '--json', '--pack-destination', directory]))
    const consumer = join(directory, 'consumer')
    await mkdir(consumer)
    await writeFile(join(consumer, 'package.json'), JSON.stringify({
      name: 'file-uplift-consumer', version: '1.0.0', private: true,
      dependencies: {
        '@shellrent/file-uplift': `file:${join(directory, pack.filename)}`
      }
    }))
    await run('npm', ['install', '--offline', '--ignore-scripts', '--install-links', '--no-audit', '--no-fund'], consumer)
    const metadata = JSON.parse(await readFile(join(consumer, 'node_modules/@shellrent/file-uplift/package.json'), 'utf8'))
    await callback({ directory: consumer, pack, metadata })
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
}
