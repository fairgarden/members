import path from 'node:path'
import { defineConfig, type TestProjectInlineConfiguration } from 'vitest/config'
import { MOMENTS } from './test/helpers/clock.ts'

/** What goes by the month and the year: on each of the days there are for it, and never on today's. */
const DATED = ['test/dues.test.ts', 'test/home.test.ts', 'test/hours.test.ts', 'test/hours-written.test.ts']

// Unit tests: test/**/*.test.ts. The browser tests are Playwright's, in e2e/.
const project = (test: TestProjectInlineConfiguration['test']): TestProjectInlineConfiguration => ({
  resolve: {
    alias: { '@fairgarden/members': path.resolve(import.meta.dirname) },
  },
  test: {
    // Never the development database, whatever a test gets wrong.
    setupFiles: ['test/helpers/isolate.ts'],
    environment: 'node',
    // Transformed, as in a distribution, where it is the workspace's source:
    // its published build imports `next/link` without an extension, which
    // Node's own ESM resolution cannot find.
    server: { deps: { inline: ['@fairgarden/monolith'] } },
    // Each file gets its own process, so its own database and config.
    pool: 'forks',
    testTimeout: 20_000,
    hookTimeout: 30_000,
    ...test,
  },
})

export default defineConfig({
  test: {
    projects: [
      project({ name: 'members', include: ['test/**/*.test.ts'], exclude: DATED }),
      ...Object.entries(MOMENTS).map(([name, { at, zone }]) => project({ name, include: DATED, env: { TEST_NOW: at, TZ: zone } })),
    ],
  },
})
