import { spawn, spawnSync } from 'node:child_process'
import { cpSync, rmSync } from 'node:fs'
import path from 'node:path'

/**
 * The members service as the browser tests see it: built for production (the
 * bundle is where the worst bugs hide) and served on its own port, with a
 * fresh embedded database every run. `E2E_DEV=1` serves `next dev` instead,
 * which starts faster while writing tests.
 *
 * `E2E_POLICY` names an organization's documents to build and go by, as a
 * deployment would; otherwise there are none. `E2E_POLICY_MORE` names some to
 * lay over them, and `E2E_POLICY_PARENT` those of an organization that it is
 * under.
 * `E2E_SKIP_BUILD=1` serves the build another server here already made.
 * `E2E_ONLY_BUILD=1` stops at the build: see `build.ts`.
 */

const ROOT = path.resolve(import.meta.dirname, '..')
const PORT = process.env.MEMBERS_PORT ?? '3120'
const DATA = process.env.FG_MEMBERS_DATA_DIR ?? 'e2e/.data'
const dev = process.env.E2E_DEV === '1'

rmSync(path.join(ROOT, DATA), { recursive: true, force: true })

const run = (command: string, args: string[]) => {
  const result = spawnSync(command, args, { cwd: ROOT, stdio: 'inherit' })
  if (result.status !== 0) process.exit(result.status ?? 1)
}

const env: Record<string, string> = { FG_POLICY_BUNDLE: 'none' }
if (process.env.E2E_POLICY) {
  const [whole, minified] = ['policies.tar.gz', 'policies.min.tar.br'].map((name) => path.join(DATA, name))
  const documents = process.env.E2E_POLICY_MORE ? path.join(DATA, 'documents') : process.env.E2E_POLICY
  if (process.env.E2E_POLICY_MORE) for (const from of [process.env.E2E_POLICY, process.env.E2E_POLICY_MORE]) cpSync(path.join(ROOT, from), path.join(ROOT, documents), { recursive: true })
  run(path.join(ROOT, 'node_modules', '.bin', 'fg-policy'), [
    'build',
    '--dir', documents,
    '--out', whole,
    '--minify',
    ...(process.env.E2E_POLICY_PARENT ? ['--parent', process.env.E2E_POLICY_PARENT] : []),
  ])
  // The two a deployment has: one to decide, and the whole one to show. Built here from the repository, so unsigned.
  Object.assign(env, { FG_POLICY_BUNDLE: minified, FG_POLICY_WHOLE_BUNDLE: whole, FG_POLICY_ALLOW_UNSIGNED: 'true' })
}

const next = path.join(ROOT, 'node_modules', '.bin', 'next')
if (!dev && process.env.E2E_SKIP_BUILD !== '1') run(next, ['build'])
if (process.env.E2E_ONLY_BUILD === '1') process.exit(0)

const server = spawn(next, [dev ? 'dev' : 'start', '-p', PORT], {
  cwd: ROOT,
  stdio: 'inherit',
  env: { ...process.env, ...env },
})
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => server.kill(signal))
}
server.on('exit', (code) => process.exit(code ?? 0))
