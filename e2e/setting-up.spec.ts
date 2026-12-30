import { expect, type Page } from '@playwright/test'
import { apply } from './garden'
import { atHome, early as openSlowly, MOCK_ID, signIn, test } from './people'

/** One of the things there are to do, by its title. */
const step = (page: Page, name: string) => page.locator('section').filter({ has: page.getByRole('heading', { name, exact: true }) })

/** Somebody on the list. */
const openPerson = async (page: Page, name: string) => {
  await page.getByRole('link', { name }).click()
  await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible()
}

test.describe('an organization being set up', () => {
  test.use({ baseURL: 'http://localhost:3123' })

  // From nobody to everybody, on one server: each step is from where the last left it.
  test('has its members put down and invited before anybody can join, by whoever opened the site', async ({ page, browser, request }) => {
    const context = () => browser.newContext().then((other) => other.newPage())
    await signIn(page, 'organizer@example.com')
    await expect(page.getByRole('heading', { name: 'Set up your organization', level: 1 })).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Members' })).toHaveCount(0)

    // Anybody else with an account can only wait, and is not shown the list.
    const early = await context()
    await signIn(early, 'early@example.com')
    await expect(early.getByRole('heading', { name: 'Not open yet' })).toBeVisible()
    await early.goto('/roll')
    await expect(early).toHaveURL('/')
    // Its other services take the organizer for an officer meanwhile, and nobody for a member.
    const review = async (subject: string) => (await (await request.post(`${MOCK_ID}/test/claimsreviews`, { data: { subject, to: 'starting' } })).json()).body.response.claims
    expect(await review('organizer@example.com')).toEqual({ membership: { status: 'organizer', roles: ['officers'] } })
    expect(await review('early@example.com')).toEqual({})

    // It was new, and then it was not.
    await expect(page.getByRole('radio', { name: "A group I'm in" })).toBeChecked()
    // On a slow phone it is said before the page's script is there.
    const starts = await openSlowly(page, '/')
    await page.getByText("No, it's only starting", { exact: true }).click()
    await starts()
    await expect(page.getByRole('radio', { name: "No, it's only starting" })).toBeChecked()
    await page.getByRole('button', { name: 'Continue' }).click()
    await expect(step(page, 'Your rules')).toContainText('Still to do')
    await expect(page.getByText(/^Write your founding agreement/)).toBeVisible()
    await page.locator('form').filter({ hasText: "You said it's only starting." }).getByRole('button', { name: 'Change Your Answer' }).click()
    await expect(step(page, 'Your rules')).toContainText('Done')
    await expect(page.getByRole('link', { name: 'Open Procedure' })).toHaveAttribute('href', `${MOCK_ID}/procedure`)

    // Whoever sets it up is on the list already. Nobody there could let anybody else in.
    await expect(step(page, 'Your members')).toContainText('One person is on the list.')
    await expect(page.getByText('Nobody on the list could let new members in.', { exact: false })).toBeVisible()
    await expect(page.getByText('Your bylaws leave it to the membership secretary.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Invite Everyone' })).toHaveCount(0)

    await page.getByRole('link', { name: 'See the List' }).click()
    const list = page.locator('#roll li')
    await expect(list).toHaveCount(1)
    await expect(list).toContainText('organizer@example.com')
    await expect(list).toContainText('You')
    await page.getByLabel('Your list').fill('Ben Cole, ben@example.com, Gardener, 4/12/2019\nBea Cole, ben@example.com\nCleo Day <cleo-bounces@example.com>\nDora Lin, Treasurer')
    await page.getByRole('button', { name: 'Add Everyone' }).click()
    await expect(page.getByText('4 people were added.')).toBeVisible()
    await expect(page.getByText('One was given an address that somebody else has.', { exact: false })).toBeVisible()
    await expect(list).toHaveCount(5)
    await expect(list.filter({ hasText: 'Bea Cole' })).toContainText('No email address')

    await page.getByLabel('Name').fill('Ed Poe')
    await page.getByLabel('Email address').fill('ed@example.com')
    // Their session is over by then: it is all still there, and is taken once they have one again.
    const cookies = await page.context().cookies()
    await page.context().clearCookies({ name: 'fg_members_session' })
    await page.getByRole('button', { name: 'Add to the List' }).click()
    await expect(page.getByRole('alert').filter({ hasText: "You're signed out." })).toBeVisible()
    await expect(page.getByLabel('Name')).toHaveValue('Ed Poe')
    await page.context().addCookies(cookies)
    await page.getByRole('button', { name: 'Add to the List' }).click()
    await expect(page.getByText('One person was added.')).toBeVisible()
    await expect(page.getByLabel('Name')).toHaveValue('')

    // What is wrong is corrected: one address is one person's.
    await openPerson(page, 'Bea Cole')
    await page.getByLabel('Email address').fill('ben@example.com')
    await page.getByRole('button', { name: 'Save' }).click()
    await expect(page.getByText('Somebody else on the list has that address.', { exact: false })).toBeVisible()
    await page.getByRole('button', { name: 'Take Them Off the List' }).click()
    await expect(list).toHaveCount(5)
    await openPerson(page, 'Member organizer')
    await expect(page.getByRole('button', { name: 'Take Them Off the List' })).toHaveCount(0)
    await page.getByLabel('Name').fill('Ann Ruiz')
    await page.getByLabel('What they are').fill('Officer, Gardener')
    await page.getByRole('button', { name: 'Save' }).click()
    await expect(list.filter({ hasText: 'Ann Ruiz' })).toContainText('Officer, Gardener')

    await page.getByRole('link', { name: 'Set up your organization' }).click()
    await expect(step(page, 'Your members')).toContainText('Done')
    await expect(step(page, 'Your members')).toContainText('5 people are on the list. One has no email address')
    await page.getByRole('button', { name: 'Invite Everyone' }).click()

    // Set up: they are a member, by what the list says they are.
    await atHome(page)
    await expect(page.getByText('3 people were invited.')).toBeVisible()
    await expect(page.getByText('One invitation couldn\'t be sent.', { exact: false })).toBeVisible()
    await page.getByRole('link', { name: 'See Your Status' }).click()
    await expect(page.getByRole('main').getByText('Officer, Gardener', { exact: true })).toBeVisible()
    await page.getByRole('link', { name: 'Home', exact: true }).click()
    // Procedure has them sign in again, as a member and no longer who sets it up.
    expect(await (await request.get(`${MOCK_ID}/test/told`)).json()).toContain('organizer@example.com')
    const invited: { email: string; url: string; locale: string }[] = (await (await request.get(`${MOCK_ID}/test/invited`)).json()).filter(({ url }: { url: string }) => url === 'http://localhost:3123')
    expect(invited.map(({ email }) => email).sort()).toEqual(['ben@example.com', 'ed@example.com', 'organizer@example.com'])
    expect(invited[0]).toMatchObject({ url: 'http://localhost:3123', locale: 'en' })

    // Who holds which position is the id service's from then on: it was told, and says when that changes.
    const say = async (account: string, held: { position: { id: string; title: string }; from?: string; until?: string; meeting?: object }[]) =>
      (await request.post(`${MOCK_ID}/test/positions`, { data: { to: 'starting', account, held } })).json()
    const officer = { position: { id: 'officer', title: 'Officer' } }
    const founded: { account?: string; email?: string; position: { title: string } }[] = await say('organizer@example.com', [
      { ...officer, from: '2027-05-19', until: '2028-05-18', meeting: { body: 'membership', name: 'Annual meeting', heldOn: '2027-05-19', url: `${MOCK_ID}/meetings/meetings/k7m2qp` } },
      { position: { id: 'gardener', title: 'Gardener' } },
    ])
    expect(founded.map(({ account, email, position }) => [account ?? email, position.title]).sort()).toEqual([['ben@example.com', 'Gardener'], ['organizer@example.com', 'Gardener'], ['organizer@example.com', 'Officer']])
    await page.goto('/status')
    const positions = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Positions', exact: true }) })
    await expect(positions).toContainText('Since May 19, 2027 · Term ends May 18, 2028')
    await expect(positions.getByRole('link', { name: /Decided at: .*Annual meeting/ })).toHaveAttribute('href', `${MOCK_ID}/meetings/meetings/k7m2qp`)
    await expect(positions.getByRole('link', { name: 'See Positions' })).toHaveAttribute('href', new RegExp(`^${MOCK_ID}/positions`))
    // Whoever holds one past its last day goes on until somebody follows them.
    await say('organizer@example.com', [{ ...officer, from: '2026-05-19', until: '2027-05-18' }, { position: { id: 'gardener', title: 'Gardener' } }])
    await page.reload()
    await expect(positions).toContainText('Since May 19, 2026 · Term ended May 18, 2027')
    await page.getByRole('link', { name: 'Home', exact: true }).click()

    // Somebody who was invited is a member once they sign in, since when the list says.
    const ben = await context()
    await signIn(ben, 'Ben@Example.com')
    await atHome(ben)
    await expect(ben.getByText('April 12, 2019')).toBeVisible()
    await ben.goto('/roll')
    await expect(ben).toHaveURL('/')

    // Whoever had an account before now asks to join, as anybody does.
    await early.reload()
    await expect(early.getByRole('link', { name: 'Fill In the Application' })).toBeVisible()

    // Those who have not come yet, for whoever lets people in: one address was wrong.
    await expect(page.getByRole('tabpanel').getByText(/people who were invited haven't signed in yet/)).toBeVisible()
    await page.getByRole('link', { name: 'See Who' }).click()
    await expect(page.getByRole('heading', { name: 'Invited, and not here yet', level: 1 })).toBeVisible()
    await expect(list).toHaveCount(3)
    await expect(page.getByLabel('Your list')).toHaveCount(0)
    // The one of theirs that nobody could be told of, as she had no address, is to be given by hand.
    await expect(list.filter({ hasText: 'Dora Lin' })).toContainText(/don't know of this yet: .*Treasurer.*\. Once this person has signed in/)
    await expect(list.filter({ hasText: 'Dora Lin' }).getByRole('link', { name: 'See Positions' })).toHaveAttribute('href', new RegExp(`^${MOCK_ID}/positions`))
    await expect(page.getByRole('link', { name: 'See Positions' })).toHaveCount(1)
    await openPerson(page, 'Cleo Day')
    await page.getByRole('button', { name: 'Invite', exact: true }).click()
    await expect(page.getByText("The invitation couldn't be sent. Try again.")).toBeVisible()
    await page.getByLabel('Email address').fill('cleo@example.com')
    await page.getByRole('button', { name: 'Save' }).click()
    await openPerson(page, 'Cleo Day')
    await page.getByRole('button', { name: 'Invite', exact: true }).click()
    await expect(page.getByText('The invitation was sent.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Invite Again' })).toBeVisible()

    const cleo = await context()
    await signIn(cleo, 'cleo@example.com')
    await atHome(cleo)
    await page.goto('/roll')
    await expect(list).toHaveCount(2)
  })
})

test.describe('an organization set up by somebody who helps the group', () => {
  test.use({ baseURL: 'http://localhost:3124' })

  test('has them as its advisor, for as long as whoever lets people in wants', async ({ page, browser, request }) => {
    const context = () => browser.newContext().then((other) => other.newPage())
    const review = async (subject: string) => (await (await request.post(`${MOCK_ID}/test/claimsreviews`, { data: { subject, to: 'helped' } })).json()).body.response.claims
    const told = async (): Promise<string[]> => (await request.get(`${MOCK_ID}/test/told`)).json()
    await signIn(page, 'organizer-ada@example.com')
    await page.getByRole('button', { name: 'Continue' }).click()
    // They were asked again, and are not one of them: nobody is on the list then.
    await expect(step(page, 'Your members')).toContainText('One person is on the list.')
    await page.locator('form').filter({ hasText: "You said it's a group you're in." }).getByRole('button', { name: 'Change Your Answer' }).click()
    await expect(step(page, 'Your members')).toContainText('Nobody is on the list yet.')
    await expect(page.getByText("From then on you're their advisor", { exact: false })).toBeVisible()

    // On a slow phone: the list is sent before the page's script is there, and what they are from is written before that.
    const added = await openSlowly(page, '/roll')
    await page.getByLabel('Your list').fill('Ben Cole, ben-wrong@example.com, Officer\nCleo Day, cleo2@example.com, Gardener')
    await page.getByRole('button', { name: 'Add Everyone' }).click()
    await added()
    await expect(page.getByText('2 people were added.')).toBeVisible()
    const setUp = await openSlowly(page, '/')
    await page.getByLabel("The organization you're from").fill('Maple Land Trust')
    await setUp()
    await expect(page.getByLabel("The organization you're from")).toHaveValue('Maple Land Trust')
    await page.getByRole('button', { name: 'Invite Everyone' }).click()

    // They are no member, and what they are is what the other services are told.
    await expect(page.getByRole('heading', { name: "You're an advisor", level: 1 })).toBeVisible()
    await expect(page.getByText('2 people were invited.')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Open Procedure' })).toHaveAttribute('href', `${MOCK_ID}/procedure`)
    await expect(page.getByRole('navigation', { name: 'Members' })).toHaveCount(0)
    expect(await review('organizer-ada@example.com')).toEqual({ membership: { status: 'advisor', since: expect.any(String), roles: [] } })
    expect(await told()).toContain('organizer-ada@example.com')
    for (const elsewhere of ['/profile', '/applicants', '/advisors', '/join']) {
      await page.goto(elsewhere)
      await expect(page).toHaveURL('/')
    }

    // An address was wrong, and nobody else is there to correct it.
    await page.getByRole('link', { name: 'See Who' }).click()
    await openPerson(page, 'Ben Cole')
    await page.getByLabel('Email address').fill('ben2@example.com')
    await page.getByRole('button', { name: 'Save' }).click()
    await openPerson(page, 'Ben Cole')
    await page.getByRole('button', { name: 'Invite', exact: true }).click()
    await expect(page.getByText('The invitation was sent.')).toBeVisible()

    // Once somebody who lets people in is there, it is theirs to do. Every member can see who advises them.
    const cleo = await context()
    await signIn(cleo, 'cleo2@example.com')
    await expect(cleo.getByText('Member organizer-ada (Maple Land Trust)')).toBeVisible()
    await expect(cleo.getByRole('link', { name: 'Advisors' })).toHaveCount(0)
    await page.goto('/roll')
    await expect(page.getByRole('heading', { name: 'Invited, and not here yet', level: 1 })).toBeVisible()
    // Until then nobody can, and neither a member nor somebody who asks to join is told otherwise.
    await cleo.goto('/status')
    await expect(cleo.getByText("Nobody here can let new members in, or change anyone's status, just now.", { exact: false })).toBeVisible()
    const dot = await browser.newPage({ baseURL: 'http://localhost:3124' })
    await signIn(dot, 'dot2@example.com')
    await apply(dot)
    await expect(dot.getByText('Nobody here can mark these done just now. A request waits until somebody can.')).toBeVisible()
    await expect(dot.getByText('Who to ask:', { exact: false })).toHaveCount(0)
    const ben = await context()
    await signIn(ben, 'ben2@example.com')
    // The id service took him for an officer at the address that was wrong, and he is none until somebody says so there.
    await page.goto('/')
    await expect(page.getByText("One person hasn't been given their position yet.")).toBeVisible()
    await page.getByRole('link', { name: 'See Who' }).click()
    const toGive = page.locator('#to-give')
    await expect(toGive.getByRole('listitem')).toHaveText(/Ben Cole\s*Officer/)
    await expect(toGive.getByRole('link', { name: 'See Positions' })).toHaveAttribute('href', new RegExp(`^${MOCK_ID}/positions`))
    await request.post(`${MOCK_ID}/test/positions`, { data: { to: 'helped', account: 'ben2@example.com', held: [{ position: { id: 'officer', title: 'Officer' } }] } })
    await page.goto('/roll')
    await expect(page).toHaveURL('/')
    await ben.reload()
    await expect(page.getByRole('link', { name: 'See Who' })).toHaveCount(0)
    await dot.reload()
    await expect(dot.getByText('Somebody here marks each of these done as you go.', { exact: false })).toBeVisible()
    await cleo.reload()
    await expect(cleo.getByText('Nobody here can let new members in', { exact: false })).toHaveCount(0)

    // They have somebody else help them, and end the first.
    await ben.getByRole('link', { name: 'Advisors' }).click()
    const list = ben.locator('#advisors li')
    await expect(list).toHaveCount(1)
    const ask = async (name: string, email: string) => {
      await ben.getByLabel('Name', { exact: true }).fill(name)
      await ben.getByLabel('Email address').fill(email)
      await ben.getByRole('button', { name: 'Invite' }).click()
    }
    await ask('Cleo Day', 'cleo2@example.com')
    await expect(ben.getByText("They're a member already.")).toBeVisible()
    await ask('Kim Poe', 'kim@example.com')
    await expect(ben.getByText('The invitation was sent.')).toBeVisible()
    await expect(list.filter({ hasText: 'Kim Poe' })).toContainText('Invited on')
    await ben.getByRole('button', { name: 'End Member organizer-ada (Maple Land Trust)' }).click()
    await expect(ben.getByText("They're no longer an advisor.")).toBeVisible()
    await expect(list).toHaveCount(1)
    expect(await review('organizer-ada@example.com')).toEqual({})
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Become a member', level: 1 })).toBeVisible()

    // And the other stops by themselves.
    const kim = await context()
    await signIn(kim, 'kim@example.com')
    await expect(kim.getByRole('heading', { name: "You're an advisor", level: 1 })).toBeVisible()
    await kim.getByRole('button', { name: 'Stop Advising' }).click()
    await expect(kim.getByRole('heading', { name: 'Become a member', level: 1 })).toBeVisible()
    expect(await told()).toContain('kim@example.com')
    await ben.reload()
    await expect(ben.getByText('Nobody advises the organization.')).toBeVisible()
  })
})
