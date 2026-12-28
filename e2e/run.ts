import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { MOMENTS, ORDINARY } from '../test/helpers/clock.ts'

/**
 * The browser tests, all of them on an ordinary day; and then those of dues,
 * hours and the first page once more on each day that a year turns on, with
 * the build that the first made. Told what to run, as
 * `pnpm test:e2e e2e/sidebar.spec.ts`, it runs that alone, on `E2E_DAY`.
 * Told only a day, by `E2E_DAY`, it runs those that go by it: CI has a part for
 * each.
 */

/** By where they are: a word alone is looked for in all of a path, the folder this is in as well. */
const DATED = ['e2e/dues.spec.ts', 'e2e/home.spec.ts', 'e2e/hours.spec.ts']

const ROOT = path.resolve(import.meta.dirname, '..')
const run = (args: string[], env: Record<string, string> = {}) => {
  const { status } = spawnSync(path.join(ROOT, 'node_modules', '.bin', 'playwright'), ['test', ...args], { cwd: ROOT, stdio: 'inherit', env: { ...process.env, ...env } })
  if (status !== 0) process.exit(status ?? 1)
}

const told = process.argv.slice(2)
const isDated = told.length === 0 && Boolean(process.env.E2E_DAY) && process.env.E2E_DAY !== ORDINARY
run(isDated ? DATED : told)
if (told.length === 0 && !process.env.E2E_DAY) for (const day of Object.keys(MOMENTS).filter((one) => one !== ORDINARY)) run(DATED, { E2E_DAY: day, E2E_SKIP_BUILD: '1' })
