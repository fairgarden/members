import { expect, type Browser, type BrowserContextOptions, type Page } from '@playwright/test'
import { add, GARDEN, query, somebody as inside } from './garden'
import { arrived, goRefer, signIn, test, uniqueEmail } from './people'

const kept = (email: string) => query('select usual, times, purposes from members_availability where sub = $1', [email])
/** What somebody said a while ago. */
const said = (email: string, { usual = ['weekday-evenings'], times = [] as unknown[], volunteering = null as unknown, months = 0 } = {}) =>
  query(`insert into members_availability (tenant, sub, usual, times, purposes, looked_over_at, volunteering) values ('localhost', $1, $2, $3, '["meetings","volunteering"]', now() - $4 * interval '1 month', $5::jsonb)`, [email, JSON.stringify(usual), JSON.stringify(times), months, volunteering && JSON.stringify(volunteering)])

const somebody = async (browser: Browser, email: string, options: BrowserContextOptions = {}) => {
  add(email)
  return inside(browser, email, options)
}

const group = (page: Page, name: string) => page.getByRole('group', { name, exact: true })
/** A part of a day, on some days. */
const part = (page: Page, days: string, name: string) => group(page, days).getByRole('checkbox', { name, exact: true })
/** One of the times somebody writes down, by which one it is. */
const time = (page: Page, nth: number) => group(page, `Time ${nth}`)
const save = (page: Page) => page.getByRole('main').getByRole('button', { name: 'Save Your Times', exact: true }).last().click()
const toast = (page: Page, says: string) => page.getByRole('region', { name: 'Notifications' }).getByText(says)
const title = (page: Page) => page.getByRole('heading', { level: 1, name: "When you're free", exact: true }).last()

test.describe('when somebody is free', () => {
  test.use({ baseURL: GARDEN })

  test('is said with a touch, or to the half hour, and taken back', async ({ browser }) => {
    const ana = uniqueEmail('evenings')
    const page = await somebody(browser, ana)
    await page.goto('/profile')
    await page.getByRole('main').getByRole('link', { name: "Say When You're Free" }).click()
    await expect(page).toHaveURL('/availability')
    await arrived(page)
    await expect(title(page)).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Members' }).locator('[aria-current]')).toHaveText(["When you're free"])
    await expect(page.getByText('Nobody sees what you say here.', { exact: false })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Delete Your Times' })).toHaveCount(0)

    // Nothing said is nothing to save, and they are taken to where to say it.
    await save(page)
    // Said under the question, with the mark that a box's error has.
    const question = page.getByRole('group', { name: 'When are you usually free?' })
    await expect(question).toHaveAccessibleDescription(/Choose at least one time when you're usually free\.$/)
    await expect(page.locator('#usual-needs svg')).toBeVisible()
    await expect(part(page, 'Monday to Friday', 'Mornings')).toBeFocused()
    await part(page, 'Monday to Friday', 'Evenings').click()
    await part(page, 'Saturday', 'Mornings').click()
    await expect(page.locator('#usual-needs')).toHaveCount(0)
    await save(page)
    await expect(toast(page, 'Saved.')).toBeVisible()
    expect(await kept(ana)).toEqual([{ usual: ['weekday-evenings', 'saturday-mornings'], times: [], purposes: ['meetings', 'volunteering'] }])
    await expect(page.getByText('You last looked it over on', { exact: false })).toBeVisible()

    // The exact times are out of the way until somebody wants them.
    await expect(time(page, 1)).toBeHidden()
    await page.getByRole('button', { name: 'Exact times' }).click()
    await time(page, 1).getByRole('checkbox', { name: 'Thursday' }).click()
    await time(page, 1).getByLabel('From').fill('17:30')
    await time(page, 1).getByLabel('Until').fill('17:00')
    await page.getByRole('button', { name: 'Add Another Time' }).click()
    await expect(time(page, 2).getByRole('checkbox', { name: 'Monday' })).toBeFocused()
    // What is in the first is still there.
    await expect(time(page, 1).getByLabel('From')).toHaveValue('17:30')
    await time(page, 2).getByLabel('From').fill('13:00')
    await save(page)
    await expect(time(page, 1).getByText('Enter a time later than the one in “From”.')).toBeVisible()
    await expect(time(page, 1).getByLabel('Until')).toBeFocused()
    await expect(time(page, 2).getByRole('group', { name: 'On which days?' })).toHaveAccessibleDescription('Choose at least one day.')
    await expect(time(page, 2).getByText('Choose at least one day.').locator('..').locator('svg')).toBeVisible()
    await expect(time(page, 2).getByText('Enter a time, such as 6:30 PM.')).toBeVisible()
    await time(page, 1).getByLabel('Until').fill('19:00')
    await expect(time(page, 1).getByText('Enter a time later than the one in “From”.')).toHaveCount(0)
    await page.getByRole('button', { name: 'Remove Time 2' }).click()
    await expect(time(page, 2)).toHaveCount(0)
    await page.getByRole('checkbox', { name: 'Work days and other volunteering' }).click()
    await save(page)
    await expect(toast(page, 'Saved.').last()).toBeVisible()
    await expect.poll(() => kept(ana)).toEqual([{ usual: ['weekday-evenings', 'saturday-mornings'], times: [{ days: ['thursday'], from: '17:30', to: '19:00' }], purposes: ['meetings'] }])

    // With exact times they are open to begin with.
    await page.reload()
    await expect(time(page, 1).getByLabel('Until')).toHaveValue('19:00')
    await expect(part(page, 'Monday to Friday', 'Evenings')).toBeChecked()
    await expect(page.getByRole('checkbox', { name: 'Work days and other volunteering' })).not.toBeChecked()

    await page.getByRole('button', { name: 'Delete Your Times' }).click()
    await expect(page.getByRole('button', { name: 'Delete Your Times' })).toHaveCount(0)
    await expect(part(page, 'Monday to Friday', 'Evenings')).not.toBeChecked()
    expect(await kept(ana)).toEqual([])
  })

  test('takes a half hour and nothing between, and opens where something is wrong', async ({ browser }) => {
    const bo = uniqueEmail('minutes')
    const page = await somebody(browser, bo)
    await page.goto('/availability')
    await page.getByRole('button', { name: 'Exact times' }).click()
    await time(page, 1).getByRole('checkbox', { name: 'Sunday' }).click()
    await time(page, 1).getByLabel('From').fill('09:10')
    await time(page, 1).getByLabel('Until').fill('11:00')
    await page.getByRole('button', { name: 'Exact times' }).click()
    await expect(time(page, 1)).toBeHidden()
    await save(page)
    await expect(time(page, 1).getByText('Enter a time on the hour or at half past, such as 6:30 PM.')).toBeVisible()
    await expect(time(page, 1).getByLabel('From')).toBeFocused()
    await time(page, 1).getByLabel('From').fill('10:30')
    // Until midnight is until the day is over; and before it began, the service says so.
    await time(page, 1).getByLabel('Until').fill('10:00')
    await page.getByRole('button', { name: 'Exact times' }).click()
    await expect(time(page, 1)).toBeHidden()
    await save(page)
    await expect(time(page, 1).getByText('Enter a time later than the one in “From”.')).toBeVisible()
    await expect(time(page, 1).getByLabel('Until')).toBeFocused()
    await time(page, 1).getByLabel('Until').fill('00:00')
    await time(page, 1).getByLabel('Until').press('Enter')
    await expect(toast(page, 'Saved.')).toBeVisible()
    expect(await kept(bo)).toEqual([{ usual: [], times: [{ days: ['sunday'], from: '10:30', to: '24:00' }], purposes: ['meetings', 'volunteering'] }])
  })

  test('stays in the form through a link and Back, a lost connection and an ended session', async ({ browser }) => {
    const cy = uniqueEmail('begins')
    const page = await somebody(browser, cy)
    const context = page.context()
    await page.goto('/availability')
    await part(page, 'Sunday', 'Afternoons').click()
    await page.getByRole('button', { name: 'Exact times' }).click()
    await time(page, 1).getByRole('checkbox', { name: 'Friday' }).click()
    await time(page, 1).getByLabel('From').fill('07:00')
    await goRefer(page)
    await expect(page).toHaveURL('/referrals')
    await arrived(page)
    await page.goBack()
    await expect(page).toHaveURL('/availability')
    await arrived(page)
    await expect(page.getByText('Not saved yet.')).toBeVisible()
    await expect(part(page, 'Sunday', 'Afternoons')).toBeChecked()
    await expect(time(page, 1).getByLabel('From')).toHaveValue('07:00')
    await time(page, 1).getByLabel('Until').fill('08:30')

    await context.setOffline(true)
    await save(page)
    await expect(page.getByRole('alert').filter({ hasText: "It didn't get through." })).toHaveCount(1)
    await context.setOffline(false)
    const cookies = await context.cookies()
    await context.clearCookies()
    await save(page)
    await expect(page.getByRole('alert').filter({ hasText: "You're signed out." })).toHaveCount(1)
    await context.addCookies(cookies)
    await save(page)
    await expect(toast(page, 'Saved.')).toBeVisible()
    expect(await kept(cy)).toEqual([{ usual: ['sunday-afternoons'], times: [{ days: ['friday'], from: '07:00', to: '08:30' }], purposes: ['meetings', 'volunteering'] }])
  })

  test('is said without JavaScript as well: another time, one less, what is wrong, and all of it taken back', async ({ browser }) => {
    const dee = uniqueEmail('plain')
    const page = await somebody(browser, dee, { javaScriptEnabled: false })
    await page.goto('/availability')
    await part(page, 'Saturday', 'Afternoons').check()
    // Nothing is folded away, for nothing would open it.
    await time(page, 1).getByRole('checkbox', { name: 'Tuesday' }).check()
    await time(page, 1).getByLabel('From').fill('18:00')
    await page.getByRole('button', { name: 'Add Another Time' }).click()
    await expect(page.getByText("Couldn't save.")).toHaveCount(0)
    await expect(time(page, 1).getByRole('checkbox', { name: 'Tuesday' })).toBeChecked()
    await expect(time(page, 1).getByLabel('From')).toHaveValue('18:00')
    await expect(time(page, 2).getByLabel('From')).toBeFocused()
    await time(page, 2).getByRole('checkbox', { name: 'Wednesday' }).check()
    await time(page, 2).getByLabel('From').fill('19:00')
    await time(page, 2).getByLabel('Until').fill('20:30')
    // The first is not done yet: Enter saves, and takes nothing away.
    await time(page, 2).getByLabel('Until').press('Enter')
    await expect(page.getByText("Couldn't save.")).toBeVisible()
    await expect(time(page, 1).getByText('Enter a time, such as 6:30 PM.')).toBeVisible()
    await expect(time(page, 1).getByLabel('Until')).toBeFocused()
    await expect(part(page, 'Saturday', 'Afternoons')).toBeChecked()
    expect(await kept(dee)).toEqual([])
    await page.getByRole('button', { name: 'Remove Time 1' }).click()
    await expect(time(page, 2)).toHaveCount(0)
    await expect(time(page, 1).getByRole('checkbox', { name: 'Wednesday' })).toBeChecked()
    await save(page)
    await expect(page.getByText('Saved.')).toBeVisible()
    expect(await kept(dee)).toEqual([{ usual: ['saturday-afternoons'], times: [{ days: ['wednesday'], from: '19:00', to: '20:30' }], purposes: ['meetings', 'volunteering'] }])

    // Signed out meanwhile, what they said is still on the page.
    const cookies = await page.context().cookies()
    await page.goto('/availability')
    await part(page, 'Sunday', 'Mornings').check()
    await page.context().clearCookies()
    await save(page)
    await expect(page.getByText("You're signed out.", { exact: false })).toBeVisible()
    await expect(part(page, 'Sunday', 'Mornings')).toBeChecked()
    await page.context().addCookies(cookies)
    await page.goto('/availability')
    await page.getByRole('button', { name: 'Delete Your Times' }).click()
    await expect(page).toHaveURL('/availability')
    await expect(part(page, 'Saturday', 'Afternoons')).not.toBeChecked()
    expect(await kept(dee)).toEqual([])
  })

  test.describe('to volunteer, where that is not when they are free for meetings', () => {
    const isDifferent = (page: Page) => page.getByRole('checkbox', { name: 'My times for volunteering are different' })
    const set = (page: Page, name: string) => page.getByRole('group', { name, exact: true })
    const [either, meetings, volunteering] = ['When are you usually free?', 'When are you free for meetings?', 'When are you free to volunteer?']
    const day = (page: Page, of: string, days: string, name: string) => set(page, of).getByRole('group', { name: days, exact: true }).getByRole('checkbox', { name, exact: true })
    const both = (email: string) => query('select usual, times, purposes, volunteering from members_availability where sub = $1', [email])

    test('is asked for with a touch, begins as those are, and is let go as it is saved', async ({ browser }) => {
      const ina = uniqueEmail('both')
      const page = await somebody(browser, ina)
      await page.goto('/availability')
      await part(page, 'Monday to Friday', 'Evenings').click()
      // Of whoever comes to one of the two there is nothing to ask.
      await page.getByRole('checkbox', { name: 'Meetings', exact: true }).click()
      await expect(isDifferent(page)).toBeHidden()
      await page.getByRole('checkbox', { name: 'Meetings', exact: true }).click()
      await expect(set(page, volunteering)).toHaveCount(0)
      await isDifferent(page).click()
      await expect(set(page, either)).toHaveCount(0)
      await expect(day(page, meetings, 'Monday to Friday', 'Evenings')).toBeChecked()
      await expect(day(page, volunteering, 'Monday to Friday', 'Evenings')).toBeChecked()
      await day(page, volunteering, 'Monday to Friday', 'Evenings').click()

      // Each has to have a time in it, and says so itself.
      await save(page)
      await expect(set(page, volunteering)).toHaveAccessibleDescription(/Choose at least one time when you're usually free\.$/)
      await expect(set(page, meetings)).not.toHaveAccessibleDescription(/Choose at least one time/)
      await expect(day(page, volunteering, 'Monday to Friday', 'Mornings')).toBeFocused()
      await day(page, volunteering, 'Saturday', 'Mornings').click()
      await set(page, volunteering).getByRole('button', { name: 'Exact times' }).click()
      const time1 = set(page, volunteering).getByRole('group', { name: 'Time 1', exact: true })
      await time1.getByRole('checkbox', { name: 'Sunday' }).click()
      await time1.getByLabel('From').fill('10:00')
      await time1.getByLabel('Until').fill('12:00')

      // Put away and asked for again, it is as it was; and through a link and Back.
      await isDifferent(page).click()
      await expect(set(page, volunteering)).toHaveCount(0)
      await expect(set(page, either)).toBeVisible()
      await isDifferent(page).click()
      await expect(time1.getByLabel('From')).toHaveValue('10:00')
      await expect(day(page, volunteering, 'Saturday', 'Mornings')).toBeChecked()
      await goRefer(page)
      await expect(page).toHaveURL('/referrals')
      await arrived(page)
      await page.goBack()
      await arrived(page)
      await expect(page.getByText('Not saved yet.')).toBeVisible()
      await expect(time1.getByLabel('Until')).toHaveValue('12:00')

      await save(page)
      await expect(toast(page, 'Saved.')).toBeVisible()
      const said = { usual: ['weekday-evenings'], times: [], purposes: ['meetings', 'volunteering'] }
      expect(await both(ina)).toEqual([{ ...said, volunteering: { usual: ['saturday-mornings'], times: [{ days: ['sunday'], from: '10:00', to: '12:00' }] } }])
      await page.reload()
      await arrived(page)
      await expect(isDifferent(page)).toBeChecked()
      await expect(time1.getByLabel('From')).toHaveValue('10:00')
      await expect(set(page, meetings).getByRole('group', { name: 'Time 1', exact: true })).toBeHidden()

      await isDifferent(page).click()
      expect(await both(ina)).toMatchObject([{ volunteering: { usual: ['saturday-mornings'] } }])
      await save(page)
      await expect(toast(page, 'Saved.').last()).toBeVisible()
      await expect.poll(() => both(ina)).toEqual([{ ...said, volunteering: null }])
      // The same for both after all is once for both, on the page as well.
      await isDifferent(page).click()
      await expect(day(page, volunteering, 'Monday to Friday', 'Evenings')).toBeChecked()
      await save(page)
      await expect(set(page, volunteering)).toHaveCount(0)
      await expect(set(page, either)).toBeVisible()
      await expect(isDifferent(page)).not.toBeChecked()
      expect(await both(ina)).toEqual([{ ...said, volunteering: null }])
    })

    test('is said without JavaScript as well: on the page after they ticked it', async ({ browser }) => {
      const jo = uniqueEmail('plain-both')
      const page = await somebody(browser, jo, { javaScriptEnabled: false })
      await page.goto('/availability')
      await part(page, 'Saturday', 'Afternoons').check()
      await page.getByRole('checkbox', { name: 'Work days and other volunteering' }).uncheck()
      await expect(isDifferent(page)).toBeHidden()
      await page.getByRole('checkbox', { name: 'Work days and other volunteering' }).check()
      await isDifferent(page).check()
      await save(page)
      await expect(page.getByText('Not saved yet.')).toBeVisible()
      await expect(page.getByText("Say when you're free to volunteer, at the end of the form.", { exact: false })).toBeVisible()
      expect(await both(jo)).toEqual([])
      await expect(day(page, meetings, 'Saturday', 'Afternoons')).toBeChecked()
      await day(page, volunteering, 'Saturday', 'Afternoons').uncheck()
      await set(page, volunteering).getByRole('button', { name: 'Add Another Time' }).click()
      const time2 = set(page, volunteering).getByRole('group', { name: 'Time 2', exact: true })
      await expect(time2.getByLabel('From')).toBeFocused()
      await expect(set(page, meetings).getByRole('group', { name: 'Time 2', exact: true })).toHaveCount(0)
      await time2.getByRole('checkbox', { name: 'Friday' }).check()
      await time2.getByLabel('From').fill('13:00')
      await save(page)
      await expect(time2.getByLabel('Until')).toBeFocused()
      await time2.getByLabel('Until').fill('15:00')
      await save(page)
      await expect(page.getByText('Saved.')).toBeVisible()
      const said = { usual: ['saturday-afternoons'], times: [], purposes: ['meetings', 'volunteering'] }
      expect(await both(jo)).toEqual([{ ...said, volunteering: { usual: [], times: [{ days: ['friday'], from: '13:00', to: '15:00' }] } }])
      await isDifferent(page).uncheck()
      await save(page)
      await expect(page.getByText('Saved.')).toBeVisible()
      await expect(set(page, volunteering)).toHaveCount(0)
      expect(await both(jo)).toEqual([{ ...said, volunteering: null }])
    })
  })

  for (const javaScriptEnabled of [true, false])
    test(`is asked about once it is half a year old, on the first page and in the form, ${javaScriptEnabled ? 'with' : 'without'} JavaScript`, async ({ browser }) => {
      const [eli, fay] = [uniqueEmail('long-ago'), uniqueEmail('lately')]
      const page = await somebody(browser, eli, { javaScriptEnabled })
      await said(eli, { months: 7 })
      const asks = page.getByRole('main').getByText('Are you still free at the times you said?').filter({ visible: true })
      await page.goto('/')
      await expect(asks.first()).toBeVisible()
      await page.goto('/events/reminders')
      await expect(asks).toHaveCount(1)
      await page.getByRole('main').getByRole('link', { name: 'Look It Over' }).click()
      await expect(page).toHaveURL('/availability')
      await arrived(page)
      await expect(page.getByText('Is this still right?')).toBeVisible()
      await page.getByRole('button', { name: "It's Still Right" }).click()
      await expect(javaScriptEnabled ? toast(page, 'Saved.') : page.getByText('Saved.')).toBeVisible()
      await expect(page.getByText('Is this still right?')).toHaveCount(0)
      expect(await query(`select usual, looked_over_at > now() - interval '1 hour' as "isLookedOver" from members_availability where sub = $1`, [eli])).toEqual([{ usual: ['weekday-evenings'], isLookedOver: true }])
      await page.goto('/events/reminders')
      await expect(asks).toHaveCount(0)

      // Nobody is asked who said it lately, or never did.
      const other = await somebody(browser, fay, { javaScriptEnabled })
      await other.goto('/events/reminders')
      await expect(other.getByText('Are you still free at the times you said?')).toHaveCount(0)
      await said(fay, { months: 5 })
      await other.reload()
      await expect(other.getByText('Are you still free at the times you said?')).toHaveCount(0)
    })

  test('is theirs to say on hold as well, and the page says that they are not counted then', async ({ browser }) => {
    const gus = uniqueEmail('on-hold')
    const page = await somebody(browser, gus)
    await query("update members_members set status = 'lapsed' where sub = $1", [gus])
    await page.goto('/availability')
    await expect(page.getByText("While your membership is on hold, you're not counted.", { exact: false })).toBeVisible()
    await part(page, 'Saturday', 'Mornings').click()
    await save(page)
    await expect(toast(page, 'Saved.')).toBeVisible()
    expect(await kept(gus)).toMatchObject([{ usual: ['saturday-mornings'] }])
  })

  for (const javaScriptEnabled of [true, false])
    test(`fits a small phone, and reads from right to left, ${javaScriptEnabled ? 'with' : 'without'} JavaScript`, async ({ browser }) => {
      const hal = uniqueEmail('small')
      const page = await somebody(browser, hal, { javaScriptEnabled, viewport: { width: 320, height: 568 } })
      await said(hal, { usual: ['weekday-evenings'], times: [{ days: ['thursday'], from: '17:30', to: '19:00' }], volunteering: { usual: ['saturday-mornings'], times: [{ days: ['sunday'], from: '10:00', to: '11:30' }] }, months: 7 })
      for (const language of ['', '/ar', '/ur', '/de', '/ru', '/bn', '/ht']) {
        await page.goto(`${language}/availability`)
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), language).toBeLessThanOrEqual(0)
        // Whatever is pressed is big enough for a thumb, itself or with its words.
        const small = await page.locator('main form').first().locator('button, [role=checkbox], input:not([type=hidden])').filter({ visible: true }).evaluateAll((all) =>
          all.flatMap((one) => {
            // Behind the design system's own box, for the form to send.
            if (one.closest('[aria-hidden=true]') || one.matches('[aria-hidden=true]')) return []
            one.scrollIntoView({ block: 'center', behavior: 'instant' })
            const { left, top, width, height } = one.getBoundingClientRect()
            const isIts = (hit: Element | null) =>
              hit !== null && (one.contains(hit) || hit.closest('label')?.contains(one) || [...((one as HTMLInputElement).labels ?? [])].some((label) => label.contains(hit) || label.parentElement === hit))
            // How far from top to bottom a press lands on it. Of words on two lines, the box is beside the first.
            const middle = top + height / 2
            const high = Array.from({ length: 97 }, (_, nth) => middle - 48 + nth).filter((at) => isIts(document.elementFromPoint(left + width / 2, at))).length
            return high >= 43 ? [] : [`${one.outerHTML.slice(0, 200)} is ${high} high`]
          })
        )
        expect(small, language).toEqual([])
      }
      await page.goto('/ar/availability')
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
      const [box, words] = [page.locator('[name="from-0"]'), page.getByRole('heading', { level: 1 })]
      const [from, to] = [await box.boundingBox(), await page.locator('[name="to-0"]').boundingBox()]
      expect(await words.evaluate((one) => getComputedStyle(one).direction)).toBe('rtl')
      // Side by side the end comes after the beginning, as it is read; or under it.
      expect(to!.x < from!.x || to!.y > from!.y).toBe(true)
    })
})
