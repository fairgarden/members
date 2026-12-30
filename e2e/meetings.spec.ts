import { expect, type Page } from '@playwright/test'
import { add, apply, GARDEN, nameOf, somebody } from './garden'
import { MOCK_ID, test, uniqueEmail } from './people'

interface Ask {
  name: string
  kind: string
  title: string
  options?: { value: string; title: string }[]
  optional?: true
}

/** What the service that holds the meetings is told that the officers' meeting can do. */
const offered = async (page: Page): Promise<{ id: string; title: string; asks: Ask[] }[]> => (await (await page.request.post(`${MOCK_ID}/test/actions`, { data: { body: 'officers' } })).json()).items
/** What a decision goes by, there: another one for each test, and each time it is run. */
const named = (what: string) => `${what}-${Date.now()}.1`
/** The officers' meeting decided it. */
const decided = async (page: Page, uid: string, revision: number, action: string, values: Record<string, string>) =>
  (await (await page.request.post(`${MOCK_ID}/test/decided`, { data: { uid, revision, meeting: { body: 'officers', name: 'Winter meeting', heldOn: '2026-01-12' }, action, values } })).json()).status

/** On the page of their own status. */
const whatChanged = (page: Page) => page.getByRole('main').locator('section').filter({ has: page.getByRole('heading', { name: 'What changed' }) })

test.describe('what a meeting decides', () => {
  test.use({ baseURL: GARDEN })

  test('makes an applicant a member, and their own page says so, and at which meeting', async ({ browser }) => {
    const email = uniqueEmail('accepted')
    const page = await somebody(browser, email)
    await apply(page)
    await page.goto('/status')
    await expect(page.getByRole('link', { name: /Decided at/ })).toHaveCount(0)

    const uid = named('accepted')
    const accepting = (await offered(page)).find(({ id }) => id === 'accept-applicant')!
    expect(accepting.title).toBe('Accept somebody as a member')
    const [who, ...others] = accepting.asks
    // Who is waiting is said by their name, and never by how to reach them.
    expect(who.options).toContainEqual({ value: email, title: nameOf(email) })
    const values = Object.fromEntries(others.map(({ name, options }) => [name, options ? options[0].value : '10']))

    // Without what the documents ask besides, it says what is missing.
    expect(await decided(page, uid, 1, 'accept-applicant', { applicant: email })).toMatchObject({ state: 'Refused', reason: 'NotAllSaid', message: expect.stringMatching(/^Still needed: ./) })
    expect(await decided(page, uid, 2, 'accept-applicant', { ...values, applicant: email })).toEqual({ revision: 2, state: 'Done' })

    await page.goto('/status')
    const changes = whatChanged(page)
    await expect(changes).toContainText('Became a member')
    await expect(changes.getByRole('link', { name: /^Decided at: .?Winter meeting.?$/ })).toHaveAttribute('href', `${MOCK_ID}/meetings/meetings/k7m2qp`)
    await expect(changes).toContainText('January 12, 2026')
  })

  test('tells an officer who was still looking over somebody that they are a member already', async ({ browser }) => {
    const [email, officer] = [uniqueEmail('meanwhile'), uniqueEmail('officer')]
    add(officer, 'Officer')
    const page = await somebody(browser, email)
    await apply(page)
    const looking = await somebody(browser, officer)
    await looking.goto(`/applicants/${encodeURIComponent(email)}`)
    const accepting = (await offered(page)).find(({ id }) => id === 'accept-applicant')!
    const values = Object.fromEntries(accepting.asks.slice(1).map(({ name, options }) => [name, options ? options[0].value : '10']))
    expect(await decided(page, named('meanwhile'), 1, 'accept-applicant', { ...values, applicant: email })).toMatchObject({ state: 'Done' })
    await looking.getByRole('button', { name: 'Save' }).click()
    await expect(looking.getByText(`${nameOf(email)} is a member already: a meeting accepted them, or somebody else did.`)).toBeVisible()
    await expect(looking).toHaveURL(/\/applicants\?/)
  })

  test('suspends somebody until a day, and is put right when it was a mistake', async ({ browser }) => {
    const email = uniqueEmail('held')
    add(email)
    const page = await somebody(browser, email)
    const uid = named('held')
    const until = `${new Date().getUTCFullYear() + 1}-03-01`
    expect(await decided(page, uid, 1, 'put-on-hold', { member: email, because: 'As the officers agreed.', until })).toEqual({ revision: 1, state: 'Done' })
    await page.goto('/status')
    const changes = whatChanged(page)
    await expect(changes).toContainText('As the officers agreed.')
    await expect(changes).toContainText(`Until March 1, ${until.slice(0, 4)}`)

    expect(await decided(page, uid, 2, 'put-on-hold', {})).toEqual({ revision: 2, state: 'Done' })
    await page.goto('/')
    await page.goto('/status')
    await expect(changes.getByRole('listitem')).toHaveCount(2)
    await expect(changes.getByRole('listitem').first()).toContainText(/Status now:?\s*Active/)
  })

  test('is in the record where a suspension was over by the time it was told, and suspends nobody', async ({ browser }) => {
    const email = uniqueEmail('over')
    add(email)
    const page = await somebody(browser, email)
    expect(await decided(page, named('over'), 1, 'put-on-hold', { member: email, because: 'As the officers agreed.', until: '2026-02-12' })).toEqual({ revision: 1, state: 'Done' })
    await page.goto('/status')
    const [change] = await whatChanged(page).getByRole('listitem').all()
    await expect(change).toContainText('The suspension was from January 12, 2026 to February 12, 2026, and is over.')
    await expect(change).toContainText('As the officers agreed.')
    await expect(change).not.toContainText('Status now')
    await expect(page.getByRole('main')).not.toContainText('Suspended')
  })
})
