import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { expect, type Browser, type BrowserContextOptions, type Page } from '@playwright/test'
import pg from 'pg'
import { yearNow, yearOf } from '../lib/hours-written.ts'
import { arrived, goRefer, join, signIn, test, uniqueEmail } from './people'

/** Going by documents that ask for hours: see e2e/documents. */
const GARDEN = 'http://localhost:3122'
const ROOT = path.resolve(import.meta.dirname, '..')
const DATABASE = '30422'

/** Somebody the garden has already. */
const add = (email: string, ...more: string[]) =>
  execFileSync(process.execPath, [path.join(ROOT, 'lib', 'cli.ts'), 'members', 'add', '--sub', email, '--email', email, '--name', nameOf(email), ...more], {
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
const idOf = async (email: string): Promise<string> => (await query('select id from members_members where sub = $1', [email]))[0].id
const logged = (email: string) => query('select what, minutes, struck_at from members_hours where sub = $1 order by created_at', [email])
/** Something they logged before. */
const entry = async (email: string, what: string, { day = today(), minutes = 60, kind = 'work' } = {}): Promise<string> =>
  (await query(`insert into members_hours (tenant, id, sub, day, minutes, kind, what) values ('localhost', gen_random_uuid(), $1, $2, $3, $4, $5) returning id`, [email, day, minutes, kind, what]))[0].id

const nameOf = (email: string) => `Member ${email.split('@')[0]}`
const today = () => new Date().toISOString().slice(0, 10)
/** The year it is by the clock of their browser. As December 31 ends in America, the service is in the next one already, and whatever they log for that day is with the year that is over. */
const yearFor = async (page: Page) => yearOf(await page.evaluate(() => new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 10)))
/** Look where what is logged for today is. */
const seeToday = async (page: Page, under = '/hours') => {
  const year = await yearFor(page)
  if (year !== yearNow()) await page.goto(`${under}/${year}`)
}
const somebody = async (browser: Browser, email: string, options: BrowserContextOptions = {}) => {
  const page = await (await browser.newContext({ baseURL: GARDEN, ...options })).newPage()
  await signIn(page, email)
  return page
}

const fill = async (page: Page, { what, hours = '1', minutes = '', day }: { what: string; hours?: string; minutes?: string; day?: string }) => {
  const form = page.locator('form').filter({ has: page.getByRole('button', { name: 'Save Hours' }) })
  await form.getByLabel(/^What did (you|they) do\?$/).fill(what)
  await form.getByLabel('Hours', { exact: true }).fill(hours)
  await form.getByLabel('Minutes', { exact: true }).fill(minutes)
  if (day) await form.getByLabel('Day', { exact: true }).fill(day)
  return form
}
const save = (page: Page) => page.getByRole('button', { name: 'Save Hours' }).click()
const toast = (page: Page, says: string | RegExp) => page.getByRole('region', { name: 'Notifications' }).getByText(says)
const total = (page: Page) => page.getByRole('table').getByRole('row', { name: /^Total/ })

test.describe('volunteer hours', () => {
  test.use({ baseURL: GARDEN })

  test('are logged from the form, which is empty after, and count at once', async ({ page }) => {
    const ana = uniqueEmail('logs')
    add(ana)
    await signIn(page, ana)
    await expect(page.getByRole('main').getByText("You haven't logged any volunteer hours this year yet.")).toBeVisible()
    await page.getByRole('navigation', { name: 'Members' }).getByRole('link', { name: 'Volunteer hours' }).click()
    await expect(page).toHaveURL('/hours')
    await arrived(page)
    await expect(total(page)).toHaveText(/0h.*0h/)
    // Today is there already, by the calendar of this browser.
    await expect(page.getByLabel('Day', { exact: true })).toHaveValue(await page.evaluate(() => new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 10)))
    await expect(page.getByRole('radio', { name: 'Other work' })).toBeChecked()

    await fill(page, { what: 'Swept the path', hours: '', minutes: '1' })
    // Twice, as fast as anybody can.
    await page.getByRole('button', { name: 'Save Hours' }).dblclick()
    await expect(toast(page, 'Logged.')).toBeVisible()
    await expect(page.getByLabel('What did you do?')).toHaveValue('')
    const isOver = (await yearFor(page)) !== yearNow()
    if (isOver) await expect(toast(page, `It's with your hours in ${yearNow() - 1}.`)).toBeVisible()
    await seeToday(page)
    await expect(page.getByRole('link', { name: 'Swept the path' })).toBeVisible()
    await expect(total(page)).toHaveText(isOver ? /1m/ : /1m.*1m/)
    expect(await logged(ana)).toMatchObject([{ what: 'Swept the path', minutes: 1 }])
    if (isOver) await page.goto('/hours')

    // One of last year is with that year's.
    const last = (await yearFor(page)) - 1
    await fill(page, { what: 'Built the bench', hours: '1.5', day: `${last}-05-04` })
    await page.getByRole('radio', { name: 'Keeping the space open' }).check()
    await save(page)
    await expect(toast(page, `It's with your hours in ${last}.`)).toBeVisible()
    await page.getByRole('main').getByRole('link', { name: String(last) }).click()
    await expect(page).toHaveURL(`/hours/${last}`)
    await expect(page.getByRole('heading', { name: `Volunteer hours in ${last}`, level: 1 })).toBeVisible()
    await expect(page.getByRole('heading', { name: `May ${last}` })).toContainText('1 hour, 30 minutes')
    await expect(total(page)).toHaveText(/1h 30m/)
    await expect(page.getByRole('button', { name: 'Save Hours' })).toHaveCount(0)
    for (const nowhere of [`/hours/${yearNow() + 1}`, '/hours/1999', '/hours/soon']) {
      await page.goto(nowhere)
      await expect(page).toHaveURL('/hours')
    }
  })

  test('are logged without JavaScript, and what is not taken says why, with every word still there', async ({ browser }) => {
    const [ana, bo] = [uniqueEmail('plain'), uniqueEmail('beside')]
    add(ana)
    add(bo)
    const page = await somebody(browser, ana, { javaScriptEnabled: false })
    await page.goto('/hours')
    await fill(page, { what: 'Turned the compost', hours: '30' })
    await page.getByRole('radio', { name: 'Keeping the space open' }).check()
    await page.getByRole('checkbox', { name: nameOf(bo) }).check()
    await save(page)
    await expect(page.getByText("Couldn't save.")).toBeVisible()
    await expect(page.getByText('Enter 24 hours at most. Log the rest on another day.').first()).toBeVisible()
    await expect(page.getByText('Enter the day.').first()).toBeVisible()
    await expect(page.getByLabel('What did you do?')).toHaveValue('Turned the compost')
    await expect(page.getByRole('radio', { name: 'Keeping the space open' })).toBeChecked()
    await expect(page.getByRole('checkbox', { name: nameOf(bo) })).toBeChecked()
    await expect(page.getByLabel('Hours', { exact: true })).toBeFocused()

    await page.getByLabel('Hours', { exact: true }).fill('2,5')
    await page.getByLabel('Day', { exact: true }).fill(today())
    await page.getByLabel(/^Start time/).fill('00:10')
    await save(page)
    await expect(page.getByText('Logged. One person is asked whether they were with you.')).toBeVisible()
    await expect(page.getByLabel('What did you do?')).toHaveValue('')
    await expect(page.getByText(/2 hours, 30 minutes · .* · 12:10 AM · Keeping the space open/)).toBeVisible()
    // Sent again, as a browser asks to.
    await page.reload()
    expect(await logged(ana)).toMatchObject([{ what: 'Turned the compost', minutes: 150 }])
    // The keyboard alone gets to the answers.
    await page.getByLabel(/^Start time/).focus()
    for (let presses = 0; presses < 8 && !(await page.getByRole('radio', { name: 'Other work' }).evaluate((radio) => radio === document.activeElement)); presses += 1) await page.keyboard.press('Tab')
    await expect(page.getByRole('radio', { name: 'Other work' })).toBeFocused()
  })

  test('stay in the form through a link and Back, a lost connection and an ended session', async ({ page, context }) => {
    const ana = uniqueEmail('keeps')
    add(ana)
    await signIn(page, ana)
    await page.goto('/hours')
    await fill(page, { what: 'Pruned the roses', hours: '3', day: '2025-04-05' })
    await goRefer(page)
    await expect(page).toHaveURL('/referrals')
    await arrived(page)
    await page.goBack()
    await expect(page).toHaveURL('/hours')
    await arrived(page)
    await expect(page.getByLabel('What did you do?')).toHaveValue('Pruned the roses')
    await expect(page.getByLabel('Day', { exact: true })).toHaveValue('2025-04-05')
    await expect(page.getByText('Not saved yet.')).toBeVisible()

    await context.setOffline(true)
    await save(page)
    await expect(page.getByRole('alert').filter({ hasText: "It didn't get through." })).toHaveCount(1)
    await context.setOffline(false)
    const kept = await context.cookies()
    await context.clearCookies()
    await save(page)
    await expect(page.getByRole('alert').filter({ hasText: "You're signed out." })).toHaveCount(1)
    await expect(page.getByLabel('What did you do?')).toHaveValue('Pruned the roses')
    await context.addCookies(kept)
    await save(page)
    await expect(toast(page, 'Logged.')).toBeVisible()
    expect(await logged(ana)).toMatchObject([{ what: 'Pruned the roses', minutes: 180 }])
  })

  test('without JavaScript, a session or a membership that ended takes no word along', async ({ browser }) => {
    const [ana, officer] = [uniqueEmail('gone'), uniqueEmail('officer')]
    add(ana)
    add(officer, '--role', 'officer')
    const page = await somebody(browser, ana, { javaScriptEnabled: false })
    const kept = await page.context().cookies()
    await page.goto('/hours')
    await fill(page, { what: 'Fixed the pump', day: today() })
    await page.context().clearCookies()
    await save(page)
    await expect(page.getByText("You're signed out.", { exact: false })).toBeVisible()
    await expect(page.getByLabel('What did you do?')).toHaveValue('Fixed the pump')
    expect(await logged(ana)).toEqual([])
    const id = await entry(ana, 'Raked the leaves')
    await page.context().addCookies(kept)
    await page.goto(`/hours/entry/${id}`)
    await page.getByLabel('What did you do?').fill('Raked all of the leaves')
    await query("update members_members set status = 'lapsed' where sub = $1", [ana])
    await page.getByRole('button', { name: 'Save Changes' }).click()
    await expect(page.getByText("While your membership is on hold, you can't log hours.", { exact: false })).toBeVisible()
    await expect(page.getByLabel('What did you do?')).toHaveValue('Raked all of the leaves')

    // Nor of a reason.
    const confirmer = await somebody(browser, officer, { javaScriptEnabled: false })
    await confirmer.goto(`/hours/entry/${id}`)
    await confirmer.getByLabel("Why doesn't it count?").fill('There were none.')
    await confirmer.context().clearCookies()
    await confirmer.getByRole('button', { name: 'Take Out of the Count' }).click()
    await expect(confirmer.getByText("You're signed out.", { exact: false })).toBeVisible()
    await expect(confirmer.getByLabel("Why doesn't it count?")).toHaveValue('There were none.')
    await expect(confirmer.getByText('Raked the leaves')).toHaveCount(0)
    await expect(confirmer.getByRole('button', { name: 'Save Changes' })).toHaveCount(0)
  })

  test('are anybody else’s only once they say yes, for as long as they say', async ({ page, browser }) => {
    const [ana, bo, cy, off] = [uniqueEmail('asks'), uniqueEmail('says-yes'), uniqueEmail('says-no'), uniqueEmail('off')]
    for (const email of [ana, bo, cy, off]) add(email)
    // As many as it takes for the form to have a box to find one by.
    for (let nth = 0; nth < 8; nth += 1) add(uniqueEmail(`around-${nth}`))
    await query("update members_members set status = 'lapsed' where sub = $1", [off])
    const what = `Carried the soup ${ana.split('@')[0]}`
    await signIn(page, ana)
    await page.goto('/hours')
    // Whom she sees in the list, and nobody else.
    for (const name of [nameOf(off), nameOf(ana)]) await expect(page.getByRole('checkbox', { name })).toHaveCount(0)
    await page.getByRole('searchbox', { name: 'Find a member' }).fill(nameOf(bo))
    await page.getByRole('checkbox', { name: nameOf(bo) }).check()
    await expect(page.getByRole('checkbox', { name: nameOf(cy) })).toBeHidden()
    await page.getByRole('searchbox', { name: 'Find a member' }).fill(nameOf(cy))
    await page.getByRole('checkbox', { name: nameOf(cy) }).check()
    await fill(page, { what, hours: '', minutes: '20' })
    await save(page)
    await expect(toast(page, 'Logged. 2 people are asked whether they were with you.')).toBeVisible()
    expect([await logged(bo), await logged(cy)]).toEqual([[], []])

    const yes = await somebody(browser, bo)
    await expect(yes.getByText('Somebody says you worked together.').filter({ visible: true })).toBeVisible()
    await yes.getByRole('link', { name: 'Answer Them' }).filter({ visible: true }).click()
    await arrived(yes)
    const asked = yes.locator('form').filter({ hasText: what })
    await expect(asked.getByText(new RegExp(`^${nameOf(ana)} says you worked together on `))).toBeVisible()
    await expect(asked.getByText('20 minutes · Other work', { exact: true })).toBeVisible()
    await asked.getByLabel('Hours', { exact: true }).fill('some')
    await asked.getByRole('button', { name: 'Add to My Hours' }).click()
    await expect(asked.getByText('Enter how long it took as a number, such as 2 or 1.5.').first()).toBeVisible()
    await asked.getByLabel('Hours', { exact: true }).fill('')
    await asked.getByLabel('Minutes', { exact: true }).fill('10')
    await asked.getByRole('button', { name: 'Add to My Hours' }).click()
    // As the year ends in America, what is of today is of a year that is over here, and it says which.
    const isOver = (await yearFor(page)) !== yearNow()
    await expect(yes.getByText(isOver ? `Added to your hours in ${yearNow() - 1}.` : 'Added to your hours.')).toBeVisible()
    await seeToday(yes)
    await expect(yes.getByText(new RegExp(`10 minutes · .* · With ${nameOf(ana)}`))).toBeVisible()
    expect(await logged(bo)).toMatchObject([{ what, minutes: 10 }])

    // And without JavaScript, a no.
    const no = await somebody(browser, cy, { javaScriptEnabled: false })
    await no.goto('/hours')
    await no.getByRole('button', { name: "I Wasn't There" }).click()
    await expect(no.getByText('Nothing was logged for you.')).toBeVisible()
    await expect(no.getByText(what)).toHaveCount(0)
    expect(await logged(cy)).toEqual([])
    // Whoever asked is told of neither.
    await page.reload()
    await seeToday(page)
    await expect(page.getByRole('link', { name: what })).toBeVisible()
    const said = await page.getByRole('main').innerText()
    for (const word of ["wasn't", 'With ', 'Added']) expect(said.replace(/Who was with you[\s\S]*Save Hours/, '')).not.toContain(word)
  })

  for (const javaScriptEnabled of [true, false]) {
    test(`are said yes to as they were read, with Enter too, and Enter is never a no, ${javaScriptEnabled ? 'with' : 'without'} JavaScript`, async ({ browser }) => {
      const [ana, bo] = [uniqueEmail('changes'), uniqueEmail('reads')]
      add(ana)
      add(bo)
      const id = await entry(ana, 'Mended the gate', { minutes: 60, day: '2026-01-10' })
      await query("insert into members_hours_asked (tenant, entry, sub) values ('localhost', $1, $2)", [id, bo])
      const page = await somebody(browser, bo, { javaScriptEnabled })
      await page.goto('/hours')
      const asked = page.locator('form').filter({ hasText: 'says you worked together' })
      await expect(asked.getByText('Mended the gate')).toBeVisible()
      await query("update members_hours set what = 'Drank on the lawn', minutes = 180, kind = 'open' where id = $1", [id])
      await asked.getByLabel('Minutes', { exact: true }).press('Enter')
      // Nothing is logged by that: it is asked anew, as it is now.
      await expect(asked.getByText('This entry was changed after you opened this page.', { exact: false })).toBeVisible()
      await expect(asked.getByText('Drank on the lawn')).toBeVisible()
      await expect(asked.getByText('3 hours · Keeping the space open')).toBeVisible()
      await expect(page.getByText('Mended the gate')).toHaveCount(0)
      await expect(asked.getByLabel('Hours', { exact: true })).toHaveValue('3')
      expect(await logged(bo)).toEqual([])
      await asked.getByLabel('Hours', { exact: true }).fill('2')
      await asked.getByLabel('Hours', { exact: true }).press('Enter')
      await expect(page.getByText(/^Added to your hours/)).toBeVisible()
      expect(await logged(bo)).toMatchObject([{ what: 'Drank on the lawn', minutes: 120 }])
    })
  }

  test('are asked about until there is an answer, whatever comes between', async ({ page, browser }) => {
    const [ana, bo] = [uniqueEmail('waits'), uniqueEmail('stumbles')]
    add(ana)
    add(bo)
    const ask = async (what: string) => query("insert into members_hours_asked (tenant, entry, sub) values ('localhost', $1, $2)", [await entry(ana, what, { day: '2026-01-10' }), bo])
    await ask('Mended the gate')
    await signIn(page, bo)
    await page.goto('/hours')
    const asked = (what: string) => page.locator('form').filter({ hasText: what })
    // It does not get through: said where they pressed, and what they typed is still there, after a link and Back too.
    await asked('Mended the gate').getByLabel('Minutes', { exact: true }).fill('45')
    await page.context().setOffline(true)
    await asked('Mended the gate').getByRole('button', { name: 'Add to My Hours' }).click()
    await expect(asked('Mended the gate').getByRole('alert').filter({ hasText: "It didn't get through." })).toHaveCount(1)
    await page.context().setOffline(false)
    await goRefer(page)
    await expect(page).toHaveURL('/referrals')
    await arrived(page)
    await page.goBack()
    await expect(page).toHaveURL('/hours')
    await arrived(page)
    await expect(asked('Mended the gate').getByLabel('Minutes', { exact: true })).toHaveValue('45')
    // Put right in the other box.
    await asked('Mended the gate').getByLabel('Hours', { exact: true }).fill('')
    await asked('Mended the gate').getByLabel('Minutes', { exact: true }).fill('')
    await asked('Mended the gate').getByRole('button', { name: 'Add to My Hours' }).click()
    await expect(asked('Mended the gate').getByText('Enter how long it took.').first()).toBeVisible()
    await asked('Mended the gate').getByLabel('Minutes', { exact: true }).fill('30')
    const other = await (await browser.newContext({ baseURL: GARDEN, storageState: await page.context().storageState() })).newPage()
    await other.goto('/hours')
    await asked('Mended the gate').getByRole('button', { name: 'Add to My Hours' }).click()
    await expect(page.getByText(/^Added to your hours/)).toBeVisible()
    expect(await logged(bo)).toMatchObject([{ what: 'Mended the gate', minutes: 30 }])
    // A no in the other window, which still asks.
    await other.getByRole('button', { name: "I Wasn't There" }).click()
    await expect(other.getByText('You added this to your hours before.')).toBeVisible()

    // A no goes through whatever is wrong with the length.
    await ask('Watered the lawn')
    await page.goto('/hours')
    await asked('Watered the lawn').getByLabel('Hours', { exact: true }).fill('some')
    await asked('Watered the lawn').getByRole('button', { name: 'Add to My Hours' }).click()
    await expect(asked('Watered the lawn').getByText("Couldn't save.")).toBeVisible()
    await asked('Watered the lawn').getByRole('button', { name: "I Wasn't There" }).click()
    await expect(page.getByText('Nothing was logged for you.')).toBeVisible()
    expect(await logged(bo)).toHaveLength(1)
  })

  test('that are not taken can be put right in any of the boxes that say when', async ({ page }) => {
    const ana = uniqueEmail('mends')
    add(ana)
    await signIn(page, ana)
    await page.goto('/hours')
    // Nothing at all, and then all of it, with Enter.
    await save(page)
    await expect(page.getByText('Write what was done.').first()).toBeVisible()
    await page.getByLabel('What did you do?').fill('Put right at once')
    await page.getByLabel('Minutes', { exact: true }).fill('1')
    await page.getByLabel('Minutes', { exact: true }).press('Enter')
    await expect(page.getByLabel('What did you do?')).toHaveValue('')
    expect((await logged(ana)).map(({ what }) => what)).toEqual(['Put right at once'])
    const cases = [
      { wrong: { Hours: '', Minutes: '' }, says: 'Enter how long it took.', right: { Minutes: '1' } },
      { wrong: { Hours: '5', Minutes: '', Day: '2026-01-10', 'Start time (optional)': '22:00' }, says: 'That runs past midnight. Log what came after midnight on the next day.', right: { 'Start time (optional)': '15:00' } },
      { wrong: { Hours: '24', Minutes: '', 'Start time (optional)': '' }, says: "That isn't over yet. Enter a shorter time, or log it later.", right: { Day: '2026-01-11' } },
    ]
    for (const [index, { wrong, says, right }] of cases.entries()) {
      const type = async (boxes: object) => {
        for (const [box, value] of Object.entries(boxes)) await page.getByLabel(box, { exact: true }).fill(value)
      }
      await page.getByLabel('What did you do?').fill(`Put right ${index}`)
      await type(wrong)
      await save(page)
      await expect(page.getByText(says).first()).toBeVisible()
      await type(right)
      await save(page)
      await expect(page.getByLabel('What did you do?')).toHaveValue('')
      expect((await logged(ana)).map(({ what }) => what)).toContain(`Put right ${index}`)
    }
  })

  test('are one entry for a form whose answer was lost, and never brought back by it', async ({ page }) => {
    const ana = uniqueEmail('lost')
    add(ana)
    await signIn(page, ana)
    await page.goto('/hours')
    const lose = async () => {
      await page.route('**/hours', async (route) => {
        if (route.request().method() !== 'POST') return route.continue()
        await route.fetch()
        await route.abort()
      })
      await save(page)
      await expect(page.getByRole('alert').filter({ hasText: "It didn't get through." })).toHaveCount(1)
      await page.unrouteAll()
    }
    await fill(page, { what: 'Raked', hours: '2', day: '2026-01-10' })
    await lose()
    expect(await logged(ana)).toMatchObject([{ what: 'Raked', minutes: 120 }])
    await fill(page, { what: 'Raked', hours: '3', day: '2026-01-10' })
    await save(page)
    await expect(toast(page, 'Logged.')).toBeVisible()
    expect(await logged(ana)).toMatchObject([{ what: 'Raked', minutes: 180 }])

    await fill(page, { what: 'Hoed', hours: '2', day: '2026-01-11' })
    await lose()
    await query("update members_hours set struck_at = now(), struck_by = 'x', struck_because = 'No' where what = 'Hoed' and sub = $1", [ana])
    await fill(page, { what: 'Hoed', hours: '4', day: '2026-01-11' })
    await save(page)
    await expect(page.getByRole('alert').filter({ hasText: 'This was saved before, and has been changed, deleted or taken out of the count since' })).toHaveCount(1)
    expect((await logged(ana)).map(({ minutes }) => minutes)).toEqual([180, 120])
    await save(page)
    await expect(page.getByLabel('What did you do?')).toHaveValue('')
    expect((await logged(ana)).map(({ minutes }) => minutes)).toEqual([180, 120, 240])
  })

  for (const width of [390, 1100]) {
    test(`are logged with nothing moving under it, and names narrowed the same, at ${width} px`, async ({ page }) => {
      const ana = uniqueEmail(`moves-${width}`)
      add(ana)
      for (let nth = 0; nth < 10; nth += 1) add(uniqueEmail(`beside-${nth}`))
      await signIn(page, ana)
      await page.setViewportSize({ width, height: 900 })
      await page.goto('/hours')
      // The way to the form, which is far down.
      await page.getByRole('main').getByRole('link', { name: 'Log Hours' }).click()
      const heading = page.getByRole('heading', { name: 'Log volunteer hours' })
      await expect(heading).toBeInViewport()
      const top = (of = heading) => of.evaluate((element) => Math.round(element.getBoundingClientRect().top + window.scrollY))
      const button = page.getByRole('button', { name: 'Save Hours' })
      const [before, under] = [await top(), await top(button)]
      const find = page.getByRole('searchbox', { name: 'Find a member' })
      await find.fill('nobody goes by this')
      await expect(page.getByRole('status').filter({ hasText: 'Nobody matches that.' })).toBeVisible()
      expect(await top(button)).toBe(under)
      await find.fill(nameOf(ana).slice(0, 6))
      expect(await top(button)).toBe(under)
      // All that is asked in this month and more, of what also goes by the season.
      const asked = page.locator('li').filter({ hasText: 'In the season, each member gives 2 hours a month of other work.' })
      await expect(asked.getByText('This also depends on', { exact: false })).toBeVisible()
      await entry(ana, 'Weeded', { minutes: 119 })
      await fill(page, { what: 'And a little more', hours: '', minutes: '5' })
      await save(page)
      if ((await yearFor(page)) === yearNow()) {
        await expect(asked).toContainText('Done')
        await expect(asked.getByText('This also depends on', { exact: false })).toBeHidden()
      } else await expect(toast(page, 'Logged.')).toBeVisible()
      expect(await top()).toBe(before)
    })
  }

  test('of a year that somebody is in already, east of here, have a page', async ({ page }) => {
    const ana = uniqueEmail('east')
    add(ana)
    const next = yearNow() + 1
    await signIn(page, ana)
    await page.goto(`/hours/${next}`)
    await expect(page).toHaveURL('/hours')
    await entry(ana, 'Watched the fireworks', { day: `${next}-01-01` })
    await page.goto('/hours')
    await page.getByRole('main').getByRole('link', { name: String(next) }).click()
    await expect(page).toHaveURL(`/hours/${next}`)
    await expect(page.getByRole('link', { name: 'Watched the fireworks' })).toBeVisible()
  })

  test('are in no page, and no data, of anybody but whose they are and whoever may let people in', async ({ page, browser }) => {
    const [ana, bo, officer] = [uniqueEmail('quiet'), uniqueEmail('curious'), uniqueEmail('officer')]
    add(ana)
    add(bo)
    add(officer, '--role', 'officer')
    const what = `Secret weeding ${ana.split('@')[0]}`
    const at = `/hours/entry/${await entry(ana, what, { minutes: 1234 })}`
    const sent: Promise<string>[] = []
    page.on('response', (response) => {
      if (/text\/(html|x-component|plain)/.test(response.headers()['content-type'] ?? '')) sent.push(response.text().catch(() => ''))
    })
    await signIn(page, bo)
    const ids = await Promise.all([ana, bo].map(idOf))
    for (const address of ['/', '/hours', '/list', `/list/${ids[0]}`, '/profile']) {
      await page.goto(address)
      sent.push((await page.request.get(address, { headers: { rsc: '1' } })).text())
    }
    for (const [nowhere, to] of [[at, '/hours'], ['/hours/everyone', '/'], [`/hours/member/${ids[0]}`, '/']]) {
      await page.goto(nowhere)
      await expect(page).toHaveURL(to)
      sent.push((await page.request.get(nowhere, { headers: { rsc: '1' } })).text())
    }
    const texts = await Promise.all(sent)
    expect(texts.length).toBeGreaterThan(8)
    // The minutes by themselves: a random ID can have the same digits in it.
    for (const text of texts) for (const secret of [what, '20h 34m', '20 hours, 34 minutes', /(?<![\w-])1234(?![\w-])/]) expect(text).not.toMatch(secret)

    const confirmer = await somebody(browser, officer)
    await confirmer.goto('/hours')
    await confirmer.getByRole('link', { name: "See Everyone's Hours" }).click()
    await expect(confirmer.getByRole('heading', { name: "Everyone's volunteer hours", level: 1 })).toBeVisible()
    await arrived(confirmer)
    await expect(confirmer.getByRole('row', { name: new RegExp(nameOf(ana)) })).toContainText('20h 34m')
    // The record is found from a name there, and nothing of it is on their page in the list.
    await confirmer.goto(`/list/${ids[0]}`)
    await expect(confirmer.getByText(/20h|20 hours/)).toHaveCount(0)
  })

  for (const javaScriptEnabled of [true, false])
    test(`of a year that is over are said to be with that year's, whose they are, ${javaScriptEnabled ? 'with' : 'without'} JavaScript`, async ({ browser }) => {
      const [ana, bo, officer] = [uniqueEmail('recalls'), uniqueEmail('was-there'), uniqueEmail('writes')]
      for (const email of [ana, bo]) add(email)
      add(officer, '--role', 'officer')
      const page = await somebody(browser, officer, { javaScriptEnabled })
      const last = yearNow() - 1
      await page.goto(`/hours/member/${await idOf(ana)}`)
      await fill(page, { what: 'Built the bench', day: `${last}-05-04` })
      await save(page)
      await expect(page.getByText(`It's with their hours in ${last}.`)).toBeVisible()
      await expect(page.getByText(/with your hours/)).toHaveCount(0)

      // And said yes to: it isn't under this year's, where they are.
      const asks = await somebody(browser, ana)
      await asks.goto('/hours')
      const what = `Carried the bench ${ana.split('@')[0]}`
      await asks.getByRole('checkbox', { name: nameOf(bo) }).check()
      await fill(asks, { what, day: `${last}-05-04` })
      await save(asks)
      await expect(toast(asks, 'Logged. One person is asked whether they were with you.')).toBeVisible()
      const yes = await somebody(browser, bo, { javaScriptEnabled })
      await yes.goto('/hours')
      await yes.locator('form').filter({ hasText: what }).getByRole('button', { name: 'Add to My Hours' }).click()
      await expect(yes.getByText(`Added to your hours in ${last}.`)).toBeVisible()
      expect(await logged(bo)).toMatchObject([{ what, minutes: 60 }])
    })

  test('are logged for somebody who does not, whose they are to change and to delete', async ({ page, browser }) => {
    const [ana, officer] = [uniqueEmail('talks'), uniqueEmail('officer')]
    add(ana)
    add(officer, '--role', 'officer')
    await signIn(page, officer)
    await page.goto('/hours/everyone')
    await page.getByRole('link', { name: nameOf(ana) }).click()
    await expect(page.getByRole('heading', { name: nameOf(ana), level: 1 })).toBeVisible()
    await arrived(page)
    const what = `Told the history of the garden ${ana.split('@')[0]}`
    await fill(page, { what, hours: '', minutes: '20' })
    await expect(page.getByText('Who was with you?')).toHaveCount(0)
    await save(page)
    await expect(toast(page, 'Logged.')).toBeVisible()
    await seeToday(page, `/hours/member/${await idOf(ana)}`)
    await expect(page.getByText(new RegExp(`20 minutes · .* · Logged by ${nameOf(officer)}`))).toBeVisible()

    const own = await somebody(browser, ana)
    await own.goto('/hours')
    await seeToday(own)
    await expect(own.getByText(new RegExp(`20 minutes · .* · Logged by ${nameOf(officer)}`))).toBeVisible()
    await own.getByRole('link', { name: what }).click()
    await expect(own.getByRole('heading', { name: 'Change this entry' })).toBeVisible()
    // On her phone at the same time.
    const phone = await own.context().newPage()
    await phone.goto(own.url())
    await phone.getByLabel('Minutes', { exact: true }).fill('25')
    await phone.getByRole('button', { name: 'Save Changes' }).click()
    await expect(toast(phone, 'Saved.')).toBeVisible()
    await own.getByLabel('What did you do?').fill(`${what}, twice`)
    await own.getByRole('button', { name: 'Save Changes' }).click()
    await expect(own.getByText('This entry was changed somewhere else after you opened this page.')).toBeVisible()
    expect(await logged(ana)).toMatchObject([{ what, minutes: 25 }])
    await own.getByRole('button', { name: 'Save Changes' }).click()
    await expect(toast(own, 'Saved.')).toBeVisible()
    expect(await logged(ana)).toMatchObject([{ what: `${what}, twice`, minutes: 20 }])
    await page.reload()
    await expect(page.getByText(new RegExp(`20 minutes · .* · Logged by ${nameOf(officer)} · Changed since`))).toBeVisible()
    await own.getByRole('button', { name: 'Delete This Entry' }).click()
    await expect(own).toHaveURL(/\/hours(?:\/\d{4})?$/)
    await expect(own.getByRole('link', { name: what })).toHaveCount(0)
    expect(await logged(ana)).toEqual([])
    // Gone while the other had it open.
    await phone.getByRole('button', { name: 'Save Changes' }).click()
    await expect(phone.getByText("That entry isn't there any more, or no longer counts, so nothing was saved.")).toBeVisible()
  })

  for (const javaScriptEnabled of [true, false]) {
    test(`that are wrong are struck with a reason, which their owner reads, ${javaScriptEnabled ? 'with' : 'without'} JavaScript`, async ({ browser }) => {
      const [ana, officer] = [uniqueEmail('struck'), uniqueEmail('officer')]
      add(ana)
      add(officer, '--role', 'officer')
      const what = `Painted the shed ${ana.split('@')[0]}`
      const id = await entry(ana, what, { minutes: 600 })
      const page = await somebody(browser, officer, { javaScriptEnabled })
      await page.goto(`/hours/member/${await idOf(ana)}`)
      await page.getByRole('link', { name: what }).click()
      await expect(page.getByRole('heading', { name: 'Is something wrong with this entry?' })).toBeVisible()
      await page.getByRole('button', { name: 'Take Out of the Count' }).click()
      await expect(page.getByText("Write why it doesn't count.").first()).toBeVisible()
      await page.getByLabel("Why doesn't it count?").fill('A contractor painted it.')
      // Changed under them: they are to read it again.
      await query('update members_hours set minutes = 540 where id = $1', [id])
      await page.getByRole('button', { name: 'Take Out of the Count' }).click()
      await expect(page.getByText('This entry was changed after you opened this page.', { exact: false })).toBeVisible()
      await expect(page.getByText('9 hours')).toBeVisible()
      await expect(page.getByLabel("Why doesn't it count?")).toHaveValue('A contractor painted it.')
      await page.getByRole('button', { name: 'Take Out of the Count' }).click()
      await expect(page.getByText(new RegExp(`${nameOf(officer)} took this out of the count on .*: A contractor painted it\\.`))).toBeVisible()
      await expect(page.getByRole('button', { name: 'Take Out of the Count' })).toHaveCount(0)

      const own = await somebody(browser, ana, { javaScriptEnabled })
      await own.goto('/hours')
      await expect(own.getByText('An entry of yours no longer counts.')).toBeVisible()
      await expect(own.getByText(new RegExp(`${nameOf(officer)} took this out of the count on .*: A contractor painted it\\.`)).first()).toBeVisible()
      await expect(total(own)).toHaveText(/0h.*0h/)
      await own.getByRole('link', { name: what }).click()
      await expect(own.getByText("Doesn't count")).toBeVisible()
      await arrived(own)
      for (const button of ['Save Changes', 'Delete This Entry', 'Count It Again']) await expect(own.getByRole('button', { name: button })).toHaveCount(0)

      // Struck anew since they read it, for a reason they have not read: that is shown, and nothing else comes of it.
      await query("update members_hours set struck_at = now(), struck_because = 'Nobody painted it.' where id = $1", [id])
      await page.getByRole('button', { name: 'Count It Again' }).click()
      await expect(page.getByText('Nobody painted it.')).toBeVisible()
      expect(await logged(ana)).toMatchObject([{ struck_at: expect.any(Date) }])

      // By mistake: it is put back, and that is read in the same place.
      await page.getByRole('button', { name: 'Count It Again' }).click()
      await expect(page.getByRole('button', { name: 'Take Out of the Count' })).toBeVisible()
      const both = new RegExp(`${nameOf(officer)} took this out of the count on .*: Nobody painted it\\. ${nameOf(officer)} put it back on .*\\.`)
      await expect(page.getByText(both)).toBeVisible()
      await own.goto('/hours')
      await expect(own.getByText('An entry of yours counts again.')).toBeVisible()
      await expect(own.getByText('An entry of yours no longer counts.')).toHaveCount(0)
      await expect(own.getByText(both).first()).toBeVisible()
      await expect(total(own)).toHaveText(/9h.*9h/)
    })
  }

  test('stand beside what the organization’s documents ask, in their words', async ({ page, browser }) => {
    const [ana, done, officer] = [uniqueEmail('behind'), uniqueEmail('ahead'), uniqueEmail('officer')]
    add(ana)
    add(done)
    add(officer, '--role', 'officer')
    await entry(ana, 'Opened up', { minutes: 90, kind: 'open' })
    await entry(ana, 'Weeded', { minutes: 60 })
    await entry(done, 'Opened up', { minutes: 300, kind: 'open' })
    await entry(done, 'Weeded', { minutes: 1200 })
    const some = uniqueEmail('some')
    add(some)
    await entry(some, 'Opened up', { minutes: 300, kind: 'open' })
    await entry(some, 'Weeded', { minutes: 600 })
    await signIn(page, ana)
    await page.goto('/hours')
    const asked = page.locator('section').filter({ has: page.getByRole('heading', { name: 'What your organization asks' }) })
    const one = (words: string) => asked.locator('li').filter({ hasText: words })
    await expect(one('Each member keeps the garden open 5 hours a year.')).toContainText('Still to do')
    await expect(page.getByRole('meter', { name: 'Each member keeps the garden open 5 hours a year.' })).toHaveAttribute('aria-valuetext', '1 hour, 30 minutes of 5 hours')
    await expect(one('Each member gives 10 hours a year of other work.')).toContainText('1h of 10h')
    // It goes by the season, which is not known here: neither done nor left.
    await expect(one('In the season, each member gives 2 hours a month of other work.')).toContainText("This also depends on something that isn't kept here: it is the season.")
    await expect(one('In the season, each member gives 2 hours a month of other work.')).not.toContainText(/Done|Still to do/)
    await expect(asked.getByText("Whether you've done these can't be seen here.")).toBeVisible()
    await expect(one('Each member is on a committee.')).not.toContainText(/Done|Still to do/)

    const confirmer = await somebody(browser, officer)
    await confirmer.goto('/hours/everyone')
    await expect(confirmer.getByRole('row', { name: new RegExp(nameOf(ana)) })).toContainText('Still to do')
    await expect(confirmer.getByRole('row', { name: new RegExp(nameOf(done)) })).toContainText('Done')
    // Whom it can't be told of here is neither, there and on their record, and the table says what that turns on.
    await expect(confirmer.getByRole('row', { name: new RegExp(nameOf(some)) })).toContainText('—')
    await expect(confirmer.getByText('Each member gives 20 hours of other work, unless they are on a committee.')).toBeVisible()
    const names = await confirmer.getByRole('rowheader').allInnerTexts()
    expect(names.findIndex((name) => name.includes(nameOf(ana)))).toBeLessThan(names.findIndex((name) => name.includes(nameOf(done))))
    await expect(confirmer.getByText('Each member is on a committee.')).toBeVisible()
    await confirmer.getByRole('link', { name: nameOf(some) }).click()
    await expect(confirmer.getByRole('heading', { name: nameOf(some), level: 1 })).toBeVisible()
    await expect(confirmer.locator('li').filter({ hasText: 'Each member gives 20 hours of other work, unless' })).toContainText("This also depends on something that isn't kept here: they are on a committee.")
  })

  test('are there to read, and not to add to, while a membership is on hold', async ({ page, browser }) => {
    const [ana, bo, officer] = [uniqueEmail('lapses'), uniqueEmail('asks'), uniqueEmail('officer')]
    for (const email of [ana, bo]) add(email)
    add(officer, '--role', 'officer')
    const id = await entry(ana, 'Before that')
    const theirs = await entry(bo, 'Together')
    await query("insert into members_hours_asked (tenant, entry, sub) values ('localhost', $1, $2)", [theirs, ana])
    await signIn(page, ana)
    await page.goto('/hours')
    await fill(page, { what: 'Too late' })
    await query("update members_members set status = 'lapsed' where sub = $1", [ana])
    await save(page)
    await expect(page.getByRole('alert').filter({ hasText: "you can't log hours" })).toBeVisible()
    await expect(page.getByLabel('What did you do?')).toHaveValue('Too late')
    page.on('dialog', (dialog) => dialog.accept())
    await page.goto('/hours')
    await expect(page.getByText("While your membership is on hold, you can't log hours. What you logged before is still here.")).toBeVisible()
    await expect(page.getByRole('link', { name: 'Before that' })).toBeVisible()
    // Nothing is asked of them that they can't do, nor are they sent to a form that is not there.
    await expect(page.getByText(/Still to do|What your organization asks/)).toHaveCount(0)
    for (const button of ['Save Hours', 'Add to My Hours']) await expect(page.getByRole('button', { name: button })).toHaveCount(0)
    await query('delete from members_hours where sub = $1 and id <> $2', [ana, id])
    await query("update members_hours set day = '2025-01-10' where id = $1", [id])
    await page.goto('/hours')
    await expect(page.getByText('Nothing was logged.')).toBeVisible()
    await expect(page.getByText('The form is the place to start.', { exact: false })).toHaveCount(0)
    await page.goto(`/hours/entry/${id}`)
    await expect(page.getByText('Before that')).toBeVisible()
    await expect(page.getByRole('button', { name: /Save|Delete/ })).toHaveCount(0)

    const confirmer = await somebody(browser, officer)
    await confirmer.goto(`/hours/member/${await idOf(ana)}`)
    await expect(confirmer.getByText('This membership is on hold, so no hours can be logged for it.')).toBeVisible()
    await expect(confirmer.getByRole('button', { name: 'Save Hours' })).toHaveCount(0)
  })

  for (const width of [390, 1280]) {
    test(`have something stand in for them that nothing moves under, at ${width} px`, async ({ page }) => {
      const officer = uniqueEmail(`waits-${width}`)
      add(officer, '--role', 'officer')
      await signIn(page, officer)
      await page.setViewportSize({ width, height: 900 })
      const places = () =>
        page
          .getByRole('main')
          .locator('nav a, h1, h1 + p, header ~ div a, th, td')
          .evaluateAll((elements) => elements.filter((element) => element.closest('[aria-busy]') || !element.closest('[inert]')).map((element) => Math.round(element.getBoundingClientRect().top)))
      let letGo = () => {}
      const held = new Promise<void>((resolve) => (letGo = resolve))
      await page.route(
        () => true,
        async (route) => {
          const { rsc, 'next-router-prefetch': ahead } = route.request().headers()
          if (rsc && !ahead) await held
          await route.continue()
        }
      )
      if (width < 1024) await page.getByRole('button', { name: 'Menu' }).click()
      await (width < 1024 ? page.getByRole('dialog', { name: 'Menu' }) : page.getByRole('navigation', { name: 'Members' })).getByRole('link', { name: 'Volunteer hours', exact: true }).click()
      await expect(page.getByRole('heading', { name: 'Volunteer hours', level: 1 })).toBeVisible()
      await expect(page.getByRole('dialog')).toHaveCount(0)
      await expect(page.locator('main [aria-busy=true]').first()).toBeAttached()
      const before = await places()
      expect(before.length).toBeGreaterThan(12)
      letGo()
      await expect(page.locator('main [aria-busy=true]')).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Save Hours' })).toBeVisible()
      const after = await places()
      expect(after.slice(0, before.length)).toEqual(before)
      // As it is drawn, and once its JavaScript is there.
      await page.reload()
      await expect(page.getByLabel('Day', { exact: true })).not.toHaveValue('')
      expect(await places()).toEqual(after)
    })
  }

  for (const width of [390, 768, 1100, 1500]) {
    test(`keep equal margins, and scroll nothing sideways, at ${width} px`, async ({ page }) => {
      const officer = uniqueEmail(`wide-${width}`)
      add(officer, '--role', 'officer')
      const id = await entry(officer, `A very long wordwithoutanyplacetobreakitwhichgoesonandonandonandonandonandon ${width}`, { minutes: 754 })
      await signIn(page, officer)
      await page.setViewportSize({ width, height: 900 })
      const member = `/hours/member/${await idOf(officer)}`
      for (const address of ['/hours', '/de/hours', '/ar/hours', '/hours/everyone', '/pl/hours/everyone', `/hours/entry/${id}`, member]) {
        await page.goto(address)
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
        const { overflow, start, end } = await page.evaluate(() => {
          const root = document.documentElement
          const main = document.querySelector('main')!
          const box = main.querySelector('header')!.getBoundingClientRect()
          const within = main.getBoundingClientRect()
          return { overflow: root.scrollWidth - root.clientWidth, start: Math.round(box.left - within.left), end: Math.round(within.right - box.right) }
        })
        expect(overflow, address).toBeLessThanOrEqual(0)
        // Whether somebody's share is done is on one line, however little room there is.
        if (address.endsWith('everyone')) for (const height of await page.locator('tbody td:last-child > *').evaluateAll((badges) => badges.map((badge) => badge.getBoundingClientRect().height))) expect(height, address).toBeLessThan(40)
        if (width < 1100) expect(Math.abs(start - end), address).toBeLessThanOrEqual(1)
      }
    })
  }
})

test('volunteer hours are only added up, where the organization has no documents', async ({ page }) => {
  await signIn(page, uniqueEmail('undocumented'))
  await join(page)
  await page.goto('/hours')
  await fill(page, { what: 'Swept the hall', hours: '', minutes: '1' })
  await save(page)
  await expect(toast(page, 'Logged.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'What your organization asks' })).toHaveCount(0)
  await seeToday(page)
  await expect(total(page)).toHaveText(/1m/)
  await expect(page.getByRole('heading', { name: 'What your organization asks' })).toHaveCount(0)
  await expect(page.getByText(/Still to do|Done/)).toHaveCount(0)
})
