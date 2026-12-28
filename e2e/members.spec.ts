import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { expect, type Page } from '@playwright/test'
import { arrived, atHome, goRefer, join, MOCK_ID, share, signIn, test, uniqueEmail } from './people'

const GARDEN = 'http://localhost:3122'
const ROOT = path.resolve(import.meta.dirname, '..')

/** One of a member's pages, by its name in the sidebar. */
const open = async (page: Page, name: string) => {
  await page.getByRole('navigation', { name: 'Members' }).getByRole('link', { name, exact: true }).click()
  await isAt(page, name)
  await arrived(page)
}
/** A page, or what stands in for it, by the title over it: the first is by whose it is. */
const isAt = (page: Page, name: string) => (name === 'Home' ? atHome(page) : expect(page.getByRole('heading', { name, level: 1 })).toBeVisible())

/** A member's newest referral link. */
const referralLink = async (page: Page) => {
  await goRefer(page)
  await page.getByRole('button', { name: 'Create a Referral Link' }).click()
  const link = page.locator('#referrals li').first().getByText('?referral=')
  await expect(link).toBeVisible()
  return new URL((await link.textContent())!)
}

/** What opens from the person in the bar. */
const openAccount = async (page: Page) => {
  await page.getByRole('button', { name: 'Account', exact: true }).click()
  const account = page.getByRole('dialog', { name: 'Account' })
  await expect(account).toBeVisible()
  return account
}

const review = async (page: Page, subject: string, client = { id: 'events', name: 'Events' }) =>
  (await (await page.request.post(`${MOCK_ID}/test/claimsreviews`, { data: { subject, client } })).json()) as {
    status: number
    uid: string
    body: { response?: { uid: string; claims: Record<string, unknown> } }
  }

test.describe('the members service', () => {
  test('signs people in with the id service, and makes them members when they join', async ({ page }) => {
    const email = uniqueEmail('join')
    await signIn(page, email)
    // Signing in is not joining.
    await expect(page.getByText('You can join now.')).toBeVisible()
    await join(page)
    await expect(page.getByRole('heading', { name: `Member ${email.split('@')[0]}`, level: 1 })).toBeVisible()
    await expect(page.getByText('Active', { exact: true })).toBeVisible()
    await expect(page.getByText(/^Member since /)).toBeVisible()
    const account = await openAccount(page)
    await expect(account.getByText(email)).toBeVisible()
    await expect(account.getByRole('link', { name: 'Your services' })).toHaveAttribute('href', MOCK_ID)
  })

  test('keeps the profile a member fills in, and shares only part of it', async ({ page }) => {
    const email = uniqueEmail('profile')
    await share(page, email, { nickname: 'Sprout' })
    await signIn(page, email)
    await join(page)
    await open(page, 'Your profile')
    await page.getByLabel('About You').fill('Grows tomatoes.')
    await page.getByRole('button', { name: 'Save Profile' }).click()
    await expect(page.getByRole('region', { name: 'Notifications' }).getByText('Saved.')).toBeVisible()

    await page.reload()
    await expect(page.getByLabel('About You')).toHaveValue('Grows tomatoes.')
    await open(page, 'Home')
    await expect(page.getByRole('heading', { name: 'Sprout', level: 1 })).toBeVisible()

    // What the id service is told, when the member shares their membership: no name, which is its own to give.
    const { status, uid, body } = await review(page, email)
    expect(status).toBe(200)
    expect(body.response).toEqual({
      uid,
      claims: {
        membership: { status: 'active', since: expect.any(String), roles: [] },
      },
    })
  })

  test('lets someone in who has not verified their email address yet, and says it is what joining takes', async ({ page }) => {
    await signIn(page, uniqueEmail('unverified'))
    await expect(page.getByRole('heading', { name: 'Become a member' })).toBeVisible()
    // Known by name until then: the id service shares no address it cannot vouch for.
    await expect(page.getByText(/^Signed in as Member unverified-/)).toBeVisible()
    await expect(page.getByText('Verify your email address: open the link we sent you.', { exact: false })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Join' })).toHaveCount(0)

    // In the page's language: this is Members' own rule, so in its own words.
    await page.getByRole('combobox', { name: 'Language' }).click()
    await page.getByRole('option', { name: 'Français' }).click()
    await expect(page.getByText('Confirmez votre adresse e-mail', { exact: false })).toBeVisible()
  })

  test('goes on in the language the id service says someone prefers, and remembers it', async ({ page, context }) => {
    await signIn(page, uniqueEmail('haitian'), '/', /\/ht$/)
    await expect(page.locator('html')).toHaveAttribute('lang', 'ht')
    const cookies = Object.fromEntries((await context.cookies()).map(({ name, value }) => [name, value]))
    expect(cookies).toMatchObject({ locale: 'ht', gender: 'female' })
  })

  test('shows a page in another language for now, and keeps to it', async ({ page }) => {
    await signIn(page, uniqueEmail('switch'))
    await page.getByRole('combobox', { name: 'Language' }).click()
    await page.getByRole('option', { name: 'العربية' }).click()
    await expect(page).toHaveURL('/ar')
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')

    // Signing in again leaves the choice as it is, whatever the account prefers.
    await page.goto('/auth/login')
    await expect(page).toHaveURL('/ar')
  })

  test('changes how this browser shows the site from the account menu, on every page', async ({ page, context }) => {
    await signIn(page, uniqueEmail('looks'))
    await join(page)
    await open(page, 'Your profile')
    await page.getByLabel('About You').fill('Half typed')
    const html = page.locator('html')
    await expect(html).not.toHaveAttribute('data-theme')

    const account = await openAccount(page)
    await expect(account.getByRole('group', { name: 'Theme' }).getByRole('button', { name: 'Auto' })).toHaveAttribute(
      'aria-pressed',
      'true'
    )
    await account.getByRole('button', { name: 'Light' }).click()
    await expect(html).toHaveAttribute('data-theme', 'light')
    // Still open, to look and choose again, and nothing on the page is lost.
    await account.getByRole('button', { name: 'Dark' }).click()
    await expect(html).toHaveAttribute('data-theme', 'dark')
    await expect(account.getByRole('button', { name: 'Dark' })).toBeFocused()
    await expect(page.getByLabel('About You')).toHaveValue('Half typed')
    expect((await context.cookies()).find(({ name }) => name === 'theme')?.value).toBe('dark')

    // Every page after it, the ones the browser has from before it too.
    await page.keyboard.press('Escape')
    await expect(account).toHaveCount(0)
    await open(page, 'Home')
    // Its title is there before it is.
    await expect(page).toHaveURL('/')
    await expect(html).toHaveAttribute('data-theme', 'dark')
    await page.goBack()
    await expect(page.getByRole('heading', { name: 'Your profile', level: 1 })).toBeVisible()
    await expect(html).toHaveAttribute('data-theme', 'dark')
    await page.reload()
    await expect(html).toHaveAttribute('data-theme', 'dark')
    await openAccount(page)
    await expect(account.getByRole('button', { name: 'Dark' })).toHaveAttribute('aria-pressed', 'true')
    // Pressing the one in use leaves it: there is always one.
    await account.getByRole('button', { name: 'Dark' }).click()
    await expect(account.getByRole('button', { name: 'Dark' })).toHaveAttribute('aria-pressed', 'true')

    await account.getByRole('combobox', { name: 'Language' }).click()
    await page.getByRole('option', { name: 'Français' }).click()
    await expect(page).toHaveURL('/fr/profile')
    await expect(html).toHaveAttribute('data-theme', 'dark')
  })

  test('records every release decision, for audits', async ({ page }) => {
    const email = uniqueEmail('audited')
    await signIn(page, email)
    await join(page)
    await review(page, email, { id: 'gallery', name: 'Gallery' })

    // The export an auditor would run, against this server's database.
    const lines = execFileSync(
      process.execPath,
      [path.resolve(import.meta.dirname, '..', 'lib', 'cli.ts'), 'policy', 'log', '--subject', email],
      {
        cwd: path.resolve(import.meta.dirname, '..'),
        // The tenant the servers here serve, not the one .env.development names.
        env: { ...process.env, FG_TENANT: 'localhost', FG_MEMBERS_DATA_DIR: 'e2e/.data', FG_MEMBERS_EMBEDDED_DATABASE_PORT: '30420' },
        stdio: ['ignore', 'pipe', 'ignore'],
      }
    )
      .toString()
      .trim()
      .split('\n')
    const entries = lines.map((line) => JSON.parse(line))
    // Joining was decided too, when they asked: not when they were shown the page.
    expect(entries.filter((entry) => entry.path === 'org/fairgarden/membership/policies/joining/decision').map((entry) => entry.input.purpose)).toEqual(['Join'])
    expect(entries.find((entry) => entry.path === 'fairgarden/members/release')).toMatchObject({
      path: 'fairgarden/members/release',
      input: { user: { name: email }, client: { id: 'gallery' }, purpose: 'Release' },
      result: { claims: { membership: { status: 'active' } } },
      erased: ['/input/claims'],
      labels: { service: 'members', engine: 'builtin', revision: 'builtin' },
    })
  })

  test('tells the id service nothing about people who are not members', async ({ page }) => {
    const { status, body } = await review(page, uniqueEmail('stranger'))
    expect(status).toBe(200)
    expect(body.response?.claims).toEqual({})
  })

  test('refuses claims reviews not signed by the id service', async ({ request }) => {
    const response = await request.post('/api/v1alpha1/claimsreviews', {
      headers: { authorization: 'Bearer not-a-token' },
      data: { apiVersion: 'id.fairgarden.org/v1alpha1', kind: 'ClaimsReview', request: {} },
    })
    expect(response.status()).toBe(401)
    expect(await response.json()).toMatchObject({ kind: 'Status', reason: 'Unauthorized' })
  })

  test('keeps a member’s pages for members, and comes back to the one asked for', async ({ page }) => {
    const email = uniqueEmail('deep')
    // Signed out: to sign in, and, not being a member yet, to what joining takes.
    await page.goto('/referrals')
    await expect(page).toHaveURL(new RegExp(`^${MOCK_ID}/`))
    await page.getByPlaceholder('Enter any login').fill(email)
    await page.getByPlaceholder('and password').fill('anything')
    await page.getByRole('button', { name: 'Sign-in' }).click()
    await page.getByRole('button', { name: 'Continue' }).click()
    await expect(page).toHaveURL('/')
    await expect(page.getByRole('navigation', { name: 'Members' })).toHaveCount(0)
    await join(page)

    await page.goto('/auth/login?returnTo=/referrals')
    await expect(page).toHaveURL('/referrals')
    await expect(page.getByRole('heading', { name: 'Refer someone' })).toBeVisible()
  })

  test('says so when someone cancels on the way to a member’s page, rather than ask again', async ({ page }) => {
    await page.goto('/referrals')
    await expect(page).toHaveURL(new RegExp(`^${MOCK_ID}/`))
    await page.getByRole('link', { name: /cancel/i }).click()
    await expect(page).toHaveURL('/?error=access_denied')
    await expect(page.getByText('You cancelled signing in.')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Sign In' })).toBeVisible()
  })

  test('lets no other site frame a page, and no browser guess what one is', async ({ request }) => {
    const guarded = {
      'content-security-policy': "frame-ancestors 'none'",
      'x-frame-options': 'DENY',
      'x-content-type-options': 'nosniff',
    }
    for (const page of ['/', '/profile', '/referrals', '/not-a-page']) {
      for (const locale of ['', '/fr']) {
        const path = `${locale}${page}`.replace(/(.)\/$/, '$1')
        // Signed out, a member's page is a way to sign in, which is guarded too.
        expect((await request.get(path, { maxRedirects: 0 })).headers(), path).toMatchObject(guarded)
      }
    }
    expect((await request.get('/api/v1alpha1')).headers()).toMatchObject(guarded)
  })

  test('closes the menu on a phone as a page is picked from it', async ({ page }) => {
    await signIn(page, uniqueEmail('phone'))
    await join(page)
    await page.setViewportSize({ width: 390, height: 800 })
    const menu = page.getByRole('dialog', { name: 'Menu' })
    for (const name of ['Your profile', 'Your profile', 'Home']) {
      await page.getByRole('button', { name: 'Menu' }).click()
      await menu.getByRole('link', { name, exact: true }).click()
      await isAt(page, name)
      await expect(menu).toHaveCount(0)
    }
    await expect(page).toHaveTitle('Test Garden Members')
    await page.goto('/profile')
    await expect(page).toHaveTitle('Your profile · Test Garden Members')
  })

  for (const width of [1280, 390]) {
    test(`shows the page asked for while it is made, and nothing on it moves, at ${width} px`, async ({ page }) => {
      await signIn(page, uniqueEmail(`still-${width}`))
      await join(page)
      await page.setViewportSize({ width, height: 900 })

      // Every part of it. A Select's own copy of its value is hidden, and a button that leads somewhere is a link once it is there.
      // The page being left is still there, out of reach, under what stands in for the next.
      const places = () =>
        page
          .getByRole('main')
          .locator('h1, h1 + p, h2, p, dt, label, legend, button, div > a, input:not([aria-hidden=true], [type=hidden]), textarea')
          .evaluateAll((elements) =>
            elements.filter((element) => element.checkVisibility() && (element.closest('[aria-busy]') || !element.closest('[inert]'))).map((element) => Math.round(element.getBoundingClientRect().top))
          )

      for (const name of ['Your profile', 'Member list', 'Refer someone', 'Home']) {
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
        const narrow = width < 1024
        if (name === 'Refer someone') await goRefer(page)
        else {
          if (narrow) await page.getByRole('button', { name: 'Menu' }).click()
          const list = narrow ? page.getByRole('dialog', { name: 'Menu' }) : page.getByRole('navigation', { name: 'Members' })
          await list.getByRole('link', { name, exact: true }).click()
        }

        await isAt(page, name)
        await expect(page.getByRole('dialog')).toHaveCount(0)
        await expect(page.locator('main [aria-busy=true]').first()).toBeAttached()
        const before = await places()
        letGo()
        await expect(page.locator('main [aria-busy=true]')).toHaveCount(0)
        await expect(page).toHaveTitle(name === 'Home' ? 'Test Garden Members' : `${name} · Test Garden Members`)
        const after = await places()
        // Under a profile comes what the id service can say of them, and on the first page what they did. Who is in the list is not known before, nor whose name takes two lines, or has something under it: so down to where the first of them is.
        const known = name === 'Member list' ? 7 : before.length
        expect(after.slice(0, name === 'Refer someone' ? undefined : known), name).toEqual(before.slice(0, known))
        await page.unrouteAll({ behavior: 'wait' })
      }
    })
  }

  test('goes back to the page someone was on, when they change their mind on the way', async ({ page }) => {
    await signIn(page, uniqueEmail('back'))
    await join(page)
    let letGo = () => {}
    const held = new Promise<void>((resolve) => (letGo = resolve))
    // Both ways: the page they are on is there already, so the way back to it is no wait either.
    await page.route(
      (url) => ['/profile', '/'].includes(url.pathname),
      async (route) => {
        const { rsc, 'next-router-prefetch': ahead } = route.request().headers()
        if (rsc && !ahead) await held
        await route.continue()
      }
    )
    const list = page.getByRole('navigation', { name: 'Members' })
    await list.getByRole('link', { name: 'Your profile' }).click()
    await expect(page.getByRole('heading', { name: 'Your profile', level: 1 })).toBeVisible()
    // One group says what is loading, however many parts of the page there are.
    await expect(page.locator('main [role=status]')).toHaveCount(1)

    await list.getByRole('link', { name: 'Home', exact: true }).click()
    await atHome(page)
    await expect(list.getByRole('link', { name: 'Home', exact: true })).toHaveAttribute('aria-current', 'page')
    await expect(page.locator('main [aria-busy=true]')).toHaveCount(0)
    letGo()
    await page.waitForTimeout(500)
    await expect(page).toHaveURL('/')
    await atHome(page)
    await expect(page.getByRole('main').getByRole('heading', { name: 'Your hours' })).toBeVisible()
  })

  test('offers no control on a page that is not there yet', async ({ page }) => {
    await signIn(page, uniqueEmail('early'))
    await join(page)
    let letGo = () => {}
    const held = new Promise<void>((resolve) => (letGo = resolve))
    await page.route(
      (url) => ['/profile', '/'].includes(url.pathname),
      async (route) => {
        const { rsc, 'next-router-prefetch': ahead } = route.request().headers()
        if (rsc && !ahead) await held
        await route.continue()
      }
    )
    await page.getByRole('navigation', { name: 'Members' }).getByRole('link', { name: 'Your profile' }).click()
    const main = page.getByRole('main')
    await expect(main.getByText(/^About You/)).toBeVisible()
    await expect(main.getByRole('textbox')).toHaveCount(0)
    await expect(main.getByRole('button')).toHaveCount(0)
    letGo()
    await expect(main.getByRole('textbox')).toHaveCount(2)
    await expect(main.getByRole('button', { name: 'Save Profile' })).toBeVisible()
  })

  test('sends someone signed out to sign in before it answers with a page', async ({ request }) => {
    for (const path of ['/profile', '/referrals']) {
      const answer = await request.get(path, { maxRedirects: 0 })
      expect(answer.status(), path).toBe(307)
      expect(answer.headers().location, path).toContain('/auth/login')
    }
  })

  test('goes by the name and logo it was built with, from the first HTML, and from its own address', async ({ page, request }) => {
    // Before any script has run, and without the id service, which has another name for it.
    const html = await (await request.get('/')).text()
    expect(html).toContain('<title>Test Garden Members</title>')
    expect(await (await request.get('/es')).text()).toContain('<title>Jardín de prueba Miembros</title>')
    const [, first] = /<img[^>]* src="(\/brand\/[0-9a-f]{32}\.svg)"/.exec(html) ?? []
    expect(first).toBeTruthy()

    const asked: string[] = []
    page.on('request', (sent) => asked.push(new URL(sent.url()).origin))
    await page.goto('/')
    const logo = page.getByRole('link', { name: 'Test Garden Members home' }).locator('img')
    await expect(logo).toHaveAttribute('src', first)
    // Its own, rather than the site's, at the size it is.
    await expect(logo).toHaveAttribute('width', '30')
    await expect.poll(() => logo.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0)
    // Drawing a page takes no other origin.
    expect(new Set(asked)).toEqual(new Set([new URL(page.url()).origin]))

    const file = await request.get(first)
    expect(await file.text()).toContain('#805ad5')
    expect(file.headers()).toMatchObject({
      'content-type': 'image/svg+xml',
      'cache-control': 'public, max-age=31536000, immutable',
      'x-content-type-options': 'nosniff',
    })
    // A logo, and nothing else of the id service's.
    for (const path of ['/brand/.well-known/openid-configuration', '/brand/members.svg']) expect((await request.get(path)).status()).toBe(404)
    // An address like any other here, by the time it is asked for: nobody's.
    expect(await (await request.get('/brand/../health')).text()).toContain('Nobody goes by this here')
  })

  test('says so when someone cancels signing in', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('link', { name: 'Sign In' }).click()
    await page.getByRole('link', { name: /cancel/i }).click()
    await expect(page.getByText('You cancelled signing in.')).toBeVisible()
  })

  test('signs out here and at the id service', async ({ page }) => {
    await signIn(page, uniqueEmail('leave'))
    await (await openAccount(page)).getByRole('button', { name: 'Sign Out' }).click()
    await expect(page).toHaveURL(new RegExp(`^${MOCK_ID}/`))
    await page.getByRole('button', { name: /sign me out/i }).click()
    await expect(page).toHaveURL('/')
    await expect(page.getByRole('heading', { name: 'Welcome' })).toBeVisible()

    // Signed out at the id service too: it asks for a login again.
    await page.getByRole('link', { name: 'Sign In' }).click()
    await expect(page.getByPlaceholder('Enter any login')).toBeVisible()
  })

  test("lets members refer others, each link once", async ({ page, browser }) => {
    const email = uniqueEmail('referrer')
    await share(page, email, { nickname: 'Bramble' })
    await signIn(page, email)
    await join(page)
    const link = await referralLink(page)

    const applicant = await (await browser.newContext()).newPage()
    await signIn(applicant, uniqueEmail('referred'), `${link.pathname}${link.search}`)
    // Only the name the referrer prefers.
    await expect(applicant.getByText('Bramble referred you.')).toBeVisible()
    await join(applicant)

    // Used: gone from the referrer's links, and no good to anyone else.
    await page.reload()
    await expect(page.locator('#referrals')).toHaveCount(0)
    const latecomer = await (await browser.newContext()).newPage()
    await signIn(latecomer, uniqueEmail('late'), `${link.pathname}${link.search}`)
    await expect(latecomer.getByText('That referral link has been used, or has expired.')).toBeVisible()
    // Here, where nobody needs a referral, a dead link stands in nobody's way.
    await join(latecomer)
  })

  test('keeps a referral link through a sign-in that did not work', async ({ page }) => {
    await page.goto('/?referral=kept-for-later')
    await page.getByRole('link', { name: 'Sign In' }).click()
    await page.getByRole('link', { name: /cancel/i }).click()
    await expect(page.getByText('You cancelled signing in.')).toBeVisible()
    expect(new URL(page.url()).searchParams.get('referral')).toBe('kept-for-later')
  })

  test('publishes its API, Kubernetes style', async ({ request }) => {
    expect(await (await request.get('/api')).json()).toMatchObject({ kind: 'APIVersions', versions: ['v1alpha1'] })
    const resources = await (await request.get('/api/v1alpha1')).json()
    expect(resources.resources.map((resource: { name: string }) => resource.name)).toEqual(['claimsreviews', 'policies/bundle', 'policydeliveries', 'keyrotations', 'roleassignments'])
    expect(await (await request.get('/api/openapi/v3')).json()).toMatchObject({ openapi: '3.1.0' })
  })
})

test.describe("an organization's documents on joining", () => {
  // The same build, going by examples/admission.
  test.use({ baseURL: GARDEN })

  /** Somebody the garden has already, added the way an organization adds its first members. */
  const cli = (...args: string[]) =>
    execFileSync(process.execPath, [path.join(ROOT, 'lib', 'cli.ts'), ...args], {
      cwd: ROOT,
      env: { ...process.env, FG_TENANT: 'localhost', FG_MEMBERS_DATA_DIR: 'e2e/.garden', FG_MEMBERS_EMBEDDED_DATABASE_PORT: '30422' },
      stdio: 'ignore',
    })
  const founder = (email: string, ...more: string[]) => {
    cli('db', 'migrate')
    cli('members', 'add', '--sub', email, '--email', email, ...more)
  }

  /** Answer everything the application needs, as somebody who wants to join. */
  const fillIn = async (page: Page) => {
    await page.getByRole('link', { name: 'Fill In the Application' }).click()
    await page.getByRole('radio', { name: 'No', exact: true }).click()
    await page.getByLabel('Why do you want to be a member?').fill('To grow food with my neighbors.')
    await page.getByRole('radio', { name: 'Gardening' }).click()
    await page.getByRole('checkbox', { name: 'I understand that members come to the meeting each month.' }).click()
  }

  /** What joining takes there, as its documents tell whoever has yet to do it. */
  const LIVES_HERE = 'Somebody can belong only if they live in Minneapolis.'
  const HELPED = 'Volunteer a few more hours first, so you and the group get to know each other.'
  const VOUCHED = 'Ask a member who knows you to vouch for you.'

  /** One of the things joining takes, and whether it says it is done. */
  const requirement = (page: Page, words: string) => page.getByRole('main').getByRole('listitem').filter({ hasText: words })

  test('ask the id service for no more than who somebody is, whatever they are about', async ({ page, request }) => {
    await page.goto('/')
    const left = page.waitForRequest((sent) => sent.url().startsWith(`${MOCK_ID}/auth`))
    await page.getByRole('link', { name: 'Sign In' }).click()
    // Asked of the id service by members itself: the browser carries only a reference to it.
    expect([...new URL((await left).url()).searchParams.keys()].sort()).toEqual(['client_id', 'request_uri'])
    expect(await (await request.get(`${MOCK_ID}/test/asked/garden`)).text()).toBe('openid email profile email_shown phone_shown')
  })

  test('say everything joining takes, to somebody who cannot ask yet too', async ({ page }) => {
    await signIn(page, uniqueEmail('unverified'))
    await expect(page.getByText('Before you can join:')).toBeVisible()
    await expect(page.getByText('Verify your email address: open the link we sent you.', { exact: false })).toBeVisible()
    for (const words of [LIVES_HERE, HELPED, VOUCHED]) {
      await expect(requirement(page, words)).toContainText('Still to do')
    }
    // What to do about it: fix it at the id service, and look again.
    await expect(page.getByRole('link', { name: 'Go to Your Account' })).toHaveAttribute('href', `${MOCK_ID}/account`)
    await expect(page.getByRole('link', { name: 'Check Again' })).toBeVisible()
    await expect(page.getByRole('button', { name: /Join/ })).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Read the terms of membership' })).toHaveAttribute('href', '/policy')
  })

  test('are shown to anyone, in their own words, and to download', async ({ page, request }) => {
    await page.goto('/policy')
    await expect(page.getByRole('heading', { name: 'Terms of membership', level: 1 })).toBeVisible()
    // As its bylaws have them, without their numbers there, and with the rules they are read as folded away.
    await expect(page.getByRole('heading', { name: 'Becoming a member', exact: true })).toBeVisible()
    await expect(page.getByRole('listitem').filter({ hasText: /^\(a\)\s*they live in Minneapolis;$/ })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Members’ rights', exact: true })).toBeVisible()
    const rules = page.getByText('package handbook["maple-street-community-garden"].policies["becoming-a-member"]', { exact: false })
    await expect(rules).toBeHidden()
    const folded = page.getByRole('button', { name: 'Read the Rego' })
    await expect(folded.first()).toBeVisible()
    for (let left = await folded.count(); left > 0; left -= 1) await folded.first().click()
    await expect(rules).toBeVisible()

    const file = await request.get('/api/v1alpha1/policies/current/bundle')
    expect(file.headers()['content-disposition']).toMatch(/^attachment; filename="policy-.+\.tar\.gz"$/)
    expect((await request.get('/api/v1alpha1/policies/never/bundle')).status()).toBe(404)
  })

  test('have somebody ask, and an officer confirm what they have done, until they are a member', async ({ page, browser }) => {
    const [bramble, officer] = [uniqueEmail('bramble'), uniqueEmail('officer')]
    founder(bramble)
    founder(officer, '--role', 'officer')
    await signIn(page, bramble)
    const link = await referralLink(page)
    // Nothing of the applicants for a member who is no officer.
    await expect(page.getByRole('link', { name: 'People asking to join' })).toHaveCount(0)
    await page.goto('/applicants')
    await expect(page).toHaveURL('/')

    const applicant = await (await browser.newContext()).newPage()
    const email = uniqueEmail('neighbor')
    await signIn(applicant, email, `${link.pathname}${link.search}`)
    await expect(applicant.getByText('A member referred you.')).toBeVisible()
    await expect(requirement(applicant, VOUCHED)).toContainText('Done')
    await expect(requirement(applicant, LIVES_HERE)).toContainText('Still to do')
    await fillIn(applicant)
    await applicant.getByRole('button', { name: 'Hand In Your Application' }).click()
    await expect(applicant.getByText(/^You asked to join on /)).toBeVisible()
    await expect(applicant.getByText('Who to ask: the membership secretary.')).toBeVisible()
    await expect(applicant.getByRole('button', { name: 'Ask to Join' })).toHaveCount(0)
    await expect(requirement(applicant, VOUCHED)).toContainText('Done')

    const theirs = await (await browser.newContext()).newPage()
    await signIn(theirs, officer)
    await theirs.getByRole('link', { name: 'See Who Is Asking' }).click()
    await expect(theirs.getByRole('heading', { name: 'People asking to join', level: 1 })).toBeVisible()
    const name = `Member ${email.split('@')[0]}`
    await expect(theirs.locator('#applicants li').filter({ hasText: name })).toContainText('1 of 3 done')
    await theirs.getByRole('link', { name }).click()
    await expect(theirs.getByRole('heading', { name, level: 1 })).toBeVisible()
    await expect(theirs.getByRole('navigation', { name: 'Members' }).getByRole('link', { name: 'People asking to join' })).toHaveAttribute('aria-current', 'page')
    // What they answered is beside what there is to say of them.
    await expect(theirs.getByRole('region', { name: 'What they answered' }).or(theirs.locator('section').filter({ hasText: 'What they answered' }))).toContainText('To grow food with my neighbors.')
    // What Members knows by itself is not asked.
    await expect(theirs.getByRole('radiogroup')).toHaveCount(1)
    await theirs.getByRole('radiogroup', { name: 'They live in Minneapolis' }).getByRole('radio', { name: 'Yes' }).click()
    await theirs.getByRole('textbox', { name: 'The time the applicant has volunteered' }).fill('1')
    await theirs.getByRole('button', { name: 'Save' }).click()
    await expect(theirs.getByText('Still to do')).toHaveCount(1)
    await expect(theirs.getByRole('radio', { name: 'Yes' })).toBeChecked()

    await applicant.reload()
    await expect(requirement(applicant, LIVES_HERE)).toContainText('Done')
    await expect(requirement(applicant, HELPED)).toContainText('Still to do')

    await theirs.getByRole('textbox', { name: 'The time the applicant has volunteered' }).fill('2')
    await theirs.getByRole('button', { name: 'Save' }).click()
    await expect(theirs.getByText(`${name} is a member now.`)).toBeVisible()
    await expect(theirs.locator('#applicants li').filter({ hasText: name })).toHaveCount(0)

    await applicant.reload()
    await atHome(applicant)
    await expect(applicant.getByText('Probationary')).toBeVisible()

    // A probationary member's referral does not count.
    const second = await referralLink(applicant)
    const next = await (await browser.newContext()).newPage()
    await signIn(next, uniqueEmail('second'), `${second.pathname}${second.search}`)
    await expect(requirement(next, VOUCHED)).toContainText('Still to do')
  })

  test('have an application, which somebody can go on with later, change, take back, and delete once they are a member', async ({ page, browser }) => {
    const email = uniqueEmail('undecided')
    await signIn(page, email)
    await page.getByRole('link', { name: 'Fill In the Application' }).click()
    await expect(page.getByRole('heading', { name: 'Your application', level: 1 })).toBeVisible()
    // What only some are asked is there once they are one of them.
    await expect(page.getByLabel('Who was it?')).toBeHidden()
    await page.getByRole('radio', { name: 'Yes' }).click()
    await page.getByLabel('Who was it?').fill('Bramble')
    await page.getByLabel('Why do you want to be a member?').fill('To grow food.')
    await page.getByRole('button', { name: 'Hand In Your Application' }).click()

    await expect(page.getByText('2 questions still need an answer.')).toBeVisible()
    await expect(page.getByText('This needs an answer.')).toHaveCount(1)
    await expect(page.getByText('You have to agree to this to join.')).toHaveCount(1)
    // And is said with each, to somebody who hears the page.
    await expect(page.locator('[role=radiogroup][aria-invalid=true]')).toHaveAccessibleDescription(/This needs an answer\.$/)
    await expect(page.getByRole('checkbox', { name: 'I understand that members come to the meeting each month.' })).toHaveAccessibleDescription(/You have to agree to this to join\./)
    await expect(page.getByLabel('Who was it?')).toHaveValue('Bramble')
    await page.goto('/')
    await page.getByRole('link', { name: 'Go On With Your Application' }).click()
    await expect(page.getByLabel('Why do you want to be a member?')).toHaveValue('To grow food.')
    await page.getByRole('radio', { name: 'Building things' }).click()
    await page.getByRole('checkbox', { name: 'The accounts' }).click()
    await page.getByRole('checkbox', { name: 'I understand that members come to the meeting each month.' }).click()
    await page.getByRole('button', { name: 'Hand In Your Application' }).click()
    await expect(page.getByText(/^You asked to join on /)).toBeVisible()

    await page.getByRole('link', { name: 'Change My Answers' }).click()
    await expect(page.getByRole('checkbox', { name: 'The accounts' })).toBeChecked()
    await page.getByRole('radio', { name: 'Gardening' }).click()
    await page.getByRole('button', { name: 'Hand In Your Application' }).click()
    await page.getByRole('button', { name: 'Take Back My Request' }).click()
    await page.getByRole('link', { name: 'Fill In the Application' }).click()
    await expect(page.getByLabel('Why do you want to be a member?')).toHaveValue('')

    await page.goto('/')
    await fillIn(page)
    await page.getByRole('button', { name: 'Hand In Your Application' }).click()
    await expect(page.getByText(/^You asked to join on /)).toBeVisible()
    // Welcomed by whoever could: what they answered is still there, for both of them.
    const officer = uniqueEmail('officer')
    founder(officer, '--role', 'officer')
    founder(email)
    const theirs = await (await browser.newContext()).newPage()
    await signIn(theirs, officer)
    await theirs.goto('/applicants')
    await theirs.locator('#newcomers').getByRole('link', { name: email.split('@')[0] }).click()
    await expect(theirs.getByText('To grow food with my neighbors.')).toBeVisible()
    await page.goto('/profile')
    await expect(page.getByText('To grow food with my neighbors.')).toBeVisible()
    await page.getByRole('button', { name: 'Delete My Answers' }).click()
    await expect(page.getByText('To grow food with my neighbors.')).toHaveCount(0)
    await theirs.reload()
    await expect(theirs).toHaveURL('/applicants')
  })

  test('have an application that a keyboard alone fills in without JavaScript, and that keeps every answer picked', async ({ browser }) => {
    const page = await (await browser.newContext({ baseURL: GARDEN, javaScriptEnabled: false })).newPage()
    await signIn(page, uniqueEmail('unscripted'))
    await fillIn(page)
    const several = page.getByRole('group', { name: /^What else are you good at\?/ })
    await several.getByRole('checkbox', { name: 'Office work' }).focus()
    await page.keyboard.press('Space')
    await page.keyboard.press('Tab')
    await expect(several.getByRole('checkbox', { name: 'The accounts' })).toBeFocused()
    await page.keyboard.press('Space')
    await page.getByRole('button', { name: 'Hand In Your Application' }).click()
    await expect(page.getByText(/^You asked to join on /)).toBeVisible()
    await page.getByRole('link', { name: 'Change My Answers' }).click()
    for (const name of ['Office work', 'The accounts']) await expect(several.getByRole('checkbox', { name })).toBeChecked()
    await expect(several.getByRole('checkbox', { name: 'Writing for grants' })).not.toBeChecked()
    await expect(page.getByRole('checkbox', { name: 'I understand that members come to the meeting each month.' })).toBeChecked()
    await expect(page.getByRole('radio', { name: 'Gardening' })).toBeChecked()
  })

  test('leave it to whoever looks them over to turn somebody down, who is told, and can ask again', async ({ page, browser }) => {
    const [email, officer] = [uniqueEmail('hasty'), uniqueEmail('officer')]
    founder(officer, '--role', 'officer')
    await signIn(page, email)
    await fillIn(page)
    await page.getByRole('button', { name: 'Hand In Your Application' }).click()
    await expect(page.getByText(/^You asked to join on /)).toBeVisible()

    const theirs = await (await browser.newContext()).newPage()
    const name = `Member ${email.split('@')[0]}`
    await signIn(theirs, officer)
    await theirs.goto('/applicants')
    await theirs.getByRole('link', { name }).click()
    // Changing what they answered, they have left something out: nobody decides by what is not finished.
    await page.goto('/join')
    await page.getByLabel('Why do you want to be a member?').fill('')
    await page.getByRole('button', { name: 'Hand In Your Application' }).click()
    await expect(page.getByText('One question still needs an answer.')).toBeVisible()
    await expect(page.getByLabel('Why do you want to be a member?')).toHaveAttribute('aria-invalid', 'true')
    await theirs.reload()
    await expect(theirs.getByText('They\u0027re changing what they answered.')).toBeVisible()
    await expect(theirs.getByRole('button', { name: 'Save' })).toHaveCount(0)

    await theirs.getByRole('button', { name: 'Turn Down' }).click()
    await expect(theirs.getByText(`${name} was turned down.`)).toBeVisible()
    await expect(theirs.locator('#applicants li').filter({ hasText: name })).toHaveCount(0)
    await page.goto('/')
    await expect(page.getByText(/^You asked to join, and were turned down on /)).toBeVisible()
    await page.getByRole('link', { name: 'Go On With Your Application' }).click()
    await page.getByLabel('Why do you want to be a member?').fill('To grow food, still.')
    await page.getByRole('button', { name: 'Hand In Your Application' }).click()
    await expect(page.getByText(/^You asked to join on /)).toBeVisible()
    await expect(page.getByText(/turned down/)).toHaveCount(0)
    await theirs.goto('/applicants')
    await expect(theirs.locator('#applicants li').filter({ hasText: name })).toContainText('0 of 3 done')
  })

  test('have what is asked changed by whoever looks after it, and sent to where it is approved', async ({ page }) => {
    const [member, officer] = [uniqueEmail('plain'), uniqueEmail('officer')]
    founder(member)
    founder(officer, '--role', 'officer')
    await signIn(page, member)
    await expect(page.getByRole('link', { name: 'Application form' })).toHaveCount(0)
    await page.goto('/application-form')
    await expect(page).toHaveURL('/')
    await page.context().clearCookies()

    await signIn(page, officer)
    await open(page, 'Application form')
    // They have not let Members write for them: it asks them there, and they come back.
    await page.getByRole('link', { name: 'Go to Procedure to Allow It' }).click()
    await expect(page).toHaveURL('/application-form')
    await page.getByRole('button', { name: 'Change It' }).click()

    const parts = page.getByRole('main').getByRole('listitem')
    await expect(parts).toHaveCount(4)
    await expect(parts.nth(2)).toContainText('Follows “Did a member tell you about us?”')
    await page.getByRole('link', { name: 'Add a Question' }).click()
    await page.getByLabel('The question').fill('What would you like to help with?')
    await expect(page.getByLabel('What they can pick')).toBeHidden()
    await page.getByRole('radio', { name: 'Any from a list' }).click()
    await page.getByLabel('What they can pick').fill('Events')
    await page.getByRole('button', { name: 'Save' }).click()
    await expect(parts).toHaveCount(5)
    // Nothing to send until it can be answered.
    await expect(parts.nth(4)).toContainText('Write at least two answers to pick from.')
    await expect(page.getByRole('button', { name: 'Send for Approval' })).toHaveCount(0)
    await parts.nth(4).getByRole('link').click()
    await page.getByLabel('What they can pick').fill('Events\nPlanting')
    await page.getByRole('button', { name: 'Save' }).click()
    await page.getByRole('button', { name: 'Move “What would you like to help with?” Up' }).click()
    await expect(parts.nth(3)).toContainText('What would you like to help with?')
    await parts.nth(1).getByRole('link').click()
    await page.getByRole('button', { name: 'Remove It' }).click()
    await expect(parts).toHaveCount(4)
    // It followed the one that is gone.
    await expect(parts.nth(1)).not.toContainText('Follows')

    await page.getByRole('link', { name: 'See It as an Applicant Does' }).click()
    await expect(page.getByRole('checkbox', { name: 'Planting' })).toBeVisible()
    await page.getByRole('link', { name: 'Application form' }).first().click()
    await page.getByLabel('What did you change, and why?').fill('We need more help.')
    await page.getByRole('button', { name: 'Send for Approval' }).click()
    await expect(page.getByText("It's waiting for approval.")).toBeVisible()
    await expect(page.getByRole('link', { name: 'Open It in Procedure' })).toHaveAttribute('href', `${MOCK_ID}/procedure/drafts/1`)
    // Changed again, it goes on from there.
    await page.getByRole('button', { name: 'Change It More' }).click()
    await expect(parts.nth(2)).toContainText('What would you like to help with?')
    await page.getByRole('button', { name: 'Discard My Change' }).click()
    await expect(page.getByText("It's waiting for approval.")).toBeVisible()
  })

  test('have what is asked shown and not changed, where it is kept elsewhere', async ({ page }) => {
    const officer = uniqueEmail('kept')
    founder(officer, '--role', 'officer')
    await signIn(page, officer)
    await open(page, 'Application form')
    await expect(page.getByText('This comes with your site, and is changed in its repository.')).toBeVisible()
    await expect(page.getByRole('link', { name: 'See the Policy in Procedure' })).toBeVisible()
    // Nothing to allow, nor to start, that would be refused in the end.
    await expect(page.getByRole('link', { name: 'Go to Procedure to Allow It' })).toHaveCount(0)
    await expect(page.getByRole('main').getByRole('button', { name: 'Change It' })).toHaveCount(0)
    await page.getByRole('link', { name: 'See It as an Applicant Does' }).click()
    await expect(page.getByText('Why do you want to be a member?')).toBeVisible()
  })
})
