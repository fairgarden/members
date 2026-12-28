import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { expect, type Browser, type BrowserContextOptions, type Page } from '@playwright/test'
import jsQR from 'jsqr'
import pg from 'pg'
import { join, MOCK_ID, share, signIn, test, uniqueEmail } from './people'

/** Name tags: the address on one, by who looks; saying that two people met; friends; and a member's own code. */

const MEMBERS = 'http://localhost:3120'
const GARDEN = 'http://localhost:3122'
const ROOT = path.resolve(import.meta.dirname, '..')
const PORTS: Record<string, [string, string]> = { [MEMBERS]: ['30420', 'e2e/.data'], [GARDEN]: ['30422', 'e2e/.garden'] }

const query = async (text: string, values: unknown[] = [], at = GARDEN) => {
  const client = new pg.Client({ connectionString: `postgres://postgres:postgres@127.0.0.1:${PORTS[at][0]}/postgres?sslmode=disable` })
  await client.connect()
  const { rows } = await client.query(text, values)
  await client.end()
  return rows
}

let nth = 0
/** A name of letters alone that nobody else has here, and what its username is. */
const fresh = (first: string) => {
  const letters = `${Date.now().toString(36)}${process.pid.toString(36)}${(nth += 1).toString(36)}`.replace(/\d/g, (digit) => String.fromCharCode(103 + Number(digit)))
  return { name: `${first} ${letters}`, username: `${first}-${letters}`.toLowerCase() }
}

const browserOf = async (browser: Browser, options: BrowserContextOptions = {}) => (await browser.newContext({ baseURL: GARDEN, ...options })).newPage()

/** A member with a name they prefer and a username of it, signed in in a browser of their own. */
const member = async (browser: Browser, first: string, { more = [], options = {}, at = GARDEN }: { more?: string[]; options?: BrowserContextOptions; at?: string } = {}) => {
  const [email, { name, username }] = [uniqueEmail(first.toLowerCase()), fresh(first)]
  execFileSync(process.execPath, [path.join(ROOT, 'lib', 'cli.ts'), 'members', 'add', '--sub', email, '--email', email, '--name', `Legal ${name}`, ...more], {
    cwd: ROOT,
    env: { ...process.env, FG_TENANT: 'localhost', FG_MEMBERS_DATA_DIR: PORTS[at][1], FG_MEMBERS_EMBEDDED_DATABASE_PORT: PORTS[at][0] },
    stdio: 'ignore',
  })
  const page = await browserOf(browser, { baseURL: at, ...options })
  await share(page, email, { nickname: name, username: true })
  await signIn(page, email)
  return { page, email, name, username }
}

/** Signing up is signing in, at the mock id service: from wherever they are sent to it. */
const arriveAs = async (page: Page, email: string) => {
  await expect(page).toHaveURL(new RegExp(`^${MOCK_ID}/`))
  await page.getByPlaceholder('Enter any login').fill(email)
  await page.getByPlaceholder('and password').fill('anything')
  await page.getByRole('button', { name: 'Sign-in' }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
}

const main = (page: Page) => page.getByRole('main')

test.use({ baseURL: GARDEN })

for (const javaScriptEnabled of [true, false]) {
  test(`somebody new names whom they met, who confirms it, ${javaScriptEnabled ? 'with' : 'without'} JavaScript`, async ({ browser }) => {
    const maya = await member(browser, 'Maya', { options: { javaScriptEnabled } })
    const officer = await member(browser, 'Zed', { more: ['--role', 'officer'] })
    const newcomer = await browserOf(browser, { javaScriptEnabled })
    const email = uniqueEmail('new')
    await share(newcomer, email, { nickname: 'Robin' })
    // As a camera has it, or as somebody types it.
    await newcomer.goto(`/${maya.username.toUpperCase()}`)
    await expect(newcomer).toHaveURL(`/${maya.username}`)
    await expect(newcomer.getByRole('heading', { level: 1, name: maya.name })).toBeVisible()
    await newcomer.getByRole('button', { name: `I Met ${maya.name}` }).click()
    expect(newcomer.url()).not.toContain(maya.username)
    await arriveAs(newcomer, email)
    await expect(newcomer).toHaveURL('/')
    await expect(newcomer.getByText(`${maya.name} hasn't confirmed yet that you met.`)).toBeVisible()
    await expect(newcomer.getByText('referred you')).toHaveCount(0)

    // The member is asked on their first page, and answers on the page of what waits for them.
    await maya.page.goto('/')
    await maya.page.getByRole('tabpanel').getByRole('link', { name: 'Answer Them' }).click()
    await expect(maya.page).toHaveURL('/events/reminders')
    await expect(maya.page.getByRole('heading', { name: 'Did you meet Robin?' })).toBeVisible()
    await maya.page.getByRole('button', { name: 'We Met', exact: true }).click()
    await expect(maya.page.getByText('You referred Robin for membership.')).toBeVisible()
    await expect(maya.page.getByRole('button', { name: 'We Met', exact: true })).toHaveCount(0)
    await maya.page.goto('/events/reminders')
    await expect(main(maya.page)).toContainText('Nothing waits for you.')
    await expect(maya.page.getByRole('heading', { name: 'Did you meet Robin?' })).toHaveCount(0)

    await newcomer.reload()
    await expect(newcomer.getByText(`${maya.name} referred you.`)).toBeVisible()
    await expect(newcomer.getByText("hasn't confirmed")).toHaveCount(0)
    await newcomer.goto(`/${maya.username}`)
    await expect(newcomer.getByText(`${maya.name} referred you.`)).toBeVisible()
    await query(`insert into members_answers (tenant, sub, answers, handed_in_at) values ('localhost', $1, '[]', now())`, [email])
    await newcomer.goto('/')
    await newcomer.getByRole('button', { name: 'Ask to Join' }).click()
    await expect(newcomer.getByText('You asked to join')).toBeVisible()

    await officer.page.goto(`/applicants/${encodeURIComponent(email)}`)
    await expect(officer.page.getByText(maya.name)).toBeVisible()
    expect(await query('select referred_by from members_applications where sub = $1', [email])).toEqual([{ referred_by: maya.email }])
  })
}

test('where joining is at once, a member can still be confirmed after, and a no is never told', async ({ browser }) => {
  const [maya, bo] = [await member(browser, 'Maya', { at: MEMBERS }), await member(browser, 'Bo', { at: MEMBERS })]
  const newcomer = await browserOf(browser, { baseURL: MEMBERS })
  const email = uniqueEmail('quick')
  await newcomer.goto(`/${maya.username}`)
  await newcomer.getByRole('button', { name: `I Met ${maya.name}` }).click()
  await arriveAs(newcomer, email)
  await newcomer.goto(`/${bo.username}`)
  // Signed in by now: it is kept at once.
  await newcomer.getByRole('button', { name: `I Met ${bo.name}` }).click()
  await expect(newcomer).toHaveURL(`${MEMBERS}/`)
  await join(newcomer)
  // On their own page of what waits, once they are a member.
  await newcomer.goto('/events/reminders')
  const waiting = (name: string) => newcomer.getByText(`${name} hasn't confirmed yet that you met.`)
  await expect(waiting(maya.name)).toBeVisible()
  await bo.page.goto('/events/reminders')
  await bo.page.getByRole('button', { name: "We Didn't Meet" }).click()
  await expect(bo.page.getByText("Kept: you didn't meet.")).toBeVisible()
  await newcomer.reload()
  await expect(waiting(bo.name)).toBeVisible()
  await maya.page.goto('/events/reminders')
  await maya.page.getByRole('button', { name: 'We Met', exact: true }).click()
  await expect(maya.page.getByText(/^You referred /)).toBeVisible()
  await newcomer.reload()
  await expect(waiting(maya.name)).toHaveCount(0)
  await expect(waiting(bo.name)).toBeVisible()
  expect(await query('select referred_by from members_members where sub = $1', [email], MEMBERS)).toEqual([{ referred_by: maya.email }])
})

test('the address says nothing of somebody but their name, to anybody but the other members', async ({ browser }) => {
  const maya = await member(browser, 'Maya', { more: ['--role', 'Treasurer'] })
  await query(`update members_members set bio = 'Grows figs', skills = '["Carpentry"]', shows_roles = true, shows_since = true, shown_email = 'shown@example.com', shown_phone = '+1 555 0100', joined_at = '2019-03-04' where sub = $1`, [maya.email])
  const [{ id }] = await query('select id from members_members where sub = $1', [maya.email])
  const secrets = [maya.email, 'Legal', 'Grows figs', 'Carpentry', 'Treasurer', 'shown@example.com', '555', '2019', id]
  const [stranger, applicant, closed, lapsed, other] = [await browserOf(browser), await browserOf(browser), await member(browser, 'Pia'), await member(browser, 'Lee'), await member(browser, 'Bo')]
  await signIn(applicant, uniqueEmail('applicant'))
  await query(`update members_members set status = 'probationary' where sub = $1`, [closed.email])
  await query(`update members_members set status = 'lapsed' where sub = $1`, [lapsed.email])

  for (const page of [stranger, applicant, closed.page, lapsed.page]) {
    const response = await page.goto(`/${maya.username}`)
    const html = await response!.text()
    const data = await (await page.request.get(`/${maya.username}`, { headers: { rsc: '1' } })).text()
    for (const secret of secrets) for (const sent of [html, data]) expect(sent.includes(secret), secret).toBe(false)
    await expect(page.getByRole('heading', { level: 1, name: maya.name })).toBeVisible()
    await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/)
    // Of somebody on hold, of one of our pages written otherwise, and of nobody: the same.
    const nowhere = []
    for (const address of [`/${lapsed.username}`, '/LIST', '/nobody-at-all']) {
      const answer = await page.goto(address)
      if (page === lapsed.page && address === `/${lapsed.username}`) {
        await expect(page).toHaveURL('/')
        continue
      }
      expect(answer!.status()).toBe(200)
      nowhere.push(await main(page).innerText())
    }
    expect(new Set(nowhere).size).toBe(1)
    expect(nowhere[0]).toContain('Nobody goes by this here')
  }
  for (const page of [closed.page, lapsed.page]) {
    await page.goto(`/${maya.username}`)
    await expect(main(page).getByRole('button')).toHaveCount(0)
  }

  await other.page.goto(`/list/${id}`)
  await expect(other.page).toHaveURL(`/${maya.username}`)
  await expect(main(other.page)).toContainText('Grows figs')
  await expect(main(other.page)).toContainText('Treasurer')
  await maya.page.goto(`/${maya.username}`)
  await expect(main(maya.page).getByRole('link', { name: 'Log Hours' })).toBeVisible()
  await main(maya.page).getByRole('link', { name: 'Show Your Code' }).click()
  await expect(main(maya.page)).toContainText(`${maya.name} is a member of `)
})

/** What is answered at an address, but for the address and what tells one request from the next: the page, or where it leads. */
const sentOf = async (page: Page, path: string, headers: Record<string, string> = {}) => {
  const ask = (to: string) => page.request.get(to, { headers, maxRedirects: 0 })
  const first = await ask(path)
  // Asked for as data, Next first has it asked for by a name of its own.
  const answer = first.headers().location?.includes('_rsc') ? await ask(first.headers().location) : first
  const text = await answer.text()
  // The request has a name of its own in there, too.
  const request = /"([\w-]{21})v"/.exec(text)?.[1] ?? 'REQUEST'
  return [answer.status(), answer.headers().location, text].join('\n').replaceAll(path.split('/').at(-1)!, 'ADDRESS').replaceAll(request, 'REQUEST')
}

test('somebody on hold is nobody to whoever may not tell, down to the order of what is sent', async ({ browser }) => {
  // Six people to sign in, and what each is sent several times over.
  test.slow()
  const [lapsed, active, probationary, onHold, advisor] = await Promise.all(['Lee', 'Bo', 'Pia', 'Una', 'Ad'].map((first) => member(browser, first)))
  const [stranger, newcomer] = [await browserOf(browser), await browserOf(browser)]
  await signIn(newcomer, uniqueEmail('newcomer'))
  for (const [{ email }, status] of [[lapsed, 'lapsed'], [probationary, 'probationary'], [onHold, 'suspended']] as const) await query('update members_members set status = $2 where sub = $1', [email, status])
  // They were made a member to be signed in, and help from outside instead.
  await query('delete from members_members where sub = $1', [advisor.email])
  await query(`insert into members_advisors (tenant, sub, name, email) values ('localhost', $1, 'Ad', $1)`, [advisor.email])
  const [{ id }] = await query('select id from members_members where sub = $1', [lapsed.email])
  // As long as theirs, or it would be told by that.
  const [none, noId] = [`no${lapsed.username.slice(2)}`, '00000000-0000-4000-8000-000000000000']
  const lookers = { stranger, newcomer, advisor: advisor.page, probationary: probationary.page, active: active.page, 'on hold': onHold.page }
  for (const [who, page] of Object.entries(lookers)) {
    for (const [theirs, nobodys] of [[`/${lapsed.username}`, `/${none}`], [`/list/${id}`, `/list/${noId}`]]) {
      for (const headers of [{}, { rsc: '1' }] as Record<string, string>[]) {
        // More than once: what is put together in one order or another by chance would be told apart by how often.
        const [one, other] = [new Set<string>(), new Set<string>()]
        for (let time = 0; time < 3; time += 1) {
          one.add(await sentOf(page, theirs, headers))
          other.add(await sentOf(page, nobodys, headers))
        }
        expect([...one].sort(), `${who} at ${theirs}`).toEqual([...other].sort())
        if (nobodys === `/${none}`) for (const sent of one) expect(sent, who).toMatch(/^200\n[^]*Nobody goes by this here/)
      }
    }
  }
  expect(await sentOf(active.page, `/${lapsed.username}`)).toContain('Nobody goes by this here')
  expect(await sentOf(active.page, `/list/${id}`)).toContain("There's no page here")
})

test('an address from before their name changed leads to the one in use', async ({ browser }) => {
  const maya = await member(browser, 'Maya')
  const after = fresh('Mayra')
  await share(maya.page, maya.email, { nickname: after.name, username: true })
  await maya.page.context().clearCookies()
  await signIn(maya.page, maya.email)
  const stranger = await browserOf(browser)
  await stranger.goto(`/${maya.username}`)
  await expect(stranger).toHaveURL(`/${after.username}`)
  await expect(stranger.getByRole('heading', { level: 1, name: after.name })).toBeVisible()
  // Another name, which is taken, by somebody or other: the address that they had is the one on their tag, with the name.
  const taken = fresh('Myra').name
  await share(maya.page, maya.email, { nickname: taken })
  await maya.page.context().clearCookies()
  await signIn(maya.page, maya.email)
  await maya.page.goto('/tag')
  await expect(main(maya.page).getByRole('link', { name: `localhost:3122/${after.username}` })).toBeVisible()
  await expect(main(maya.page).getByRole('heading', { name: taken })).toBeVisible()
  await stranger.goto(`/${maya.username}`)
  await expect(stranger).toHaveURL(`/${after.username}`)
  await expect(stranger.getByRole('heading', { level: 1, name: taken })).toBeVisible()
  // Once they prefer no name, there is only their legal one, which they never let be on a tag: there is no address for it, and the ones from before say it to nobody.
  await share(maya.page, maya.email, {})
  await maya.page.context().clearCookies()
  await signIn(maya.page, maya.email)
  await maya.page.goto('/tag')
  await expect(maya.page.getByText("There's no address for your tag yet")).toBeVisible()
  await expect(maya.page.getByRole('link', { name: 'Go to Your Account' })).toBeVisible()
  for (const username of [maya.username, after.username]) {
    await stranger.goto(`/${username}`)
    await expect(stranger.getByRole('heading', { level: 1, name: 'Nobody goes by this here' })).toBeVisible()
  }
})

test('a member who is signed out signs in from the address, and is brought back to it', async ({ browser }) => {
  const [maya, bo] = [await member(browser, 'Maya'), await member(browser, 'Bo')]
  await bo.page.context().clearCookies()
  await bo.page.goto(`/${maya.username}`)
  await bo.page.getByRole('link', { name: 'Sign In as a Member' }).click()
  await arriveAs(bo.page, bo.email)
  await expect(bo.page).toHaveURL(`/${maya.username}`)
  await expect(bo.page.getByRole('button', { name: 'Add as a Friend' })).toBeVisible()
  // Nor does saying that they met make them somebody new.
  await bo.page.context().clearCookies()
  await bo.page.goto(`/${maya.username}`)
  await bo.page.getByRole('button', { name: /^I Met/ }).click()
  await arriveAs(bo.page, bo.email)
  await expect(bo.page).toHaveURL(`/${maya.username}`)
  expect(await query('select * from members_meetings where sub = $1', [bo.email])).toEqual([])
})

for (const javaScriptEnabled of [true, false]) {
  test(`friends ask, say yes and end it, and log hours together, ${javaScriptEnabled ? 'with' : 'without'} JavaScript`, async ({ browser }) => {
    const [maya, bo] = [await member(browser, 'Maya', { options: { javaScriptEnabled } }), await member(browser, 'Bo', { options: { javaScriptEnabled } })]
    await bo.page.goto(`/${maya.username}`)
    await bo.page.getByRole('button', { name: 'Add as a Friend' }).click()
    await expect(bo.page.getByText(`You asked ${maya.name} to be friends.`)).toBeVisible()
    await maya.page.goto('/')
    await maya.page.getByRole('link', { name: 'Answer Them' }).click()
    await expect(maya.page).toHaveURL('/friends')
    await maya.page.getByRole('button', { name: 'Add as a Friend' }).click()
    await expect(maya.page.locator('#friends')).toContainText(bo.name)
    await bo.page.goto('/friends')
    await expect(bo.page.locator('#friends')).toContainText(maya.name)

    // First of all who could have been there, and picked where they came from her page.
    await bo.page.goto('/hours')
    const boxes = bo.page.getByRole('group', { name: /Who was with you/ }).first()
    await expect(boxes.getByRole('checkbox').first()).toHaveAccessibleName(maya.name)
    await bo.page.goto(`/${maya.username}`)
    await bo.page.getByRole('link', { name: 'Log Hours Together' }).click()
    await expect(bo.page).toHaveURL(/\/hours\/with\//)
    await expect(bo.page.getByRole('checkbox', { name: maya.name }).first()).toBeChecked()
    await bo.page.getByLabel(/^What did you do\?$/).fill('Moved the compost')
    await bo.page.getByLabel('Hours', { exact: true }).fill('2')
    if (!javaScriptEnabled) await bo.page.getByLabel('Day', { exact: true }).fill(new Date().toISOString().slice(0, 10))
    await bo.page.getByRole('button', { name: 'Save Hours' }).click()
    await expect.poll(() => query('select asked.sub from members_hours_asked asked join members_hours h on h.id = asked.entry where h.sub = $1', [bo.email])).toEqual([{ sub: maya.email }])

    await maya.page.goto(`/${bo.username}`)
    await maya.page.getByRole('button', { name: 'End Friendship' }).click()
    await expect(maya.page.getByRole('button', { name: 'Add as a Friend' })).toBeVisible()
    await bo.page.goto('/friends')
    await expect(main(bo.page)).toContainText('No friends yet')
    await expect(main(bo.page)).not.toContainText(maya.name)
  })
}

/** What a camera reads of a page that is held up to it. */
const readFrom = async (page: Page) => {
  const { pixels, width, height } = await page.evaluate(async (taken) => {
    const image = Object.assign(new Image(), { src: `data:image/png;base64,${taken}` })
    await image.decode()
    const { width, height } = image
    const canvas = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d')!
    canvas.drawImage(image, 0, 0)
    const [bytes, part] = [canvas.getImageData(0, 0, width, height).data, 0x8000]
    // As text: told number by number, a million of them take a gigabyte on the way here.
    const text = Array.from({ length: Math.ceil(bytes.length / part) }, (_, at) => String.fromCharCode(...bytes.subarray(at * part, (at + 1) * part))).join('')
    return { pixels: btoa(text), width, height }
  }, (await page.screenshot()).toString('base64'))
  return jsQR(new Uint8ClampedArray(Buffer.from(pixels, 'base64')), width, height)?.data
}

for (const javaScriptEnabled of [true, false]) {
  test(`a member has their code to hold up, the address to send, and what somebody sees there, ${javaScriptEnabled ? 'with' : 'without'} JavaScript`, async ({ browser }) => {
    const maya = await member(browser, 'Maya', { options: { javaScriptEnabled, colorScheme: 'dark', viewport: { width: 390, height: 844 }, permissions: ['clipboard-read', 'clipboard-write'] } })
    const { page } = maya
    await query(`update members_members set joined_at = '2019-03-04' where sub = $1`, [maya.email])
    const copy = main(page).getByRole('button', { name: 'Copy Address' })
    await page.goto('/tag')
    expect(await readFrom(page)).toBe(`${GARDEN}/${maya.username}`)
    await expect(main(page).getByRole('link', { name: `localhost:3122/${maya.username}` })).toHaveAttribute('href', `${GARDEN}/${maya.username}`)
    await expect(copy).toBeVisible({ visible: javaScriptEnabled })
    await expect(main(page).getByRole('heading', { name: maya.name })).toBeVisible()
    await expect(main(page)).toContainText('Member since March 2019')
    await expect(main(page)).toContainText(new RegExp(`What they see\\s*${maya.name} is a member of `))
    await expect(main(page)).toContainText("Whoever checks people's details makes the tag to wear, and you can ask them for one.")
    if (javaScriptEnabled) {
      await copy.click()
      await expect(page.getByText('Address copied.')).toBeVisible()
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`${GARDEN}/${maya.username}`)
      await page.evaluate(() => Object.assign(navigator.clipboard, { writeText: () => Promise.reject(new DOMException('', 'NotAllowedError')) }))
      await copy.click()
      await expect(page.getByText('Select the address and copy it yourself.')).toBeVisible()
    }
  })
}

test('no tag is made here: its old address is nobody’s, for whoever may let people in too', async ({ browser }) => {
  const officer = await member(browser, 'Zed', { more: ['--role', 'officer'] })
  await officer.page.goto('/tag')
  const leads = await officer.page.locator('a[href]').evaluateAll((all) => all.map((link) => new URL((link as HTMLAnchorElement).href).pathname))
  expect(leads).toContain('/tag')
  expect(leads.filter((path) => /^\/(tags|tag\/for)/.test(path))).toEqual([])
  // Kept as one of this app's own names, so that it is never somebody's.
  await query(`insert into members_usernames (tenant, username, sub) values ('localhost', 'tags', $1)`, [officer.email])
  await officer.page.goto('/tags')
  await expect(main(officer.page).getByRole('heading', { level: 1, name: 'Nobody goes by this here' })).toBeVisible()
  await query(`delete from members_usernames where username = 'tags'`)
})

/** Somebody signed out says that they met a member, and signs in for it. */
const sayMet = async (page: Page, { username }: { username: string }, email: string) => {
  await page.goto(`/${username}`)
  await page.getByRole('button', { name: /^I Met/ }).click()
  await arriveAs(page, email)
  await expect(page).toHaveURL('/')
}
/** Whom they are waiting for, on their first page. */
const waitingFor = (page: Page, { name }: { name: string }) => main(page).getByRole('listitem').filter({ hasText: `${name} hasn't confirmed yet that you met.` })

test('what somebody pressed and walked away from is never said by whoever signs in next', async ({ browser }) => {
  const [maya, pia] = [await member(browser, 'Maya'), await member(browser, 'Pia')]
  const press = async () => {
    const page = await browserOf(browser)
    await page.goto(`/${maya.username}`)
    await page.getByRole('button', { name: /^I Met/ }).click()
    await expect(page).toHaveURL(new RegExp(`^${MOCK_ID}/`))
    return page
  }
  const [shared, next] = [await press(), uniqueEmail('next')]
  await signIn(shared, next)
  expect(await query('select * from members_meetings where sub = $1', [next])).toEqual([])
  await expect(main(shared)).not.toContainText(maya.name)
  await maya.page.goto('/events/reminders')
  await expect(maya.page.getByRole('heading', { name: /^Did you meet/ })).toHaveCount(0)
  // Nor does it lead anybody somewhere else than they were going.
  const again = await press()
  await again.goto('/hours')
  await arriveAs(again, pia.email)
  await expect(again).toHaveURL('/hours')
})

for (const javaScriptEnabled of [true, false]) {
  test(`what somebody said can be taken back, and a no holds all the same, ${javaScriptEnabled ? 'with' : 'without'} JavaScript`, async ({ browser }) => {
    const options = { javaScriptEnabled }
    const [maya, bo] = [await member(browser, 'Maya', { options }), await member(browser, 'Bo', { options })]
    const [newcomer, email] = [await browserOf(browser, options), uniqueEmail('new')]
    await share(newcomer, email, { nickname: 'Robin' })
    const say = async ({ username, name }: { username: string; name: string }) => {
      await newcomer.goto(`/${username}`)
      await expect(main(newcomer)).toContainText(`${name} will see Robin as your name.`)
      await newcomer.getByRole('button', { name: /^I Met/ }).click()
      await expect(newcomer).toHaveURL('/')
    }
    const asks = async ({ page }: { page: Page }) => {
      await page.goto('/events/reminders')
      return page.getByRole('heading', { name: 'Did you meet Robin?' }).count()
    }
    await sayMet(newcomer, maya, email)
    await say(bo)
    await expect(waitingFor(newcomer, maya)).toContainText("They see Robin as your name.")
    expect(await asks(maya)).toBe(1)
    await maya.page.getByRole('button', { name: "We Didn't Meet" }).click()
    await expect(maya.page.getByText("Kept: you didn't meet. They aren't told.")).toBeVisible()

    // Neither can tell one from the other, before and after.
    for (const one of [maya, bo]) {
      await newcomer.goto('/')
      await waitingFor(newcomer, one).getByRole('button', { name: 'Take Back' }).click()
      await expect(newcomer.getByText(`Taken back. ${one.name} isn't asked any more.`)).toBeVisible()
      await newcomer.goto('/')
      await expect(waitingFor(newcomer, one)).toHaveCount(0)
      expect(await asks(one)).toBe(0)
    }
    expect(await query('select name from members_meetings where sub = $1', [email])).toEqual([{ name: null }, { name: null }])
    for (const one of [maya, bo]) {
      await say(one)
      await expect(waitingFor(newcomer, one)).toContainText("They see Robin as your name.")
    }
    expect([await asks(maya), await asks(bo)]).toEqual([0, 1])

    // Nor does it come back with what they wrote on an application.
    await query(`insert into members_answers (tenant, sub, answers) values ('localhost', $1, '[]')`, [email])
    await newcomer.goto('/')
    await newcomer.getByRole('button', { name: 'Delete My Answers' }).click()
    await expect(newcomer.getByText("hasn't confirmed yet")).toHaveCount(0)
    expect(await asks(bo)).toBe(0)
    await say(maya)
    await expect(waitingFor(newcomer, maya)).toHaveCount(1)
    expect(await asks(maya)).toBe(0)
  })
}

test('whoever has chosen no language reads the address in their browser’s, whoever it leads to', async ({ browser }) => {
  const maya = await member(browser, 'Maya')
  const from = async (locale: string, address: string, language?: string) => {
    const page = await browserOf(browser, { locale })
    if (language) await page.context().addCookies([{ name: 'locale', value: language, url: GARDEN }])
    const response = await page.goto(address)
    return { page, status: response!.status(), at: new URL(page.url()).pathname, lang: await page.locator('html').getAttribute('lang') }
  }
  expect(await from('es-MX', `/${maya.username.toUpperCase()}`)).toMatchObject({ status: 200, at: `/es/${maya.username}`, lang: 'es' })
  expect(await from('es-MX', '/nobody-at-all')).toMatchObject({ status: 200, at: '/es/nobody-at-all', lang: 'es' })
  // Theirs is English, or one there is not here; they chose English; or the address has a language.
  expect(await from('en-GB', `/${maya.username}`)).toMatchObject({ at: `/${maya.username}`, lang: 'en' })
  expect(await from('sv-SE', `/${maya.username}`)).toMatchObject({ at: `/${maya.username}`, lang: 'en' })
  expect(await from('es-MX', `/${maya.username}`, 'en')).toMatchObject({ at: `/${maya.username}`, lang: 'en' })
  expect(await from('es-MX', `/fr/${maya.username}`)).toMatchObject({ at: `/fr/${maya.username}`, lang: 'fr' })
  // And another is at hand on both.
  for (const address of [`/${maya.username}`, '/nobody-at-all']) {
    const { page } = await from('en-US', address)
    await main(page).getByRole('combobox', { name: 'Language' }).click()
    await page.getByRole('option', { name: 'Kreyòl Ayisyen' }).click()
    await expect(page).toHaveURL(`/ht${address}`)
    await expect(page.locator('html')).toHaveAttribute('lang', 'ht')
  }
})

test('somebody is told by which name they are asked about, before they are', async ({ browser }) => {
  const maya = await member(browser, 'Maya')
  const [newcomer, email] = [await browserOf(browser), uniqueEmail('legal')]
  await newcomer.goto(`/${maya.username}`)
  await expect(main(newcomer)).toContainText('You sign in or sign up next.')
  await expect(main(newcomer)).toContainText('your preferred name, or your legal name if you have none')
  await signIn(newcomer, email)
  await newcomer.goto(`/${maya.username}`)
  await expect(main(newcomer)).not.toContainText('You sign in or sign up next.')
  await expect(main(newcomer)).toContainText(`${maya.name} will see Member ${email.split('@')[0]} as your name.`)
  await expect(main(newcomer)).toContainText("That's the legal name in your account.")
  await expect(main(newcomer).getByRole('link', { name: 'Go to Your Account' })).toHaveAttribute('href', `${MOCK_ID}/account`)
  // They go by another from then on, and it is that one.
  await share(newcomer, email, { nickname: 'Robin' })
  await main(newcomer).getByRole('link', { name: 'Check Again' }).click()
  await expect(newcomer).toHaveURL(`/${maya.username}`)
  await expect(main(newcomer)).toContainText(`${maya.name} will see Robin as your name.`)
  await expect(main(newcomer)).not.toContainText('legal name')
  // An advisor joins nothing.
  await query(`insert into members_advisors (tenant, sub, name) values ('localhost', $1, 'Robin')`, [email])
  await newcomer.reload()
  await expect(main(newcomer).getByRole('heading', { name: maya.name })).toBeVisible()
  await expect(main(newcomer).getByRole('link', { name: 'See How to Join' })).toHaveCount(0)
  await expect(main(newcomer).getByRole('button', { name: /^I Met/ })).toHaveCount(0)
})

test('an address that leads to nobody, or can’t be read, says so in the page itself', async ({ browser }) => {
  const [maya, officer] = [await member(browser, 'Maya'), await member(browser, 'Zed', { more: ['--role', 'officer'] })]
  const stranger = await browserOf(browser)
  const says = { 'Nobody goes by this here': 'en', 'Nadie tiene esta dirección aquí': 'es' }
  const unread = ['%zz', `${maya.username}%zz`, '%E0%A4%A', '%00', 'list/%zz', 'hours/%zz', 'applicants/%zz', 'applicants/%00', 'roll/%00']
  for (const page of [stranger, maya.page, officer.page]) {
    for (const address of ['nobody-at-all', ...unread]) {
      for (const [words, lang] of Object.entries(says)) {
        const answer = await page.request.get(`${lang === 'en' ? '' : `/${lang}`}/${address}`, { maxRedirects: 0 })
        expect(answer.status(), address).toBe(200)
        const html = await answer.text()
        expect(html, address).toMatch(new RegExp(`<html lang="${lang}"`))
        expect(html, address).toMatch(new RegExp(`<h1[^>]*>${words}<`))
        expect(html, address).toMatch(/<meta name="robots" content="noindex/)
      }
    }
    // What is no page of ours is still not found.
    for (const address of ['/api/%zz', '/auth/%zz', '/brand/%zz', '/_next/%zz', '/nobody/at/all', '/robots.txt', '/favicon.ico', '/sw.js', '/.env', '/es/robots.txt', '/old.css?a=b']) expect((await page.request.get(address)).status(), address).toBe(404)
  }
  // What is served here is there first.
  expect((await stranger.request.get('/next.svg')).status()).toBe(200)
  // Nor is what comes after the address more than there is to look for.
  for (const address of ['/applicants?welcomed=%00', '/applicants?declined=%00', '/applicants?welcomed=a%00&welcomed=b']) expect((await officer.page.request.get(address)).status(), address).toBe(200)
  const newcomer = await browserOf(browser)
  await signIn(newcomer, uniqueEmail('new'))
  for (const address of ['/?referral=%00', '/join?referral=%00']) expect((await newcomer.request.get(address)).status(), address).toBe(200)

  // As they are read, without any JavaScript.
  const plain = await browserOf(browser, { javaScriptEnabled: false, storageState: await maya.page.context().storageState() })
  await plain.goto('/nobody-at-all')
  await expect(plain.getByRole('heading', { level: 1, name: 'Nobody goes by this here' })).toBeVisible()
  await expect(main(plain).getByRole('link', { name: 'Go to Members' })).toBeVisible()
  const answer = await plain.goto('/list/00000000-0000-4000-8000-000000000000')
  expect(answer!.status()).toBe(200)
  await expect(plain.getByRole('heading', { level: 1, name: "There's no page here" })).toBeVisible()
  await expect(plain.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/)
})

test('an answer says what came of it, where it was asked, and nothing moves for it', async ({ browser }) => {
  const maya = await member(browser, 'Maya')
  for (const nickname of ['Robin', 'Sam']) {
    const [newcomer, email] = [await browserOf(browser), uniqueEmail(nickname.toLowerCase())]
    await share(newcomer, email, { nickname })
    await sayMet(newcomer, maya, email)
  }
  const { page } = maya
  const tops = () =>
    main(page)
      .locator('h1, h2, dt, p, button, div > a')
      .evaluateAll((all) => all.filter((one) => one.closest('[aria-busy]') || !one.closest('[inert]')).map((one) => `${one.tagName} ${Math.round(one.getBoundingClientRect().top)}`))
  // On its way, the page has room for the questions already.
  await page.goto('/')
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
  await page.getByRole('tabpanel').getByRole('link', { name: 'Answer Them' }).first().click()
  await expect(page.getByRole('heading', { level: 1, name: 'Reminders' })).toBeVisible()
  await expect(page.locator('main [aria-busy=true]').first()).toBeAttached()
  const before = await tops()
  letGo()
  await expect(page.locator('main [aria-busy=true]')).toHaveCount(0)
  const drawn = await tops()
  expect(drawn).toEqual(before)
  await page.unrouteAll({ behavior: 'wait' })

  const question = (name: string) => main(page).getByRole('region', { name: `Did you meet ${name}?` })
  await expect(question('Robin')).toContainText("With a yes, you referred them. That can't be taken back.")
  // Neither is the one to press.
  const [yes, no] = [question('Robin').getByRole('button', { name: 'We Met', exact: true }), question('Robin').getByRole('button', { name: "We Didn't Meet" })]
  expect(await yes.getAttribute('class')).toBe(await no.getAttribute('class'))
  await yes.click()
  await expect(question('Robin')).toContainText('You referred Robin for membership.')
  await expect(question('Robin')).toBeFocused()
  expect((await tops()).filter((one) => one.startsWith('H2'))).toEqual(drawn.filter((one) => one.startsWith('H2')))
  await question('Sam').getByRole('button', { name: "We Didn't Meet" }).click()
  await expect(question('Sam')).toContainText("Kept: you didn't meet.")
  await expect(question('Sam')).toBeFocused()
  await expect(question('Robin')).toContainText('You referred Robin for membership.')
})

for (const width of [390, 768, 1500]) {
  test(`nothing runs over sideways at ${width}`, async ({ browser }) => {
    const [officer, maya] = [await member(browser, 'Zed', { more: ['--role', 'officer'] }), await member(browser, 'Wilhelmina-Alexandrina')]
    const { page } = officer
    await page.setViewportSize({ width, height: 900 })
    for (const address of [`/${maya.username}`, `/ar/${maya.username}`, `/${officer.username}`, '/de/friends', '/tag', '/ar/tag']) {
      await page.goto(address)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), address).toBeLessThanOrEqual(0)
    }
  })
}
