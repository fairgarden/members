import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { readdirSync } from 'node:fs'
import path from 'node:path'
import { expect, type APIRequestContext, type Browser, type BrowserContextOptions, type Page } from '@playwright/test'
import pg from 'pg'
import { dayNow, yearNow } from '../lib/hours-written.ts'
import { atHome, join, MOCK_ID, share, signIn as signInOn, test as base, uniqueEmail, untilNextSecond } from './people'

/**
 * What ends a session before its time, and what becomes of what somebody
 * shares once they share it no more, on the pages that they and others have
 * open; and that nobody is told a word of a member's who is not signed in as
 * one.
 */

const GARDEN = 'http://localhost:3122'
const ROOT = path.resolve(import.meta.dirname, '..')

/** With what a page threw while anybody was on it. */
const test = base.extend<{ throwing: void }>({
  throwing: [
    async ({ browser }, use) => {
      const thrown: string[] = []
      const listen = (page: Page) => page.on('pageerror', (error) => thrown.push(`${new URL(page.url()).pathname}: ${error.message}`))
      const open = browser.newContext
      browser.newContext = async (options) => {
        const context = await open(options)
        context.on('page', listen)
        return context
      }
      await use()
      browser.newContext = open
      expect(thrown).toEqual([])
    },
    { auto: true },
  ],
})

const signIn = async (browser: Browser, email: string, options: BrowserContextOptions = {}, start = '/'): Promise<Page> => {
  const page = await (await browser.newContext(options)).newPage()
  await signInOn(page, email, start)
  return page
}
/** Somebody who took this service's cookies out of that browser, and has them in another. */
const copyOf = async (browser: Browser, page: Page, options: BrowserContextOptions = {}) => {
  const { cookies } = await page.context().storageState()
  return (await browser.newContext({ ...options, storageState: { cookies: cookies.filter(({ name }) => name.startsWith('fg_members')), origins: [] } })).newPage()
}
/** The id service, saying what happened to somebody. */
const tell = async (request: APIRequestContext, event: { sub: string; kind: string; claims?: Record<string, string | boolean | null>; to?: string }) => {
  const response = await request.post(`${MOCK_ID}/test/event`, { data: event })
  expect(await response.text()).toBe('said')
}
const account = (page: Page) => page.getByRole('button', { name: 'Account', exact: true })
const SIGNED_OUT = "You're signed out. Sign in again in a new tab, then come back here and save. What you wrote is still here."
const saved = (page: Page) => page.getByRole('region', { name: 'Notifications' }).getByText('Saved.')
const isGuest = async (page: Page) => {
  await page.goto('/')
  await expect(page.getByRole('link', { name: 'Sign In' })).toBeVisible()
  await expect(account(page)).toHaveCount(0)
}
/** To the sign-in that opened beside the page, and back to it. */
const signInBeside = async (page: Page, email: string) => {
  const [tab] = await Promise.all([page.context().waitForEvent('page'), page.getByRole('link', { name: 'Sign In in a New Tab' }).click()])
  await tab.getByPlaceholder('Enter any login').fill(email)
  await tab.getByPlaceholder('and password').fill('anything')
  await tab.getByRole('button', { name: 'Sign-in' }).click()
  await tab.getByRole('button', { name: 'Continue' }).click()
  await expect(tab).not.toHaveURL(new RegExp(`^${MOCK_ID}/`))
  await tab.close()
}
const queryAt = (port: string) => async (text: string, values: unknown[] = []) => {
  const client = new pg.Client({ connectionString: `postgres://postgres:postgres@127.0.0.1:${port}/postgres?sslmode=disable` })
  await client.connect()
  const { rows } = await client.query(text, values)
  await client.end()
  return rows
}

test('signing out ends every copy of the session, and what was being typed elsewhere is saved once they are in again', async ({ browser }) => {
  const email = uniqueEmail('out')
  const here = await signIn(browser, email)
  await join(here)
  const [copy, another] = [await copyOf(browser, here), await copyOf(browser, here)]
  await copy.goto('/profile')
  await copy.getByLabel('About You').fill('Grows quinces.')

  await account(here).click()
  await here.getByRole('button', { name: 'Sign Out' }).click()
  await expect(here).toHaveURL(new RegExp(`^${MOCK_ID}/`))

  await isGuest(another)
  await another.goto('/profile')
  await expect(another).toHaveURL(new RegExp(`^${MOCK_ID}/`))

  await copy.getByRole('button', { name: 'Save Profile' }).click()
  await expect(copy.getByText(SIGNED_OUT)).toBeVisible()
  await expect(copy.getByLabel('About You')).toHaveValue('Grows quinces.')
  await signInBeside(copy, email)
  await copy.getByRole('button', { name: 'Save Profile' }).click()
  await expect(saved(copy)).toBeVisible()
  await copy.reload()
  await expect(copy.getByLabel('About You')).toHaveValue('Grows quinces.')
})

test('an application stays as it was written where the session ends meanwhile, and is handed in by whoever wrote it alone', async ({ browser, request }) => {
  const email = uniqueEmail('writes')
  const page = await signIn(browser, email, { baseURL: GARDEN })
  const plain = await copyOf(browser, page, { baseURL: GARDEN, javaScriptEnabled: false })
  for (const one of [page, plain]) {
    await one.goto('/join')
    await one.getByLabel('Why do you want to be a member?').fill('To grow food with my neighbors.')
  }
  await tell(request, { sub: email, kind: 'sessions-ended', to: 'garden' })
  const handIn = (one: Page) => one.getByRole('button', { name: 'Hand In Your Application' }).click()

  await handIn(page)
  const said = page.getByRole('alert').filter({ hasText: SIGNED_OUT })
  await expect(said).toBeVisible()
  await expect(page.getByLabel('Why do you want to be a member?')).toHaveValue('To grow food with my neighbors.')
  // Apart from the small print over it.
  const [print, notice] = await Promise.all([page.getByText('Whoever looks over applications here').boundingBox(), said.boundingBox()])
  expect(notice!.y - (print!.y + print!.height)).toBeGreaterThanOrEqual(16)
  // An ID token from the same second as that is over with the rest.
  await untilNextSecond()
  // Somebody else in that browser: it is not theirs to hand in.
  const other = uniqueEmail('other')
  await page.context().clearCookies()
  await signInBeside(page, other)
  await handIn(page)
  await expect(page.getByText('This page was opened by somebody else, so nothing was saved.')).toBeVisible()
  await expect(page.getByLabel('Why do you want to be a member?')).toHaveValue('To grow food with my neighbors.')
  const rows = await queryAt('30422')('select sub from members_answers where sub = any($1)', [[email, other]])
  expect(rows).toEqual([])
  await page.context().clearCookies()
  await handIn(page)
  await signInBeside(page, email)
  await handIn(page)
  await expect(page.getByText('This needs an answer.').first()).toBeVisible()
  await page.goto('/join')
  await expect(page.getByLabel('Why do you want to be a member?')).toHaveValue('To grow food with my neighbors.')

  // Without JavaScript they are told so on the first page.
  await handIn(plain)
  await expect(plain).toHaveURL(MAY_BE_THERE)
})

const MAY_BE_THERE = '/?error=signed_out_form'

test('what was written without JavaScript is a page back once they are signed in again, and not before', async ({ browser, request }) => {
  const why = (page: Page) => page.getByLabel('Why do you want to be a member?')
  /** Somebody whose session was over as they handed in what they wrote. */
  const turnedAway = async () => {
    const email = uniqueEmail('plain')
    const page = await signIn(browser, email, { baseURL: GARDEN, javaScriptEnabled: false })
    await page.goto('/join')
    await why(page).fill('To grow food with my neighbors.')
    await tell(request, { sub: email, kind: 'sessions-ended', to: 'garden' })
    await untilNextSecond()
    await page.getByRole('button', { name: 'Hand In Your Application' }).click()
    await expect(page).toHaveURL(MAY_BE_THERE)
    await expect(page.getByText("You're signed out.")).toBeVisible()
    await expect(page.getByText('Your browser may still have what you wrote. Sign in again in a new tab, then come back here and go back a page.')).toBeVisible()
    return page
  }
  // Back at once, the page is asked for anew, as by anybody who is to sign in first.
  const hasty = await turnedAway()
  await hasty.goBack()
  await expect(why(hasty)).toHaveValue('')

  const patient = await turnedAway()
  const [tab] = await Promise.all([patient.context().waitForEvent('page'), patient.getByRole('link', { name: 'Sign In in a New Tab' }).click()])
  await expect(tab).toHaveURL('/join')
  await expect(why(tab)).toHaveValue('')
  await tab.close()
  // It says no more that they are signed out, where it is loaded anew.
  await patient.reload()
  await expect(patient.getByText("You're signed out.")).toHaveCount(0)
  await expect(patient.getByText('Go back a page in your browser.')).toBeVisible()
  await patient.goBack()
  await expect(why(patient)).toHaveValue('To grow food with my neighbors.')
  await patient.getByRole('button', { name: 'Hand In Your Application' }).click()
  // Which is handed in, and only says what else it asks.
  await expect(patient.getByText('3 questions still need an answer.')).toBeVisible()
  await patient.goto('/join')
  await expect(why(patient)).toHaveValue('To grow food with my neighbors.')
})

test('what was written to join is still there after a look at something else', async ({ browser }) => {
  const page = await signIn(browser, uniqueEmail('looks'), { baseURL: GARDEN })
  await page.goto('/join')
  await page.getByLabel('Why do you want to be a member?').fill('To grow food with my neighbors.')
  await page.goto('/policy')
  await page.goBack()
  await expect(page.getByLabel('Why do you want to be a member?')).toHaveValue('To grow food with my neighbors.')
})

/** Somebody the garden has already. */
const add = (sub: string, name: string, ...roles: string[]) =>
  execFileSync(process.execPath, [path.join(ROOT, 'lib', 'cli.ts'), 'members', 'add', '--sub', sub, '--email', sub, '--name', name, ...roles.flatMap((role) => ['--role', role])], {
    cwd: ROOT,
    env: { ...process.env, FG_TENANT: 'localhost', FG_MEMBERS_DATA_DIR: 'e2e/.garden', FG_MEMBERS_EMBEDDED_DATABASE_PORT: '30422' },
    stdio: 'ignore',
  })

test('what whoever lets people in is writing stays, on each of their forms, as their session ends', async ({ browser, request }) => {
  const query = queryAt('30422')
  const [officer, asks, listed] = [uniqueEmail('keeper'), uniqueEmail('asks'), uniqueEmail('listed')]
  add(officer, 'Olive', 'officer')
  await query("insert into members_applications (tenant, sub, email, name) values ('localhost', $1, $1, 'Kim Reed')", [asks])
  const [{ id }] = await query("insert into members_roll (tenant, name, email) values ('localhost', 'Ren Poe', $1) returning id", [listed])
  const page = await signIn(browser, officer, { baseURL: GARDEN })
  const forms = [
    { where: `/applicants/${encodeURIComponent(asks)}`, boxes: { 'The hours they have helped in the garden': '1' }, button: 'Save' },
    { where: `/roll/${id}`, boxes: { Name: 'Ren Poe-Lind' }, button: 'Save' },
    { where: '/advisors', boxes: { Name: 'Ada Lind', 'Email address': uniqueEmail('advises') }, button: 'Invite' },
  ]
  for (const { where, boxes, button } of forms) {
    await page.goto(where)
    const all = Object.entries(boxes).map(([label, typed]) => [page.getByRole('textbox', { name: label }), typed] as const)
    for (const [box, typed] of all) {
      await box.fill(typed)
      // Else the browser has it from then on, for whoever is next at it.
      expect(await box.evaluate((input: HTMLInputElement) => input.autocomplete || input.form!.autocomplete)).toBe('off')
    }
    await tell(request, { sub: officer, kind: 'sessions-ended', to: 'garden' })
    await page.getByRole('button', { name: button, exact: true }).click()
    const said = page.getByRole('alert').filter({ hasText: SIGNED_OUT })
    await expect(said).toBeVisible()
    await expect(page).toHaveURL(where)
    for (const [box, typed] of all) await expect(box).toHaveValue(typed)
    await untilNextSecond()
    await page.context().clearCookies()
    await signInBeside(page, officer)
    await page.getByRole('button', { name: button, exact: true }).click()
    await expect(said).toHaveCount(0)

    // Without JavaScript, a page back once they are signed in again.
    const plain = await signIn(browser, officer, { baseURL: GARDEN, javaScriptEnabled: false })
    await plain.goto(where)
    for (const [label, typed] of Object.entries(boxes)) await plain.getByRole('textbox', { name: label }).fill(`${typed}2`)
    await plain.context().clearCookies({ name: 'fg_members_session' })
    await plain.getByRole('button', { name: button, exact: true }).click()
    await expect(plain).toHaveURL(MAY_BE_THERE)
    const [tab] = await Promise.all([plain.context().waitForEvent('page'), plain.getByRole('link', { name: 'Sign In in a New Tab' }).click()])
    await expect(tab).toHaveURL(where)
    await plain.goBack()
    for (const [label, typed] of Object.entries(boxes)) await expect(plain.getByRole('textbox', { name: label })).toHaveValue(`${typed}2`)
  }
  expect((await query('select confirmed from members_applications where sub = $1', [asks]))[0].confirmed).toEqual({ 'applicant-hours': expect.objectContaining({ value: 1, by: officer }) })
  expect((await query('select name from members_roll where id = $1', [id]))[0].name).toBe('Ren Poe-Lind')
})

test('nobody is let in with an address that is not proven to be theirs any more, and whoever would reads why', async ({ browser, request }) => {
  const query = queryAt('30422')
  const [officer, asks] = [uniqueEmail('keeper'), uniqueEmail('asks')]
  add(officer, 'Olive', 'officer')
  await query("insert into members_applications (tenant, sub, email, name, referred_by) values ('localhost', $1, $1, 'Lou Reed', $2)", [asks, officer])
  const told = (claims: Record<string, string | boolean | null>) => tell(request, { sub: asks, kind: 'claims-changed', to: 'garden', claims })
  const page = await signIn(browser, officer, { baseURL: GARDEN }, '/')
  await told({ email: null, email_verified: false })
  const where = `/applicants/${encodeURIComponent(asks)}`
  await page.goto(where)
  const why = page.getByText("Their email address isn't verified any more.")
  await expect(why).toBeVisible()
  await expect(page.getByText("You can still save what they have done. They can only join once they've put this right.")).toBeVisible()
  await page.getByRole('radiogroup', { name: 'They live in Minneapolis' }).getByRole('radio', { name: 'Yes' }).click()
  await page.getByRole('textbox', { name: 'The hours they have helped in the garden' }).fill('2')
  await page.getByRole('button', { name: 'Save' }).click()
  // Everything is done now, and is kept; and they are no member.
  await expect(page.getByText('Still to do')).toHaveCount(0)
  await expect(page).toHaveURL(where)
  await expect(page.getByRole('textbox', { name: 'The hours they have helped in the garden' })).toHaveValue('2')
  expect(await query('select 1 from members_members where sub = $1', [asks])).toEqual([])
  await told({ email: null, email_verified: null })
  await page.reload()
  await expect(page.getByText("They don't share their email address any more.")).toBeVisible()
  await told({ email: asks, email_verified: true })
  await page.reload()
  await expect(why).toHaveCount(0)
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Lou Reed is a member now.')).toBeVisible()
})

test('a button leads back to its page once they have signed in again', async ({ browser, request }) => {
  const officer = uniqueEmail('keeper')
  add(officer, 'Olive', 'officer')
  for (const javaScriptEnabled of [true, false]) {
    const page = await signIn(browser, officer, { baseURL: GARDEN, javaScriptEnabled })
    await page.goto('/referrals')
    await tell(request, { sub: officer, kind: 'sessions-ended', to: 'garden' })
    await page.getByRole('button', { name: 'Create a Referral Link' }).click()
    await expect(page.getByText("You're signed out.")).toBeVisible()
    await expect(page.getByText('Nothing was changed. Sign in again.')).toBeVisible()
    await untilNextSecond()
    await page.getByRole('link', { name: 'Sign In', exact: true }).click()
    await expect(page).toHaveURL('/referrals')
    await expect(page.locator('#referrals')).toHaveCount(0)
    // Back on that page, it says nothing any more that isn't so.
    await page.goto('/?error=signed_out')
    await expect(page.getByRole('link', { name: 'See Your Status' }).last()).toBeVisible()
    await expect(page.getByText("You're signed out.")).toHaveCount(0)
  }
})

test('the first page says what became of a session in every language, and on the smallest phone', async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 320, height: 640 } })).newPage()
  await page.goto('/?error=signed_out_here')
  await expect(page.getByText("You're not signed out of your account yet, since it can't be reached right now.")).toBeVisible()
  await expect(page.getByText("Sign out there once it can be. On a computer that others use, don't leave before you have.")).toBeVisible()
  await expect(page.getByRole('link', { name: 'Go to Your Account' })).toHaveAttribute('href', `${MOCK_ID}/account`)
  for (const locale of ['', '/ar', '/bn', '/de', '/es', '/fr', '/ht', '/it', '/ko', '/pl', '/ru', '/ur', '/zh-Hans', '/zh-Hant']) {
    for (const error of ['signed_out_here', 'signed_out', 'signed_out_form']) {
      await page.goto(`${locale}/?error=${error}`)
      const wide = await page.getByRole('main').last().evaluate((main) => [main, ...main.querySelectorAll('*')].filter((one) => one.getClientRects().length > 0 && (one.getBoundingClientRect().right > innerWidth + 1 || one.getBoundingClientRect().left < -1)).map((one) => one.textContent))
      expect(wide, `${locale} ${error}`).toEqual([])
    }
  }
})

test('the id service ends one sign-in, and then all of them; and they sign in again', async ({ browser, request }) => {
  const sub = uniqueEmail('ended')
  const first = await signIn(browser, sub)
  await join(first)
  const second = await signIn(browser, sub)
  await atHome(second)
  await tell(request, { sub, kind: 'sign-in-ended' })
  await isGuest(second)
  await first.reload()
  await atHome(first)

  await tell(request, { sub, kind: 'sessions-ended' })
  await isGuest(first)
  await untilNextSecond()
  await atHome(await signIn(browser, sub))
  await isGuest(first)
})

test('what somebody shares no more is gone from the others’ pages at once, and what they go by is changed there', async ({ browser, request }) => {
  const [ana, bo] = [uniqueEmail('ana'), uniqueEmail('bo')]
  await share(await (await browser.newContext()).newPage(), ana, { nickname: 'Ana Quince', username: 'once joining' })
  const theirs = await signIn(browser, ana)
  await join(theirs)
  const others = await signIn(browser, bo)
  await join(others)
  const [{ id }] = await queryAt('30420')('select id from members_members where sub = $1', [ana])

  await tell(request, { sub: ana, kind: 'claims-changed', claims: { phone_number_shown: '555 0142', email_shown: 'quince@example.com' } })
  await others.goto(`/list/${id}`)
  await expect(others.getByRole('main')).toContainText('555 0142')
  await expect(others.getByRole('main')).toContainText('quince@example.com')
  const address = new URL(others.url()).pathname

  await tell(request, { sub: ana, kind: 'claims-changed', claims: { phone_number_shown: null, email_shown: null, name: 'Ana Medlar', nickname: 'Ana Medlar', preferred_username: 'ana-medlar' } })
  await others.goto(address)
  await expect(others.getByRole('heading', { name: 'Ana Medlar', level: 1 })).toBeVisible()
  // The address that was on their name tag leads on to the one they have now.
  await expect(others).toHaveURL('/ana-medlar')
  const whole = await (await others.request.get('/ana-medlar')).text()
  expect(whole).not.toMatch(/555 0142|quince@/)
  await others.goto('/list')
  await expect(others.getByRole('link', { name: 'Ana Medlar' })).toBeVisible()
  await expect(others.getByText('Ana Quince')).toHaveCount(0)
  // And their own pages, with nobody signing in.
  await theirs.goto('/')
  await expect(theirs.getByRole('heading', { name: 'Ana Medlar', level: 1 })).toBeVisible()
  await theirs.goto('/profile')
  await expect(theirs.getByText('555 0142')).toHaveCount(0)
  await theirs.goto('/tag')
  await expect(theirs.getByRole('main')).toContainText('ana-medlar')

  // With none of these they still go by the last there was.
  await tell(request, { sub: ana, kind: 'claims-changed', claims: { name: null, nickname: null, preferred_username: null } })
  await others.goto('/ana-medlar')
  await expect(others.getByRole('heading', { name: 'Ana Medlar', level: 1 })).toBeVisible()
})

/** What is known of somebody, so that looking up their session fails: theirs alone, since everybody else's tests are on the same site. */
const cannotBeRead = (sub: string) =>
  queryAt('30420')(`insert into members_people (tenant, sub, told) values ('localhost', $1, '{"name": null}') on conflict (tenant, sub) do update set told = excluded.told`, [sub])
const canBeRead = (sub: string) => queryAt('30420')(`update members_people set told = '{}' where sub = $1`, [sub])

test('somebody is taken for nobody where it cannot be looked up whether their session is over, and told that something is wrong', async ({ browser }) => {
  const sub = uniqueEmail('kim')
  const kim = await signIn(browser, sub)
  const plain = await copyOf(browser, kim, { javaScriptEnabled: false })
  const wrong = (page: Page) => page.getByRole('heading', { name: 'Something is wrong here' })
  await cannotBeRead(sub)
  for (const page of [kim, plain]) {
    for (const where of ['/', '/profile', '/list', '/hours', '/nobody-at-all', '/de/dues']) {
      await page.goto(where)
      await expect(where.startsWith('/de') ? page.getByRole('heading', { name: 'Hier stimmt etwas nicht' }) : wrong(page)).toBeVisible()
      await expect(page.getByRole('link', { name: 'Sign In' })).toHaveCount(0)
      await expect(account(page)).toHaveCount(0)
      await expect(page).toHaveURL(where)
    }
  }
  await canBeRead(sub)
  for (const page of [kim, plain]) {
    await page.goto('/')
    await expect(account(page)).toBeVisible()
  }
})

test('a page that fails on the way from another says so in the frame that is there, once, and loads again', async ({ browser }) => {
  const email = uniqueEmail('moving')
  const page = await signIn(browser, email)
  await join(page)
  await atHome(page)
  const form = await copyOf(browser, page)
  await form.goto('/profile')
  await form.getByLabel('About You').fill('Grows medlars.')
  await cannotBeRead(email)
  await page.getByRole('navigation', { name: 'Members' }).getByRole('link', { name: 'Your profile', exact: true }).click()
  await expect(page).toHaveURL('/profile')
  await expect(page.getByRole('heading', { name: 'Something is wrong here' })).toHaveCount(1)
  await expect(account(page)).toBeVisible()
  // What was typed meanwhile is still there.
  await form.getByRole('button', { name: 'Save Profile' }).click()
  await expect(form.getByText('Something went wrong on our side.', { exact: false })).toBeVisible()
  await expect(form.getByLabel('About You')).toHaveValue('Grows medlars.')
  await canBeRead(email)
  await page.getByRole('link', { name: 'Load the Page Again' }).click()
  await expect(page.getByRole('heading', { name: 'Your profile', level: 1 })).toBeVisible()
  await form.getByRole('button', { name: 'Save Profile' }).click()
  await expect(saved(form)).toBeVisible()
})

/** Every address of this app, by its routes: one that is new is among them, and says so here where nothing stands for a part of it. */
const addressesWith = (stands: Record<string, string>): string[] => {
  const routes = readdirSync(path.join(ROOT, 'app'), { recursive: true, encoding: 'utf8' }).filter((file) => /^(page\.tsx|route\.ts)$/.test(path.basename(file)))
  const addressOf = (route: string): string => {
    const parts = path.dirname(route).split('/')
    return `/${parts
      .flatMap((part, at) => {
        const name = /^\[([^\]]+)\]$/.exec(part)?.[1]
        if (name === undefined) return [part]
        if (['tenant', 'prefs', 'flags'].includes(name) || (name === 'locale' && parts[at - 1] !== 'manifest')) return []
        const stand = stands[`${parts[at - 1]}/${name}`] ?? stands[name]
        expect(stand, `Something has to stand for ${part} of app/${route}`).toBeDefined()
        return [stand]
      })
      .join('/')}`
  }
  return [...new Set(routes.map(addressOf))]
}

test('nobody is told a word of a member’s who is not signed in as one', async ({ browser, playwright }) => {
  test.setTimeout(180_000)
  const query = queryAt('30422')
  const [email, officer] = [uniqueEmail('quince'), uniqueEmail('keeps')]
  const name = `Quentin Medlar ${randomUUID().replace(/[^a-f]/g, '')}`
  add(email, name)
  add(officer, `Olive ${name}`, 'officer', 'Treasurer')
  const member = await signIn(browser, email, { baseURL: GARDEN })
  await tell(member.request, { sub: email, kind: 'claims-changed', to: 'garden', claims: { name, nickname: name, preferred_username: null, phone_number_shown: '555 0142' } })
  const [entry, reminder] = [randomUUID(), randomUUID()]
  const day = dayNow()
  await query("insert into members_hours (tenant, id, sub, day, minutes, kind, what) values ('localhost', $1, $2, $3, 95, 'work', 'Pruned by moonlight')", [entry, email, day])
  await query("insert into members_reminders (tenant, id, sub, about, year, words, line, sent_by) values ('localhost', $1, $2, 'dues', $3, 'gentle', 'The brass box by the gate', $4)", [reminder, email, yearNow(), officer])
  await query("update members_members set bio = 'Grows quinces by the wall', shows_work = true, shows_roles = true, joined_at = now() - interval '2 years' where sub = $1", [email])
  const words = [name, 'Pruned by moonlight', 'The brass box by the gate', 'Grows quinces by the wall', '555 0142']
  const [{ id }] = await query('select id from members_members where sub = $1', [email])

  const over = await copyOf(browser, member, { baseURL: GARDEN })
  await over.goto('/hours')
  // Whose session is over is nobody: here since they signed out in another browser.
  expect((await (await copyOf(browser, member, { baseURL: GARDEN })).request.post('/auth/logout', { maxRedirects: 0 })).status()).toBe(303)
  const guest = await signIn(browser, uniqueEmail('guest'), { baseURL: GARDEN })
  const nobody = await playwright.request.newContext({ baseURL: GARDEN })
  const reader = await signIn(browser, email, { baseURL: GARDEN })
  const keeper = await signIn(browser, officer, { baseURL: GARDEN })

  const stands = { id, 'entry/id': entry, name: 'current', part: '1', year: String(yearNow()), day, about: 'dues', username: id, locale: 'en' }
  const said = async (request: APIRequestContext, address: string) => {
    const answer = await request.get(address, { maxRedirects: 0 })
    const whole = `${JSON.stringify(answer.headers())}${await answer.text()}`
    return words.filter((word) => whole.includes(word))
  }
  const viewers = { reader: reader.request, keeper: keeper.request, nobody, guest: guest.request, over: over.request }
  const told: string[] = []
  for (const address of addressesWith(stands)) {
    await Promise.all(Object.entries(viewers).map(async ([who, request]) => told.push(...(await said(request, address)).map((word) => `${who}: “${word}” at ${address}`))))
  }
  expect(told.filter((line) => !/^(reader|keeper)/.test(line))).toEqual([])
  // They are there to be found: or this says nothing.
  for (const word of words) expect(told.some((line) => line.includes(`“${word}”`)), word).toBe(true)
  expect(told).toContain(`reader: “${name}” at /list/${id}`)
  expect(told).toContain(`keeper: “${name}” at /status/member/${id}`)
})
