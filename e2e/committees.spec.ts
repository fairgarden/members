import { expect, type Browser, type BrowserContextOptions, type Page } from '@playwright/test'
import { addWith, GARDEN, nameOf, somebody as inside } from './garden'
import { arrived, MOCK_ID, signIn, test, uniqueEmail } from './people'

const somebody = async (browser: Browser, email: string, { roles = [], status = 'active', ...options }: { roles?: string[]; status?: string } & BrowserContextOptions = {}) => {
  addWith(email, ['--name', nameOf(email), '--status', status, ...roles.flatMap((role) => ['--role', role])])
  return inside(browser, email, options)
}

const open = async (page: Page) => {
  await page.goto('/committees')
  await arrived(page)
}
const committee = (page: Page, name: string) => page.getByRole('region', { name, exact: true }).last()

test.describe('the committees', () => {
  test.use({ baseURL: GARDEN })

  // One after another: a head answers whoever asks, also of the other of the two.
  test.describe.configure({ mode: 'default' })
  for (const javaScriptEnabled of [true, false]) {
    const how = javaScriptEnabled ? 'with JavaScript' : 'without JavaScript'

    test(`are joined by whoever likes where they are open, and left after a question, ${how}`, async ({ browser }) => {
      const email = uniqueEmail('joins')
      const page = await somebody(browser, email, { javaScriptEnabled })
      const titles = page.getByRole('main').getByRole('heading', { level: 2 })
      await page.getByRole('navigation', { name: 'Members' }).getByRole('link', { name: 'Committees', exact: true }).click()
      await expect(page).toHaveURL('/committees')
      await arrived(page)
      await page.setViewportSize({ width: 390, height: 700 })
      await expect(page.getByRole('heading', { level: 1, name: 'Committees' }).last()).toBeVisible()
      await expect(page.getByRole('main').getByText('They come to one of its meetings first.')).toBeVisible()

      const tools = committee(page, 'Tool Committee')
      await expect(tools).toContainText('Looks after the tool shed')
      // What joining takes on is said before, and by the button as well, for whoever hears the page.
      await expect(tools).toContainText(/The second and fourth Saturday of every month, .?10:00.AM/)
      await expect(tools).toContainText('Any member can join. Being on a committee means coming to its meetings.')
      await expect(tools.getByRole('button', { name: 'Join Tool Committee' })).toHaveAccessibleDescription(/^The second and fourth Saturday .* coming to its meetings\.$/)
      await expect(titles.last()).toHaveText('Tool Committee')
      await tools.getByRole('button', { name: 'Join Tool Committee' }).click()
      await expect(tools).toContainText("You've been on this committee since")
      await expect(tools).toContainText('The second and fourth Saturday of every month')
      await expect(tools).not.toContainText('means coming to its meetings')
      // What was pressed is gone, and so whoever pressed it is at what it did.
      if (javaScriptEnabled) await expect(tools).toBeFocused()
      // It is at the top from then on, among their own, and still what is in view.
      await expect(titles.first()).toHaveText('Tool Committee')
      await expect(tools.getByRole('heading', { name: 'Tool Committee' })).toBeInViewport()
      await expect(tools.getByRole('link', { name: new RegExp(`^.?${nameOf(email)}.? \\(you\\)$`) })).toBeVisible()

      await tools.getByRole('button', { name: 'Leave Tool Committee' }).or(tools.getByRole('link', { name: 'Leave Tool Committee' })).click()
      await arrived(page)
      await expect(page.getByRole('heading', { level: 1, name: /^Leave .?Tool Committee.?\?$/ }).last()).toBeVisible()
      await expect(page.getByText('You can join again any time.')).toBeVisible()
      await page.getByRole('link', { name: 'Stay on It' }).click()
      await expect(page).toHaveURL('/committees#committee-tools')
      await expect(tools).toContainText("You've been on this committee since")
      await page.goto('/committees/tools/leave')
      await page.getByRole('main').getByRole('button', { name: 'Leave', exact: true }).click()
      await expect(page).toHaveURL('/committees#committee-tools')
      await expect(tools.getByRole('button', { name: 'Join Tool Committee' })).toBeVisible()
      await page.goto('/committees/tools/leave')
      await expect(page).toHaveURL('/committees#committee-tools')
    })

    test(`are asked for where their head says yes, who finds it on the first page, ${how}`, async ({ browser }) => {
      const [asks, heads] = [uniqueEmail('asks'), uniqueEmail('heads')]
      const page = await somebody(browser, asks, { javaScriptEnabled })
      const head = await somebody(browser, heads, { roles: ['Compost Committee Head'], javaScriptEnabled })
      await open(page)
      const theirs = committee(page, 'Compost Committee')
      await expect(theirs).toContainText('Ask, and its head decides. Being on a committee means coming to its meetings.')
      await expect(theirs).toContainText(/The first Monday of every month, .?6:30.–.7:30.PM/)
      await theirs.getByRole('button', { name: 'Ask to Join Compost Committee' }).click()
      await expect(theirs).toContainText('You asked to join. Nobody has answered yet.')
      await theirs.getByRole('button', { name: 'Take Back My Request Compost Committee' }).click()
      await theirs.getByRole('button', { name: 'Ask to Join Compost Committee' }).click()
      await expect(theirs).toContainText('You asked to join.')

      const answer = async (says: string) => {
        await head.goto('/')
        await arrived(head)
        const line = head.getByRole('main').getByRole('listitem').filter({ hasText: new RegExp(`${nameOf(asks)}.? asks to join the .?Compost Committee`) }).last()
        await line.getByRole('link', { name: 'Answer Them' }).click()
        await expect(head).toHaveURL('/committees#committee-compost')
        await arrived(head)
        await committee(head, 'Compost Committee').getByRole('button', { name: `${says} ${nameOf(asks)}` }).click()
        await expect(committee(head, 'Compost Committee').getByRole('button', { name: `${says} ${nameOf(asks)}` })).toHaveCount(0)
      }
      await answer('Not Now')
      await page.reload()
      await expect(theirs).toContainText('You asked to join, and the answer was no for now.')
      await theirs.getByRole('button', { name: 'Ask Again Compost Committee' }).click()
      await expect(theirs).toContainText('Nobody has answered yet.')
      await answer('Add to the Committee')
      await expect(committee(head, 'Compost Committee').getByRole('link', { name: nameOf(asks) })).toBeVisible()
      await expect(committee(head, 'Compost Committee')).toContainText('You head this committee. To step down, tell the others at a meeting.')
      await expect(committee(head, 'Compost Committee').getByRole('link', { name: 'Leave Compost Committee' })).toHaveCount(0)
      await page.reload()
      await expect(theirs).toContainText("You've been on this committee since")
    })
  }

  test('take somebody in at a meeting where they vote, and say at which', async ({ browser }) => {
    const email = uniqueEmail('voted')
    const page = await somebody(browser, email)
    await open(page)
    const seeds = committee(page, 'Seed Swap Committee')
    await expect(seeds).toContainText('The committee votes. Come to one of its meetings and ask. Being on a committee means coming to its meetings.')
    // Its documents name no day.
    await expect(seeds.getByText('When it meets')).toHaveCount(0)
    await expect(seeds.getByRole('button', { name: /Join/ })).toHaveCount(0)
    await expect(seeds.getByRole('link', { name: 'See Meetings Seed Swap Committee' })).toHaveAttribute('href', new RegExp(`^${MOCK_ID}/meetings`))

    const answer = await page.request.post(`${MOCK_ID}/test/decided`, {
      data: { uid: `winter-${Date.now()}.1`, revision: 1, meeting: { body: 'committee:seed-swap', name: 'Winter meeting', heldOn: '2026-01-12' }, committee: { id: 'seed-swap', name: 'Seed Swap Committee' }, joined: [email, 'nobody@example.com'] },
    })
    expect(await answer.json()).toMatchObject({ status: { revision: 1, notMembers: ['nobody@example.com'] } })
    await open(page)
    await expect(seeds).toContainText("You've been on this committee since January 12, 2026.")
    await expect(seeds.getByRole('link', { name: /^Decided at: .?Winter meeting.?$/ })).toHaveAttribute('href', `${MOCK_ID}/meetings/meetings/k7m2qp`)
  })

  test('are there without names for a member who can’t see the list', async ({ browser }) => {
    const page = await somebody(browser, uniqueEmail('new'), { status: 'probationary' })
    await open(page)
    await expect(page.getByText("You can't see the member list, so no names are shown here.")).toBeVisible()
    await expect(committee(page, 'Tool Committee')).toContainText('How to join')
    await expect(committee(page, 'Tool Committee').getByText('Members', { exact: true })).toHaveCount(0)
  })
})
