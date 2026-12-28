import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import path from 'node:path'
import { expect, type Browser, type BrowserContextOptions, type Locator, type Page } from '@playwright/test'
import pg from 'pg'
import { ENOUGH, monthsBefore } from '../lib/home.ts'
import { dayNow, monthOf, yearNow } from '../lib/hours-written.ts'
import { LANGUAGE_TAGS } from '../lib/languages.ts'
import { arrived, atHome, goRefer, join, MOCK_ID, share, signIn, test, uniqueEmail } from './people'

/** One with documents, that ask for hours and dues, and with procedure beside it; the one the tests begin at has neither. */
const GARDEN = 'http://localhost:3122'
const ROOT = path.resolve(import.meta.dirname, '..')
const YEAR = yearNow()
const MONTH = new Date().getUTCMonth() + 1
const TODAY = dayNow()

const add = (email: string, name: string, ...roles: string[]) =>
  execFileSync(process.execPath, [path.join(ROOT, 'lib', 'cli.ts'), 'members', 'add', '--sub', email, '--email', email, '--name', name, ...roles.flatMap((role) => ['--role', role])], {
    cwd: ROOT,
    env: { ...process.env, FG_TENANT: 'localhost', FG_MEMBERS_DATA_DIR: 'e2e/.garden', FG_MEMBERS_EMBEDDED_DATABASE_PORT: '30422' },
    stdio: 'ignore',
  })
const queryAt = (port: string) => async (text: string, values: unknown[] = []) => {
  const client = new pg.Client({ connectionString: `postgres://postgres:postgres@127.0.0.1:${port}/postgres?sslmode=disable` })
  await client.connect()
  const { rows } = await client.query(text, values)
  await client.end()
  return rows
}
const query = queryAt('30422')
const queryPlain = queryAt('30420')
/** By another name than the one they sign in with, which is as long as their address: from the next page on. */
const called = (name: string, email: string) => query('update members_members set name = $1 where sub = $2', [name, email])
const nameOf = (email: string) => `Member ${email.split('@')[0]}`
const log = (email: string, what: string, { day = TODAY, minutes = 90, at = query }: { day?: string; minutes?: number; at?: typeof query } = {}) =>
  at(`insert into members_hours (tenant, id, sub, day, minutes, kind, what) values ('localhost', $1, $2, $3, $4, 'work', $5)`, [randomUUID(), email, day, minutes, what])
const somebody = async (browser: Browser, email: string, options: BrowserContextOptions = {}) => {
  const page = await (await browser.newContext({ baseURL: GARDEN, ...options })).newPage()
  await signIn(page, email)
  return page
}
/** A few that no other test has. */
const letters = () => randomUUID().replace(/[^a-f]/g, '').padEnd(6, 'x').slice(0, 6)
/** What somebody logged with others there, who said yes to it: each has it from theirs. */
const logTogether = async (what: string, [first, ...others]: readonly string[], day: string) => {
  const entry = randomUUID()
  await query(`insert into members_hours (tenant, id, sub, day, minutes, kind, what) values ('localhost', $1, $2, $3, 83, 'work', $4)`, [entry, first, day, what])
  // Each a while after the one before: the database here has a clock of whole milliseconds, and two may be in one.
  for (const [nth, other] of others.entries()) await query(`insert into members_hours (tenant, id, sub, day, minutes, kind, what, asked_by, asked_about, created_at) values ('localhost', $1, $2, $3, 83, 'work', $4, $5, $6, now() + $7 * interval '10 milliseconds')`, [randomUUID(), other, day, what, first, entry, nth])
}
/** An entry of somebody else's, who says that they worked together: what it goes by. */
const askedBy = async (email: string, day: number) => {
  const [entry, other] = [randomUUID(), uniqueEmail('beside')]
  await query(`insert into members_members (tenant, sub, email, name, status) values ('localhost', $1, $1, 'Bo Lind', 'active')`, [other])
  await query(`insert into members_hours (tenant, id, sub, day, minutes, kind, what) values ('localhost', $1, $2, $3, 60, 'work', $4)`, [entry, other, ago(day), `Dug with ${email}`])
  return entry
}
const ago = (days: number) => dayNow(Date.now() - days * 24 * 60 * 60 * 1000)
const main = (page: Page) => page.getByRole('main')
const parts = (page: Page) => main(page).getByRole('heading', { level: 2 })
/** The bar at the top: whose page it is, and how they stand. */
const bar = (page: Page) => main(page).locator('header').first()
/** What there is under the tab that is picked: “All”, to begin with. */
const events = (page: Page) => main(page).getByRole('tabpanel')
/** Goes to one of its tabs, once what was open has gone. */
const pick = async (page: Page, tab: string) => {
  await page.getByRole('tab', { name: tab }).click()
  await expect(events(page)).toHaveCount(1)
}
const event = (page: Page, words: string | RegExp) => events(page).getByRole('listitem').filter({ hasText: words })
/** The way to log hours that is on every page, in the bar over it. */
const toLog = (page: Page) => page.getByRole('banner').getByRole('link', { name: 'Log Hours', exact: true })
/** A part of the page, by its title. */
const part = (page: Page, title: string) => main(page).locator('section').filter({ has: page.getByRole('heading', { level: 2, name: title, exact: true }) })
/** The first of what is under the events, or beside them: everybody's hours, or somebody's own while there is no line of those. */
const first = (page: Page) => main(page).locator('section:has(> h2)').nth(1)
/** What a finger comes down on: 44 px, whatever is drawn of it, and nothing else over that. */
const isLargeEnough = (way: Locator) =>
  way.evaluate((one) => {
    const { left, top, width, height } = one.getBoundingClientRect()
    return [[-21, 0], [21, 0], [0, -21], [0, 21]].every(([x, y]) => one.contains(document.elementFromPoint(left + width / 2 + x, top + height / 2 + y)))
  })
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

test.describe('the first page', () => {
  test.use({ baseURL: GARDEN })

  test('asks nothing of somebody new, and tells them of nothing they lack', async ({ page }) => {
    const email = uniqueEmail('new')
    add(email, nameOf(email))
    await signIn(page, email)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(nameOf(email))
    await expect(bar(page)).toContainText(/Active.*Member since /)
    // What is asked, in the documents' words, and nothing measured by them yet: no bar, no good standing, nor dues.
    const hours = part(page, 'Your hours')
    await expect(hours).toContainText("You haven't logged any volunteer hours this year yet.")
    await expect(hours.getByText('Each member gives 10 hours a year of other work.')).toBeVisible()
    for (const says of ['Dues', 'Good standing', 'Still to do', 'Nothing recorded yet', /\b0 hours/]) await expect(main(page)).not.toContainText(says)
    await expect(main(page).getByRole('meter')).toHaveCount(0)
    await expect(part(page, 'Your latest hours')).toHaveCount(0)
    // Nor of what it no longer has.
    for (const says of ['Apps', 'Show Your Code', 'How you stand']) await expect(main(page)).not.toContainText(says)
    await pick(page, 'Reminders')
    await expect(events(page)).toContainText('Nothing waits for you.')
    await expect(events(page).getByRole('link')).toHaveCount(0)
    await hours.getByRole('link', { name: 'Log Hours' }).click()
    await expect(page).toHaveURL('/hours#log-hours')
    await expect(page.getByRole('heading', { name: 'Log volunteer hours' })).toBeInViewport()
  })

  test('has what somebody did, how far along they are, their hours by month and the last of them', async ({ page }) => {
    const email = uniqueEmail('logs')
    add(email, nameOf(email))
    await log(email, 'Swept the path')
    await log(email, 'Raked the leaves', { day: `${YEAR - 1}-11-03`, minutes: 45 })
    await signIn(page, email)
    const hours = part(page, 'Your hours')
    await expect(hours).toContainText('1 hour, 30 minutes this year')
    await expect(hours.getByRole('meter', { name: 'Each member gives 10 hours a year of other work.' })).toHaveAttribute('aria-valuetext', '1 hour, 30 minutes of 10 hours')
    if (MONTH > 2) {
      // The same in a table, for whoever would rather read it.
      await hours.getByRole('button', { name: 'Show as a Table' }).click()
      const month = new Intl.DateTimeFormat('en', { month: 'long', timeZone: 'UTC' }).format(new Date())
      await expect(hours.getByRole('row', { name: new RegExp(`^${month} 1h 30m`) })).toBeVisible()
    }
    // Whichever year they were in.
    const latest = part(page, 'Your latest hours')
    await expect(latest.getByRole('row')).toHaveText([/^Day.*What.*How long/, /Swept the path.*1h 30m/, new RegExp(`${YEAR - 1}.*Raked the leaves.*45m`)])
    await expect(event(page, 'Swept the path')).toContainText('You logged 1 hour, 30 minutes: Swept the path')
    await latest.getByRole('link', { name: 'See All Your Hours' }).click()
    await expect(page).toHaveURL('/hours')
    await page.goto('/')
    await bar(page).getByRole('link', { name: 'See Your Status' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Your status' })).toBeVisible()
  })

  test('has only the bar and their own hours for somebody on hold, and more for somebody on trial', async ({ browser }) => {
    const [held, gone, trial] = [uniqueEmail('held'), uniqueEmail('gone'), uniqueEmail('trial')]
    for (const one of [held, gone, trial]) {
      add(one, nameOf(one))
      // Long a member, so that some of the dues are due.
      await query(`update members_members set joined_at = '2020-01-01' where sub = $1`, [one])
      await log(one, 'Swept the path')
      await query(`insert into members_reminders (tenant, sub, about, year, words, line, sent_by) values ('localhost', $1, 'dues', $2, 'gentle', 'See you Sunday', $1)`, [one, YEAR])
    }
    for (const [one, status] of [[held, 'suspended'], [gone, 'lapsed'], [trial, 'probationary']]) await query(`update members_members set status = $2 where sub = $1`, [one, status])

    const colors = new Set<string>()
    for (const [one, says] of [[held, 'Suspended'], [gone, 'Lapsed']]) {
      const page = await somebody(browser, one)
      await expect(bar(page)).toContainText(new RegExp(`${says}.*Member since January 1, 2020`))
      colors.add(await bar(page).evaluate((one) => getComputedStyle(one).backgroundColor))
      await expect(parts(page).filter({ visible: true })).toHaveText(['Your hours', 'Your latest hours'])
      await expect(main(page).getByRole('tab')).toHaveCount(0)
      // Nothing to log with, on the page or over it, nor anything that waits.
      await expect(page.getByRole('link', { name: 'Log Hours' })).toHaveCount(0)
      for (const words of ["this year's dues", 'Good standing', 'Each member gives']) await expect(main(page)).not.toContainText(words)
    }

    const other = await somebody(browser, trial)
    await expect(bar(other)).toContainText('Probationary')
    colors.add(await bar(other).evaluate((one) => getComputedStyle(one).backgroundColor))
    // Each has its color, beside its shape and its word.
    expect(colors.size).toBe(3)
    await expect(toLog(other)).toHaveAttribute('href', '/hours#log-hours')
    // Until the end of March nothing is due, and nobody is reminded of it.
    await expect(event(other, 'See you Sunday')).toHaveCount(MONTH > 3 ? 1 : 0)
    await expect(event(other, 'Swept the path')).toHaveCount(1)
  })

  test('has what waits for each: one way on from it, and of a duty only for whoever has it', async ({ browser }) => {
    test.setTimeout(180_000)
    const [ana, bo, officer, treasurer, both, asking] = ['ana', 'bo', 'officer', 'treasurer', 'both', 'asking'].map(uniqueEmail)
    for (const one of [ana, bo]) add(one, nameOf(one))
    add(officer, nameOf(officer), 'Officer')
    add(treasurer, nameOf(treasurer), 'Treasurer')
    add(both, nameOf(both), 'Officer', 'Treasurer')
    await query(`insert into members_applications (tenant, sub, email, name) values ('localhost', $1, $1, 'Somebody Asking')`, [asking])
    await query(`insert into members_dues_asked (tenant, sub, year, words) values ('localhost', $1, $2, 'I am between jobs')`, [bo, YEAR])
    await query(`insert into members_dues_asked (tenant, sub, year, words) values ('localhost', $1, $2, 'So am I')`, [treasurer, YEAR])
    const joining = { says: /(One person is|\d+ people are) asking to join\./, way: 'See Who Is Asking', to: '/applicants' }
    const dues = { says: /(One member|\d+ members) wrote about their dues\./, way: 'Read What They Wrote', to: '/dues/everyone' }
    for (const [email, seen, unseen] of [
      [officer, [joining], [dues]],
      [treasurer, [dues], [joining]],
      [both, [joining, dues], []],
    ] as const) {
      const page = await somebody(browser, email)
      for (const { says, way, to } of seen) await expect(event(page, says).getByRole('link', { name: way })).toHaveAttribute('href', to)
      for (const { says } of unseen) await expect(main(page).getByText(says)).toHaveCount(0)
      // Neither who, nor what they wrote: that is on the page it leads to.
      expect(await page.content()).not.toMatch(/Somebody Asking|between jobs/)
      // The same three on its own page.
      await page.goto('/events/reminders')
      for (const { says, way, to } of seen) await expect(main(page).getByRole('listitem').filter({ hasText: says }).getByRole('link', { name: way })).toHaveAttribute('href', to)
      // How many have paid, and how many members there are, is for whoever keeps the one and sees the other.
      await page.goto('/')
      await expect(part(page, "Everyone's dues this year")).toHaveCount(email === officer ? 0 : 1)
    }
    // Nothing of either for somebody without a duty, nor in what their page is made of.
    const page = await somebody(browser, ana)
    await pick(page, 'Reminders')
    await expect(events(page)).toContainText('Nothing waits for you.')
    await expect(part(page, "Everyone's dues this year")).toHaveCount(0)
    expect(await page.content()).toMatch(/"applicants":0,"duesAsks":0|\\"applicants\\":0,\\"duesAsks\\":0/)

    // Somebody says they worked together: it comes before all that was done.
    const entry = randomUUID()
    await log(ana, 'Swept the path')
    await query(`insert into members_hours (tenant, id, sub, day, minutes, kind, what) values ('localhost', $1, $2, $3, 60, 'work', 'Pruned the pear')`, [entry, bo, TODAY])
    await query(`insert into members_hours_asked (tenant, entry, sub) values ('localhost', $1, $2)`, [entry, ana])
    await page.reload()
    await expect(events(page).getByRole('listitem').first()).toContainText('Somebody says you worked together.')
    expect(await page.content()).not.toContain('Pruned the pear')
    // Anywhere on the line leads there.
    await event(page, 'Somebody says you worked together.').click({ position: { x: 8, y: 8 } })
    await expect(page).toHaveURL(/\/hours/)
    await expect(page.getByText(`${nameOf(bo)} says you worked together on`)).toBeVisible()
  })

  test('has the line that whoever reminds them wrote, and leads to where all of it is, and what to do about it', async ({ browser }) => {
    const [email, keeper] = [uniqueEmail('reads'), uniqueEmail('writes')]
    const short_ = 'We are at the gate every Sunday from ten.'
    const long = `${'Come along on any Sunday, whatever the weather is, and ask for me. '.repeat(3)}`.slice(0, 199)
    add(email, nameOf(email))
    add(keeper, nameOf(keeper))
    const page = await somebody(browser, email)
    const words = "Not all of this year's volunteer hours are written down yet. If you have done some, log them. Thank you for everything you do."
    for (const [line, says, way, to] of [
      [short_, `Volunteer hours: “${short_}”`, 'Read It', '/events/reminders'],
      [long, `Volunteer hours: “${long}”`, 'Read It', '/events/reminders'],
      [null, words, 'Log Hours', '/hours#log-hours'],
    ] as const) {
      await query('delete from members_reminders where sub = $1', [email])
      await query(`insert into members_reminders (tenant, sub, about, year, words, line, sent_by) values ('localhost', $1, 'hours', $2, 'thanks', $3, $4)`, [email, YEAR, line, keeper])
      for (const place of ['/', '/events']) {
        await page.goto(place)
        const row = main(page).getByRole('listitem').filter({ hasText: says.slice(0, 15), visible: true })
        await expect(row).toHaveCount(1)
        expect((await row.locator('p').first().textContent())!.replace(/[\u2066-\u2069]/g, '')).toBe(says)
        await expect(row).toContainText(nameOf(keeper))
        await expect(row.getByRole('link')).toHaveText(way)
        await expect(row.getByRole('link')).toHaveAttribute('href', to)
      }
      await page.goto('/events/reminders')
      for (const said of [words, nameOf(keeper), ...(line ? [line] : [])]) await expect(main(page)).toContainText(said)
      await expect(main(page).getByRole('link', { name: 'Log Hours', exact: true })).toHaveAttribute('href', '/hours#log-hours')
    }
    // Before the thanks, on a phone too, there is what it is about.
    await page.setViewportSize({ width: 390, height: 667 })
    await page.goto('/')
    const row = event(page, 'Not all of')
    const [box, end] = await row.locator('p').first().evaluate((one) => {
      const range = document.createRange()
      const text = document.createTreeWalker(one, NodeFilter.SHOW_TEXT).nextNode()!
      range.setStart(text, 0)
      range.setEnd(text, 'Not all of this year’s volunteer hours are written down'.length)
      return [one.getBoundingClientRect().bottom, range.getBoundingClientRect().bottom]
    })
    expect(end).toBeLessThanOrEqual(box + 1)
  })

  test('says how many wait for them, where there are more than a phone shows', async ({ page }) => {
    const email = uniqueEmail('many')
    add(email, nameOf(email))
    const met = (nth: number) => query(`insert into members_meetings (tenant, sub, name, member) values ('localhost', $1, $2, $3)`, [`${nth}-${email}`, `Newcomer ${nth}`, email])
    for (const nth of [1, 2]) await met(nth)
    await signIn(page, email)
    const more = events(page).getByRole('paragraph').getByRole('link', { name: /^Show / })
    await pick(page, 'Reminders')
    await expect(more).toHaveText('Show More')
    for (const nth of [3, 4, 5, 6, 7, 8, 9]) await met(nth)
    await page.reload()
    await expect(more).toHaveText('Show More')
    await pick(page, 'Reminders')
    await expect(more).toHaveText('Show All 9')
    await more.click()
    await expect(page).toHaveURL('/events/reminders')
    await arrived(page)
    await expect(main(page).getByText(/^Did you meet .*Newcomer \d/)).toHaveCount(9)
  })

  test('has a list for each tab as tall as the next, and never a line in part, on a phone', async ({ browser }) => {
    test.setTimeout(180_000)
    const [much, none] = [uniqueEmail('much'), uniqueEmail('none')]
    add(much, nameOf(much), 'Officer', 'Treasurer')
    add(none, nameOf(none))
    for (let day = 0; day < 12; day += 1) await log(much, day % 2 ? 'Swept' : 'Built a new compost bin out of the old fence, with whoever was there on Sunday, and painted it green so that nobody walks into it at night', { day: ago(day) })
    for (const [about, words] of [['hours', 'gentle'], ['dues', 'talk']]) await query(`insert into members_reminders (tenant, sub, about, year, words, sent_by) values ('localhost', $1, $2, $3, $4, $1)`, [much, about, YEAR, words])
    const pages = [await somebody(browser, much), await somebody(browser, none)]
    await called('Ana Díaz', much)
    await called('Bo Lind', none)
    for (const [width, height] of [[320, 640], [390, 667], [390, 844], [768, 1024], [1100, 900]]) {
      for (const page of pages) {
        const tops: number[] = []
        await page.setViewportSize({ width, height })
        await page.goto('/')
        // Where the foot of it is, in every frame from here on.
        await events(page).evaluate((one) => {
          const [its, feet] = [one.closest('section')!, new Set<number>()]
          const look = () => requestAnimationFrame(look) && feet.add(Math.round(its.getBoundingClientRect().bottom + scrollY))
          look()
          Object.assign(window, { feet })
        })
        for (const tab of ['All', 'Reminders', 'Activity']) {
          await pick(page, tab)
          const { ends, top, lines } = await main(page).evaluate((all) => {
            const list = all.querySelector('[role=tabpanel]:not([hidden]) ol, [role=tabpanel]:not([hidden]) ul')!
            const shown = [...list.children].filter((one) => one.checkVisibility())
            const linesOf = (words: Element) => words.getBoundingClientRect().height / parseFloat(getComputedStyle(words).lineHeight)
            // What there is of each is in it, down to the foot of its last line; and what doesn't fit goes at the end of one.
            return {
              ends: shown.every((one) => [...one.querySelectorAll('p')].every((words) => words.getBoundingClientRect().bottom <= one.getBoundingClientRect().bottom + 1 && Math.abs(linesOf(words) - Math.round(linesOf(words))) < 0.02)),
              lines: shown.length,
              top: document.querySelector('[role=tabpanel]:not([hidden])')!.closest('section')!.getBoundingClientRect().bottom + scrollY,
            }
          })
          expect(ends, `${tab} at ${width} by ${height}`).toBe(true)
          expect(lines).toBeLessThanOrEqual(4)
          tops.push(Math.round(top))
        }
        // It takes about half of the window, the title of what is under it is in that already, or where that is as small as they come the rule over the title, and nothing on it scrolls but the page.
        const share = await events(page).evaluate((one) => one.closest('section')!.getBoundingClientRect().height / innerHeight)
        expect(share, `at ${width} by ${height}`).toBeLessThan(0.65)
        const [rule, title] = await first(page).evaluate((one) => [one.getBoundingClientRect().top, one.querySelector('h2')!.getBoundingClientRect().bottom])
        expect(width === 320 ? rule : title, `at ${width} by ${height}`).toBeLessThan(height)
        expect(await main(page).evaluate((all) => [...all.querySelectorAll('[role=tabpanel], [role=tabpanel] *')].filter((one) => /auto|scroll/.test(getComputedStyle(one).overflowY)).length)).toBe(0)
        // Whichever is picked.
        expect(new Set(tops).size, `${tops} at ${width} by ${height}`).toBe(1)
        // Nor for a moment, as it goes from one to the next.
        expect(await page.evaluate(() => [...(window as unknown as { feet: Set<number> }).feet]), `at ${width} by ${height}`).toEqual([tops[0]])
      }
    }
  })

  test('is one page at every width: the same titles in the same order, with the events beside the rest where there is room', async ({ page }) => {
    const email = uniqueEmail('wide')
    add(email, nameOf(email), 'Treasurer')
    for (let day = 0; day < 12; day += 1) await log(email, `Swept ${day}`, { day: ago(day) })
    await signIn(page, email)
    await called('Ana Díaz', email)
    // Once there is a line of everybody's hours it is before their own: that is for other tests to say.
    const TITLES = ["What's new", 'Your hours', 'Your latest hours', "Everyone's dues this year"]
    for (const [width, beside] of [[390, false], [1024, false], [1279, false], [1280, true], [1500, true]] as const) {
      await page.setViewportSize({ width, height: 900 })
      await page.goto('/')
      expect((await main(page).getByRole('heading').allTextContents()).filter((one) => one !== "Everybody's volunteer hours").slice(0, 5)).toEqual(['Ana Díaz', ...TITLES])
      const [its, chart, over] = await Promise.all([events(page).boundingBox(), first(page).boundingBox(), bar(page).boundingBox()])
      expect(its!.x >= chart!.x + chart!.width, `at ${width}`).toBe(beside)
      expect(over!.y + over!.height).toBeLessThan(Math.min(its!.y, chart!.y))
      // Ten or so where they have a column, and one line for the bar.
      await expect(events(page).getByRole('listitem').filter({ visible: true })).toHaveCount(beside ? 10 : 4)
      if (width >= 1024) expect(over!.height).toBeLessThan(80)
    }
  })

  test('goes on to pages of all there is, older ones by their day', async ({ page }) => {
    test.setTimeout(120_000)
    const email = uniqueEmail('older')
    add(email, nameOf(email))
    for (let nth = 0; nth < 60; nth += 1) await log(email, `Work ${nth}, and nothing of it is cut however long it is: ${'swept and dug '.repeat(20)}until dark`, { day: ago(nth) })
    await log(email, 'Too long ago to be here', { day: ago(95) })
    await signIn(page, email)
    await events(page).getByRole('link', { name: 'Show More' }).click()
    await expect(page).toHaveURL('/events')
    await arrived(page)
    await expect(page.getByRole('heading', { level: 1, name: "What's new" })).toBeVisible()
    await expect(parts(page)).toHaveText(['Reminders', 'Activity'])
    await expect(part(page, 'Reminders')).toContainText('Nothing waits for you.')
    const pages = main(page).getByRole('navigation', { name: "What's new" })
    await expect(pages.getByRole('link')).toHaveText(['All', 'Reminders', 'Activity'])
    await expect(pages.locator('[aria-current=page]')).toHaveText('All')
    await pages.getByRole('link', { name: 'Activity' }).click()
    await expect(page).toHaveURL('/events/activity')
    await arrived(page)
    const said = main(page).getByRole('listitem').filter({ hasText: 'You logged' })
    await expect(said).toHaveCount(40)
    await expect(said.first()).toContainText(/Work 0,.*until dark/)
    await main(page).getByRole('link', { name: 'Show Older' }).click()
    await expect(page).toHaveURL(`/events/activity/${ago(40)}`)
    await expect(said).toHaveCount(20)
    await expect(said.first()).toContainText('Work 40,')
    await expect(main(page)).toContainText("That's everything from the last three months.")
    await expect(main(page)).not.toContainText('Too long ago')
    await main(page).getByRole('link', { name: 'Back to the Newest' }).click()
    await expect(page).toHaveURL('/events/activity')
    // Of a day that nothing is kept from, or that is none, there is the newest.
    for (const day of [ago(100), ago(-3), 'yesterday', `${YEAR}-02-30`]) {
      await page.goto(`/events/activity/${day}`)
      await expect(page).toHaveURL('/events/activity')
    }
    // The page itself is no way round being a member in good standing.
    await query(`update members_members set status = 'suspended' where sub = $1`, [email])
    for (const place of ['/events', '/events/reminders', '/events/activity', `/events/activity/${ago(3)}`]) {
      await page.goto(place)
      await expect(page).toHaveURL('/')
    }
  })

  test('says that the organization’s rules changed, and leads to where they are', async ({ page }) => {
    const email = uniqueEmail('rules')
    add(email, nameOf(email))
    await log(email, 'Swept the path', { day: ago(5) })
    // As procedure would have delivered it: what there is in it is not what this page goes by.
    await query(`insert into members_delivered_policies (tenant, base, version, adopted_at, revision) values ('localhost', 'of-no-deployment', 2, $1, 'r2')`, [new Date(Date.now() - 3 * 24 * 60 * 60 * 1000)])
    try {
      await signIn(page, email)
      const changed = events(page).getByRole('listitem').filter({ hasText: "A new version of your organization's rules is in force." })
      await expect(changed).toContainText('Procedures')
      await expect(changed.getByRole('link', { name: 'Procedures' })).toHaveAttribute('href', `${MOCK_ID}/procedure`)
      // By its day, among what was done.
      const all = (await events(page).getByRole('listitem').allTextContents()).map((one) => (one.includes('new version') ? 'rules' : one.includes('Swept the path') ? 'swept' : ''))
      expect(all.indexOf('rules')).toBeLessThan(all.indexOf('swept'))
      await page.goto('/events/activity')
      await expect(main(page).getByRole('link', { name: 'Procedures' })).toHaveAttribute('href', `${MOCK_ID}/procedure`)
    } finally {
      await query(`delete from members_delivered_policies where base = 'of-no-deployment'`)
    }
  })

  test('says of somebody else only what they chose to show, and has nothing else of them in it', async ({ browser }) => {
    test.setTimeout(120_000)
    const [ana, bo] = [uniqueEmail('looks'), uniqueEmail('works')]
    const words = `Mended the fence ${randomUUID()}`
    add(ana, nameOf(ana))
    add(bo, nameOf(bo))
    await log(bo, words, { minutes: 83 })
    const page = await somebody(browser, ana)
    const nothing = async () => {
      // Neither what is read nor what the page is made of, as it comes at first and as a browser asks for it later.
      const all = await Promise.all(['', '/events', '/events/activity'].flatMap((place) => ([{}, { rsc: '1' }] as Record<string, string>[]).map((headers) => page.request.get(`${GARDEN}${place}`, { headers }).then((answer) => answer.text()))))
      for (const said of all) for (const theirs of [nameOf(bo), words, bo]) expect(said).not.toContain(theirs)
    }
    await nothing()

    // Theirs to choose, off to begin with, and what it does is on the page they log on too.
    const theirs = await somebody(browser, bo)
    await theirs.goto('/hours')
    await expect(main(theirs)).toContainText('Only you and people who can let new members in see it, unless you show it on your profile.')
    await main(theirs).getByRole('link', { name: 'Change Your Profile' }).click()
    await expect(theirs).toHaveURL('/profile')
    const choice = theirs.getByRole('checkbox', { name: 'What I volunteer for' })
    await expect(choice).not.toBeChecked()
    await expect(choice).toHaveAccessibleDescription('On their first page and under “What\'s new”: what you logged in the last three months, and from now on, in your words and with the day. Never how long it took.')
    await choice.click()
    await theirs.getByRole('button', { name: 'Save Profile' }).click()
    await expect(theirs.getByRole('region', { name: 'Notifications' }).getByText('Saved.')).toBeVisible()
    await theirs.goto('/hours')
    await expect(main(theirs)).toContainText('The other members see your words and the day, as you chose on your profile.')

    await page.reload()
    await expect(event(page, words)).toContainText(`${nameOf(bo)} volunteered: ${words}`)
    const there = async () => {
      const html = await page.content()
      expect(html).not.toMatch(/1 hour, 23 minutes|1h 23m|"minutes":83|\\"minutes\\":83/)
      expect(html).not.toContain(bo)
    }
    await there()
    await page.goto('/events/activity')
    await expect(main(page).getByRole('listitem').filter({ hasText: words })).toContainText(`${nameOf(bo)} volunteered: ${words}`)
    await expect(main(page)).toContainText('Of the others, you see only those who chose to show what they volunteer for.')
    await there()

    await theirs.goto('/profile')
    await theirs.getByRole('checkbox', { name: 'What I volunteer for' }).click()
    await theirs.getByRole('button', { name: 'Save Profile' }).click()
    await expect(theirs.getByRole('region', { name: 'Notifications' }).getByText('Saved.')).toBeVisible()
    await nothing()
  })

  test('has what somebody wrote only where they show it, whoever said yes to it, and a work day once', async ({ browser }) => {
    test.setTimeout(120_000)
    const [looks, came, wrote] = [uniqueEmail('looks'), uniqueEmail('came'), uniqueEmail('wrote')]
    const [private_, cleanUp] = [`Moved the bed before my operation ${letters()}`, `Spring clean-up ${letters()}`]
    for (const one of [looks, came, wrote]) add(one, nameOf(one))
    const day = ago(2)
    await logTogether(private_, [wrote, came], day)
    await query(`update members_members set shows_work = true where sub = $1`, [came])
    // Whoever may let people in logged this for them, in words that are not theirs.
    await query(`insert into members_hours (tenant, id, sub, day, minutes, kind, what, logged_by) values ('localhost', $1, $2, $3, 60, 'work', $4, 'somebody')`, [randomUUID(), came, day, `Kept home by the knee ${private_}`])
    const page = await somebody(browser, looks)
    await atHome(page)
    expect(await page.content()).not.toContain(private_)
    // Whose it is has it.
    await expect(event(await somebody(browser, came), private_)).toHaveCount(2)

    // Eleven of them on one day: one line, two names, and how many more. For who was there it is their own.
    const crew = Array.from({ length: 11 }, (_, at) => uniqueEmail(`crew${at}`))
    for (const [at, one] of crew.entries()) await query(`insert into members_members (tenant, sub, email, name, nickname, status, shows_work) values ('localhost', $1, $1, $2, $3, 'active', true)`, [one, nameOf(one), at === 0 ? 'Kofi' : at === 1 ? 'Oswald' : null])
    await logTogether(cleanUp, [...crew, came], day)
    const crews = (of: Page) => event(of, cleanUp)
    try {
      await page.reload()
      await expect(crews(page)).toHaveCount(1)
      const said = (await crews(page).textContent())!.replace(/[\u2066-\u2069]/g, '')
      expect(said).toContain(`Kofi, Oswald, and 10 others volunteered: ${cleanUp}`)
      const theirs = await somebody(browser, came)
      await expect(crews(theirs)).toHaveCount(1)
      const own = (await crews(theirs).textContent())!.replace(/[\u2066-\u2069]/g, '')
      expect(own).toContain(`You logged 1 hour, 23 minutes: ${cleanUp}`)
      expect(own).toContain('Together with Kofi, Oswald, and 9 others')
    } finally {
      await query(`update members_members set shows_work = false where sub = any($1)`, [[...crew, came]])
    }
  })

  test('is all there without JavaScript, with the numbers of the pictures in tables, and a page for each tab', async ({ browser }) => {
    const email = uniqueEmail('plain')
    add(email, nameOf(email))
    await log(email, 'Swept the path')
    await query(`insert into members_reminders (tenant, sub, about, year, words, line, sent_by) values ('localhost', $1, 'hours', $2, 'gentle', 'See you Sunday', $1)`, [email, YEAR])
    const page = await somebody(browser, email, { javaScriptEnabled: false })
    await expect(toLog(page)).toHaveAttribute('href', '/hours#log-hours')
    // One list, with everything in it once, and links in place of the tabs.
    await expect(main(page).getByRole('tab').filter({ visible: true })).toHaveCount(0)
    for (const words of ['Swept the path', 'See you Sunday']) await expect(main(page).getByRole('listitem').filter({ hasText: words, visible: true })).toHaveCount(1)
    await expect(part(page, 'Your hours')).toContainText('1 hour, 30 minutes this year')
    if (MONTH > 2) {
      // Nothing draws the picture: it leaves no gap, and what it says is over the table once.
      await expect(part(page, 'Your hours').getByRole('table')).toBeVisible()
      await expect(part(page, 'Your hours').getByText(/^Your busiest month: /).filter({ visible: true })).toHaveCount(1)
      await expect(main(page).locator('figure').filter({ visible: true })).toHaveCount(0)
    }
    for (const on of ['iPhone or iPad', 'Android', 'Computer']) await expect(main(page).getByRole('heading', { name: on })).toBeVisible()
    await expect(main(page).getByRole('button', { name: 'Install', exact: true })).toHaveCount(0)
    // What the menu of the person in the bar would open, which nothing can here.
    await expect(page.getByRole('navigation', { name: 'Account' }).getByRole('link')).toHaveText(['Refer someone', 'Your services', 'Your account'])

    await main(page).getByRole('navigation', { name: "What's new" }).getByRole('link', { name: 'Reminders' }).click()
    await expect(page).toHaveURL('/events/reminders')
    await expect(main(page)).toContainText("Not all of this year's volunteer hours are written down yet.")
    await expect(main(page)).toContainText('See you Sunday')
    await expect(main(page).getByRole('link', { name: 'Log Hours', exact: true })).toHaveAttribute('href', '/hours#log-hours')
    await main(page).getByRole('button', { name: 'Put Away' }).click()
    await expect(page).toHaveURL('/events/reminders')
    await expect(main(page)).toContainText('Nothing waits for you.')

    await page.goto('/profile')
    await page.getByRole('checkbox', { name: 'What I volunteer for' }).filter({ visible: true }).click()
    await page.getByRole('button', { name: 'Save Profile' }).click()
    await expect(page.getByText('Saved.').first()).toBeVisible()
    expect(await query('select shows_work from members_members where sub = $1', [email])).toEqual([{ shows_work: true }])
  })

  test('has room for everything, on the narrowest phone, in letters twice as large, right to left and on paper', async ({ browser }) => {
    test.setTimeout(180_000)
    const email = uniqueEmail('Wilhelmina-Alexandrina-Featherstonehaugh')
    add(email, nameOf(email), 'Officer', 'Treasurer')
    await query(`update members_members set shows_work = true where sub = $1`, [email])
    // With four others, for a line of everybody's hours as well.
    const others = Array.from({ length: ENOUGH - 1 }, () => uniqueEmail('crowd'))
    for (const other of others) await query(`insert into members_members (tenant, sub, email, name, status) values ('localhost', $1, $1, 'Bo Lind', 'active')`, [other])
    for (const [nth, month] of monthsBefore(monthOf(TODAY), 12).entries()) for (const one of [email, ...others]) if (nth !== 4) await log(one, 'Kept the gate open, and painted the shed with everybody who came', { day: `${month}-02`, minutes: 1435 })
    await query(`insert into members_delivered_policies (tenant, base, version, adopted_at, revision) values ('localhost', 'of-no-deployment', 2, now(), 'r2') on conflict do nothing`)
    await log(email, `Donaudampfschifffahrtsgesellschaftskapitän ${'x'.repeat(60)}`)
    await query(`insert into members_reminders (tenant, sub, about, year, words, line, sent_by) values ('localhost', $1, 'dues', $2, 'talk', 'See you Sunday', $1)`, [email, YEAR])
    const page = await somebody(browser, email)
    /** What is cut off, or runs out of its column: but for tabs, which go on sideways where a language has long words for them. */
    const over = () =>
      main(page)
        .locator('h1, h2, h3, p, dt, dd, a, button, svg, [role=meter]')
        .evaluateAll((all) => {
          const box = document.querySelector('main')!.getBoundingClientRect()
          return all.flatMap((one) => {
            const { left, right, width } = one.getBoundingClientRect()
            return width > 0 && one.checkVisibility() && !one.closest('[role=tablist]') && (left < box.left - 1 || right > box.right + 1) ? [`${one.tagName} ${one.textContent?.slice(0, 40)}: ${left} to ${right} of ${box.left} to ${box.right}`] : []
          })
        })
    const devtools = await page.context().newCDPSession(page)
    await devtools.send('Page.enable')
    for (const size of [16, 32]) {
      await devtools.send('Page.setFontSizes', { fontSizes: { standard: size, fixed: size } })
      for (const width of [320, 390, 768, 1100, 1500])
        for (const place of ['/', '/de', '/ar']) {
          await page.setViewportSize({ width, height: 900 })
          await page.goto(place)
          await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
          // The picture is as wide as what it is in, once it knows.
          await page.waitForTimeout(150)
          expect(await sideways(page), `${place} at ${width} with ${size}`).toBeLessThanOrEqual(0)
          expect(await over(), `${place} at ${width} with ${size}`).toEqual([])
          // Everything in the bar over it has room, and there is all of a finger's for the way to log hours, whose address is the same in each language.
          for (const way of await page.getByRole('banner').getByRole('link').or(page.getByRole('banner').getByRole('button')).filter({ visible: true }).all()) {
            const box = (await way.boundingBox())!
            expect(box.x >= 0 && box.x + box.width <= width, `${place} at ${width} with ${size}`).toBe(true)
          }
          expect(await isLargeEnough(page.getByRole('banner').locator('a[href*="log-hours"]')), `${place} at ${width} with ${size}`).toBe(true)
        }
    }
    await query(`delete from members_delivered_policies where base = 'of-no-deployment'`)
    await devtools.send('Page.setFontSizes', { fontSizes: { standard: 16, fixed: 13 } })

    // On paper there is nothing to press, and everything to read: each month by its name, too.
    await page.setViewportSize({ width: 680, height: 900 })
    for (const place of ['/', '/ar']) {
      await page.goto(place)
      await page.waitForTimeout(500)
      await page.emulateMedia({ media: 'print' })
      // The bar is a line of words, and of the events there are all the words.
      await expect(bar(page)).toContainText(nameOf(email))
      expect(await bar(page).evaluate((one) => getComputedStyle(one).backgroundColor)).toMatch(/^rgba?\((255, 255, 255|0, 0, 0, 0)\)$/)
      await expect(main(page).getByRole('link').filter({ visible: true, hasText: /Show More|See (?:All Your Hours|Everyone's Dues|the Member List|Your Status)/ })).toHaveCount(0)
      await expect(main(page).getByRole('tab').filter({ visible: true })).toHaveCount(0)
      // Of the hours by month there is the picture, and not its table under it. There is another, of the last they logged.
      await expect(main(page).locator('figure').filter({ visible: true })).toHaveCount(MONTH > 2 ? 2 : 1)
      await expect(main(page).locator('figure ~ *').filter({ visible: true })).toHaveCount(0)
      {
        const inks = await main(page)
          .locator('figure [inert]')
          .evaluateAll((all) => all.map((one) => ({ paper: [0, document.documentElement.clientWidth], words: [...one.querySelectorAll('text')].map((text) => text.getBoundingClientRect()).map(({ left, right }) => [left, right]), overflow: getComputedStyle(one.querySelector('svg')!).overflow, ink: getComputedStyle(one.querySelector('text')!).fill })))
        expect(inks.length).toBeGreaterThan(0)
        for (const { paper, words, overflow, ink } of inks) {
          expect(words.length).toBeGreaterThan(3)
          expect([overflow, ink]).toEqual(['visible', 'rgb(0, 0, 0)'])
          for (const [left, right] of words) {
            expect(left).toBeGreaterThanOrEqual(paper[0])
            expect(right).toBeLessThanOrEqual(paper[1])
          }
        }
      }
      await page.emulateMedia({ media: 'screen' })
    }
  })

  test('has nothing on it move as it comes to life, nor on going back to it', async ({ browser }) => {
    test.setTimeout(120_000)
    const email = uniqueEmail('still')
    add(email, nameOf(email), 'Officer')
    for (const month of [1, 2, 3]) if (`${YEAR}-0${month}-02` <= TODAY) await log(email, 'Swept', { day: `${YEAR}-0${month}-02` })
    await log(email, 'Swept the path')
    await query(`insert into members_reminders (tenant, sub, about, year, words, line, sent_by) values ('localhost', $1, 'dues', $2, 'gentle', 'See you Sunday', $1)`, [email, YEAR])
    const context = await browser.newContext({ baseURL: GARDEN })
    const page = await context.newPage()
    await signIn(page, email)
    const tops = (of: Page) =>
      main(of)
        .locator('h1, h2, h3, p, dt, li, [role=meter], figure')
        .evaluateAll((all) =>
          all
            // What is folded away is nowhere yet, and a picture has its words once it is drawn.
            .filter((one) => one.checkVisibility() && (one.closest('[aria-busy]') || !one.closest('[inert]')))
            .map((one) => `${one.tagName} ${one.tagName === 'FIGURE' ? '' : one.textContent?.slice(0, 30)} at ${Math.round(one.getBoundingClientRect().top + scrollY)}, ${Math.round(one.getBoundingClientRect().height)} high`)
        )
    for (const width of [390, 1280]) {
      // As it is before any of it runs, and after: by themselves, for the browser to say what it saw move.
      await page.setViewportSize({ width, height: 900 })
      let letGo = () => {}
      const held = new Promise<void>((resolve) => (letGo = resolve))
      await page.route(/\/_next\/static\/.*\.js/, async (route) => {
        await held
        await route.continue()
      })
      await page.goto('/', { waitUntil: 'commit' })
      await expect(part(page, 'Your hours')).toBeVisible()
      await page.evaluate(() => document.fonts.ready)
      await page.evaluate(() => {
        const seen: number[] = ((window as unknown as { moved: number[] }).moved = [])
        new PerformanceObserver((list) => list.getEntries().forEach((entry) => seen.push((entry as unknown as { value: number }).value))).observe({ type: 'layout-shift' })
      })
      const before = await tops(page)
      letGo()
      await page.waitForLoadState('load')
      if (MONTH > 2) await expect(main(page).locator('figure').first().locator('svg').first()).toBeVisible()
      await page.waitForTimeout(500)
      expect(await tops(page), `at ${width}`).toEqual(before)
      expect(await page.evaluate(() => (window as unknown as { moved: number[] }).moved)).toEqual([])
      await page.unrouteAll({ behavior: 'wait' })

      // Away, and back to where they were on it.
      const away = part(page, 'Your latest hours').getByRole('link', { name: 'See All Your Hours' })
      await away.scrollIntoViewIfNeeded()
      // It goes there smoothly.
      await page.waitForTimeout(1000)
      const at = await page.evaluate(() => scrollY)
      expect(at).toBeGreaterThan(200)
      await away.click()
      await expect(page.getByRole('heading', { level: 1, name: 'Volunteer hours' })).toBeVisible()
      await arrived(page)
      await page.goBack()
      await expect(part(page, 'Your hours')).toBeVisible()
      await arrived(page)
      await page.waitForTimeout(1000)
      expect(await tops(page), `back at ${width}`).toEqual(before)
      expect(await page.evaluate(() => scrollY)).toBeCloseTo(at, -1)
    }
  })
})

test.describe('around the page', () => {
  test.use({ baseURL: GARDEN })

  test('there is a way to log hours in the bar over every page, for whoever may, with its name to hear and to see', async ({ page }) => {
    const email = uniqueEmail('pencil')
    add(email, nameOf(email))
    await signIn(page, email)
    for (const place of ['/', '/hours', '/list', '/profile', '/events', '/policy']) {
      await page.goto(place)
      await expect(toLog(page)).toHaveAttribute('href', '/hours#log-hours')
    }
    await toLog(page).hover()
    await expect(page.getByText('Log Hours', { exact: true }).filter({ visible: true }).last()).toBeVisible()
  })

  test('it goes to the form each time it is pressed, on that page too, and takes the keyboard there', async ({ page }) => {
    const email = uniqueEmail('presses')
    add(email, nameOf(email))
    // Enough for the form to be out of sight from the top.
    for (let day = 0; day < 6; day += 1) await query(`insert into members_hours_asked (tenant, entry, sub) values ('localhost', $1, $2)`, [await askedBy(email, day), email])
    await signIn(page, email)
    const form = page.getByRole('heading', { name: 'Log volunteer hours' })
    const goesTo = async (way: Locator, press: 'Enter' | undefined) => {
      if (press) {
        await way.focus()
        await page.keyboard.press(press)
      } else await way.click()
      await expect(page).toHaveURL(/\/hours(#log-hours)?$/)
      await expect(form).toBeInViewport()
      // The next thing the keyboard comes to is the first there is to fill in.
      await expect(form.locator('#log-hours')).toBeFocused()
      await page.keyboard.press('Tab')
      expect(await page.evaluate(() => document.activeElement?.closest('form') !== null && document.activeElement !== document.body)).toBe(true)
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
      await expect(form).not.toBeInViewport()
    }
    for (const press of [undefined, 'Enter'] as const) {
      await page.goto('/')
      // From another page, and then twice from the one it is on.
      for (let time = 0; time < 3; time += 1) await goesTo(toLog(page), press)
      await page.goto('/hours')
      for (let time = 0; time < 2; time += 1) await goesTo(toLog(page), press)
      for (let time = 0; time < 2; time += 1) await goesTo(main(page).getByRole('link', { name: 'Log Hours', exact: true }), press)
    }
    // And Back is back to it, from wherever they went.
    await toLog(page).click()
    await expect(form).toBeInViewport()
    await page.getByRole('navigation', { name: 'Members' }).getByRole('link', { name: 'Home', exact: true }).click()
    await atHome(page)
    await arrived(page)
    await page.goBack()
    await expect(page).toHaveURL('/hours')
    await expect(form).toBeVisible()
    await arrived(page)
  })

  test('asking somebody to join is in the account menu, and nowhere twice', async ({ page }) => {
    const email = uniqueEmail('refers')
    add(email, nameOf(email))
    await signIn(page, email)
    await expect(page.getByRole('link', { name: 'Refer someone' })).toHaveCount(0)
    await goRefer(page)
    await expect(page).toHaveURL('/referrals')
    await expect(page.getByRole('heading', { level: 1, name: 'Refer someone' })).toBeVisible()
    await expect(page.getByRole('dialog', { name: 'Account' })).toHaveCount(0)
  })

  test('the code to hold up is beside their own name, and only where they have one', async ({ page, browser }) => {
    const [email, plain] = [uniqueEmail('code'), uniqueEmail('nocode')]
    for (const one of [email, plain]) add(one, nameOf(one))
    await share(page, email, { nickname: `Rowan ${letters()}`, username: true })
    await signIn(page, email)
    const code = (of: Page) => main(of).getByRole('link', { name: 'Show Your Code' })
    await page.goto('/profile')
    const [title, icon] = await Promise.all([page.getByRole('heading', { level: 1 }).boundingBox(), code(page).boundingBox()])
    expect(await isLargeEnough(code(page))).toBe(true)
    expect(icon!.y).toBeLessThan(title!.y + title!.height)
    await main(page).getByRole('link', { name: 'See What Others See' }).click()
    await expect(page).toHaveURL(/\/rowan-/)
    await arrived(page)
    await expect(code(page)).toHaveCount(1)
    await code(page).click()
    await expect(page).toHaveURL('/tag')
    await arrived(page)

    // Somebody else has none on theirs, nor has whoever has no address.
    const [{ username }] = await query('select username from members_members where sub = $1', [email])
    const other = await somebody(browser, plain)
    await other.goto(`/${username}`)
    await expect(other.getByRole('heading', { level: 1 })).toContainText('Rowan')
    await expect(code(other)).toHaveCount(0)
    await other.goto('/profile')
    await expect(other.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(code(other)).toHaveCount(0)
  })
})

test.describe('where there is no other service, and nobody else’s documents', () => {
  // One of them has something fail there for a moment.
  test.describe.configure({ mode: 'serial' })

  test('the first page names none, asks for nothing, and has everybody’s hours only of enough of them', async ({ page }) => {
    // What an attempt before this one logged would be counted as well.
    await queryPlain('delete from members_hours')
    const email = uniqueEmail('only')
    await signIn(page, email)
    await join(page)
    for (const says of ['Procedures', 'Dues', 'Good standing', "organization's rules"]) await expect(main(page)).not.toContainText(says)
    await expect(main(page).getByRole('meter')).toHaveCount(0)
    await expect(events(page)).toContainText('When you or the others volunteer, it shows here.')

    // Five of them log this month: nothing says so before it is over. Of one that is over nothing does while they are four.
    const others = Array.from({ length: ENOUGH }, (_, at) => uniqueEmail(`other${at}`))
    for (const other of others) await queryPlain(`insert into members_members (tenant, sub, email, name, status) values ('localhost', $1, $1, $2, 'active')`, [other, nameOf(other)])
    for (const other of others) await log(other, 'Dug', { minutes: 85, at: queryPlain })
    const months = monthsBefore(monthOf(TODAY), 12)
    const named = (month: string) => new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' }).format(new Date(`${month}-01`))
    for (const other of others) for (const month of months.slice(-3, -1)) await log(other, 'Dug', { day: `${month}-10`, minutes: 85, at: queryPlain })
    for (const other of others.slice(0, ENOUGH - 1)) await log(other, 'Dug', { day: `${months.at(-1)}-10`, minutes: 85, at: queryPlain })
    await page.reload()
    const everybodys = part(page, "Everybody's volunteer hours")
    // Two months are no line: their own are first, and under them when there will be one.
    await expect(parts(page).filter({ visible: true })).toHaveText(["What's new", 'Your hours', 'Members'])
    await expect(part(page, 'Your hours').locator('+ p')).toHaveText("Once 5 members or more log volunteer hours for a few months, a chart of everybody's shows here.")
    await expect(main(page).locator('figure')).toHaveCount(0)
    expect(await page.content()).not.toMatch(/7 hours, 5 minutes|7h 5m|5 hours, 40 minutes|5h 40m|minutes\\?":(?:425|340)\b/)

    // With a fifth there are three, each about what it comes to, and nobody named.
    await log(others[ENOUGH - 1], 'Dug', { day: `${months.at(-1)}-10`, minutes: 85, at: queryPlain })
    await page.reload()
    await expect(everybodys).toContainText('The last twelve months that are over, each rounded to 5 hours. A gap is a month with very few hours, or with hours from fewer than 5 members.')
    await expect(everybodys.locator('figure svg').first()).toBeVisible()
    await expect(parts(page).filter({ visible: true })).toHaveText(["What's new", "Everybody's volunteer hours", 'Your hours', 'Members'])
    await expect(main(page)).not.toContainText('for a few months')
    await everybodys.getByRole('button', { name: 'Show as a Table' }).click()
    // Twelve of them, by name, and no number for one that is left out: not nothing, which would be a number.
    await expect(everybodys.getByRole('row')).toHaveCount(13)
    for (const month of months.slice(-3)) await expect(everybodys.getByRole('row', { name: new RegExp(`^${named(month)} 5h$`) })).toBeVisible()
    await expect(everybodys.getByRole('row', { name: new RegExp(`^${named(months[0])}`) })).not.toContainText(/\d/)
    expect(await page.content()).not.toMatch(/7 hours, 5 minutes|7h 5m|minutes\\?":425\b/)
    for (const other of others) expect(await page.content()).not.toContain(nameOf(other))

    // How many members there are, for whoever may see who they are: as many as the list has.
    const many = part(page, 'Members')
    const [{ all, came }] = await queryPlain(`select count(*)::int as all, (count(*) filter (where joined_at >= $1))::int as came from members_members where tenant = 'localhost' and status in ('active', 'probationary')`, [`${YEAR}-01-01`])
    await expect(many).toContainText(new RegExp(`Members now\\s*${all}`))
    await expect(many).toContainText(new RegExp(`Joined this year\\s*${came}`))
    await many.getByRole('link', { name: 'See the Member List' }).click()
    await expect(page).toHaveURL('/list')
  })

  test('every page is there where what waits for them, or what was done, can’t be looked up, and says so in its place', async ({ page }) => {
    const email = uniqueEmail('fails')
    await signIn(page, email)
    await join(page)
    await log(email, 'Swept the path', { at: queryPlain })
    const cannot = "Something is missing here. Load the page again soon."
    const others = async () => {
      for (const place of ['/status', '/policy', '/profile', '/hours', '/events', '/events/reminders', '/events/activity']) expect((await page.goto(place))!.status(), place).toBe(200)
    }
    await queryPlain('alter table members_reminders rename to members_reminders_away')
    try {
      expect((await page.goto('/'))!.status()).toBe(200)
      await expect(events(page).getByRole('listitem')).toHaveText([cannot, /You logged .*Swept the path/])
      await expect(part(page, 'Your hours')).toContainText('1 hour, 30 minutes this year')
      await pick(page, 'Reminders')
      await expect(events(page).getByRole('listitem')).toHaveText([cannot])
      await pick(page, 'Activity')
      await expect(events(page).getByRole('listitem')).toHaveText([/Swept the path/])
      await others()
      await page.goto('/events')
      await expect(part(page, 'Reminders')).toContainText(cannot)
      await expect(part(page, 'Activity')).toContainText('Swept the path')
      await page.goto('/events/reminders')
      await expect(main(page)).toContainText(cannot)
      // All of it, on a phone too: nothing more is to be opened for the rest.
      const cut: string[] = []
      for (const locale of LANGUAGE_TAGS) {
        await page.goto(`/${locale}`)
        for (const width of [390, 320]) {
          await page.setViewportSize({ width, height: 667 })
          const some = await events(page).getByRole('listitem').first().evaluate((row) => [row, ...row.querySelectorAll('*')].filter((one) => one.scrollHeight > one.clientHeight + 1 && getComputedStyle(one).overflowY !== 'visible').map((one) => one.textContent))
          cut.push(...some.map((words) => `${width} px: ${words}`))
        }
      }
      expect(cut).toEqual([])
    } finally {
      await queryPlain('alter table members_reminders_away rename to members_reminders')
    }
    // A day that is none.
    await queryPlain(`insert into members_delivered_policies (tenant, base, version, adopted_at, revision) values ('localhost', 'of-no-day', 2, 'infinity', 'r2')`)
    try {
      expect((await page.goto('/'))!.status()).toBe(200)
      await expect(events(page).getByRole('listitem')).toHaveText([cannot])
      await expect(part(page, 'Your latest hours')).toContainText('Swept the path')
      await pick(page, 'Reminders')
      await expect(events(page)).toContainText('Nothing waits for you.')
      await others()
      await expect(main(page)).toContainText(cannot)
    } finally {
      await queryPlain(`delete from members_delivered_policies where base = 'of-no-day'`)
    }
    await page.goto('/')
    await expect(main(page)).not.toContainText(cannot)
  })
})

test.describe('among the apps of a phone or a computer', () => {
  test('is what a browser takes for one: a name, icons, where it opens, and no question in any address', async ({ page, request }) => {
    await signIn(page, uniqueEmail('install'))
    const devtools = await page.context().newCDPSession(page)
    // As Chromium reads it, and its own list of what keeps it from being installed.
    const { url, errors, data } = await devtools.send('Page.getAppManifest')
    expect(errors).toEqual([])
    expect(new URL(url).pathname).toBe('/manifest/en')
    const { installabilityErrors } = await devtools.send('Page.getInstallabilityErrors')
    expect(installabilityErrors.filter(({ errorId }) => errorId !== 'in-incognito')).toEqual([])
    const manifest = JSON.parse(data!)
    expect(manifest).toMatchObject({ name: 'Test Garden', lang: 'en', dir: 'ltr', id: '/', start_url: '/', scope: '/', display: 'standalone' })
    expect(data).not.toContain('?')
    expect(manifest.shortcuts.map(({ name, url }: { name: string; url: string }) => [name, url])).toEqual([['Log Hours', '/hours#log-hours'], ['Show Your Code', '/tag'], ['Member list', '/list']])

    // Each of its icons is a picture, of the size it says; and so is Apple's, which a page names.
    const apple = await page.locator('link[rel=apple-touch-icon]').getAttribute('href')
    for (const [src, size] of [...manifest.icons.map(({ src, sizes }: { src: string; sizes: string }) => [src, Number(sizes.split('x')[0])]), [apple, 180]]) {
      const answer = await request.get(src)
      expect([answer.status(), answer.headers()['content-type']], src).toEqual([200, 'image/png'])
      const png = await answer.body()
      expect([png.readUInt32BE(16), png.readUInt32BE(20)], src).toEqual([size, size])
    }
    expect((await request.get('/manifest/icons/13')).status()).toBe(404)
    expect((await request.get('/manifest/xx')).status()).toBe(404)

    // Its colors are those of the ground the page is on, whichever theme that is in.
    const colors = async () => page.evaluate(() => [getComputedStyle(document.body).backgroundColor, [...document.querySelectorAll<HTMLMetaElement>('meta[name=theme-color]')].find(({ media }) => !media || matchMedia(media).matches)?.content])
    const asWritten = (color: string) => `#${color.match(/\d+/g)!.map((part) => Number(part).toString(16).padStart(2, '0')).join('')}`
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme })
      const [ground, bar] = await colors()
      expect(bar).toBe(asWritten(ground!))
    }
    await page.emulateMedia({ colorScheme: 'light' })
    expect(manifest.theme_color).toBe((await colors())[1])
    // And of the theme somebody picked, against what the device is in.
    await page.getByRole('button', { name: 'Account', exact: true }).click()
    await page.getByRole('dialog', { name: 'Account' }).getByRole('button', { name: 'Dark' }).click()
    await expect.poll(async () => { const [ground, bar] = await colors(); return bar === asWritten(ground!) && bar !== manifest.theme_color }).toBe(true)
    await page.reload()
    await expect.poll(async () => { const [ground, bar] = await colors(); return bar === asWritten(ground!) && bar !== manifest.theme_color }).toBe(true)
  })

  test('is in each page’s language, by the same address and the same icons', async ({ page, request }) => {
    await page.goto('/ar')
    const at = await page.locator('link[rel=manifest]').getAttribute('href')
    expect(at).toBe('/manifest/ar')
    const manifest = await (await request.get(at!)).json()
    expect(manifest).toMatchObject({ lang: 'ar', dir: 'rtl', id: '/', start_url: '/' })
    expect(manifest.shortcuts[0].url).toBe('/hours#log-hours')
    // Nothing of anybody's is kept on the device: no worker is ever there.
    expect(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)).toBe(0)
  })

  test('is put there by a button only where the browser offers to, and nothing moves for it', async ({ page }) => {
    await signIn(page, uniqueEmail('offers'))
    await join(page)
    await page.getByRole('button', { name: 'Put this on your phone' }).click()
    await expect(main(page)).toContainText('In Safari, tap Share')
    const button = main(page).getByRole('button', { name: 'Install', exact: true })
    await expect(button).toHaveCount(0)
    const tops = () => main(page).locator('h1, h2, h3, p, a').evaluateAll((all) => all.map((one) => Math.round(one.getBoundingClientRect().top + scrollY)))
    const before = await tops()
    // As a browser that makes up its mind would.
    await page.evaluate(() => {
      const offer = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt: async () => ({ outcome: 'accepted' }), userChoice: Promise.resolve({ outcome: 'accepted' }) })
      window.dispatchEvent(offer)
      ;(window as unknown as { kept: boolean }).kept = offer.defaultPrevented
    })
    await expect(button).toBeVisible()
    expect(await tops()).toEqual(before)
    await button.click()
    await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')))
    await expect(button).toHaveCount(0)
    await expect(main(page).getByRole('status').filter({ hasText: /\S/ })).toBeVisible()
  })

  test('says nothing of putting it there in the app itself, where every page has its way on', async ({ page }) => {
    test.setTimeout(120_000)
    await signIn(page, uniqueEmail('standalone'))
    await join(page)
    // Which way a page is shown is the browser's to say, and it can't be told to: what the page does by it is in its styles.
    const hides = await page.evaluate(() =>
      [...document.styleSheets].some((sheet) => {
        const within = (rules: CSSRuleList): boolean => [...rules].some((rule) => (rule instanceof CSSMediaRule && /display-mode:\s*standalone/.test(rule.conditionText) && /display:\s*none/.test(rule.cssText)) || ('cssRules' in rule && within((rule as CSSGroupingRule).cssRules)))
        return within(sheet.cssRules)
      })
    )
    expect(hides).toBe(true)
    for (const width of [390, 1280])
      for (const place of ['/', '/status', '/profile', '/tag', '/hours', '/list', '/friends', '/referrals', '/policy', '/nobody-at-all']) {
        await page.setViewportSize({ width, height: 900 })
        await page.goto(place)
        if (width < 1024) await expect(page.getByRole('button', { name: 'Menu' })).toBeVisible()
        else await expect(page.getByRole('navigation', { name: 'Members' }).getByRole('link', { name: 'Home', exact: true })).toBeVisible()
      }
  })
})

test.describe('the id service hears that somebody joins', () => {
  const heard = async (page: Page, subject: string) => ((await (await page.request.get(`${MOCK_ID}/test/joining`)).json()) as { client: string; subject: string }[]).filter((one) => one.subject === subject).map(({ client }) => client)

  test('as they become a member by a press of a button, and they have their username for it', async ({ page }) => {
    const email = uniqueEmail('joins')
    const nickname = `Robin ${'abcdefghij'[Math.floor(Math.random() * 10)]}${uniqueEmail('').replace(/[^a-z]/g, '').slice(0, 6)}`
    await share(page, email, { nickname, username: 'once joining' })
    await signIn(page, email)
    await page.reload()
    expect(await heard(page, email)).toEqual([])
    await join(page)
    await expect.poll(() => heard(page, email)).toEqual(['members'])
    // Without signing in again.
    await expect(async () => {
      await page.goto('/profile')
      await expect(main(page).getByRole('link', { name: 'Show Your Code' })).toBeVisible({ timeout: 1000 })
    }).toPass()
    await expect(async () => {
      await page.goto('/tag')
      await expect(main(page)).toContainText(nickname.toLowerCase().replace(' ', '-'), { timeout: 1000 })
    }).toPass()
    await page.goto('/profile')
    expect(await heard(page, email)).toEqual(['members'])
  })

  test('as they ask to, and not from their reading what it takes', async ({ browser }) => {
    const [reads, asks] = [uniqueEmail('reads'), uniqueEmail('asks')]
    const other = await somebody(browser, reads)
    await other.goto('/join')
    const page = await somebody(browser, asks)
    await page.getByRole('link', { name: 'Fill In the Application' }).click()
    await page.getByLabel('Why do you want to be a member?').fill('To grow food.')
    await page.getByRole('button', { name: 'Hand In Your Application' }).click()
    await expect(page.getByText(/questions? still needs? an answer/)).toBeVisible()
    await page.goto('/')
    expect(await heard(page, asks)).toEqual([])
    // What the application would do, without going through all of it: they asked, and look at their page.
    await query(`insert into members_applications (tenant, sub, email, name) values ('localhost', $1, $1, $2)`, [asks, nameOf(asks)])
    await page.goto('/')
    await expect.poll(() => heard(page, asks)).toEqual(['garden'])
    await other.goto('/')
    expect(await heard(page, reads)).toEqual([])
  })

  test('as somebody who was a member from before is next here', async ({ browser }) => {
    const email = uniqueEmail('before')
    add(email, nameOf(email))
    const page = await somebody(browser, email)
    await expect.poll(() => heard(page, email)).toEqual(['garden'])
  })

  test('or doesn’t, being away, and nobody waits for it or hears of it', async ({ page }) => {
    const email = uniqueEmail('unheard')
    await signIn(page, email)
    await join(page)
    await page.goto('/tag')
    // Nothing for them to do, then: it is not theirs to sign in again for.
    await expect(main(page)).toContainText('It comes by itself.')
    await expect(main(page)).not.toContainText('Once there is one, it shows here')
    expect(await heard(page, email)).toEqual([])
  })
})
