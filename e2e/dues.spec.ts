import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { expect, type Browser, type BrowserContextOptions, type Page } from '@playwright/test'
import pg from 'pg'
import { yearNow } from '../lib/hours-written.ts'
import { AS_OF } from '../test/helpers/clock.ts'
import { arrived, atHome, signIn, test, uniqueEmail } from './people'

/** Going by documents that have dues, kept by a treasurer, and that ask things of good standing: see e2e/documents. */
const GARDEN = 'http://localhost:3122'
const ROOT = path.resolve(import.meta.dirname, '..')
const DATABASE = '30422'
const YEAR = yearNow()
const MONTH = new Date().getUTCMonth() + 1

/** Somebody the garden has already. */
const add = (email: string, ...roles: string[]) =>
  execFileSync(process.execPath, [path.join(ROOT, 'lib', 'cli.ts'), 'members', 'add', '--sub', email, '--email', email, '--name', nameOf(email), ...roles.flatMap((role) => ['--role', role])], {
    cwd: ROOT,
    env: { ...process.env, FG_TENANT: 'localhost', FG_MEMBERS_DATA_DIR: 'e2e/.garden', FG_MEMBERS_EMBEDDED_DATABASE_PORT: DATABASE },
    stdio: 'ignore',
  })
const query = async (text: string, values: unknown[] = []) => {
  const client = new pg.Client({ connectionString: `postgres://postgres:postgres@127.0.0.1:${DATABASE}/postgres?sslmode=disable` })
  await client.connect()
  const { rows } = await client.query(text, values)
  await client.end()
  return rows
}
const nameOf = (email: string) => `Member ${email.split('@')[0]}`
const idOf = async (email: string): Promise<string> => (await query('select id from members_members where sub = $1', [email]))[0].id
/** Long a member: every month of the year has its part, and what the documents give a newcomer to pay in is over. */
const longAgo = (email: string) => query(`update members_members set joined_at = '2020-01-01' where sub = $1`, [email])
const onHold = (email: string) => query(`update members_members set status = 'lapsed' where sub = $1`, [email])
/** What a page of it is opened with to be as it was on the last day of the year before: whatever is sent from there comes in the next. */
const LAST_YEAR = { [AS_OF]: String(Date.UTC(YEAR - 1, 11, 31, 23, 50) - Date.now()) }
const recorded = (email: string, state: string, by: string, how: string | null = null) =>
  query(`insert into members_dues (tenant, sub, year, nth, state, amount, thousandths, currency, day, how, recorded_by) values ('localhost', $1, $2, 1, $3, '$20', 20000, 'USD', current_date, $4, $5)`, [email, YEAR, state, how, by])
const somebody = async (browser: Browser, email: string, options: BrowserContextOptions = {}) => {
  const page = await (await browser.newContext({ baseURL: GARDEN, ...options })).newPage()
  await signIn(page, email)
  return page
}
const sections = (page: Page) => page.locator('main')
/** Not a word of what the garden owes the land trust that it has its land from: see e2e/land-trust. */
const LICENSE = /licen[sc]e|land trust|\$100/i
/** A question that is picked from is there twice, one of them for a browser without JavaScript: whichever is seen. */
const shown = (page: Page, says: string) => page.getByText(says).filter({ visible: true }).first()

test.use({ baseURL: GARDEN })

test.describe('dues', () => {
  test('are shown to their member and to whoever keeps the record, and to nobody else', async ({ browser }) => {
    test.setTimeout(180_000)
    const [ana, member, held, officer, keeper, heldKeeper, both] = ['dues', 'other', 'held', 'officer', 'keeper', 'heldkeeper', 'both'].map(uniqueEmail)
    for (const one of [ana, member, held]) add(one)
    add(officer, 'Officer')
    for (const one of [keeper, heldKeeper]) add(one, 'Treasurer')
    add(both, 'Officer', 'Treasurer')
    for (const one of [held, heldKeeper]) await onHold(one)
    await recorded(ana, 'part', keeper, 'receipt 7731')
    await query(`insert into members_dues_asked (tenant, sub, year, words) values ('localhost', $1, $2, 'I am between jobs')`, [ana, YEAR])
    const id = await idOf(ana)
    const places = ['/dues/everyone', '/dues/totals', `/dues/member/${id}`, '/reminders/dues']
    const secrets = /receipt 7731|between jobs/

    // Nobody signed in, and somebody who is no member.
    const guest = await (await browser.newContext({ baseURL: GARDEN })).newPage()
    for (const place of ['/dues', ...places]) {
      await guest.goto(place)
      await expect(guest).toHaveURL(new RegExp('localhost:3121'))
    }
    const stranger = await somebody(browser, uniqueEmail('stranger'))
    // Any other member, one on hold, an officer who lets people in, and a treasurer on hold.
    const others = [stranger, ...(await Promise.all([member, held, officer, heldKeeper].map((one) => somebody(browser, one))))]
    for (const page of others) {
      for (const place of [...places, `/list/${id}`, `/dues/member/${id}/${YEAR}`]) {
        await page.goto(place)
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
        expect(await page.content(), place).not.toMatch(secrets)
        if (place !== `/list/${id}`) expect(new URL(page.url()).pathname).not.toBe(place)
      }
      await page.goto('/')
      expect(await page.content()).not.toMatch(secrets)
    }
    // The officer has no way to them, and is told that good standing goes by something that isn't here.
    const asOfficer = others[3]
    await asOfficer.goto(`/list/${id}`)
    await expect(asOfficer.getByText("this year's dues are paid, the dues were waived")).toBeVisible()
    await expect(asOfficer.getByText('not paid yet')).toHaveCount(0)

    for (const one of [keeper, both]) {
      const page = await somebody(browser, one)
      await page.goto(`/dues/member/${id}`)
      await expect(page.getByText('receipt 7731')).toBeVisible()
      await expect(page.getByText('I am between jobs')).toBeVisible()
      await expect(page.getByText('Only the people who keep the record read this.')).toBeVisible()
      await page.goto('/dues/everyone')
      await expect(page.getByRole('row', { name: new RegExp(nameOf(ana)) })).toContainText('Partly paid')
      await page.goto('/dues/totals')
      const totals = (await page.locator('main').textContent())!
      for (const word of ['Member ', 'Another arrangement', 'Not asked for', 'Nothing recorded', 'Partly paid']) expect(totals).not.toContain(word)
      await page.context().close()
    }
    // Whoever keeps the dues and lets nobody in sees nothing of what anybody else is.
    const asKeeper = await somebody(browser, keeper)
    await asKeeper.goto('/dues/everyone')
    await expect(asKeeper.getByRole('row', { name: new RegExp(nameOf(held)) })).toHaveCount(0)
    await asKeeper.goto(`/status/member/${id}`)
    await expect(asKeeper).toHaveURL('/')
    await asKeeper.goto('/hours/everyone')
    await expect(asKeeper).toHaveURL('/')

    const own = await somebody(browser, ana)
    await own.goto('/dues')
    await expect(sections(own)).toContainText('Dues are $20 a year. They pay for tools, seeds and water.')
    await expect(own.getByText('receipt 7731')).toBeVisible()
    await expect(own.getByRole('link', { name: "See Everyone's Dues" })).toHaveCount(0)
  })

  for (const javaScriptEnabled of [true, false])
    test(`are recorded, put right, and settle what somebody asked, ${javaScriptEnabled ? 'with' : 'without'} JavaScript`, async ({ browser }) => {
      const [ana, keeper] = [uniqueEmail('asks'), uniqueEmail('records')]
      add(ana)
      add(keeper, 'Treasurer')
      const mine = await somebody(browser, ana, { javaScriptEnabled })
      await mine.goto('/dues')
      await expect(mine.getByText('What your organization works out then: more volunteer hours, or dues that another member gives')).toBeVisible()
      await mine.getByRole('button', { name: 'Ask for Another Arrangement' }).click()
      await expect(mine.getByText('Write a few words. “Later in the year” is enough.').first()).toBeVisible()
      await mine.getByLabel('What would help you?').fill('Could I pay in June?')
      await mine.getByRole('button', { name: 'Ask for Another Arrangement' }).click()
      await expect(mine.getByText('You asked for another arrangement on')).toBeVisible()

      const page = await somebody(browser, keeper, { javaScriptEnabled })
      await page.goto('/dues/everyone')
      // Over the table, too, for as long as it waits; and on paper neither that nor the name of anybody who has not paid.
      await expect(page.locator('section').filter({ hasText: 'Asks for another arrangement' }).getByRole('link', { name: nameOf(ana) })).toBeVisible()
      await page.emulateMedia({ media: 'print' })
      await expect(page.getByText('Asks for another arrangement')).toBeHidden()
      await expect(page.getByText('Nothing recorded yet').first()).toBeHidden()
      await expect(page.getByText(nameOf(ana)).filter({ visible: true })).toHaveCount(0)
      await page.emulateMedia({ media: null })
      await page.getByRole('link', { name: nameOf(ana) }).first().click()
      await expect(page.getByText('Could I pay in June?')).toBeVisible()
      await page.getByRole('button', { name: 'Record', exact: true }).click()
      await expect(shown(page, 'Choose how their dues stand.')).toBeVisible()
      // They are at what it is about, which says so as they come to it.
      if (javaScriptEnabled) await expect(page.getByRole('radio', { name: 'Paid', exact: true })).toBeFocused()
      const pick = (name: string) => page.getByRole('radio', { name }).filter({ visible: true }).first().click()
      await pick('Another arrangement')
      await page.getByLabel('How', { exact: true }).fill('In June')
      // What is wrong is said, and what was written is still there.
      await page.getByLabel('Day it was paid').fill(`${YEAR + 1}-06-01`)
      await page.getByRole('button', { name: 'Record', exact: true }).click()
      await expect(page.getByText("That day hasn't come yet").first()).toBeVisible()
      await expect(page.getByLabel('How', { exact: true })).toHaveValue('In June')
      await page.getByLabel('Day it was paid').fill('')
      await page.getByRole('button', { name: 'Record', exact: true }).click()
      await expect(page.getByText('Saved.')).toBeVisible()
      await expect(page.getByText('Could I pay in June?')).toHaveCount(0)
      expect(await query('select * from members_dues_asked where sub = $1', [ana])).toEqual([])

      await pick('Paid')
      await page.getByLabel('How much, in all').fill('20')
      await page.getByRole('button', { name: 'Record', exact: true }).click()
      await expect(page.getByRole('listitem').filter({ hasText: '$20' })).toBeVisible()
      await expect(page.getByText('What was recorded before', { exact: true })).toBeVisible()
      expect((await query('select state, currency from members_dues where sub = $1 order by nth', [ana])).map((one) => Object.values(one))).toEqual([['arranged', null], ['paid', 'USD']])
      await mine.goto('/dues')
      await expect(sections(mine)).toContainText(`Recorded by ${nameOf(keeper)}`)
      await expect(mine.getByRole('button', { name: 'Ask for Another Arrangement' })).toHaveCount(0)
      // On paper from now on, with how many there are and what they paid.
      await page.goto('/dues/everyone')
      await expect(page.getByText('Only members who have paid')).toBeHidden()
      await page.emulateMedia({ media: 'print' })
      await expect(page.getByRole('row', { name: new RegExp(nameOf(ana)) })).toBeVisible()
      await expect(page.getByText('Only members who have paid, or paid so far, are named here')).toContainText(/: \d+\. Paid by them, in all: \$\d+/)
    })

  test('two who record at once do not undo each other, and what was typed is found again', async ({ browser }) => {
    const [ana, keeper] = [uniqueEmail('twice'), uniqueEmail('tabs')]
    add(ana)
    add(keeper, 'Treasurer')
    const page = await somebody(browser, keeper)
    await page.goto(`/dues/member/${await idOf(ana)}`)
    await recorded(ana, 'waived', keeper)
    await page.getByRole('radio', { name: 'Paid', exact: true }).first().click()
    await page.getByLabel('How', { exact: true }).fill('cash')
    await page.getByRole('button', { name: 'Record', exact: true }).click()
    await expect(page.getByText('Somebody else recorded something after you opened this page.')).toBeVisible()
    await expect(page.getByLabel('How', { exact: true })).toHaveValue('cash')
    await page.locator('main').getByRole('link', { name: "Everyone's dues" }).click()
    await expect(page).toHaveURL('/dues/everyone')
    await page.goBack()
    await expect(page.getByLabel('How', { exact: true })).toHaveValue('cash')
  })

  for (const javaScriptEnabled of [true, false])
    test(`are paid by the way the member picks, part by part, ${javaScriptEnabled ? 'with' : 'without'} JavaScript`, async ({ browser }) => {
      const [ana, keeper] = [uniqueEmail('parts'), uniqueEmail('collects')]
      add(ana)
      add(keeper, 'Treasurer')
      await longAgo(ana)
      const [month, all] = [MONTH, Array.from({ length: 12 }, (_, at) => new Intl.DateTimeFormat('en', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2001, at, 15))))]
      const mine = await somebody(browser, ana, { javaScriptEnabled })
      await mine.goto('/dues')
      const way = (page: Page, name: RegExp) => page.getByRole('radio', { name }).filter({ visible: true }).first()
      await expect(way(mine, /^Once a year, in March/)).toBeChecked()
      await expect(way(mine, /^Each month(?! from)/)).toHaveAccessibleDescription('$1.66 a part, and $1.74 for the last')
      await expect(way(mine, /^Each month from April to October/)).toHaveAccessibleDescription('$3 a part')
      await way(mine, /^Each month(?! from)/).click()
      await mine.getByRole('button', { name: 'Choose This Way' }).click()
      await expect(mine.getByText('Saved.')).toBeVisible()
      await expect(mine.getByRole('listitem').filter({ hasText: 'December' })).toContainText('$1.74')
      if (month > 1) await expect(mine.getByText('If you have paid, it may only not be written down yet. If it is hard to pay')).toBeVisible()

      const page = await somebody(browser, keeper, { javaScriptEnabled })
      await page.goto(`/dues/member/${await idOf(ana)}`)
      const record = () => page.getByRole('button', { name: 'Record', exact: true }).click()
      const tick = (name: string) => page.getByRole('checkbox', { name: new RegExp(`^${name}`) }).filter({ visible: true }).first().click()
      await page.getByRole('radio', { name: 'Paid', exact: true }).filter({ visible: true }).first().click()
      await record()
      await expect(shown(page, 'Choose at least one month, or the whole year.')).toBeVisible()
      if (javaScriptEnabled) await expect(page.getByRole('checkbox', { name: 'January' })).toBeFocused()
      // Every month up to this one, at once, but the first.
      for (const name of all.slice(1, Math.max(month, 2))) await tick(name)
      await page.getByLabel('How much, in all').fill('$15')
      await record()
      await expect(page.getByText('Saved.')).toBeVisible()
      // The form is there for the next payment, with nothing of this one.
      for (const role of ['checkbox', 'radio'] as const) await expect(page.locator('form').filter({ has: page.getByRole('button', { name: 'Record', exact: true }) }).getByRole(role, { checked: true })).toHaveCount(0)
      await expect(page.getByLabel('How much, in all')).toHaveValue('')
      await page.goto('/dues/everyone')
      const row = page.getByRole('row', { name: new RegExp(nameOf(ana)) })
      await expect(row).toContainText('$15')
      if (month > 1) await expect(row).toContainText('Left: January')
      await page.goto(`/dues/member/${await idOf(ana)}`)
      await tick('January')
      await page.getByRole('radio', { name: 'Paid', exact: true }).filter({ visible: true }).first().click()
      await record()
      await expect(page.getByText('Saved.')).toBeVisible()
      // What is paid is out of the way of the next, and there to be put right; the list says no more than the table over it.
      const [paidParts, list] = [page.getByRole('button', { name: `Already paid: ${Math.max(month, 2)}` }), page.getByRole('button', { name: 'Everything recorded: 2' })]
      if (javaScriptEnabled) {
        await expect(page.getByRole('checkbox', { name: 'January' })).toHaveCount(0)
        await paidParts.click()
        await expect(page.getByRole('checkbox', { name: 'January' })).toBeVisible()
        await expect(page.getByText(`Recorded by ${nameOf(keeper)}`).first()).toBeHidden()
        await list.click()
      } else await expect(page.getByRole('checkbox', { name: 'January' }).filter({ visible: true })).toHaveCount(1)
      await expect(page.getByText(`Recorded by ${nameOf(keeper)}`).first()).toBeVisible()
      await page.goto('/dues/everyone')
      const isAll = month === 12
      await expect(row).toContainText(isAll ? 'Paid' : 'Paid so far')
      await expect(row).not.toContainText('Left:')
      // On paper as well, and nothing of how much.
      await page.emulateMedia({ media: 'print' })
      await expect(row.getByText(isAll ? 'Paid' : 'Paid so far', { exact: true }).filter({ visible: true })).toHaveCount(1)
      for (const more of ['$15', /of 12 parts/]) await expect(row.getByText(more).filter({ visible: true })).toHaveCount(0)

      // Theirs is whoever keeps the record's to change from now on.
      await mine.goto('/dues')
      await expect(sections(mine)).toContainText('To change this, ask whoever keeps the record of dues.')
      await expect(mine.getByRole('button', { name: 'Choose This Way' })).toHaveCount(0)
      await page.emulateMedia({ media: null })
      await page.goto(`/dues/member/${await idOf(ana)}`)
      await way(page, /^Each month from April/).click()
      await page.getByRole('button', { name: 'Choose This Way' }).click()
      await expect(page.getByText('Saved.')).toBeVisible()
      await mine.goto('/dues')
      await expect(sections(mine)).toContainText(`Chosen by ${nameOf(keeper)}`)
      await expect(sections(mine)).toContainText('$3 a part')
      expect((await query('select months from members_dues where sub = $1 order by nth', [ana])).length).toBe(2)
    })

  test('are changed by nobody else, and by the member only until something is recorded', async ({ browser }) => {
    const [ana, bo, keeper] = [uniqueEmail('mine'), uniqueEmail('nosy'), uniqueEmail('kept')]
    for (const one of [ana, bo]) add(one)
    add(keeper, 'Treasurer')
    const page = await somebody(browser, ana)
    await page.goto('/dues')
    await page.getByRole('radio', { name: /^Each month from April/ }).first().click()
    // Recorded while they were picking.
    await recorded(ana, 'part', keeper)
    await page.getByRole('button', { name: 'Choose This Way' }).click()
    await expect(page.getByText('Something was recorded for this year after you opened this page')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Choose This Way' })).toHaveCount(0)
    expect(await query('select * from members_dues_ways where sub = $1', [ana])).toEqual([])
    const other = await somebody(browser, bo)
    await other.goto(`/dues/member/${await idOf(ana)}`)
    await expect(other).toHaveURL('/dues')
    // Whoever keeps the record can pay too, and it says that they wrote it down themselves.
    const own = await somebody(browser, keeper)
    await own.goto(`/dues/member/${await idOf(keeper)}`)
    await expect(own.getByText('These are your own dues.')).toBeVisible()
    await own.getByRole('radio', { name: 'Paid', exact: true }).first().click()
    await own.getByRole('button', { name: 'Record', exact: true }).click()
    await expect(own.getByText(`${nameOf(keeper)}'s own entry`)).toBeVisible()
  })

  test('have an address for each year, and what comes late is recorded in its own', async ({ browser }) => {
    const [ana, keeper] = [uniqueEmail('late'), uniqueEmail('years')]
    add(ana)
    add(keeper, 'Treasurer')
    const page = await somebody(browser, keeper)
    await page.goto(`/dues/member/${await idOf(ana)}`)
    await page.getByRole('link', { name: String(YEAR - 1) }).click()
    await expect(page.getByText(`Dues in ${YEAR - 1}`)).toBeVisible()
    await page.getByRole('radio', { name: 'Paid', exact: true }).first().click()
    await page.getByLabel('How much, in all').fill('two bags of soil')
    await page.getByRole('button', { name: 'Record', exact: true }).click()
    await expect(page.getByText('Saved.')).toBeVisible()
    const mine = await somebody(browser, ana)
    await mine.goto('/dues')
    await expect(sections(mine)).toContainText('Nothing is recorded yet.')
    await mine.getByRole('link', { name: String(YEAR - 1) }).click()
    await expect(sections(mine)).toContainText('two bags of soil')
    // Of somebody nothing was kept for, last year is written down by the ways there are, as it was in December.
    const bo = uniqueEmail('parted')
    add(bo)
    await longAgo(bo)
    await page.goto(`/dues/member/${await idOf(bo)}/${YEAR - 1}`)
    await page.getByRole('radio', { name: /^Each month from April/ }).first().click()
    await page.getByRole('button', { name: 'Choose This Way' }).click()
    await expect(page.getByText('Saved.')).toBeVisible()
    await page.getByRole('checkbox', { name: 'October' }).first().click()
    await page.getByRole('radio', { name: 'Paid', exact: true }).first().click()
    await page.getByRole('button', { name: 'Record', exact: true }).click()
    await expect(page.getByRole('checkbox', { name: 'October' })).toHaveCount(0)
    expect(await query(`select year, months, way->>'id' as way, way->'yearly' as yearly from members_dues where sub = $1`, [bo])).toEqual([{ year: YEAR - 1, months: [10], way: 'season', yearly: null }])
    // A year there is nothing in, and what is no year at all.
    for (const nowhere of [YEAR - 5000, YEAR + 1, 'soon']) {
      await mine.goto(`/dues/${nowhere}`)
      await expect(mine).toHaveURL('/dues')
    }
  })

  test('come to what they did as somebody came to pay them, though the same way is chosen again', async ({ browser }) => {
    const [ana, keeper] = [uniqueEmail('agreed'), uniqueEmail('asksmore')]
    add(ana)
    add(keeper, 'Treasurer')
    await longAgo(ana)
    // Recorded at $15 a year, which the documents have at $20 by now.
    await recorded(ana, 'part', keeper)
    await query(`update members_dues set way = '{"id":"yearly","isWhole":true,"months":[3],"amount":null,"yearly":15000,"currency":"USD"}' where sub = $1`, [ana])
    const page = await somebody(browser, keeper)
    await page.goto(`/dues/member/${await idOf(ana)}`)
    await expect(page.getByRole('radio', { name: /^Once a year, in March/ }).first()).toHaveAccessibleDescription('$15')
    await page.getByRole('button', { name: 'Choose This Way' }).click()
    await expect(page.getByText('Saved.')).toBeVisible()
    expect(await query(`select way, kept->'yearly' as yearly from members_dues_ways where sub = $1`, [ana])).toEqual([{ way: 'yearly', yearly: 15_000 }])
  })

  test('are the garden’s own, and nothing of what it owes the land trust that it has its land from', async ({ browser }) => {
    const [ana, both] = [uniqueEmail('owes'), uniqueEmail('looksafter')]
    add(ana)
    add(both, 'Officer', 'Treasurer')
    for (const one of [ana, both]) await longAgo(one)
    const id = await idOf(ana)
    const mine = await somebody(browser, ana)
    await mine.goto('/dues')
    await expect(sections(mine)).toContainText('Dues are $20 a year.')
    await expect(sections(mine)).toContainText('Dues are paid every year in March')
    for (const place of ['/', '/dues', '/status']) {
      await mine.goto(place)
      await expect(mine.getByRole('heading', { level: 1 })).toBeVisible()
      expect(await mine.locator('main').textContent(), place).not.toMatch(LICENSE)
    }
    const page = await somebody(browser, both)
    for (const place of ['/dues/everyone', '/dues/totals', `/dues/member/${id}`, '/reminders/dues', `/list/${id}`, `/status/member/${id}`]) {
      await page.goto(place)
      await expect(page).toHaveURL(place)
      expect(await page.locator('main').textContent(), place).not.toMatch(LICENSE)
    }
  })

  test('are not late before anything is due, and say when that is', async ({ browser }) => {
    const [ana, keeper] = [uniqueEmail('early'), uniqueEmail('waits')]
    add(ana)
    add(keeper, 'Treasurer')
    await longAgo(ana)
    const mine = await somebody(browser, ana)
    await mine.goto('/dues')
    await expect(sections(mine)).toContainText('Dues are $20 a year.')
    await expect(mine.getByText('Nothing is due before the end of March.')).toHaveCount(MONTH <= 3 ? 1 : 0)
    // Good standing goes by them: they are kept here, and it says what there is of them.
    await mine.goto('/status')
    const standing = mine.locator('section').filter({ has: mine.getByRole('heading', { name: 'Good standing' }) }).getByRole('listitem')
    await expect(standing.filter({ hasText: "this year's dues are paid" })).toContainText(/Nothing recorded yet|Done/)
    await mine.goto('/dues')
    // Something was agreed on, which nobody is behind with.
    await recorded(ana, 'arranged', keeper)
    await mine.reload()
    await expect(mine.getByText(`Recorded by ${nameOf(keeper)}`)).toBeVisible()
    await expect(mine.getByText(/Not recorded as paid yet/)).toHaveCount(0)
    await mine.goto('/status')
    await expect(mine.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(mine.getByText('not paid yet')).toHaveCount(0)
    const page = await somebody(browser, keeper)
    await page.goto('/reminders/dues')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.getByRole('checkbox', { name: nameOf(ana) })).toHaveCount(0)
  })

  test('are more to read for whoever joined this year, and for whoever keeps the record', async ({ browser }) => {
    const [ana, bo, keeper] = [uniqueEmail('new'), uniqueEmail('old'), uniqueEmail('explains')]
    for (const one of [ana, bo]) add(one)
    add(keeper, 'Treasurer')
    await longAgo(bo)
    const says = 'If they joined between March and September: the whole dues'
    const [mine, others, page] = [await somebody(browser, ana), await somebody(browser, bo), await somebody(browser, keeper)]
    for (const one of [mine, others, page]) await one.goto('/dues')
    await expect(mine.getByText('You joined this year, so this is about you:')).toBeVisible()
    await expect(mine.getByText(says)).toBeVisible()
    await expect(mine.getByText('Dues are due 30 days after joining.')).toBeVisible()
    await expect(sections(others)).toContainText('Dues are $20 a year.')
    await expect(sections(others)).not.toContainText(/joined|joining/)
    for (const [of, there] of [[ana, 1], [bo, 0]] as const) {
      await page.goto(`/dues/member/${await idOf(of)}`)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(nameOf(of))
      await expect(page.getByText(says)).toHaveCount(there)
    }
  })

  for (const javaScriptEnabled of [true, false]) {
    test(`are kept for the year of the page they were written on, though another has begun, ${javaScriptEnabled ? 'with' : 'without'} JavaScript`, async ({ browser }) => {
      const [ana, keeper] = [uniqueEmail('midnight'), uniqueEmail('evening')]
      add(ana)
      add(keeper, 'Treasurer')
      await longAgo(ana)
      const [mine, page] = [await somebody(browser, ana, { javaScriptEnabled }), await somebody(browser, keeper, { javaScriptEnabled })]
      const openedLastYear = async (one: Page, place: string) => {
        await one.setExtraHTTPHeaders(LAST_YEAR)
        await one.goto(place)
        await expect(one.getByRole('heading', { level: 1 })).toBeVisible()
        await one.waitForLoadState('networkidle')
        await one.setExtraHTTPHeaders({})
      }
      const isTaken = async (one: Page, place: string) => {
        await expect(one.getByText(`Saved for ${YEAR - 1}.`)).toBeVisible()
        await expect(one).toHaveURL(place)
      }

      await openedLastYear(mine, '/dues')
      await mine.getByLabel('What would help you?').fill('Could I pay in June?')
      await mine.getByRole('button', { name: 'Ask for Another Arrangement' }).click()
      await isTaken(mine, '/dues')
      expect(await query('select year from members_dues_asked where sub = $1', [ana])).toEqual([{ year: YEAR - 1 }])

      await openedLastYear(mine, '/dues')
      await mine.getByRole('radio', { name: /^Each month(?! from)/ }).filter({ visible: true }).first().click()
      await mine.getByRole('button', { name: 'Choose This Way' }).click()
      await isTaken(mine, '/dues')
      expect(await query('select year, way from members_dues_ways where sub = $1', [ana])).toEqual([{ year: YEAR - 1, way: 'monthly' }])

      const theirs = `/dues/member/${await idOf(ana)}`
      await openedLastYear(page, theirs)
      await page.getByRole('checkbox', { name: 'The whole year' }).filter({ visible: true }).first().click()
      await page.getByRole('radio', { name: 'Paid', exact: true }).filter({ visible: true }).first().click()
      await page.getByLabel('How much, in all').fill('$20')
      await page.getByRole('button', { name: 'Record', exact: true }).click()
      await isTaken(page, theirs)
      expect(await query('select year, state from members_dues where sub = $1', [ana])).toEqual([{ year: YEAR - 1, state: 'paid' }])
    })

    test(`have an amount that can be read in two ways asked about, and not guessed, ${javaScriptEnabled ? 'with' : 'without'} JavaScript`, async ({ browser }) => {
      const [ana, keeper] = [uniqueEmail('half'), uniqueEmail('reads')]
      add(ana)
      add(keeper, 'Treasurer')
      const page = await somebody(browser, keeper, { javaScriptEnabled })
      await page.goto(`/dues/member/${await idOf(ana)}`)
      const pick = (name: string) => page.getByRole('radio', { name, exact: true }).filter({ visible: true }).first()
      const record = () => page.getByRole('button', { name: 'Record', exact: true }).click()
      await pick('Partly paid').click()
      await page.getByLabel('How much, in all').fill('0.500')
      await record()
      await expect(shown(page, 'How is this amount meant?')).toBeVisible()
      await expect(page.getByLabel('How much, in all')).toHaveValue('0.500')
      expect(await query('select * from members_dues where sub = $1', [ana])).toEqual([])
      if (javaScriptEnabled) await expect(pick('$0.50')).toBeFocused()
      await expect(pick('$500')).toBeVisible()
      await expect(pick('In words, as written: “0.500”')).toBeVisible()
      await pick('$0.50').click()
      await record()
      await expect(page.getByText('Saved.')).toBeVisible()
      expect(await query('select state, thousandths::int, currency from members_dues where sub = $1', [ana])).toEqual([{ state: 'part', thousandths: 500, currency: 'USD' }])
    })
  }

  test('that somebody asked about in a year that is over stay before whoever keeps the record until they are settled', async ({ browser }) => {
    const [ana, keeper] = [uniqueEmail('december'), uniqueEmail('settles')]
    add(ana)
    add(keeper, 'Treasurer')
    await longAgo(ana)
    await query(`insert into members_dues_asked (tenant, sub, year, words) values ('localhost', $1, $2, 'It was a hard year')`, [ana, YEAR - 1])
    const page = await somebody(browser, keeper)
    await page.goto('/dues/everyone')
    const asks = page.getByRole('listitem').filter({ hasText: nameOf(ana) })
    await expect(asks).toContainText(`(${YEAR - 1})`)
    await asks.getByRole('link').click()
    await expect(page.getByText('It was a hard year')).toBeVisible()
    await expect(page).toHaveURL(new RegExp(`/dues/member/.+/${YEAR - 1}$`))
    await page.getByRole('radio', { name: 'Not asked for', exact: true }).first().click()
    await page.getByRole('button', { name: 'Record', exact: true }).click()
    await expect(page.getByText('Saved.')).toBeVisible()
    await page.goto('/dues/everyone')
    await expect(page.getByRole('row', { name: new RegExp(nameOf(ana)) })).toBeVisible()
    await expect(asks).toHaveCount(0)
  })

  test('are nowhere where the documents say nothing of any', async ({ page, browser }) => {
    const context = await browser.newContext({ baseURL: 'http://localhost:3120' })
    const other = await context.newPage()
    await signIn(other, uniqueEmail('nodues'))
    await other.getByRole('button', { name: 'Join' }).click()
    await atHome(other)
    await expect(other.getByRole('link', { name: 'Dues' })).toHaveCount(0)
    await other.goto('/dues')
    await expect(other).toHaveURL('http://localhost:3120/')
    await page.close()
  })
})

test.describe('status and roles', () => {
  for (const javaScriptEnabled of [true, false])
    test(`are changed with a reason, which the member reads, ${javaScriptEnabled ? 'with' : 'without'} JavaScript`, async ({ browser }) => {
      const [ana, officer] = [uniqueEmail('changes'), uniqueEmail('changer')]
      add(ana, 'Gardener')
      add(officer, 'Officer')
      const page = await somebody(browser, officer, { javaScriptEnabled })
      await page.goto(`/list/${await idOf(ana)}`)
      await expect(page.getByText('Nothing has changed yet.')).toBeVisible()
      await page.getByRole('link', { name: 'Change Status or Roles' }).click()
      await page.getByRole('radio', { name: /^Lapsed/ }).first().click()
      await page.getByRole('checkbox', { name: 'Gardener' }).first().click()
      await page.getByLabel('Another role').fill('Keeper of bees')
      await page.getByRole('button', { name: 'Save the Change' }).click()
      await expect(page.getByText('Write why. They read it.').first()).toBeVisible()
      await expect(page.getByLabel('Another role')).toHaveValue('Keeper of bees')
      // What the documents name is there to pick, with what it lets somebody do.
      await expect(page.getByRole('checkbox', { name: 'Treasurer' }).filter({ visible: true })).toHaveAccessibleDescription('Keeps the record of dues')
      await page.getByLabel('Why?').fill('As we agreed in May')
      await page.getByRole('button', { name: 'Save the Change' }).click()
      await expect(page).toHaveURL(new RegExp(`/list/${await idOf(ana)}$`))
      await expect(page.getByText('As we agreed in May')).toBeVisible()
      expect((await query('select status, roles from members_members where sub = $1', [ana]))[0]).toEqual({ status: 'lapsed', roles: ['Keeper of bees'] })

      const mine = await somebody(browser, ana, { javaScriptEnabled })
      await mine.goto('/')
      await mine.getByRole('link', { name: 'See Your Status' }).click()
      await expect(sections(mine)).toContainText('No longer: Gardener')
      await expect(sections(mine)).toContainText('New role: Keeper of bees')
      await expect(sections(mine)).toContainText(`${nameOf(officer)}, `)
    })

  for (const javaScriptEnabled of [true, false])
    test(`are given knowing what they bring, and only as they can be read, ${javaScriptEnabled ? 'with' : 'without'} JavaScript`, async ({ browser }) => {
      const [ana, officer] = [uniqueEmail('given'), uniqueEmail('gives')]
      add(ana)
      add(officer, 'Officer')
      const page = await somebody(browser, officer, { javaScriptEnabled })
      const id = await idOf(ana)
      const roles = async () => (await query('select roles from members_members where sub = $1', [ana]))[0].roles
      // The page anew each time: what is said of the one before is over with it.
      const write = async (another: string, why = 'As voted') => {
        await page.goto(`/status/member/${id}`)
        await page.getByLabel('Why?').fill(why)
        await page.getByLabel('Another role').fill(another)
        await page.getByRole('button', { name: 'Save the Change' }).click()
      }
      // A letter of another alphabet, that looks like one of this: “Treasurer” with a Cyrillic “е”.
      for (const unclear of ['Tr\u0435asurer', 'Bee\u200bkeeper']) {
        await write(unclear)
        await expect(page.getByText("A letter here can't be seen").first()).toBeVisible()
        await expect(page.getByLabel('Another role')).toHaveValue(unclear)
      }
      // One that lets whoever has it do something is said so, before it is given.
      const said = page.getByRole('alert').filter({ hasText: 'What you wrote lets them do more here' })
      await write('Officer')
      await expect(said).toContainText('Officer: Lets new members in')
      expect(await roles()).toEqual([])
      await expect(page.getByLabel('Why?')).toHaveValue('As voted')
      await page.getByRole('button', { name: 'Save the Change' }).click()
      await expect(page).toHaveURL(`/list/${id}`)
      expect(await roles()).toEqual(['Officer'])

      // One that was picked lets them do more by now than was said beside it as the page was drawn.
      await query(`update members_members set roles = '[]' where sub = $1`, [ana])
      const pick = async (noted?: string) => {
        await page.goto(`/status/member/${id}`)
        if (noted !== undefined) await page.locator('input[name=noted]').evaluate((box, value) => ((box as HTMLInputElement).value = value), noted)
        await page.getByLabel('Why?').fill('As voted')
        await page.getByRole('checkbox', { name: 'Treasurer' }).filter({ visible: true }).first().click()
        await page.getByRole('button', { name: 'Save the Change' }).click()
      }
      await pick('[["treasurer"]]')
      await expect(said).toContainText('Treasurer: Keeps the record of dues')
      expect(await roles()).toEqual([])
      await page.getByRole('button', { name: 'Save the Change' }).click()
      await expect(page).toHaveURL(`/list/${id}`)
      expect(await roles()).toEqual(['Treasurer'])
      // And as it was said, it is given without being asked about.
      await query(`update members_members set roles = '[]' where sub = $1`, [ana])
      await pick()
      await expect(page).toHaveURL(`/list/${id}`)
      expect(await roles()).toEqual(['Treasurer'])

      // As many as there can be, and one more.
      const twelve = Array.from({ length: 12 }, (_, at) => `Gardener ${at + 1}`)
      await query('update members_members set roles = $2 where sub = $1', [ana, JSON.stringify(twelve)])
      await write('Keeper of bees', 'One more')
      await expect(page.getByText('A member can have 12 roles at most. Take one away first.').first()).toBeVisible()
      expect(await roles()).toEqual(twelve)
    })

  test('are nobody’s own to change, whatever is sent', async ({ browser }) => {
    const [ana, officer] = [uniqueEmail('forged'), uniqueEmail('climber')]
    add(ana)
    add(officer, 'Officer')
    // Who can change theirs: alone here, they are told something else.
    add(uniqueEmail('beside'), 'Officer')
    const [id, own] = [await idOf(ana), await idOf(officer)]
    const page = await somebody(browser, officer, { javaScriptEnabled: false })
    await page.goto(`/status/member/${own}`)
    await expect(page.getByText('Nobody changes their own status or roles.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Save the Change' })).toHaveCount(0)
    await page.goto('/status')
    await expect(page.getByText('Nobody changes their own status or roles.')).toBeVisible()
    // The form for somebody else, once whoever it is from may not let people in any more.
    await page.goto(`/status/member/${id}`)
    await page.getByLabel('Another role').fill('Officer')
    await page.getByLabel('Why?').fill('For a friend')
    await query(`update members_members set roles = '[]' where sub = $1`, [officer])
    await page.getByRole('button', { name: 'Save the Change' }).click()
    await expect(page).toHaveURL('/')
    expect((await query('select roles from members_members where sub = $1', [ana]))[0].roles).toEqual([])
  })
})

test('a reminder is on their first page until they put it away, and once a month', async ({ browser }) => {
  const [ana, keeper] = [uniqueEmail('reminded'), uniqueEmail('reminds')]
  add(ana)
  add(keeper, 'Treasurer')
  const page = await somebody(browser, keeper)
  await page.goto('/reminders/dues')
  // They have only just joined, and nothing of theirs is due yet.
  await expect(page.getByRole('checkbox', { name: nameOf(ana) })).toHaveCount(0)
  await longAgo(ana)
  await page.reload()
  // Dues are due at the end of March: before that there is nobody to remind.
  if (MONTH <= 3) {
    await expect(page.getByText('There is nobody to remind now.')).toBeVisible()
    await expect(page.getByRole('checkbox', { name: nameOf(ana) })).toHaveCount(0)
    return
  }
  await page.getByRole('button', { name: 'Send a Reminder' }).click()
  await expect(shown(page, 'Choose at least one member.')).toBeVisible()
  await page.getByRole('checkbox', { name: nameOf(ana) }).first().click()
  await page.getByRole('radio', { name: /hard to pay, tell us/ }).first().click()
  await page.getByLabel('A line of your own').fill('Come by on Sunday')
  // The browser is not to offer it to whoever is next at it.
  expect(await page.getByLabel('A line of your own').evaluate((input: HTMLInputElement) => input.form!.autocomplete)).toBe('off')
  await page.getByRole('button', { name: 'Send a Reminder' }).click()
  await expect(page.getByText('One reminder sent.')).toBeVisible()
  await expect(page.getByRole('checkbox', { name: nameOf(ana) })).toHaveCount(0)

  const mine = await somebody(browser, ana)
  // The line they wrote is first, and leads to all of it, where it can be put away.
  await expect(sections(mine)).toContainText(/Dues: “\u2068?Come by on Sunday\u2069?”/)
  await expect(sections(mine)).toContainText(nameOf(keeper))
  await mine.getByRole('main').getByRole('tabpanel').getByRole('link', { name: 'Read It' }).click()
  await expect(mine).toHaveURL('/events/reminders')
  await expect(sections(mine)).toContainText("If this year's dues are hard to pay, tell us. We can work something out.")
  await expect(sections(mine).getByRole('link', { name: 'Dues', exact: true })).toHaveAttribute('href', '/dues')
  await expect(sections(mine)).toContainText('Come by on Sunday')
  await mine.getByRole('button', { name: 'Put Away' }).click()
  await expect(mine.getByText('Come by on Sunday')).toHaveCount(0)
})

test('a reminder sent without JavaScript once a session is over leads to signing in, and back to the line in it', async ({ browser }) => {
  test.skip(MONTH <= 3, 'Nothing is due yet, and there is nobody to remind.')
  const [ana, keeper] = [uniqueEmail('reminded'), uniqueEmail('reminds')]
  add(ana)
  add(keeper, 'Treasurer')
  await longAgo(ana)
  const page = await somebody(browser, keeper, { javaScriptEnabled: false })
  await page.goto('/reminders/dues')
  await page.getByLabel('A line of your own').fill('Come by on Sunday')
  await page.context().clearCookies({ name: 'fg_members_session' })
  await page.getByRole('button', { name: 'Send a Reminder' }).click()
  await expect(page).toHaveURL('/?error=signed_out_form')
  await expect(page.getByText("You're signed out.")).toBeVisible()
  expect(await query('select 1 from members_reminders where sent_by = $1', [keeper])).toEqual([])
  const [tab] = await Promise.all([page.context().waitForEvent('page'), page.getByRole('link', { name: 'Sign In in a New Tab' }).click()])
  await expect(tab).toHaveURL('/reminders/dues')
  await page.goBack()
  await expect(page.getByLabel('A line of your own')).toHaveValue('Come by on Sunday')
})

test('a reminder is of nobody whose membership is on hold, and says so where nobody was reminded', async ({ browser }) => {
  test.skip(MONTH <= 3, 'Nothing is due yet, and there is nobody to remind.')
  const [ana, held, keeper] = [uniqueEmail('open'), uniqueEmail('paused'), uniqueEmail('careful')]
  for (const one of [ana, held]) {
    add(one)
    await longAgo(one)
  }
  add(keeper, 'Treasurer')
  // In the table of everybody's all the same, with what they had paid.
  await recorded(held, 'part', keeper)
  await onHold(held)
  const page = await somebody(browser, keeper)
  await page.goto('/reminders/dues')
  await expect(page.getByRole('checkbox', { name: nameOf(ana) }).first()).toBeVisible()
  await expect(page.getByText(nameOf(held))).toHaveCount(0)
  await expect(page.getByRole('radio', { name: "We have nothing written down for this year's dues yet. If you have paid, tell whoever keeps the record." }).first()).toBeVisible()
  await page.getByRole('checkbox', { name: nameOf(ana) }).first().click()
  // Put on hold as the page is open.
  await onHold(ana)
  await page.getByRole('button', { name: 'Send a Reminder' }).click()
  await expect(page.getByText('Nobody was reminded.')).toBeVisible()
  expect(await query('select * from members_reminders where sub = $1', [ana])).toEqual([])
})

test.describe('the pages of it', () => {
  test('say how each month and each member stands within the window, with the text at twice its size too, and break no word that has room', async ({ browser }) => {
    test.setTimeout(180_000)
    const [ana, keeper] = [uniqueEmail('large'), uniqueEmail('phones')]
    add(ana)
    add(keeper, 'Treasurer')
    await longAgo(ana)
    const way = `{"id":"monthly","isWhole":false,"months":[1,2,3,4,5,6,7,8,9,10,11,12],"amount":null,"yearly":20000,"currency":"USD"}`
    for (const [at, state] of (['paid', 'arranged', 'waived', 'part'] as const).entries())
      await query(`insert into members_dues (tenant, sub, year, nth, months, state, way, recorded_by) values ('localhost', $1, $2, $3, $4, $5, $6, $7)`, [ana, YEAR, at + 1, JSON.stringify([at + 1]), state, way, keeper])
    const [mine, page] = [await somebody(browser, ana), await somebody(browser, keeper)]
    /** What runs past the edge of the window, and each word that is on more than one line. */
    const wrong = (one: Page, where: string, hasRoom: boolean) =>
      one.locator(where).evaluateAll((all, hasRoom) => {
        const width = document.documentElement.clientWidth
        return all.flatMap((element) => {
          const box = element.getBoundingClientRect()
          const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
          const broken: string[] = []
          for (let node = walker.nextNode(); node; node = walker.nextNode())
            for (const { index, 0: word } of node.textContent!.matchAll(/\S+/g)) {
              const range = document.createRange()
              range.setStart(node, index)
              range.setEnd(node, index + word.length)
              if (new Set([...range.getClientRects()].map(({ top }) => Math.round(top))).size > 1) broken.push(word)
            }
          return [...(box.width > 0 && (box.left < 0 || box.right > width) ? [`${element.textContent} runs from ${box.left} to ${box.right} of ${width}`] : []), ...(hasRoom ? broken : [])]
        })
      }, hasRoom)
    for (const [size, one] of [[16, mine], [32, mine], [16, page]] as const) {
      const devtools = await one.context().newCDPSession(one)
      await devtools.send('Page.enable')
      await devtools.send('Page.setFontSizes', { fontSizes: { standard: size, fixed: size } })
      for (const width of [320, 390])
        for (const locale of ['', '/de', '/ar']) {
          await one.setViewportSize({ width, height: 900 })
          const [place, where] = one === mine ? [`${locale}/dues`, 'main li:has(> bdi) > *'] : [`${locale}/dues/everyone`, 'main tbody th[scope=row] > span, main tbody th[scope=row] > span *']
          await one.goto(place)
          await expect(one.getByRole('heading', { level: 1 })).toBeVisible()
          expect(await one.locator(where).count()).toBeGreaterThan(0)
          // Letters twice their size and the narrowest window there is: “arrangement” is wider than that by itself.
          expect(await wrong(one, where, size === 16 || width > 320), `${place} at ${width} with ${size}`).toEqual([])
          expect(await one.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
        }
    }
    // Under the name on a phone, and beside it with room: never both.
    const row = page.getByRole('row', { name: new RegExp(nameOf(ana)) })
    // In January nothing is over yet but what is paid.
    const state = row.getByText(/^(?:Partly paid|Paid so far)$/).filter({ visible: true })
    for (const [width, isUnder] of [[390, true], [1100, false]] as const) {
      await page.setViewportSize({ width, height: 900 })
      await page.goto('/dues/everyone')
      await expect(state).toHaveCount(1)
      await expect(page.getByRole('columnheader', { name: 'Dues', exact: true })).toHaveCount(isUnder ? 0 : 1)
      const [name, its] = [await row.getByRole('link').boundingBox(), await state.boundingBox()]
      expect(its!.y >= name!.y + name!.height, `at ${width}`).toBe(isUnder)
    }
  })

  test('stand where what stands in for them did, run as wide as the window, and have equal margins', async ({ browser }) => {
    test.setTimeout(180_000)
    const [ana, both] = [uniqueEmail('looks'), uniqueEmail('keeps')]
    add(ana)
    add(both, 'Officer', 'Treasurer')
    const id = await idOf(ana)
    for (const one of [ana, both]) await longAgo(one)
    await query(`insert into members_reminders (tenant, sub, about, year, words, line, sent_by) values ('localhost', $1, 'dues', $2, 'gentle', 'See you Sunday', $1)`, [both, YEAR])
    const page = await somebody(browser, both)
    for (const width of [320, 390, 768, 1100, 1500]) {
      await page.setViewportSize({ width, height: 900 })
      for (const place of ['/', '/dues', '/dues/everyone', '/dues/totals', `/dues/member/${id}`, '/status', `/status/member/${id}`, `/list/${id}`, '/reminders/dues', '/reminders/hours', '/ar/dues', `/ar/status/member/${id}`]) {
        await page.goto(place)
        const { over, start, end } = await page.evaluate(() => {
          const [main, title] = [document.querySelector('main')!.getBoundingClientRect(), document.querySelector('main h1')!.getBoundingClientRect()]
          return { over: document.documentElement.scrollWidth - document.documentElement.clientWidth, start: Math.min(title.left - main.left, main.right - title.right), end: main.width }
        })
        expect(over, `${place} at ${width}`).toBeLessThanOrEqual(0)
        expect(start, `${place} at ${width}`).toBeGreaterThanOrEqual(0)
        expect(end).toBeGreaterThan(0)
      }
    }
    // From one page to the next, what is on both is where it was.
    await page.goto('/profile')
    // On the first page the title under what waits and what was done: as much room as those have, of whatever there is.
    for (const name of ['Dues', 'Home'] as const) {
      let let_ = () => {}
      const held = new Promise<void>((resolve) => (let_ = resolve))
      await page.route('**/*', async (route) => {
        if (route.request().headers().rsc && !route.request().headers()['next-router-prefetch']) await held
        await route.continue()
      })
      await page.getByRole('navigation', { name: 'Members' }).getByRole('link', { name, exact: true }).click()
      const line = name === 'Dues' ? page.locator('main').getByText("What this year's dues are") : page.locator('main h2')
      await expect(page.getByRole('heading', { level: 1, name: name === 'Home' ? nameOf(both) : name }).last()).toBeVisible()
      const before = await line.last().boundingBox()
      let_()
      await page.unrouteAll({ behavior: 'wait' })
      await arrived(page)
      expect((await line.nth(name === 'Dues' ? 0 : 1).boundingBox())?.y, name).toBeCloseTo(before!.y, 0)
    }
  })
})
