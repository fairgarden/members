import { expect, type Page } from '@playwright/test'
import { add, apply, entry, idOf, listed, longAgo, nameOf, pick, query, somebody, today } from './garden'
import { early, test, uniqueEmail } from './people'

/** What somebody types, picks and presses before the page's scripts are there, as on a slow phone: none of it is lost once they come. */

const main = (page: Page) => page.getByRole('main')
const box = (page: Page, label: string | RegExp) => main(page).getByLabel(label, { exact: typeof label === 'string' })
const press = (page: Page, name: string | RegExp) => main(page).getByRole('button', { name, exact: typeof name === 'string' }).first().click()
/** Whether one is picked, by what the browser has and by what is drawn. */
const isPicked = async (page: Page, role: 'radio' | 'checkbox', name: string | RegExp, checked = true, nth = 0) =>
  expect(main(page).getByRole(role, { name, exact: typeof name === 'string' }).nth(nth)).toBeChecked({ checked })

/** What of a page can be typed in or picked as it is, by the name of each. A `Select` opens once its script is there, and has nothing to lose before. */
const usable = async (page: Page) => {
  const names = await main(page)
    .locator('input:not([type=hidden]), textarea, select, [contenteditable=true], [role=switch]')
    .evaluateAll((all) => all.filter((one) => !one.closest('[inert]') && one.getClientRects().length > 0 && !(one as HTMLInputElement).disabled && !((one as HTMLInputElement).type === 'text' && one.ariaHidden === 'true')).map((one) => one.getAttribute('name') ?? one.getAttribute('type') ?? one.tagName))
  return [...new Set(names)].sort()
}

const HOURS = ['what', 'hours', 'minutes', 'day', 'start', 'kind']

test('each page that has something to type in or pick before that is tried here', async ({ browser }) => {
  test.slow()
  const [olu, maya, bo, zed] = ['slow-olu', 'slow-maya', 'slow-bo', 'slow-zed'].map(uniqueEmail)
  add(olu, 'Officer', 'Treasurer')
  add(maya)
  await longAgo(maya)
  // As many as it takes for a list to have a box to find somebody by.
  for (let nth = 0; nth < 10; nth += 1) await query(`insert into members_members (tenant, sub, email, name, status) values ('localhost', $1, $1, $2, 'active')`, [uniqueEmail(`slow-many-${nth}`), `Neighbor ${'abcdefghij'[nth]}`])
  const his = await somebody(browser, bo)
  await apply(his)
  const [page, id, own, theirs, zeds] = [await somebody(browser, olu), await idOf(maya), await entry(olu, 'Dug'), await entry(maya, 'Raked'), await listed(zed)]
  await page.goto('/application-form')
  await main(page).getByRole('link', { name: 'Go to Procedure to Allow It' }).click()
  await press(page, 'Change It')
  await expect(main(page).getByRole('button', { name: 'Send for Approval' })).toBeVisible()

  const something: Record<string, string[]> = {
    '/profile': ['bio', 'skills', 'notice', 'ways', 'showsRoles', 'showsSince', 'showsWork'],
    '/availability': ['usual', 'purposes', 'other-times'],
    '/hours': [...HOURS, 'search', 'with'],
    [`/hours/with/${id}`]: [...HOURS, 'search', 'with'],
    [`/hours/member/${id}`]: HOURS,
    [`/hours/entry/${own}`]: HOURS,
    [`/hours/entry/${theirs}`]: ['because'],
    '/dues': ['words', 'way'],
    [`/dues/member/${id}`]: ['state', 'amount', 'day', 'how', 'way'],
    [`/status/member/${id}`]: ['status', 'committees', 'because'],
    '/reminders/hours': ['to', 'words', 'line'],
    '/list': ['search'],
    '/advisors': ['name', 'email', 'organization'],
    '/application-form': ['message'],
    '/application-form/1': ['words'],
    '/application-form/new-question': ['asks', 'answer', 'required', 'help'],
    '/application-form/new-heading': ['heading'],
    '/application-form/new-words': ['words'],
    [`/roll/${zeds}`]: ['name', 'email'],
    [`/applicants/${encodeURIComponent(bo)}`]: ['fact.is-who-it-is-for', 'fact.applicant-hours', 'fact.vouched-by-member'],
  }
  const nothing = ['/', '/hours/everyone', '/dues/everyone', '/dues/totals', '/status', '/committees', '/events/reminders', '/referrals', '/friends', '/tag', '/policy', '/roll', '/applicants', `/list/${id}`]
  const found: Record<string, string[]> = {}
  for (const path of [...Object.keys(something), ...nothing]) {
    const other = await page.context().newPage()
    await early(other, path)
    found[path] = await usable(other)
    await other.close()
  }
  expect(found).toEqual(Object.fromEntries([...Object.entries(something), ...nothing.map((path) => [path, []] as const)].map(([path, names]) => [path, [...names].sort()])))
})

test('the cursor stays in the box, with what is picked out in it', async ({ browser }) => {
  test.slow()
  const [olu, maya, bo] = ['slow-olu', 'slow-maya', 'slow-bo'].map(uniqueEmail)
  add(olu, 'Officer', 'Treasurer')
  add(maya)
  const his = await somebody(browser, bo)
  const page = await somebody(browser, olu)
  const [id, own] = [await idOf(maya), await entry(olu, 'Dug')]
  const places: [Page, string, string | RegExp][] = [
    [page, '/profile', 'About You'],
    [page, '/profile', 'What can you help with?'],
    [page, '/hours', 'What did you do?'],
    [page, `/hours/entry/${own}`, 'What did you do?'],
    [page, '/dues', 'What would help you?'],
    [page, `/dues/member/${id}`, 'How'],
    [page, `/status/member/${id}`, 'Why?'],
    [page, '/reminders/hours', 'A line of your own'],
    [page, '/advisors', /^The organization they're from/],
    [his, '/join', 'Why do you want to be a member?'],
  ]
  for (const [one, path, label] of places) {
    const letGo = await early(one, path)
    await box(one, label).fill('Tool shed keeper')
    await box(one, label).focus()
    await box(one, label).evaluate((it: HTMLInputElement) => it.setSelectionRange(5, 9))
    await letGo()
    await expect(box(one, label), `${path}, ${label}`).toHaveValue('Tool shed keeper')
    await expect(box(one, label), `${path}, ${label}`).toBeFocused()
    expect(await box(one, label).evaluate((it: HTMLInputElement) => [it.selectionStart, it.selectionEnd]), `${path}, ${label}`).toEqual([5, 9])
  }
})

for (const when of ['before that', 'after'] as const) {
  test.describe(`a form filled in before that, and sent ${when}`, () => {
    /** Fill in a page's form before its script is there, and send it before that or after; `there` is what is looked at in between. */
    const send = async (page: Page, path: string, button: string | RegExp, fill: () => Promise<unknown>, there: () => Promise<unknown> = async () => {}) => {
      const letGo = await early(page, path)
      await fill()
      if (when === 'after') {
        await letGo()
        await there()
        await press(page, button)
      } else {
        await press(page, button)
        await letGo()
      }
    }

    test('is a profile', async ({ browser }) => {
      const ana = uniqueEmail('slow-profile')
      add(ana)
      const page = await somebody(browser, ana)
      const isThere = async () => {
        await expect(box(page, 'About You')).toHaveValue('Grows tomatoes.\nAnd beans.')
        await expect(box(page, 'What can you help with?')).toHaveValue('Bees, carpentry')
        await isPicked(page, 'checkbox', 'When I became a member')
        await isPicked(page, 'checkbox', 'On paper')
        await isPicked(page, 'radio', 'Ask me on the day')
      }
      await send(page, '/profile', 'Save Profile', async () => {
        await box(page, 'About You').fill('Grows tomatoes.\nAnd beans.')
        await box(page, 'What can you help with?').fill('Bees, carpentry')
        await pick(page, 'When I became a member')
        await pick(page, 'On paper')
        await pick(page, 'Ask me on the day')
      }, isThere)
      await expect(page.getByText('Saved.').first()).toBeVisible()
      await page.goto('/profile')
      await isThere()

      // What was ticked is taken out again.
      await send(page, '/profile', 'Save Profile', async () => {
        await pick(page, 'On paper')
        await box(page, 'What can you help with?').fill('')
      }, () => isPicked(page, 'checkbox', 'On paper', false))
      await expect(page.getByText('Saved.').first()).toBeVisible()
      await page.goto('/profile')
      await isPicked(page, 'checkbox', 'On paper', false)
      await isPicked(page, 'checkbox', 'When I became a member')
      await expect(box(page, 'What can you help with?')).toHaveValue('')
    })

    test('is when somebody is free, and other times for volunteering', async ({ browser }) => {
      const ana = uniqueEmail('slow-free')
      add(ana)
      const page = await somebody(browser, ana)
      const kept = async () => (await query('select usual, purposes, volunteering from members_availability where sub = $1', [ana]))[0]
      await send(page, '/availability', 'Save Your Times', async () => {
        await pick(page, 'Evenings')
        await pick(page, 'Mornings', 1)
        await pick(page, 'Work days and other volunteering')
      }, async () => {
        await isPicked(page, 'checkbox', 'Evenings')
        await isPicked(page, 'checkbox', 'Mornings', true, 1)
        await isPicked(page, 'checkbox', 'Mornings', false)
        await isPicked(page, 'checkbox', 'Work days and other volunteering', false)
      })
      await expect(page.getByText('Saved.').first()).toBeVisible()
      expect(await kept()).toEqual({ usual: ['weekday-evenings', 'saturday-mornings'], purposes: ['meetings'], volunteering: null })

      // The other times are asked for as that is ticked, and there once the page can: filled in with these.
      const volunteering = main(page).getByRole('group', { name: 'When are you free to volunteer?' })
      const letGo = await early(page, '/availability')
      await pick(page, 'Work days and other volunteering')
      await pick(page, 'My times for volunteering are different')
      if (when === 'before that') await press(page, 'Save Your Times')
      await letGo()
      await expect(volunteering).toBeVisible()
      await isPicked(page, 'checkbox', 'My times for volunteering are different')
      await expect(volunteering.getByRole('checkbox', { name: 'Evenings' }).first()).toBeChecked()
      await volunteering.getByRole('checkbox', { name: 'Evenings' }).first().click()
      await press(page, 'Save Your Times')
      await expect(page.getByText('Saved.').first()).toBeVisible()
      await expect.poll(kept).toMatchObject({ purposes: ['meetings', 'volunteering'], volunteering: { usual: ['saturday-mornings'], times: [] } })
    })

    test('is hours, with whoever was there, a correction, and a reason', async ({ browser }) => {
      const [ana, bo, officer] = ['slow-logs', 'slow-with', 'slow-strikes'].map(uniqueEmail)
      for (const one of [ana, bo]) add(one)
      add(officer, 'Officer')
      for (let nth = 0; nth < 10; nth += 1) add(uniqueEmail(`slow-around-${nth}`))
      const page = await somebody(browser, ana)
      const logged = () => query('select what, minutes, kind, struck_at is not null as struck from members_hours where sub = $1', [ana])
      const found = main(page).getByRole('checkbox', { name: nameOf(bo) })
      await send(page, '/hours', 'Save Hours', async () => {
        await box(page, 'What did you do?').fill('Kept the gate')
        await box(page, 'Hours').fill('2')
        await box(page, 'Minutes').fill('15')
        await box(page, 'Day').fill(today())
        await pick(page, 'Keeping the space open')
        await pick(page, nameOf(bo))
      }, async () => {
        await expect(box(page, 'What did you do?')).toHaveValue('Kept the gate')
        await isPicked(page, 'radio', 'Keeping the space open')
        await expect(found).toBeChecked()
      })
      await expect(page.getByText('is asked whether', { exact: false }).first()).toBeVisible()
      expect(await logged()).toEqual([{ what: 'Kept the gate', minutes: 135, kind: 'open', struck: false }])

      // Whoever is looked for before that is found once it is there.
      const letGo = await early(page, '/hours')
      await main(page).locator('input[type=search]').fill(nameOf(bo))
      await letGo()
      await expect(found).toBeVisible()
      await expect(main(page).getByRole('checkbox').filter({ visible: true })).toHaveCount(1)
      page.once('dialog', (dialog) => void dialog.accept())

      const [{ id }] = await query('select id from members_hours where sub = $1', [ana])
      await send(page, `/hours/entry/${id}`, 'Save Changes', async () => {
        await box(page, 'What did you do?').fill('Kept the gate, and swept')
        await pick(page, 'Other work')
      }, () => isPicked(page, 'radio', 'Other work'))
      await expect(page.getByText('Saved.').first()).toBeVisible()
      expect(await logged()).toEqual([{ what: 'Kept the gate, and swept', minutes: 135, kind: 'work', struck: false }])

      // Bo was there for an hour less, and says so before that too.
      const his = await somebody(browser, bo)
      const asked = main(his).locator('form').filter({ hasText: 'Kept the gate' })
      await send(his, '/hours', 'Add to My Hours', () => asked.getByLabel('Hours', { exact: true }).fill('1'))
      await expect.poll(() => query('select minutes from members_hours where sub = $1', [bo])).toEqual([{ minutes: 75 }])

      const theirs = await somebody(browser, officer)
      await send(theirs, `/hours/entry/${id}`, 'Take Out of the Count', () => box(theirs, "Why doesn't it count?").fill('A contractor did.'))
      await expect(main(theirs).getByText('A contractor did.')).toBeVisible()
      expect(await logged()).toMatchObject([{ struck: true }])
    })

    test('is dues: another arrangement, a way to pay, and what was paid', async ({ browser }) => {
      const [ana, keeper] = ['slow-dues', 'slow-keeper'].map(uniqueEmail)
      add(ana)
      add(keeper, 'Treasurer')
      await longAgo(ana)
      const mine = await somebody(browser, ana)
      await send(mine, '/dues', 'Ask for Another Arrangement', () => box(mine, 'What would help you?').fill('Could I pay in June?'))
      await expect(main(mine).getByText('You asked for another arrangement on')).toBeVisible()
      await send(mine, '/dues', 'Choose This Way', () => pick(mine, 'Each month'), () => isPicked(mine, 'radio', /^Each month(?! from)/))
      await expect(main(mine).getByText('Saved.')).toBeVisible()
      expect(await query('select way from members_dues_ways where sub = $1', [ana])).toEqual([{ way: 'monthly' }])

      const page = await somebody(browser, keeper)
      await send(page, `/dues/member/${await idOf(ana)}`, 'Record', async () => {
        await pick(page, 'The whole year')
        await pick(page, 'Paid')
        await box(page, 'How much, in all').fill('$20')
        await box(page, 'How').fill('cash')
      }, async () => {
        await isPicked(page, 'radio', 'Paid')
        await expect(box(page, 'How much, in all')).toHaveValue('$20')
      })
      await expect(main(page).getByText('Saved.')).toBeVisible()
      expect(await query('select state, amount, how from members_dues where sub = $1', [ana])).toEqual([{ state: 'paid', amount: '$20', how: 'cash' }])
    })

    test('is a membership, a reminder, and somebody looked for', async ({ browser }) => {
      const [ana, officer] = ['slow-status', 'slow-officer'].map(uniqueEmail)
      add(ana)
      add(officer, 'Officer')
      await longAgo(ana)
      const page = await somebody(browser, officer)
      await send(page, `/status/member/${await idOf(ana)}`, 'Save the Change', async () => {
        await pick(page, 'Compost Committee')
        await box(page, 'Why?').fill('She asked to.')
      }, () => isPicked(page, 'checkbox', /^Compost Committee/))
      await expect(main(page).getByText('She asked to.')).toBeVisible()
      expect((await query('select roles from members_members where sub = $1', [ana]))[0].roles).toEqual(['Compost Committee'])

      await send(page, '/reminders/hours', 'Send a Reminder', async () => {
        await pick(page, nameOf(ana))
        await box(page, 'A line of your own').fill('Come by on Sunday')
      }, () => isPicked(page, 'checkbox', nameOf(ana)))
      await expect(main(page).getByText('One reminder sent.')).toBeVisible()

      const letGo = await early(page, '/list')
      await main(page).locator('input[type=search]').fill(nameOf(ana))
      await letGo()
      await expect(main(page).getByRole('link', { name: nameOf(ana) })).toBeVisible()
      await expect(main(page).getByRole('listitem').filter({ visible: true })).toHaveCount(1)
    })

    test('is an application, with a question that only follows an answer, and what an applicant has done', async ({ browser }) => {
      const [bo, officer] = ['slow-applies', 'slow-reads'].map(uniqueEmail)
      add(officer, 'Officer')
      const his = await somebody(browser, bo)
      const who = box(his, /^Who was it\?/)
      await send(his, '/join', 'Hand In Your Application', async () => {
        await expect(who).toBeHidden()
        await pick(his, 'Yes')
        // It is there as soon as it is asked, and not once the script is.
        await who.fill('Bramble')
        await box(his, 'Why do you want to be a member?').fill('To grow food.')
        await pick(his, 'Gardening')
        await pick(his, 'The accounts')
        await pick(his, /I understand that members come to the meeting/)
      }, async () => {
        await expect(who).toHaveValue('Bramble')
        await isPicked(his, 'radio', 'Gardening')
        await isPicked(his, 'checkbox', 'The accounts')
      })
      await expect(his.getByText(/^You asked to join on /)).toBeVisible()
      const [{ answers }] = await query('select answers from members_answers where sub = $1', [bo])
      expect(Object.fromEntries(answers.map(({ id, value }: { id: string; value: unknown }) => [id, value]))).toMatchObject({ 'was-referred': 'yes', 'who-referred': 'Bramble', 'why-join': 'To grow food.', 'comes-to-meetings': 'yes' })

      const page = await somebody(browser, officer)
      const time = box(page, 'The time the applicant has volunteered')
      await send(page, `/applicants/${encodeURIComponent(bo)}`, 'Save', async () => {
        await pick(page, 'Yes')
        await time.fill('1')
      }, async () => {
        await isPicked(page, 'radio', 'Yes')
        await expect(time).toHaveValue('1')
      })
      await expect.poll(async () => Object.keys((await query('select confirmed from members_applications where sub = $1', [bo]))[0].confirmed)).toHaveLength(2)
    })

    test('is an invitation, the address of somebody who was invited, and a question for the application', async ({ browser }) => {
      const [officer, bea, kim] = ['slow-invites', 'slow-bea', 'slow-kim'].map(uniqueEmail)
      add(officer, 'Officer')
      const page = await somebody(browser, officer)
      await send(page, '/advisors', 'Invite', async () => {
        await box(page, 'Name').fill('Kim Lee')
        await box(page, 'Email address').fill(kim)
      }, () => expect(box(page, 'Email address')).toHaveValue(kim))
      await expect(main(page).getByText('The invitation was sent.')).toBeVisible()

      const id = await listed(bea)
      await send(page, `/roll/${id}`, 'Save', () => box(page, 'Name').fill('Bea Cole'), () => expect(box(page, 'Name')).toHaveValue('Bea Cole'))
      await expect(page).toHaveURL('/roll')
      expect(await query('select name, email from members_roll where id = $1', [id])).toEqual([{ name: 'Bea Cole', email: bea }])

      await page.goto('/application-form')
      const allow = main(page).getByRole('link', { name: 'Go to Procedure to Allow It' })
      if (await allow.isVisible()) await allow.click()
      await press(page, 'Change It')
      await expect(main(page).getByRole('button', { name: 'Send for Approval' })).toBeVisible()
      await send(page, '/application-form/new-question', 'Save', async () => {
        await box(page, 'The question').fill('Which days are best?')
        await expect(box(page, 'What they can pick')).toBeHidden()
        await pick(page, 'One from a list')
        await box(page, 'What they can pick').fill('Saturday\nSunday')
        await pick(page, 'They have to answer it')
      }, async () => {
        await isPicked(page, 'radio', 'One from a list')
        await expect(box(page, 'What they can pick')).toHaveValue('Saturday\nSunday')
      })
      await expect(main(page).getByRole('listitem').filter({ hasText: 'Which days are best?' })).toBeVisible()
      await send(page, '/application-form', 'Send for Approval', () => box(page, 'What did you change, and why?').fill('We plan by it.'))
      await expect(main(page).getByText("It's waiting for approval.")).toBeVisible()
    })
  })
}

test('a button that asks nothing is taken before that too', async ({ browser }) => {
  const [ana, bo, head] = ['slow-joins', 'slow-friend', 'slow-heads'].map(uniqueEmail)
  for (const one of [ana, bo]) add(one)
  add(head, 'Compost Committee Head')
  const [page, theirs] = [await somebody(browser, ana), await somebody(browser, head)]
  const pressed = async (path: string, button: string | RegExp, by = page) => {
    const letGo = await early(by, path)
    await press(by, button)
    await letGo()
  }
  await pressed('/committees', 'Join Tool Committee')
  await expect(main(page).getByRole('link', { name: /^Leave Tool Committee/ })).toBeVisible()
  await pressed('/committees', 'Ask to Join Compost Committee')
  await expect(main(page).getByRole('button', { name: 'Take Back My Request Compost Committee' })).toBeVisible()
  await pressed('/committees', 'Take Back My Request Compost Committee')
  await expect(main(page).getByRole('button', { name: 'Ask to Join Compost Committee' })).toBeVisible()
  for (const [answer, becomes] of [['Not Now', 'Ask Again Compost Committee'], ['Add to the Committee', /^Leave Compost Committee/]] as const) {
    await press(page, /^Ask (to Join|Again) Compost Committee$/)
    await expect(main(page).getByRole('button', { name: 'Take Back My Request Compost Committee' })).toBeVisible()
    await pressed('/committees', `${answer} ${nameOf(ana)}`, theirs)
    await expect(main(theirs).getByRole('button', { name: `${answer} ${nameOf(ana)}` })).toHaveCount(0)
    await page.goto('/committees')
    await expect(main(page).getByRole('button', { name: becomes }).or(main(page).getByRole('link', { name: becomes }))).toBeVisible()
  }
  await pressed('/committees/tools/leave', 'Leave')
  await expect(page).toHaveURL(/\/committees#committee-tools$/)
  await expect(main(page).getByRole('button', { name: 'Join Tool Committee' })).toBeVisible()
  expect((await query('select roles from members_members where sub = $1', [ana]))[0].roles).toEqual(['Compost Committee'])
  await pressed(`/list/${await idOf(bo)}`, 'Add as a Friend')
  await expect(main(page).getByText(/asked/i).first()).toBeVisible()
  await pressed('/referrals', 'Create a Referral Link')
  await expect(main(page).getByRole('textbox').or(main(page).getByText(/referral=/)).first()).toBeVisible()
})
