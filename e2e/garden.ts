import { execFileSync } from 'node:child_process'
import path from 'node:path'
import type { Browser, BrowserContextOptions, Page } from '@playwright/test'
import pg from 'pg'
import { signIn } from './people'

/** The members of the site that goes by documents, as an organization's does: see e2e/documents. */
export const GARDEN = 'http://localhost:3122'
/** And of the one that goes by none, where the tests begin. */
export const PLAIN = 'http://localhost:3120'
const ROOT = path.resolve(import.meta.dirname, '..')
/** The port of the database of each, and its folder. */
const DATABASES: Record<string, [string, string]> = { [PLAIN]: ['30420', 'e2e/.data'], [GARDEN]: ['30422', 'e2e/.garden'] }

export const nameOf = (email: string) => `Member ${email.split('@')[0]}`

/** The app's own command, as an organization runs it. */
export const cli = (args: readonly string[], at = GARDEN) =>
  execFileSync(process.execPath, [path.join(ROOT, 'lib', 'cli.ts'), ...args], {
    cwd: ROOT,
    env: { ...process.env, FG_TENANT: 'localhost', FG_MEMBERS_DATA_DIR: DATABASES[at][1], FG_MEMBERS_EMBEDDED_DATABASE_PORT: DATABASES[at][0] },
    stdio: ['ignore', 'pipe', 'ignore'],
  }).toString()
/** Somebody who is a member already, with whatever else the command is told of them. */
export const addWith = (email: string, more: readonly string[], at = GARDEN) => cli(['members', 'add', '--sub', email, '--email', email, ...more], at)
/** The same, by the name they have here, and with nothing but roles. */
export const add = (email: string, ...roles: string[]) => addWith(email, ['--name', nameOf(email), ...roles.flatMap((role) => ['--role', role])])

export const query = async (text: string, values: unknown[] = [], at = GARDEN) => {
  const client = new pg.Client({ connectionString: `postgres://postgres:postgres@127.0.0.1:${DATABASES[at][0]}/postgres?sslmode=disable` })
  await client.connect()
  const { rows } = await client.query(text, values)
  await client.end()
  return rows
}
export const idOf = async (email: string): Promise<string> => (await query('select id from members_members where sub = $1', [email]))[0].id
/** Long a member: dues are due, and hours can be asked of them. */
export const longAgo = (email: string) => query(`update members_members set joined_at = '2020-01-01' where sub = $1`, [email])

export const today = () => new Date().toISOString().slice(0, 10)
/** Something they logged before. */
export const entry = async (email: string, what: string, { day = today(), minutes = 60, kind = 'work' } = {}): Promise<string> =>
  (await query(`insert into members_hours (tenant, id, sub, day, minutes, kind, what) values ('localhost', gen_random_uuid(), $1, $2, $3, $4, $5) returning id`, [email, day, minutes, kind, what]))[0].id
/** Somebody on the list that the garden was set up with, who has not signed in yet. */
export const listed = async (email: string): Promise<string> => (await query(`insert into members_roll (tenant, name, email) values ('localhost', $1, $2) returning id`, [nameOf(email), email]))[0].id

/** Somebody at their own browser, signed in. */
export const somebody = async (browser: Browser, email: string, options: BrowserContextOptions = {}): Promise<Page> => {
  const page = await (await browser.newContext({ baseURL: GARDEN, ...options })).newPage()
  await signIn(page, email)
  return page
}

/**
 * Pick one of the answers there are by its words, as somebody does who sees
 * them: until the page's script is there, what they press has no name for
 * anybody who hears the page.
 */
export const pick = (page: Page, words: string | RegExp, nth = 0) =>
  page.getByRole('main').locator('label').filter({ has: page.getByText(words, { exact: typeof words === 'string' }), visible: true }).nth(nth).click()

/** Ask to join, with every question answered that needs to be. */
export const apply = async (page: Page) => {
  await page.goto('/join')
  await page.getByRole('radio', { name: 'No', exact: true }).click()
  await page.getByLabel('Why do you want to be a member?').fill('To grow food.')
  await page.getByRole('radio', { name: 'Gardening' }).click()
  await page.getByRole('checkbox', { name: 'I understand that members come to the meeting each month.' }).click()
  await page.getByRole('button', { name: 'Hand In Your Application' }).click()
  await page.waitForURL((url) => url.pathname === '/')
}
