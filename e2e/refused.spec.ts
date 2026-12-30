import { expect, type Browser, type Locator, type Page } from '@playwright/test'
import { add, apply, entry, idOf, listed, longAgo, nameOf, pick, query, somebody, today } from './garden'
import { early, test, uniqueEmail } from './people'

/**
 * Every form that can be refused, refused once: the box that is wrong is
 * marked and says what to do, somebody at a keyboard is at it, and what was
 * written in the others is still there. With JavaScript, without, and sent
 * before the page's script is there, where the page is drawn anew.
 */

const WAYS = ['with JavaScript', 'without JavaScript', 'sent before the script is there'] as const
type Way = (typeof WAYS)[number]

const main = (page: Page) => page.getByRole('main')
/** What is picked from is there twice, one of them for a browser without JavaScript: the one that is seen. */
const seen = (page: Page, role: 'radio' | 'checkbox', name: string | RegExp) => main(page).getByRole(role, { name, exact: typeof name === 'string' }).filter({ visible: true }).first()

/** Fill in a page's form and send it, in one of those ways. */
const send = async (page: Page, way: Way, path: string, button: string, fill: () => Promise<unknown>) => {
  const letGo = way === 'sent before the script is there' ? await early(page, path) : undefined
  if (!letGo) {
    await page.goto(path)
    await page.waitForLoadState('networkidle')
  }
  await fill()
  await main(page).getByRole('button', { name: button, exact: true }).first().click()
  await letGo?.()
}

const written = (says: string | RegExp) => (typeof says === 'string' ? new RegExp(`(^|\\s)${says.replace(/[.?]/g, '\\$&')}(\\s|$)`) : says)
/** The question that such an answer is one of. */
const questionOf = (answer: Locator) => answer.locator('xpath=ancestor::*[self::fieldset or @role="group" or @role="radiogroup"][1]')
/** They are at the first of its answers, and the question says why. */
const asks = async (answer: Locator, says: string) => {
  await expect(answer).toBeFocused()
  await expect(questionOf(answer)).toHaveAccessibleDescription(written(says))
}

/** They are at an answer that is marked, and says why itself. Playwright finds no text in a `noscript`, where it is without JavaScript, and what it goes by is there all the same. */
const isAtAnswer = async (answer: Locator, says: string) => {
  await expect(answer).toBeFocused()
  await expect(answer).toBeInViewport()
  await expect(answer).toHaveAttribute('aria-invalid', 'true')
  await expect(answer).toHaveAccessibleDescription(written(says))
}

for (const way of WAYS) {
  test.describe(way, () => {
    const open = (browser: Browser, email: string) => somebody(browser, email, { javaScriptEnabled: way !== 'without JavaScript' })
    /** They are at the box, it is marked, and it says why: with it for whoever hears the page, as soon as the design system's script is there, and beside it until then. */
    const isAt = async (box: Locator, says: string | RegExp) => {
      await expect(box).toBeFocused()
      await expect(box).toHaveAttribute('aria-invalid', 'true')
      // In the field itself: what is said over the form is the same, and can be out of sight.
      if (way === 'without JavaScript') await expect(box.locator('xpath=ancestor::*[descendant::label][1]').getByText(says).filter({ visible: true }).first()).toBeInViewport()
      else await expect(box).toHaveAccessibleDescription(written(says))
    }

    test('hours, a correction, and a reason why some do not count', async ({ browser }) => {
      const [ana, bo, officer] = ['wrong-ana', 'wrong-bo', 'wrong-olu'].map(uniqueEmail)
      for (const one of [ana, bo]) add(one)
      add(officer, 'Officer')
      const page = await open(browser, ana)
      const [what, hours] = [main(page).getByLabel('What did you do?'), main(page).getByLabel('Hours', { exact: true })]
      await send(page, way, '/hours', 'Save Hours', () => what.fill('Raked the leaves'))
      await isAt(hours, 'Enter how long it took.')
      await expect(what).toHaveValue('Raked the leaves')

      const id = await entry(ana, 'Turned the compost')
      await send(page, way, `/hours/entry/${id}`, 'Save Changes', async () => {
        await what.fill('Turned all of the compost')
        await hours.fill('some')
      })
      await isAt(hours, 'Enter how long it took as a number, such as 2 or 1.5.')
      await expect(hours).toHaveValue('some')
      await expect(what).toHaveValue('Turned all of the compost')

      // Bo says that they worked together, and Ana for how long.
      const his = await somebody(browser, bo)
      await his.goto(`/hours/with/${await idOf(ana)}`)
      await main(his).getByLabel('What did you do?').fill('Mended the fence')
      await main(his).getByLabel('Hours', { exact: true }).fill('2')
      await main(his).getByRole('button', { name: 'Save Hours' }).click()
      await expect(his.getByText('is asked whether', { exact: false }).first()).toBeVisible()
      const asked = main(page).locator('form').filter({ hasText: 'Mended the fence' })
      await send(page, way, '/hours', 'Add to My Hours', () => asked.getByLabel('Hours', { exact: true }).fill('some'))
      await isAt(asked.getByLabel('Hours', { exact: true }), 'Enter how long it took as a number, such as 2 or 1.5.')
      await expect(asked.getByLabel('Hours', { exact: true })).toHaveValue('some')

      const theirs = await open(browser, officer)
      await send(theirs, way, `/hours/entry/${id}`, 'Take Out of the Count', async () => {})
      await isAt(main(theirs).getByLabel("Why doesn't it count?"), "Write why it doesn't count.")
    })

    test('dues, and what is asked about them', async ({ browser }) => {
      const [ana, keeper] = ['wrong-dues', 'wrong-keeper'].map(uniqueEmail)
      add(ana)
      add(keeper, 'Treasurer')
      await longAgo(ana)
      const mine = await open(browser, ana)
      await send(mine, way, '/dues', 'Ask for Another Arrangement', async () => {})
      await isAt(main(mine).getByLabel('What would help you?'), 'Write a few words. “Later in the year” is enough.')

      const page = await open(browser, keeper)
      const place = `/dues/member/${await idOf(ana)}`
      const [amount, day, how] = [main(page).getByLabel('How much, in all'), main(page).getByLabel('Day it was paid'), main(page).getByLabel('How', { exact: true })]
      await send(page, way, place, 'Record', () => how.fill('receipt 7731'))
      await asks(seen(page, 'radio', 'Paid'), 'Choose how their dues stand.')
      await expect(how).toHaveValue('receipt 7731')
      await send(page, way, place, 'Record', async () => {
        await pick(page, 'Paid')
        await day.fill(`${Number(today().slice(0, 4)) + 1}-06-01`)
        await how.fill('receipt 7731')
      })
      await isAt(day, "That day hasn't come yet. Enter today or an earlier day.")
      await expect(seen(page, 'radio', 'Paid')).toBeChecked()
      await expect(how).toHaveValue('receipt 7731')
      // An amount that can be read in two ways is asked about.
      await send(page, way, place, 'Record', async () => {
        await pick(page, 'Paid')
        await amount.fill('0.500')
        await day.fill('')
      })
      await expect(seen(page, 'radio', '$0.50')).toBeFocused()
      await expect(amount).toHaveValue('0.500')

      // Paid part by part, it has to say which.
      await mine.goto('/dues')
      await seen(mine, 'radio', /^Each month(?! from)/).click()
      await main(mine).getByRole('button', { name: 'Choose This Way' }).click()
      await expect(main(mine).getByText('Saved.')).toBeVisible()
      await send(page, way, place, 'Record', async () => {
        await pick(page, 'Paid')
        await amount.fill('$2')
      })
      await asks(main(page).getByRole('checkbox').filter({ visible: true }).first(), 'Choose at least one month, or the whole year.')
      await expect(amount).toHaveValue('$2')
    })

    test('a membership, and a reminder', async ({ browser }) => {
      const [ana, officer] = ['wrong-status', 'wrong-officer'].map(uniqueEmail)
      add(ana)
      add(officer, 'Officer')
      await longAgo(ana)
      const page = await open(browser, officer)
      await send(page, way, `/status/member/${await idOf(ana)}`, 'Save the Change', () => pick(page, 'Compost Committee'))
      await isAt(main(page).getByLabel('Why?'), /Write why\. They read it\./)
      await expect(seen(page, 'checkbox', /^Compost Committee/)).toBeChecked()

      await send(page, way, '/reminders/hours', 'Send a Reminder', () => main(page).getByLabel('A line of your own').fill('Come by on Sunday'))
      await asks(main(page).getByRole('checkbox').filter({ visible: true }).first(), 'Choose at least one member.')
      await expect(main(page).getByLabel('A line of your own')).toHaveValue('Come by on Sunday')
    })

    test('a profile, and when somebody is free', async ({ browser }) => {
      const ana = uniqueEmail('wrong-profile')
      add(ana)
      const page = await open(browser, ana)
      const [about, skills] = [main(page).getByLabel('About You'), main(page).getByLabel('What can you help with?')]
      await send(page, way, '/profile', 'Save Profile', async () => {
        await about.fill('a'.repeat(1001))
        await skills.fill('Bees')
      })
      await expect(about).toBeFocused()
      await expect(about).toHaveAttribute('aria-invalid', 'true')
      await expect(about).toHaveValue('a'.repeat(1001))
      await expect(skills).toHaveValue('Bees')

      await send(page, way, '/availability', 'Save Your Times', () => pick(page, 'Work days and other volunteering'))
      await expect(seen(page, 'checkbox', 'Mornings')).toBeFocused()
      await expect(main(page).getByRole('group', { name: 'When are you usually free?' })).toHaveAccessibleDescription(/Choose at least one time when you're usually free\.$/)
      await expect(seen(page, 'checkbox', 'Work days and other volunteering')).not.toBeChecked()
      await expect(seen(page, 'checkbox', 'Meetings')).toBeChecked()
      await send(page, way, '/availability', 'Save Your Times', async () => {
        for (const words of ['Evenings', 'Work days and other volunteering', 'Meetings']) await pick(page, words)
      })
      await isAtAnswer(seen(page, 'checkbox', 'Meetings'), 'Choose at least one.')
      await expect(seen(page, 'checkbox', 'Evenings')).toBeChecked()
    })

    test('an application, and what an applicant has done', async ({ browser }) => {
      const [bo, officer] = ['wrong-applies', 'wrong-reads'].map(uniqueEmail)
      add(officer, 'Officer')
      const his = await open(browser, bo)
      const why = main(his).getByLabel('Why do you want to be a member?')
      await send(his, way, '/join', 'Hand In Your Application', () => why.fill('To grow food.'))
      await expect(main(his).getByText('3 questions still need an answer.')).toBeVisible()
      await asks(seen(his, 'radio', 'Yes'), 'This needs an answer.')
      await expect(why).toHaveValue('To grow food.')
      await seen(his, 'radio', 'No').click()
      await seen(his, 'radio', 'Gardening').click()
      await why.fill('')
      await main(his).getByRole('button', { name: 'Hand In Your Application' }).click()
      await expect(main(his).getByText('2 questions still need an answer.')).toBeVisible()
      await isAt(why, 'This needs an answer.')
      await expect(seen(his, 'radio', 'Gardening')).toBeChecked()
      await why.fill('To grow food.')
      await seen(his, 'checkbox', 'I understand that members come to the meeting each month.').click()
      await main(his).getByRole('button', { name: 'Hand In Your Application' }).click()
      await expect(his.getByText(/^You asked to join on /)).toBeVisible()

      const page = await open(browser, officer)
      const time = main(page).getByLabel('The time the applicant has volunteered')
      await send(page, way, `/applicants/${encodeURIComponent(bo)}`, 'Save', async () => {
        await pick(page, 'Yes')
        await time.fill('two')
      })
      await isAt(time, 'Enter a number, such as 2 or 1.5.')
      await expect(time).toHaveValue('two')
      await expect(main(page).locator('label').filter({ hasText: 'Yes' }).locator('input').first()).toBeChecked()
      await time.fill('1,5')
      await main(page).getByRole('button', { name: 'Save' }).click()
      await expect(time).toHaveValue('1.5')
    })

    test('an invitation to advise, and the address of somebody who was invited', async ({ browser }) => {
      const [ana, officer, bea, ben] = ['wrong-member', 'wrong-invites', 'wrong-bea', 'wrong-ben'].map(uniqueEmail)
      add(ana)
      add(officer, 'Officer')
      const page = await open(browser, officer)
      const [name, email] = [main(page).getByLabel('Name'), main(page).getByLabel('Email address')]
      const from = main(page).getByLabel("The organization they're from")
      const ask = (address: string) => async () => {
        await name.fill('Rosa Lind')
        await email.fill(address)
        await from.fill('Maple Land Trust')
      }
      const isThere = async (address: string) => {
        for (const [box, says] of [[name, 'Rosa Lind'], [email, address], [from, 'Maple Land Trust']] as const) await expect(box).toHaveValue(says)
      }
      await send(page, way, '/advisors', 'Invite', ask(ana))
      await isAt(email, "They're a member already.")
      await isThere(ana)
      // An address that a browser takes, and nobody could write to.
      await send(page, way, '/advisors', 'Invite', ask('rosa@maple'))
      await isAt(email, 'Enter the whole email address, such as ana@example.com.')
      await isThere('rosa@maple')
      // It is about no box: said under the button.
      await send(page, way, '/advisors', 'Invite', ask('bounces@example.com'))
      await expect(main(page).getByText("The invitation couldn't be sent. Try again.")).toBeInViewport()
      await isThere('bounces@example.com')
      // What a browser sees by itself, it says in its own words, and takes them there.
      await send(page, way, '/advisors', 'Invite', () => from.fill('Maple Land Trust'))
      await expect(name).toBeFocused()
      await expect(from).toHaveValue('Maple Land Trust')

      const [id] = [await listed(bea), await listed(ben)]
      await send(page, way, `/roll/${id}`, 'Save', async () => {
        await name.fill('Bea R. Cole')
        await email.fill(ben)
      })
      await isAt(email, 'Somebody else on the list has that address. Each person signs in with their own.')
      await expect(name).toHaveValue('Bea R. Cole')
      await expect(email).toHaveValue(ben)
      expect((await query('select name, email from members_roll where id = $1', [id]))[0]).toEqual({ name: nameOf(bea), email: bea })
      await email.fill(`new-${bea}`)
      await main(page).getByRole('button', { name: 'Save' }).click()
      await expect(page).toHaveURL('/roll')
      expect((await query('select name, email from members_roll where id = $1', [id]))[0]).toEqual({ name: 'Bea R. Cole', email: `new-${bea}` })
    })

    test('a change of the application, with why', async ({ browser }) => {
      const officer = uniqueEmail('wrong-form')
      add(officer, 'Officer')
      const page = await open(browser, officer)
      await page.goto('/application-form')
      const allow = main(page).getByRole('link', { name: 'Go to Procedure to Allow It' })
      if (await allow.isVisible()) await allow.click()
      await main(page).getByRole('button', { name: /^Change It/ }).click()
      const message = main(page).getByLabel('What did you change, and why?')
      await expect(message).toBeVisible()
      await send(page, way, '/application-form', 'Send for Approval', () => message.fill('We need more help.'))
      await expect(main(page).getByText("That's what it says already. Change something first.")).toBeInViewport()
      await expect(message).toHaveValue('We need more help.')
      // A question without its words is stopped by the browser.
      await send(page, way, '/application-form/new-question', 'Save', () => main(page).getByLabel('More about it').fill('We plan by it.'))
      await expect(main(page).getByLabel('The question')).toBeFocused()
      await expect(main(page).getByLabel('More about it')).toHaveValue('We plan by it.')
    })
  })
}
