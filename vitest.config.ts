import path from 'node:path'
import { compileLocale } from '@fairgarden/localization'
import { defineConfig, type TestProjectInlineConfiguration } from 'vitest/config'
import { MOMENTS } from './test/helpers/clock.ts'

/** What goes by the month and the year: on each of the days there are for it, and never on today's. */
const DATED = ['test/dues.test.ts', 'test/home.test.ts', 'test/hours.test.ts', 'test/hours-written.test.ts']

/** What the Next.js plugin's loader does with a message file: the emails' are in some. */
const fluent = {
  name: 'fluent',
  enforce: 'pre' as const,
  transform: (code: string, id: string) =>
    id.endsWith('.ftl') ? { code: `export default ${JSON.stringify(compileLocale(code, id).compiled)}`, map: null } : undefined,
}

// Unit tests: test/**/*.test.ts. The browser tests are Playwright's, in e2e/.
const project = (test: TestProjectInlineConfiguration['test']): TestProjectInlineConfiguration => ({
  plugins: [fluent],
  resolve: {
    alias: { '@fairgarden/members': path.resolve(import.meta.dirname) },
  },
  test: {
    // Never the development database, whatever a test gets wrong.
    setupFiles: ['test/helpers/isolate.ts'],
    environment: 'node',
    // Transformed, as in a distribution, where they are the workspace's source:
    // their published builds import `next/link`, and the parts of an email,
    // without an extension, which Node's own ESM resolution cannot find.
    server: { deps: { inline: ['@fairgarden/design', '@fairgarden/monolith'] } },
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
