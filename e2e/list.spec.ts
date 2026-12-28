import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { expect, type Browser, type BrowserContextOptions, type Page } from '@playwright/test'
import pg from 'pg'
import { arrived, join, MOCK_ID, share, signIn, test, uniqueEmail, untilNextSecond } from './people'

const GARDEN = 'http://localhost:3122'
const ROOT = path.resolve(import.meta.dirname, '..')
const DATABASE = '30422'

/** Somebody the garden has already, added the way an organization adds its first members. */
const add = (email: string, ...more: string[]) =>
  execFileSync(process.execPath, [path.join(ROOT, 'lib', 'cli.ts'), 'members', 'add', '--sub', email, '--email', email, ...more], {
    cwd: ROOT,
    env: { ...process.env, FG_TENANT: 'localhost', FG_MEMBERS_DATA_DIR: 'e2e/.garden', FG_MEMBERS_EMBEDDED_DATABASE_PORT: DATABASE },
    stdio: 'ignore',
  })

/** What only an organization says of a member, or what they said themselves before. */
const set = async (email: string, columns: string) => {
  const client = new pg.Client({ connectionString: `postgres://postgres:postgres@127.0.0.1:${DATABASE}/postgres?sslmode=disable` })
  await client.connect()
  await client.query(`update members_members set ${columns} where sub = $1`, [email])
  await client.end()
}

/** Somebody else, in a browser of their own. */
const somebody = async (browser: Browser, email: string, options: BrowserContextOptions = {}) => {
  const page = await (await browser.newContext({ baseURL: GARDEN, ...options })).newPage()
  await signIn(page, email)
  return page
}

const nameOf = (email: string) => `Member ${email.split('@')[0]}`
const row = (page: Page, name: string) => page.locator('#members li').filter({ hasText: name })
const find = (page: Page) => page.getByRole('searchbox', { name: 'Find a member' })

/** Everything on a page that has a place of its own. */
const places = (page: Page) =>
  page
    .getByRole('main')
    .locator('nav a, h1, h1 + p, h2, p, dt, label, button, div > a, input:not([aria-hidden=true], [type=hidden]), textarea')
    .evaluateAll((elements) => elements.filter((element) => element.closest('[aria-busy]') || !element.closest('[inert]')).map((element) => Math.round(element.getBoundingClientRect().top)))

test.describe('the member list', () => {
  test.use({ baseURL: GARDEN })

  test('has every member in good standing, by the name they go by, and is narrowed by typing', async ({ page }) => {
    const [ana, bo] = [uniqueEmail('ana'), uniqueEmail('bo')]
    add(ana, '--name', nameOf(ana))
    add(bo, '--name', nameOf(bo), '--role', 'Treasurer')
    const skill = `Beekeeping ${bo.split('@')[0]}`
    await set(bo, `skills = '["${skill}"]', shows_roles = true, shows_since = true`)
    await signIn(page, ana)
    await page.getByRole('navigation', { name: 'Members' }).getByRole('link', { name: 'Member list' }).click()
    await expect(page).toHaveURL('/list')
    await expect(page.getByRole('heading', { name: 'Member list', level: 1 })).toBeVisible()
    await expect(row(page, nameOf(ana))).toContainText('You')
    await expect(row(page, nameOf(bo))).toContainText(/Treasurer · Member since \w+ \d+, \d{4}/)
    await expect(page.getByRole('heading', { name: 'Memberships on hold' })).toHaveCount(0)

    await find(page).fill(skill.toUpperCase())
    await expect(page.locator('#members li')).toHaveCount(1)
    await expect(row(page, nameOf(bo))).toContainText(skill)
    await expect(page.getByRole('status').filter({ hasText: 'One person matches.' })).toBeVisible()
    await find(page).fill('nobody goes by this')
    await expect(page.getByText('Nobody matches that.')).toBeVisible()
    await expect(page).toHaveURL('/list')
    await page.getByRole('button', { name: 'Show Everyone' }).click()
    await expect(find(page)).toHaveValue('')
    await expect(find(page)).toBeFocused()
    await expect(row(page, nameOf(ana))).toBeVisible()
    // Enter sends it nowhere.
    await find(page).fill('treas')
    await find(page).press('Enter')
    await expect(row(page, nameOf(bo))).toBeVisible()
    await expect(page).toHaveURL('/list')
  })

  test('says only the name of somebody who has set nothing, but to those who let people in', async ({ page, browser }) => {
    const [quiet, other, officer] = [uniqueEmail('quiet'), uniqueEmail('other'), uniqueEmail('officer')]
    // Nobody else's, to look for in everything the browser is sent.
    const role = `Keeper of ${quiet.split('@')[0].replace('quiet', 'keys')}`
    add(quiet, '--name', nameOf(quiet), '--role', role, '--status', 'probationary')
    add(other, '--name', nameOf(other))
    add(officer, '--name', nameOf(officer), '--role', 'officer')
    await set(quiet, "joined_at = '2003-02-01'")
    const isSecret = async (html: string) => {
      for (const secret of [role, quiet, '2003-02-01', 'February 1, 2003']) expect(html).not.toContain(secret)
    }

    // Everything this browser is ever sent, what a link fetches too.
    const answers: Promise<string>[] = []
    page.on('response', (response) => {
      if (/text\/(html|x-component|plain)/.test(response.headers()['content-type'] ?? '')) answers.push(response.text().catch(() => ''))
    })
    await signIn(page, other)
    await isSecret(await (await page.goto('/list'))!.text())
    // Its words, and nothing but.
    expect((await row(page, nameOf(quiet)).innerText()).trim()).toMatch(new RegExp(`${nameOf(quiet)}$`))
    await expect(row(page, nameOf(quiet))).not.toContainText(/Probationary|since/i)
    await find(page).fill(role)
    await expect(page.getByText('Nobody matches that.')).toBeVisible()
    await find(page).fill('')
    const at = (await row(page, nameOf(quiet)).getByRole('link').getAttribute('href'))!
    await isSecret(await (await page.goto(at))!.text())
    await expect(page.getByRole('heading', { name: nameOf(quiet), level: 1 })).toBeVisible()
    await expect(page.getByText("This member hasn't added anything else yet.")).toBeVisible()
    await expect(page.getByRole('main').locator('dt')).toHaveCount(0)
    await page.getByRole('main').getByRole('link', { name: 'Member list' }).click()
    await arrived(page)
    await row(page, nameOf(quiet)).getByRole('link').click()
    await expect(page.getByRole('heading', { name: nameOf(quiet), level: 1 })).toBeVisible()
    const data = await page.request.get(at, { headers: { rsc: '1' } })
    expect(data.headers()['content-type']).toContain('text/x-component')
    const sent = [await data.text(), ...(await Promise.all(answers))]
    expect(sent.filter((text) => text.includes(nameOf(quiet))).length).toBeGreaterThan(3)
    for (const text of sent) await isSecret(text)

    // On their own, that this is all there is, and the way to more.
    const own = await somebody(browser, quiet)
    await own.goto(at)
    await expect(own.getByText('The member list shows only this name.')).toBeVisible()
    await expect(own.getByText(role)).toHaveCount(0)
    await expect(own.getByRole('link', { name: 'Add to Your Profile' })).toHaveAttribute('href', '/profile')

    const confirmer = await somebody(browser, officer)
    await confirmer.goto('/list')
    await expect(confirmer.getByText('Other members see no more than each person shows.', { exact: false })).toBeVisible()
    await expect(row(confirmer, nameOf(quiet))).toContainText('Probationary')
    await expect(row(confirmer, nameOf(quiet))).toContainText('Member since February 1, 2003')
    await find(confirmer).fill(role)
    await expect(confirmer.locator('#members li')).toHaveCount(1)
    await row(confirmer, nameOf(quiet)).getByRole('link').click()
    await arrived(confirmer)
    const apart = confirmer.locator('section').filter({ hasText: 'Only for people who can let new members in' })
    for (const told of ["Other members don't see this part.", 'Probationary', role, 'February 1, 2003']) await expect(apart.getByText(told)).toBeVisible()
    await expect(confirmer.getByText(quiet)).toHaveCount(0)
  })

  test('shows one thing of a membership for each box somebody turns on', async ({ page, browser }) => {
    const [ana, bo] = [uniqueEmail('shows'), uniqueEmail('looks')]
    add(ana, '--name', nameOf(ana), '--role', 'Secretary')
    add(bo, '--name', nameOf(bo))
    await set(ana, "joined_at = '2011-06-05'")
    await signIn(page, ana)
    const other = await somebody(browser, bo)
    await other.goto('/profile')
    // Nothing to show there.
    await expect(other.getByRole('checkbox', { name: 'My roles' })).toHaveCount(0)
    await other.goto('/list')
    const at = (await row(other, nameOf(ana)).getByRole('link').getAttribute('href'))!
    const things = { 'My roles': 'Secretary', 'When I became a member': 'June 5, 2011' }
    for (const [box, thing] of Object.entries(things)) {
      await page.goto('/profile')
      for (const name of Object.keys(things)) await page.getByRole('checkbox', { name }).setChecked(name === box)
      await page.getByRole('button', { name: 'Save Profile' }).click()
      await expect(page.getByRole('region', { name: 'Notifications' }).getByText('Saved.')).toBeVisible()
      await other.goto(at)
      for (const shown of Object.values(things)) await expect(other.getByRole('main').getByText(shown), `${box}: ${shown}`).toHaveCount(shown === thing ? 1 : 0)
    }
  })

  test('is whole without JavaScript, and each member has a page', async ({ browser }) => {
    const [ana, bo] = [uniqueEmail('plain'), uniqueEmail('other')]
    add(ana)
    add(bo, '--name', nameOf(bo))
    await set(bo, `bio = 'Grows tomatoes.', skills = '["Carpentry"]', notice = 'day', ways = '["paper", "talking"]'`)
    const page = await somebody(browser, ana, { javaScriptEnabled: false })
    await page.goto('/list')
    await expect(row(page, nameOf(bo))).toBeVisible()
    await expect(find(page)).toBeHidden()

    await row(page, nameOf(bo)).getByRole('link').click()
    await expect(page.getByRole('heading', { name: nameOf(bo), level: 1 })).toBeVisible()
    for (const told of ['Grows tomatoes.', 'Carpentry', 'Ask on the day', 'On paper', 'By talking it over']) await expect(page.getByRole('main').getByText(told)).toBeVisible()
    // What they left out is not there at all, and nor is what they do not show.
    for (const left of ['Email address', 'Phone number', 'On a computer', 'Member since']) await expect(page.getByRole('main').getByText(left)).toHaveCount(0)
    expect(await page.content()).not.toContain(bo)
    expect(page.url()).toMatch(/\/list\/[\da-f-]{36}$/)
    await set(bo, `shown_email = '${bo}', shown_phone = '+1 (612) 555-0142'`)
    await page.reload()
    await expect(page.getByRole('link', { name: bo })).toHaveAttribute('href', `mailto:${bo}`)
    await expect(page.getByRole('link', { name: '+1 (612) 555-0142' })).toHaveAttribute('href', 'tel:+16125550142')
    await page.getByRole('main').getByRole('link', { name: 'Member list' }).click()
    await expect(page).toHaveURL('/list')
  })

  test('turns away a member whose membership is on hold, whom only those who let people in are told of', async ({ page, browser }) => {
    const [lapsed, suspended, member, officer] = [uniqueEmail('lapsed'), uniqueEmail('suspended'), uniqueEmail('member'), uniqueEmail('officer')]
    for (const email of [lapsed, suspended, member]) add(email, '--name', nameOf(email))
    add(officer, '--name', nameOf(officer), '--role', 'officer')
    await set(lapsed, "status = 'lapsed'")
    await set(suspended, "status = 'suspended'")
    await signIn(page, lapsed)
    await expect(page.getByText('Lapsed', { exact: true })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Member list' })).toHaveCount(0)

    const confirmer = await somebody(browser, officer)
    await confirmer.goto('/list')
    await expect(row(confirmer, nameOf(lapsed))).toHaveCount(0)
    const held = confirmer.locator('#on-hold li')
    await expect(held.filter({ hasText: nameOf(lapsed) })).toContainText('Lapsed')
    await expect(held.filter({ hasText: nameOf(suspended) })).toContainText('Suspended')
    await expect(confirmer.getByText('Only people who can let new members in see this part.', { exact: false })).toBeVisible()
    await held.filter({ hasText: nameOf(lapsed) }).getByRole('link').click()
    await arrived(confirmer)
    await expect(confirmer.getByText('This membership is on hold.', { exact: false })).toBeVisible()

    // To any other member there is nobody at that page, as where there never was one.
    const other = await somebody(browser, member)
    for (const nowhere of [new URL(confirmer.url()).pathname, '/list/nobody']) {
      await other.goto(nowhere)
      await expect(other.getByRole('heading', { name: "There's no page here" })).toBeVisible()
      await expect(other.getByText(nameOf(lapsed))).toHaveCount(0)
    }
    for (const turnedAway of ['/list', new URL(confirmer.url()).pathname]) {
      await page.goto(turnedAway)
      await expect(page).toHaveURL('/')
    }
  })

  test('is closed to whom the organization’s documents do not let see it, who is told why, and nothing of anybody', async ({ page, browser }) => {
    const [ana, bo, officer] = [uniqueEmail('newer'), uniqueEmail('older'), uniqueEmail('officer')]
    add(ana, '--name', nameOf(ana), '--status', 'probationary')
    add(bo, '--name', nameOf(bo))
    add(officer, '--name', nameOf(officer), '--role', 'officer', '--status', 'probationary')
    const other = await somebody(browser, bo)
    await other.goto('/list')
    const [theirs, own] = await Promise.all([bo, ana].map((email) => row(other, nameOf(email)).getByRole('link').getAttribute('href')))

    const answers: Promise<string>[] = []
    page.on('response', (response) => {
      if (/text\/(html|x-component|plain)/.test(response.headers()['content-type'] ?? '')) answers.push(response.text().catch(() => ''))
    })
    await signIn(page, ana)
    const nav = page.getByRole('navigation', { name: 'Members' })
    await expect(nav.getByRole('link', { name: 'Your profile' })).toBeVisible()
    await expect(nav.getByRole('link', { name: 'Member list' })).toHaveCount(0)

    // Whether or not there is somebody there.
    const said: string[] = []
    for (const closed of ['/list', '/list?page=2', theirs!, '/list/00000000-0000-4000-8000-000000000000', '/list/nobody']) {
      const answer = await page.goto(closed)
      await expect(page.getByText("You can't see the member list")).toBeVisible()
      await expect(page.getByText('Their probation is over.')).toBeVisible()
      await expect(page.getByRole('main').getByRole('link', { name: 'Read the terms of membership' })).toHaveAttribute('href', '/policy')
      await expect(page).toHaveTitle(/^Member list · /)
      said.push(`${answer!.status()} ${await page.getByRole('main').innerText()}`)
      answers.push((await page.request.get(closed, { headers: { rsc: '1' } })).text())
    }
    expect(new Set(said).size).toBe(1)

    // Their own page, from their profile and back to it.
    await nav.getByRole('link', { name: 'Your profile' }).click()
    await arrived(page)
    await page.getByRole('link', { name: 'See What Others See' }).click()
    await expect(page).toHaveURL(own!)
    await arrived(page)
    await expect(page.getByRole('heading', { name: nameOf(ana), level: 1 })).toBeVisible()
    await expect(nav.getByRole('link', { name: 'Your profile' })).toHaveAttribute('aria-current', 'page')
    await page.getByRole('main').getByRole('link', { name: 'Your profile', exact: true }).click()
    await arrived(page)
    await page.getByLabel('About You').fill('New here.')
    await page.getByRole('button', { name: 'Save Profile' }).click()
    await expect(page.getByRole('region', { name: 'Notifications' }).getByText('Saved.')).toBeVisible()

    const sent = await Promise.all(answers)
    expect(sent.filter((text) => text.includes(nameOf(ana))).length).toBeGreaterThan(1)
    for (const text of sent) for (const secret of [nameOf(bo), bo]) expect(text).not.toContain(secret)

    // Whoever looks after the membership sees it, on probation or not.
    const confirmer = await somebody(browser, officer)
    await confirmer.goto('/list')
    await expect(row(confirmer, nameOf(bo))).toBeVisible()
  })

  test('goes on to its next page, however long somebody has looked at the first', async ({ page }) => {
    // After everybody else's, so that the other tests' members are on the first page all the while.
    const ana = uniqueEmail('many')
    add(ana, '--name', nameOf(ana))
    const client = new pg.Client({ connectionString: `postgres://postgres:postgres@127.0.0.1:${DATABASE}/postgres?sslmode=disable` })
    await client.connect()
    const most = "insert into members_members (tenant, sub, name) select 'localhost', 'crowd-' || n, 'Zz crowd ' || n from generate_series(1, 1100) n"
    try {
      await client.query(most)
      await signIn(page, ana)
      const ahead: string[] = []
      page.on('request', (request) => {
        if (request.headers()['next-router-prefetch'] && request.url().includes('/list')) ahead.push(request.url())
      })
      await page.goto('/list')
      const more = page.getByRole('link', { name: 'See More Members' })
      await more.scrollIntoViewIfNeeded()
      await page.waitForTimeout(1500)
      await more.click()
      await expect(page).toHaveURL('/list?page=2')
      await expect(page.locator('#members li').last()).toContainText('Zz crowd 1100')
      await expect(more).toHaveCount(0)
      expect(await page.locator('#members li').count()).toBeLessThan(1000)
      // No row asks for the page it goes to before anybody does.
      expect(ahead.filter((url) => /\/list\/|page=/.test(url))).toEqual([])
      await page.getByRole('link', { name: 'See Previous Members' }).click()
      await expect(page).toHaveURL('/list')
      await expect(page.locator('#members li')).toHaveCount(1000)
      await page.goto('/list?page=9')
      await expect(page).toHaveURL('/list?page=2')
      await expect(page.locator('#members li').last()).toContainText('Zz crowd 1100')
    } finally {
      await client.query("delete from members_members where sub like 'crowd-%'")
      await client.end()
    }
  })

  test('is for members: anybody else is sent to sign in, or to what joining takes', async ({ page, request }) => {
    expect((await request.get('/list', { maxRedirects: 0 })).status()).toBe(307)
    await signIn(page, uniqueEmail('stranger'))
    await page.goto('/list')
    await expect(page).toHaveURL('/')
    await expect(page.getByRole('heading', { name: 'Become a member' })).toBeVisible()
  })

  for (const width of [1280, 390]) {
    test(`shows somebody’s page while it is made, and nothing on it moves, at ${width} px`, async ({ page }) => {
      const [ana, bo] = [uniqueEmail(`near-${width}`), uniqueEmail(`far-${width}`)]
      // As short as most are: how many lines a name takes is not known before it is.
      const name = `Bo ${Date.now().toString(36).slice(-4)}`
      add(ana, '--name', nameOf(ana))
      add(bo, '--name', name)
      await page.setViewportSize({ width, height: 900 })
      await signIn(page, ana)
      await page.goto('/list')
      await find(page).fill(name)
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
      await row(page, name).getByRole('link').click()
      await expect(page.locator('main [aria-busy=true]').first()).toBeAttached()
      const before = await places(page)
      expect(before.length).toBeGreaterThanOrEqual(2)
      letGo()
      await expect(page.getByRole('heading', { name: name, level: 1 })).toBeVisible()
      await expect(page.locator('main [aria-busy=true]')).toHaveCount(0)
      expect((await places(page)).slice(0, before.length)).toEqual(before)
    })
  }

  test('has the same margin at both sides, and nothing past them, at every width', async ({ page }) => {
    const [ana, bo] = [uniqueEmail('wide'), uniqueEmail('longest')]
    add(ana, '--name', nameOf(ana))
    add(bo, '--name', `Maximiliana ${'von-und-zu-'.repeat(6)}${bo.split('@')[0]}`, '--role', 'Chair of the committee on everything else', '--status', 'probationary')
    await set(bo, `shows_roles = true, shows_since = true, shown_email = '${'long'.repeat(20)}@example.com', shown_phone = '+1 612 555 0142', skills = '["${'grafting'.repeat(12)}", "Carpentry"]'`)
    await set(ana, "roles = '[\"officer\"]'")
    await signIn(page, ana)
    await page.goto('/list')
    const person = await row(page, 'Maximiliana').filter({ hasText: bo.split('@')[0] }).getByRole('link').getAttribute('href')
    for (const width of [390, 768, 1100, 1500]) {
      await page.setViewportSize({ width, height: 900 })
      for (const where of ['/list', person!, '/profile']) {
        await page.goto(where)
        const measured = await page.evaluate(() => {
          const main = document.querySelector('main')!
          const bar = document.querySelector('header')!
          const [logo, account] = [bar.querySelector('a[href]:has(*)')!, bar.querySelector('button[aria-haspopup=dialog]:last-of-type')!].map((element) => element.getBoundingClientRect())
          const title = main.querySelector('h1')!.closest('header')!.getBoundingClientRect()
          // The scrollbar has its own room beside it.
          const { width } = document.body.getBoundingClientRect()
          return { over: document.documentElement.scrollWidth - Math.ceil(width), bar: [logo.left, width - account.right].map(Math.round), page: [title.left, width - title.right].map(Math.round) }
        })
        expect(measured.over, `${where} at ${width}`).toBeLessThanOrEqual(0)
        // Beside the sidebar the page is no wider than reads well, and the bar over both ends where the margins do.
        const [start, end] = width < 1024 ? measured.page : measured.bar
        expect(end, `${where} at ${width}`).toBe(start)
        expect(measured.page[1], `${where} at ${width}`).toBeGreaterThanOrEqual(end)
      }
    }
  })
})

test.describe('a member’s profile', () => {
  const fill = async (page: Page) => {
    await page.getByLabel('About You').fill('Grows\ntomatoes.')
    await page.getByLabel('What can you help with?').fill('Carpentry, grant writing')
    await page.getByRole('radio', { name: 'About a week' }).click()
    await page.getByRole('checkbox', { name: 'On paper' }).click()
    await page.getByRole('checkbox', { name: 'When I became a member' }).click()
  }
  const isFilled = async (page: Page) => {
    await expect(page.getByLabel('About You')).toHaveValue('Grows\ntomatoes.')
    await expect(page.getByLabel('What can you help with?')).toHaveValue('Carpentry, grant writing')
    await expect(page.getByRole('radio', { name: 'About a week' })).toBeChecked()
    await expect(page.getByRole('checkbox', { name: 'On paper' })).toBeChecked()
    await expect(page.getByRole('checkbox', { name: 'On a computer' })).not.toBeChecked()
    await expect(page.getByRole('checkbox', { name: 'When I became a member' })).toBeChecked()
  }
  const save = (page: Page) => page.getByRole('button', { name: 'Save Profile' }).click()
  const refusal = (page: Page) => page.getByRole('main').getByRole('alert')
  const saved = (page: Page) => page.getByRole('region', { name: 'Notifications' }).getByText('Saved.')

  test('is kept, and shown to the others', async ({ page }) => {
    await signIn(page, uniqueEmail('told'))
    await join(page)
    await page.goto('/profile')
    // Said once, for all of it.
    await expect(page.getByText('The member list shows the name you go by.', { exact: false })).toHaveCount(1)
    await fill(page)
    await save(page)
    await expect(saved(page)).toBeVisible()
    await isFilled(page)
    await page.reload()
    await isFilled(page)
    await page.getByRole('link', { name: 'See What Others See' }).click()
    await expect(page).toHaveURL(/\/list\//)
    await arrived(page)
    for (const told of ['Carpentry', 'grant writing', 'About a week', 'On paper']) await expect(page.getByRole('main').getByText(told, { exact: true })).toBeVisible()
  })

  test('keeps what was typed when the connection is lost, or there is more of it than fits', async ({ page, context }) => {
    await signIn(page, uniqueEmail('offline'))
    await join(page)
    await page.goto('/profile')
    await fill(page)
    await context.setOffline(true)
    await save(page)
    await expect(refusal(page)).toHaveCount(1)
    await expect(refusal(page)).toContainText("It didn't get through.")
    await expect(refusal(page)).toBeInViewport()
    await isFilled(page)
    await context.setOffline(false)
    await save(page)
    await expect(saved(page)).toBeVisible()
    await expect(refusal(page)).toHaveCount(0)

    const long = 'a'.repeat(1001)
    await page.getByLabel('About You').fill(long)
    await save(page)
    await expect(refusal(page)).toHaveCount(0)
    // Said by the box, where they are taken, and not a second time by what is under the button.
    await expect(page.getByLabel('About You')).toBeFocused()
    await expect(page.getByLabel('About You')).toHaveAttribute('aria-invalid', 'true')
    await expect(page.getByLabel('About You')).toHaveAccessibleDescription(/“About You” is too long\. Shorten it to 1,000 characters\./)
    await expect(page.getByRole('main').getByText('What you wrote is still here.')).toBeVisible()
    await expect(page.getByLabel('About You')).toHaveValue(long)
  })

  test('keeps what was typed when the session ended, to save once they have signed in again', async ({ page, context }) => {
    await signIn(page, uniqueEmail('ended'))
    await join(page)
    await page.goto('/profile')
    await fill(page)
    await context.clearCookies({ name: 'fg_members_session' })
    await save(page)
    await expect(refusal(page)).toHaveCount(1)
    await expect(refusal(page)).toContainText("You're signed out.")
    await isFilled(page)
    const opened = context.waitForEvent('page')
    await refusal(page).getByRole('link', { name: 'Sign In in a New Tab' }).click()
    await expect((await opened).getByRole('heading', { name: 'Your profile' })).toBeVisible()
    await save(page)
    await expect(saved(page)).toBeVisible()
    await page.reload()
    await isFilled(page)
  })

  test('works without JavaScript, and keeps what was typed there too', async ({ browser }) => {
    const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage()
    await signIn(page, uniqueEmail('plain'))
    await join(page)
    await page.goto('/profile')
    await fill(page)
    await save(page)
    await expect(page.getByRole('main').getByText('Saved.')).toBeVisible()
    await isFilled(page)
    await page.goto('/profile')
    await isFilled(page)
    await expect(page.getByRole('main').getByText('Saved.')).toHaveCount(0)

    await page.getByLabel('What can you help with?').fill('Bees')
    await page.context().clearCookies({ name: 'fg_members_session' })
    await save(page)
    await expect(refusal(page)).toContainText("You're signed out.")
    await expect(page.getByLabel('What can you help with?')).toHaveValue('Bees')
    await expect(page.getByLabel('About You')).toHaveValue('Grows\ntomatoes.')
    await expect(page.getByRole('radio', { name: 'About a week' })).toBeChecked()
    const again = await page.context().newPage()
    await again.goto((await refusal(page).getByRole('link', { name: 'Sign In in a New Tab' }).getAttribute('href'))!)
    await expect(again.getByRole('heading', { name: 'Your profile' })).toBeVisible()
    await save(page)
    await expect(page.getByRole('main').getByText('Saved.')).toBeVisible()
    await expect(page.getByLabel('What can you help with?')).toHaveValue('Bees')
  })

  /** The same member, in another browser of theirs: a phone, say. */
  const phone = async (browser: Browser, email: string) => {
    const page = await (await browser.newContext()).newPage()
    await signIn(page, email)
    await page.goto('/profile')
    return page
  }

  test('keeps what was changed in two places, each only that', async ({ page, browser }) => {
    const email = uniqueEmail('twice')
    await signIn(page, email)
    await join(page)
    await page.goto('/profile')
    await page.getByRole('checkbox', { name: 'When I became a member' }).click()
    await save(page)
    await expect(saved(page)).toBeVisible()

    await page.reload()
    const other = await phone(browser, email)
    await other.getByRole('checkbox', { name: 'When I became a member' }).click()
    await other.getByLabel('About You').fill('Written on the phone.')
    await save(other)
    await expect(saved(other)).toBeVisible()
    await page.getByLabel('What can you help with?').fill('Bees')
    await save(page)
    await expect(saved(page)).toBeVisible()
    // The page that was open longer says what is so by now.
    await expect(page.getByRole('checkbox', { name: 'When I became a member' })).not.toBeChecked()
    await expect(page.getByLabel('About You')).toHaveValue('Written on the phone.')
    await other.reload()
    await expect(other.getByLabel('What can you help with?')).toHaveValue('Bees')
    await expect(other.getByLabel('About You')).toHaveValue('Written on the phone.')
    await expect(other.getByRole('checkbox', { name: 'When I became a member' })).not.toBeChecked()
  })

  for (const javaScriptEnabled of [true, false]) {
    test(`says which answer was changed in two places, and keeps theirs the second time, ${javaScriptEnabled ? 'with' : 'without'} JavaScript`, async ({ browser }) => {
      const page = await (await browser.newContext({ javaScriptEnabled })).newPage()
      const email = uniqueEmail('both')
      await signIn(page, email)
      await join(page)
      await page.goto('/profile')
      const other = await phone(browser, email)
      await other.getByLabel('About You').fill('From the phone.')
      await other.getByRole('checkbox', { name: 'On paper' }).click()
      await save(other)
      await expect(saved(other)).toBeVisible()

      await page.getByLabel('About You').fill('From the computer.')
      await page.getByLabel('What can you help with?').fill('Bees')
      await save(page)
      await expect(refusal(page)).toContainText('“About You” was changed somewhere else after you opened this page.')
      await expect(refusal(page)).not.toContainText('help with')
      await expect(page.getByLabel('About You')).toHaveValue('From the computer.')
      await expect(page.getByLabel('What can you help with?')).toHaveValue('Bees')
      await other.reload()
      await expect(other.getByLabel('About You')).toHaveValue('From the phone.')
      await save(page)
      await expect(page.getByText('Saved.')).toBeVisible()
      await other.reload()
      await expect(other.getByLabel('About You')).toHaveValue('From the computer.')
      await expect(other.getByLabel('What can you help with?')).toHaveValue('Bees')
      await expect(other.getByRole('checkbox', { name: 'On paper' })).toBeChecked()
    })

    test(`is not saved for whoever has signed in since, ${javaScriptEnabled ? 'with' : 'without'} JavaScript`, async ({ browser }) => {
      const context = await browser.newContext({ javaScriptEnabled })
      const [page, beside] = [await context.newPage(), await context.newPage()]
      const [ana, bo] = [uniqueEmail('first'), uniqueEmail('second')]
      const own = await phone(browser, ana)
      await own.goto('/')
      await join(own)
      await signIn(page, ana)
      await page.goto('/profile')
      await page.getByLabel('About You').fill('Ana’s story')
      await context.clearCookies()
      await signIn(beside, bo)
      await join(beside)
      for (let time = 0; time < 2; time += 1) {
        await save(page)
        await expect(refusal(page)).toContainText('This page was opened by somebody else, so nothing was saved.')
        await expect(page.getByLabel('About You')).toHaveValue('Ana’s story')
      }
      await refusal(page).getByRole('link', { name: 'Load the Page Again' }).click()
      await expect(page.getByLabel('About You')).toHaveValue('')
      await expect(page.getByText('Not saved yet')).toHaveCount(0)
    })
  }

  test('is still there after a link and Back, says it is not saved, and can be let go of', async ({ page }) => {
    await signIn(page, uniqueEmail('back'))
    await join(page)
    await page.goto('/profile')
    const back = async () => {
      await page.getByRole('link', { name: 'See What Others See' }).click()
      await expect(page).toHaveURL(/\/list\//)
      await arrived(page)
      await page.goBack()
      await expect(page.getByRole('heading', { name: 'Your profile', level: 1 })).toBeVisible()
      await arrived(page)
    }
    // Nothing begun, nothing said.
    await back()
    await expect(page.getByText('Not saved yet')).toHaveCount(0)
    await fill(page)
    await back()
    await expect(page.getByText('Not saved yet')).toBeVisible()
    await isFilled(page)
    // Saved from there, everything stays where it is, and it is not said again.
    const top = async () => Math.round((await page.getByLabel('About You').boundingBox())!.y)
    const was = await top()
    await save(page)
    await expect(saved(page)).toBeVisible()
    await expect(page.getByText('Not saved yet')).toHaveCount(0)
    await page.evaluate(() => window.scrollTo(0, 0))
    expect(await top()).toBe(was)
    await back()
    await expect(page.getByText('Not saved yet')).toHaveCount(0)
    await isFilled(page)

    await page.getByLabel('About You').fill('Changed my mind')
    await page.getByRole('checkbox', { name: 'On paper' }).click()
    await back()
    await expect(page.getByLabel('About You')).toHaveValue('Changed my mind')
    await expect(page.getByRole('checkbox', { name: 'On paper' })).not.toBeChecked()
    const before = await top()
    await page.getByRole('button', { name: 'Discard Changes' }).click()
    await expect(page.getByText('Your changes are discarded.')).toBeVisible()
    await isFilled(page)
    expect(await top()).toBe(before)
    await back()
    await expect(page.getByText('Not saved yet')).toHaveCount(0)
    await isFilled(page)

    // Nor is anything left of what was wrong with what they let go of.
    await page.getByLabel('About You').fill('a'.repeat(1001))
    await back()
    await save(page)
    await expect(page.getByLabel('About You')).toHaveAttribute('aria-invalid', 'true')
    await page.getByRole('button', { name: 'Discard Changes' }).click()
    await isFilled(page)
    await expect(page.getByLabel('About You')).not.toHaveAttribute('aria-invalid', 'true')
    await page.getByLabel('What can you help with?').fill('Bees')
    // That it is saved can still be said from before, so this waits for its own answer.
    const answer = page.waitForResponse((response) => response.request().method() === 'POST')
    await save(page)
    await answer
    await expect(page.getByText('Saved.').first()).toBeVisible()
    await page.reload()
    await expect(page.getByLabel('What can you help with?')).toHaveValue('Bees')
  })

  test('takes as many skills as fit, however they are typed, and says which answer is too long', async ({ page }) => {
    await signIn(page, uniqueEmail('skilled'))
    await join(page)
    await page.goto('/profile')
    const skills = page.getByLabel('What can you help with?')
    await skills.fill(Array.from({ length: 60 }, (_, index) => `skill${index}`).join(','))
    await save(page)
    await expect(saved(page)).toBeVisible()
    await page.reload()
    await page.getByLabel('About You').fill('Good at many things.')
    await save(page)
    await expect(saved(page)).toBeVisible()

    await skills.fill('grafting '.repeat(70))
    await save(page)
    await expect(skills).toBeFocused()
    await expect(skills).toHaveAccessibleDescription(/“What can you help with\?” is too long\. Shorten it to 500 characters\./)
    // Not all of it selected, for the next key to be all that is left.
    await page.keyboard.press('Backspace')
    await expect(skills).toHaveValue('grafting '.repeat(70).slice(0, -1))
    await expect(skills).not.toHaveAttribute('aria-invalid', 'true')
    await skills.fill('Grafting')
    await save(page)
    await expect(page.getByRole('main').getByText('What you wrote is still here.')).toHaveCount(0)
    await page.reload()
    await expect(skills).toHaveValue('Grafting')
  })

  test('can be filled in with a keyboard alone, without JavaScript', async ({ browser }) => {
    const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage()
    await signIn(page, uniqueEmail('keys'))
    await join(page)
    await page.goto('/profile')
    const notice = page.getByRole('group', { name: 'How much notice do you need to help out?' })
    await page.getByLabel('What can you help with?').focus()
    await page.keyboard.press('Tab')
    await expect(notice.getByRole('radio', { name: "I'd rather not say" })).toBeFocused()
    await page.keyboard.press('ArrowUp')
    await expect(notice.getByRole('radio', { name: 'Ask me on the day' })).toBeChecked()
    const ways = page.getByRole('group', { name: 'How do you like to take part?' })
    for (const [way, note] of [['On a computer', ''], ['On my phone', ''], ['On paper', "You'd rather read and write on paper than on a screen."]]) {
      await page.keyboard.press('Tab')
      await expect(ways.getByRole('checkbox', { name: way })).toBeFocused()
      if (note) await expect(ways.getByRole('checkbox', { name: way })).toHaveAccessibleDescription(note)
    }
    await page.keyboard.press('Space')
    // Each question once, for whoever hears the page.
    await expect(page.getByRole('checkbox')).toHaveCount(6)
    await expect(page.getByRole('radio')).toHaveCount(4)
    await save(page)
    await expect(page.getByRole('main').getByText('Saved.')).toBeVisible()
    await expect(notice.getByRole('radio', { name: 'Ask me on the day' })).toBeChecked()
    await expect(ways.getByRole('checkbox', { name: 'On paper' })).toBeChecked()
    await expect(ways.getByRole('checkbox', { name: 'On my phone' })).not.toBeChecked()
  })

  test('says so where the service failed, and not their connection', async ({ page }) => {
    await signIn(page, uniqueEmail('failed'))
    await join(page)
    await page.goto('/profile')
    await fill(page)
    await page.route('**/profile', (route) => (route.request().method() === 'POST' ? route.fulfill({ status: 500, body: 'no' }) : route.continue()))
    await save(page)
    await expect(refusal(page)).toContainText('Something went wrong on our side.')
    await isFilled(page)
  })

  /** A part of the profile that is not the form's. */
  const fromAccount = (page: Page) => page.locator('section').filter({ has: page.getByRole('heading', { name: 'From your account' }) })

  /** The id service's page that asks what other members may be shown, from the profile to it. */
  const toAsk = async (page: Page, button = 'Share Contact Details') => {
    await fromAccount(page).getByRole('link', { name: button }).click()
    await expect(page).toHaveURL(new RegExp(`^${MOCK_ID}/`))
  }
  const answer = async (page: Page) => {
    // Nobody signs in and says this within one second, but here.
    await untilNextSecond()
    await page.getByRole('button', { name: 'Continue' }).click()
    await expect(page).toHaveURL('/profile#from-account')
  }

  for (const javaScriptEnabled of [true, false]) {
    test(`shows the others how to reach them once they say so, until they take it back, ${javaScriptEnabled ? 'with' : 'without'} JavaScript`, async ({ browser }) => {
      const page = await (await browser.newContext({ javaScriptEnabled })).newPage()
      const [ana, bo] = [uniqueEmail('shares'), uniqueEmail('looks')]
      // What they would tick, once asked. Signing in does not ask.
      await share(page, ana, { nickname: 'Ana R.', email_shown: ana, phone_number_shown: '+1 612 555 0142' })
      await signIn(page, ana)
      await join(page)
      await page.goto('/profile')
      await expect(fromAccount(page)).toContainText('Ana R.')
      await expect(fromAccount(page).getByText('Not shown on your page')).toHaveCount(2)
      await expect(fromAccount(page).getByRole('link', { name: 'Go to Your Account' })).toHaveAttribute('href', `${MOCK_ID}/account`)
      const at = (await page.getByRole('link', { name: 'See What Others See' }).getAttribute('href'))!
      const other = await (await browser.newContext()).newPage()
      await signIn(other, bo)
      await join(other)
      await other.goto(at)
      await expect(other.getByRole('heading', { name: 'Ana R.', level: 1 })).toBeVisible()
      await expect(other.getByText("This member hasn't added anything else yet.")).toBeVisible()

      // Called off, nothing is changed, and nothing said of it.
      await toAsk(page)
      await page.getByRole('link', { name: /cancel/i }).click()
      await expect(page).toHaveURL('/profile#from-account')
      await expect(fromAccount(page).getByText('Not shown on your page')).toHaveCount(2)
      await expect(page.getByText('Nothing was changed.')).toHaveCount(0)

      await toAsk(page)
      await answer(page)
      await expect(fromAccount(page)).toContainText(`${ana}, shown on your page`)
      await expect(fromAccount(page)).toContainText('+1 612 555 0142, shown on your page')
      await other.reload()
      await expect(other.getByRole('link', { name: ana })).toHaveAttribute('href', `mailto:${ana}`)
      await expect(other.getByRole('link', { name: '+1 612 555 0142' })).toHaveAttribute('href', 'tel:+16125550142')
      // The other name is nowhere, and what is on their page is not in the list, nor found there.
      expect(await other.content()).not.toContain(nameOf(ana))
      const list = await (await other.goto('/list'))!.text()
      expect(list).toContain('Ana R.')
      for (const secret of [nameOf(ana), ana, '555 0142']) expect(list).not.toContain(secret)
      await find(other).fill('612 555')
      await expect(other.getByText('Nobody matches that.')).toBeVisible()

      // A sign-in like any other brings it along, and asks nothing.
      await page.goto('/auth/login?returnTo=/profile')
      await expect(page).toHaveURL('/profile')
      await expect(fromAccount(page)).toContainText(`${ana}, shown on your page`)

      // One of the two taken back is gone at once, and the other stays.
      await share(page, ana, { nickname: 'Somebody Else', phone_number_shown: '+1 612 555 0142' })
      await toAsk(page, 'Change What Is Shown')
      await answer(page)
      await expect(fromAccount(page).getByText('Not shown on your page')).toHaveCount(1)
      await expect(fromAccount(page)).toContainText('+1 612 555 0142, shown on your page')
      // Which is not to sign in: what they are called, and all the rest, is as it was.
      await expect(fromAccount(page)).toContainText('Ana R.')
      const taken = await (await other.goto(at))!.text()
      expect(taken).toContain('555 0142')
      expect(taken).toContain('Ana R.')
      for (const secret of [ana, 'Somebody Else']) expect(taken).not.toContain(secret)
    })
  }

  test('changes nothing else of a member by asking what to show, nor of the session, nor the language', async ({ browser }) => {
    const email = uniqueEmail('steady')
    add(email, '--name', 'Before', '--role', 'Treasurer')
    const context = await browser.newContext({ baseURL: GARDEN })
    const page = await context.newPage()
    await share(page, email, { nickname: 'Nick' })
    await signIn(page, email)
    const all = async () => {
      const client = new pg.Client({ connectionString: `postgres://postgres:postgres@127.0.0.1:${DATABASE}/postgres?sslmode=disable` })
      await client.connect()
      const { updated_at: _when, ...row } = (await client.query('select * from members_members where sub = $1', [email])).rows[0]
      await client.end()
      return row as Record<string, unknown>
    }
    const kept = async () => (await context.cookies()).filter(({ name }) => ['fg_members_session', 'locale', 'gender', 'theme'].includes(name)).map(({ name, value }) => `${name}=${value}`).sort()
    const [row, cookies] = [await all(), await kept()]
    expect(row).toMatchObject({ nickname: 'Nick', roles: ['Treasurer'], shown_email: null })
    // Everything else the id service has of them is another by now.
    await share(page, email, { nickname: 'Changed', email_shown: 'shown@example.com' })
    await page.goto('/profile')
    await toAsk(page)
    await answer(page)
    expect(await all()).toEqual({ ...row, shown_email: 'shown@example.com' })
    expect(await kept()).toEqual(cookies)
  })

  test('believes what came back for nobody but whoever is signed in here', async ({ page, context }) => {
    const [ana, bo] = [uniqueEmail('mine'), uniqueEmail('other')]
    await share(page, bo, { email_shown: bo, phone_number_shown: '555 0199' })
    await signIn(page, ana)
    await join(page)
    await page.goto('/profile')
    // Somebody else is who the id service knows in this browser by then.
    await context.clearCookies({ domain: 'localhost', name: /^_(session|interaction|grant)/ })
    await toAsk(page)
    await page.getByPlaceholder('Enter any login').fill(bo)
    await page.getByPlaceholder('and password').fill('anything')
    await page.getByRole('button', { name: 'Sign-in' }).click()
    await answer(page)
    await expect(fromAccount(page)).toContainText("Nothing on this page changed. You're signed in to another account there, and what you chose was saved for that one.")
    // Without a word of which.
    await expect(page.getByRole('main')).not.toContainText(bo)
    await expect(fromAccount(page)).toContainText(nameOf(ana))
    await expect(fromAccount(page).getByText('Not shown on your page')).toHaveCount(2)
    await page.goto('/')
    await expect(page.getByText(nameOf(ana))).toBeVisible()
    expect(await page.content()).not.toContain(bo)
  })

  test('says what is so where the id service refused, and where nobody is signed in here by the time they come back', async ({ page, context }) => {
    const email = uniqueEmail('interrupted')
    await share(page, email, { email_shown: email })
    await signIn(page, email)
    await join(page)
    await page.goto('/profile')
    // Refused there, before anything was asked.
    await toAsk(page)
    await page.goto('/auth/callback?error=server_error')
    await expect(page).toHaveURL('/profile#from-account')
    await expect(fromAccount(page)).toContainText("Nothing was changed. Your account didn't answer as it should.")
    await toAsk(page)
    await answer(page)
    await expect(fromAccount(page)).toContainText(`${email}, shown on your page`)

    // Taken back, and nobody signed in here by the time it comes: true of that too, and nobody is signed in by it.
    await share(page, email, {})
    await toAsk(page, 'Change What Is Shown')
    await context.clearCookies({ name: 'fg_members_session' })
    await page.getByRole('button', { name: 'Continue' }).click()
    await expect(page.getByRole('main').getByRole('status')).toContainText("You're signed out. What you chose is saved in your account. It takes effect here soon, or at the latest when you next sign in.")
    await expect(page.getByRole('heading', { name: 'Welcome' })).toBeVisible()
    expect((await context.cookies()).some(({ name }) => name === 'fg_members_session')).toBe(false)
    await page.goto('/auth/login?returnTo=/profile')
    await expect(fromAccount(page).getByText('Not shown on your page')).toHaveCount(2)
  })

  test('says of the second of two tabs what is true of it, and brings what was chosen as they sign in again', async ({ page, context }) => {
    const email = uniqueEmail('tabs')
    await share(page, email, { email_shown: email })
    await signIn(page, email)
    await join(page)
    await page.goto('/profile')
    const beside = await context.newPage()
    await beside.goto('/profile')
    for (const tab of [page, beside]) await toAsk(tab)
    await answer(page)
    // They chose, and what came back is not what this browser goes by any more.
    await expect(fromAccount(page)).toContainText("Your page hasn't changed yet. What you chose is saved in your account. It takes effect here soon, or at the latest when you next sign in.")
    await expect(fromAccount(page).getByText('Not shown on your page')).toHaveCount(2)
    await beside.getByRole('button', { name: 'Continue' }).click()
    await expect(beside).toHaveURL('/?error=expired')
    await expect(beside.getByText('That took too long, or was finished in another tab. Start again.')).toBeVisible()
    // Nor can what comes back say what kind it was.
    await beside.goto('/auth/callback?code=made-up&state=made-up&asks=shown')
    await expect(beside).toHaveURL('/?error=expired')
    await fromAccount(page).getByRole('link', { name: 'Sign In Again' }).click()
    await expect(fromAccount(page)).toContainText(`${email}, shown on your page`)
    // Which is not so any more.
    await expect(page.getByText("Your page hasn't changed yet.")).toHaveCount(0)
  })

  test('says where the id service could not be reached, on the profile and at home', async ({ page, context, baseURL }) => {
    await signIn(page, uniqueEmail('away'))
    await join(page)
    // As /auth/show leaves it: see `id-away.test.ts`.
    await context.addCookies([{ name: 'fg_members_shown', value: 'unreachable', url: baseURL! }])
    await page.goto('/profile')
    await expect(fromAccount(page)).toContainText("Nothing was changed. Your account can't be reached right now. Try again in a little while.")
    await context.clearCookies()
    await page.goto('/?error=unreachable')
    await expect(page.getByText("Your account can't be reached right now. Try again in a little while.")).toBeVisible()
    await expect(page.getByRole('link', { name: 'Sign In' })).toBeVisible()
  })

  test('comes back in the language of the page they left, with no other to go by', async ({ page, context }) => {
    await signIn(page, uniqueEmail('language'))
    await join(page)
    await context.clearCookies({ name: 'locale' })
    await page.goto('/ar/profile')
    await page.locator('#from-account a[href*="/auth/show"]').click()
    await expect(page).toHaveURL(new RegExp(`^${MOCK_ID}/`))
    await page.getByRole('button', { name: 'Continue' }).click()
    await expect(page).toHaveURL('/ar/profile#from-account')
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
  })

  test('says of somebody whose membership is on hold that others see it once it is not', async ({ page }) => {
    await page.goto(GARDEN)
    const email = uniqueEmail('paused')
    add(email, '--name', nameOf(email))
    await set(email, "status = 'lapsed'")
    await share(page, email, { email_shown: email })
    await signIn(page, email, GARDEN, `${GARDEN}/`)
    await page.goto(`${GARDEN}/profile`)
    await toAsk(page)
    await untilNextSecond()
    await page.getByRole('button', { name: 'Continue' }).click()
    await expect(fromAccount(page)).toContainText(`${email}, shown on your page again once your membership isn't on hold`)
  })

  test('signs in and out whoever has the longest names there are', async ({ page, context }) => {
    const email = `${'long'.repeat(20)}-${uniqueEmail('longest')}`
    await share(page, email, { nickname: 'ক'.repeat(200), email_shown: email, phone_number_shown: '+1 612 555 0142' })
    await signIn(page, email)
    await join(page)
    await page.goto('/profile')
    await expect(fromAccount(page)).toContainText('ক'.repeat(200))
    await toAsk(page)
    await answer(page)
    await page.goto('/auth/login?returnTo=/profile')
    await expect(fromAccount(page)).toContainText(`${email}, shown on your page`)
    const { name, value } = (await context.cookies()).find(({ name }) => name === 'fg_members_session')!
    console.log(`a member with the longest names: a cookie of ${name.length + value.length + 1}`)
    await page.getByRole('button', { name: 'Account', exact: true }).click()
    await page.getByRole('button', { name: 'Sign Out' }).click()
    await expect(page).toHaveURL(new RegExp(`^${MOCK_ID}/`))
    await page.getByRole('button', { name: /sign me out/i }).click()
    await expect(page.getByRole('heading', { name: 'Welcome' })).toBeVisible()
  })

  for (const width of [1280, 390]) {
    test(`moves nothing for somebody who comes back by the menu to what is not saved, at ${width} px`, async ({ page }) => {
      await signIn(page, uniqueEmail('again'))
      await join(page)
      await page.setViewportSize({ width, height: 900 })
      await page.goto('/profile')
      await page.getByLabel('About You').fill('Half a story')
      const pick = async (name: string) => {
        if (width < 1024) await page.getByRole('button', { name: 'Menu' }).click()
        const list = width < 1024 ? page.getByRole('dialog', { name: 'Menu' }) : page.getByRole('navigation', { name: 'Members' })
        await list.getByRole('link', { name, exact: true }).click()
      }
      await pick('Member list')
      await arrived(page)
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
      await pick('Your profile')
      await expect(page.locator('main [aria-busy=true]').first()).toBeAttached()
      await expect(page.getByRole('dialog')).toHaveCount(0)
      const before = await places(page)
      letGo()
      await arrived(page)
      await expect(page.getByLabel('About You')).toHaveValue('Half a story')
      expect(before.length).toBeGreaterThan(10)
      expect((await places(page)).slice(0, before.length)).toEqual(before)
    })
  }

  test('puts back what is kept by now, for whoever lets go of what was changed somewhere else', async ({ page, browser }) => {
    const email = uniqueEmail('lets-go')
    await signIn(page, email)
    await join(page)
    await page.goto('/profile')
    await page.getByLabel('About You').fill('From the computer.')
    await page.getByRole('link', { name: 'See What Others See' }).click()
    await expect(page).toHaveURL(/\/list\//)
    await page.goBack()
    await arrived(page)
    const other = await phone(browser, email)
    await other.getByLabel('About You').fill('From the phone.')
    await other.getByRole('checkbox', { name: 'On paper' }).click()
    await save(other)
    await expect(saved(other)).toBeVisible()
    await save(page)
    await expect(refusal(page)).toContainText('“About You” was changed somewhere else')
    // And another answer after that, which the next refusal is about.
    await other.getByLabel('What can you help with?').fill('Bees')
    await other.getByRole('button', { name: 'Save Profile' }).click()
    await other.waitForTimeout(500)
    await page.getByLabel('What can you help with?').fill('Carpentry')
    await save(page)
    await expect(refusal(page)).toContainText('“What can you help with?” was changed somewhere else')
    await page.getByRole('button', { name: 'Discard Changes' }).click()
    await expect(page.getByLabel('What can you help with?')).toHaveValue('Bees')
    await expect(page.getByLabel('About You')).toHaveValue('From the phone.')
    await expect(page.getByRole('checkbox', { name: 'On paper' })).toBeChecked()
    // And from there on it is saved like any other.
    await page.getByLabel('About You').fill('From both.')
    await save(page)
    await expect(saved(page)).toBeVisible()
  })

  test('has the browser ask before leaving what is not saved, and only then', async ({ page }) => {
    await signIn(page, uniqueEmail('leaves'))
    await join(page)
    await page.goto('/profile')
    const asked: string[] = []
    let goes = false
    page.on('dialog', (dialog) => {
      asked.push(dialog.type())
      void (goes ? dialog.accept() : dialog.dismiss())
    })
    const account = fromAccount(page).getByRole('link', { name: 'Go to Your Account' })
    await page.getByLabel('About You').fill('Half a story')
    await account.click()
    await expect.poll(() => asked).toEqual(['beforeunload'])
    await expect(page).toHaveURL('/profile')
    await expect(page.getByLabel('About You')).toHaveValue('Half a story')
    // From another page of this service too, for as long as it is kept.
    await page.getByRole('link', { name: 'See What Others See' }).click()
    await expect(page).toHaveURL(/\/list\//)
    goes = true
    await page.goto('/')
    expect(asked).toEqual(['beforeunload', 'beforeunload'])

    // Saved, or put back as it was, there is nothing to ask about.
    await page.goto('/profile')
    await page.getByLabel('About You').fill('A whole story')
    await save(page)
    await expect(saved(page)).toBeVisible()
    await page.getByLabel('About You').fill('A whole story, and')
    await page.getByLabel('About You').fill('A whole story')
    await page.waitForTimeout(50)
    await account.click()
    await expect(page).toHaveURL(new RegExp(`^${MOCK_ID}/`))
    expect(asked).toEqual(['beforeunload', 'beforeunload'])
  })
})
