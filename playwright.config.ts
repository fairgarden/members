import { pathToFileURL } from 'node:url'
import path from 'node:path'
import { defineConfig, devices } from '@playwright/test'
import { MOMENTS, ORDINARY, SHIFT } from './test/helpers/clock.ts'

/**
 * Browser tests for the members service, run against a production build that
 * signs in with a mock id service (e2e/mock-id.ts): once with no
 * organization's documents, once with some, and twice being set up: by one of
 * the group, and by somebody who helps it. Nothing outside this repository is
 * needed: `pnpm test:e2e`.
 *
 * The servers start in order, so the second serves the first one's build.
 *
 * All of it is on a day of its own, never today's: `E2E_DAY` is one of
 * `MOMENTS`, and `e2e/run.ts` goes through those there are for what turns on
 * the month and the year.
 */

const { at, zone } = MOMENTS[process.env.E2E_DAY || ORDINARY]
// Worked out once, by the first of the processes that read this. The servers, the databases in them and the tests are set ahead as they start; the browser is by e2e/people.ts.
process.env[SHIFT] ??= String(Date.parse(at) - Date.now())
const CLOCK = `--import=${pathToFileURL(path.join(import.meta.dirname, 'test/helpers/clock.ts'))}`
if (!process.env.NODE_OPTIONS?.includes(CLOCK)) process.env.NODE_OPTIONS = [process.env.NODE_OPTIONS, CLOCK].filter(Boolean).join(' ')

const MEMBERS = 'http://localhost:3120'
const MOCK_ID = 'http://localhost:3121'
/** The same build, going by examples/admission: an organization's documents. */
const GARDEN = 'http://localhost:3122'
/** The same again, with nobody in it yet, and procedure to bring its documents. */
const STARTING = 'http://localhost:3123'
const HELPED = 'http://localhost:3124'

const members = {
  // One tenant, so nothing has a tenant in its path.
  FG_TENANT: 'localhost',
  // What it goes by, built in: the id service here would say something else.
  FG_BRAND_DIR: 'e2e/brand',
  FG_MEMBERS_ID_URL: MOCK_ID,
  FG_MEMBERS_SECRET: 'e2e-session-secret',
}

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: process.env.CI ? 2 : 3,
  retries: process.env.CI ? 1 : 0,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: { baseURL: MEMBERS, timezoneId: zone, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'node e2e/mock-id.ts',
      url: `${MOCK_ID}/health`,
      env: { MOCK_ID_PORT: '3121', MEMBERS_URL: MEMBERS, GARDEN_URL: GARDEN, STARTING_URL: STARTING, HELPED_URL: HELPED },
      reuseExistingServer: !process.env.CI,
    },
    {
      command: 'node e2e/serve.ts',
      url: MEMBERS,
      timeout: 300_000,
      reuseExistingServer: !process.env.CI,
      env: {
        ...members,
        MEMBERS_PORT: '3120',
        FG_MEMBERS_URL: MEMBERS,
        FG_MEMBERS_DATA_DIR: 'e2e/.data',
        FG_MEMBERS_EMBEDDED_DATABASE_PORT: '30420',
      },
    },
    {
      command: 'node e2e/serve.ts',
      url: GARDEN,
      timeout: 120_000,
      reuseExistingServer: !process.env.CI,
      env: {
        ...members,
        MEMBERS_PORT: '3122',
        // A service of its own to the mock id service, as its keys are.
        FG_MEMBERS_CLIENT_ID: 'garden',
        FG_MEMBERS_URL: GARDEN,
        FG_MEMBERS_PROCEDURE_URL: `${MOCK_ID}/procedure`,
        FG_MEMBERS_SERVICE_MEETINGS_URL: `${MOCK_ID}/meetings`,
        FG_MEMBERS_DATA_DIR: 'e2e/.garden',
        FG_MEMBERS_EMBEDDED_DATABASE_PORT: '30422',
        E2E_POLICY: 'examples/admission',
        // And shows its list of members to fewer than all of them.
        E2E_POLICY_MORE: 'e2e/documents',
        // And has its land from a land trust, with documents of its own.
        E2E_POLICY_PARENT: 'e2e/land-trust',
        E2E_SKIP_BUILD: '1',
      },
    },
    ...[
      { url: STARTING, id: 'starting', port: '3123', database: '30423' },
      { url: HELPED, id: 'helped', port: '3124', database: '30424' },
    ].map(({ url, id, port, database }) => ({
      command: 'node e2e/serve.ts',
      url,
      timeout: 120_000,
      reuseExistingServer: !process.env.CI,
      env: {
        ...members,
        MEMBERS_PORT: port,
        FG_MEMBERS_CLIENT_ID: id,
        FG_MEMBERS_URL: url,
        FG_MEMBERS_PROCEDURE_URL: `${MOCK_ID}/procedure`,
        FG_MEMBERS_DATA_DIR: `e2e/.${id}`,
        FG_MEMBERS_EMBEDDED_DATABASE_PORT: database,
        E2E_POLICY: 'examples/admission',
        E2E_SKIP_BUILD: '1',
      },
    })),
  ],
})
