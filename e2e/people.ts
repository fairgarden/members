import { test as base, expect, type Page } from '@playwright/test'
import { setAhead, SHIFT } from '../test/helpers/clock.ts'

/** Somebody at the browser: signing in, and joining. */

/**
 * A test, on the day that the servers are on in every page, and every page it
 * opened closed after it. One in a context made by hand stays for as long as
 * the browser does otherwise: dozens of them, and gigabytes, by the end.
 */
export const test = base.extend<{ closing: void }>({
  browser: [
    async ({ browser }, use) => {
      const open = browser.newContext.bind(browser)
      browser.newContext = async (options) => {
        const context = await open(options)
        await context.addInitScript(setAhead, Number(process.env[SHIFT]))
        return context
      }
      await use(browser)
    },
    { scope: 'worker' },
  ],
  closing: [
    async ({ browser }, use) => {
      await use()
      await Promise.all(browser.contexts().map((context) => context.close()))
    },
    { auto: true },
  ],
})

export const MOCK_ID = 'http://localhost:3121'

let count = 0
/** The mock id service reads `unverified` and `haitian` in a login; see mock-id.ts. */
export const uniqueEmail = (label: string) => `${label}-${Date.now().toString(36)}-${process.pid}-${(count += 1)}@example.com`

/** Sign in through the mock id service's development screens, starting at `start`. */
export const signIn = async (page: Page, email: string, start = '/', back: string | RegExp = start) => {
  await page.goto(start)
  await page.getByRole('link', { name: 'Sign In' }).click()
  await expect(page).toHaveURL(new RegExp(`^${MOCK_ID}/`))
  await page.getByPlaceholder('Enter any login').fill(email)
  await page.getByPlaceholder('and password').fill('anything')
  await page.getByRole('button', { name: 'Sign-in' }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page).toHaveURL(back)
}

/** A member's first page is there, or what stands in for it: the title over it is their name, and it leads to how they stand. */
export const atHome = (page: Page) => expect(page.getByRole('main').getByRole('link', { name: 'See Your Status' }).last()).toBeVisible()

/** Ask to join, as someone signed in who may. */
export const join = async (page: Page) => {
  await expect(page.getByRole('heading', { name: 'Become a member' })).toBeVisible()
  await page.getByRole('button', { name: 'Join' }).click()
  await atHome(page)
}

/** To where somebody asks others to join, from the person in the bar. */
export const goRefer = async (page: Page) => {
  await page.getByRole('button', { name: 'Account', exact: true }).click()
  await page.getByRole('dialog', { name: 'Account' }).getByRole('link', { name: 'Refer someone' }).click()
}

/** What somebody tells the id service: a name they prefer, from their next sign-in on, whether they have a username of it, and what they would tick once it asks what other members may be shown. */
export const share = async (page: Page, login: string, shares: { nickname?: string; username?: boolean | 'once joining'; email_shown?: string; phone_number_shown?: string }) => {
  await page.request.post(`${MOCK_ID}/test/shares`, { data: { login, ...shares } })
  await untilNextSecond()
}

/** An ID token says no more than the second it is from, so one from the same second as the last says nothing newer. */
export const untilNextSecond = async () => {
  const next = Math.ceil((Date.now() + 1) / 1000) * 1000
  await expect.poll(() => Date.now(), { intervals: [50] }).toBeGreaterThanOrEqual(next)
}

/** Wait until the page they are on the way to is there: the one being left is still in it until then, and says some of the same things. */
export const arrived = (page: Page) => expect(page.locator('main [inert]:has(h1)')).toHaveCount(0)
