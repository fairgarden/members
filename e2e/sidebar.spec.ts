import { expect, test, type Page } from '@playwright/test'
import { add, GARDEN } from './garden'
import { arrived, signIn, uniqueEmail } from './people'

const sidebar = (page: Page) => page.getByRole('navigation', { name: 'Members' })
const group = (page: Page, name: string) => sidebar(page).getByRole('list', { name, exact: true }).getByRole('link')

test.use({ baseURL: GARDEN })

test.describe('the sidebar', () => {
  test('has what is somebody’s own, then the others, and what they do for the organization only where there is any', async ({ browser }) => {
    test.setTimeout(120_000)
    const [member, treasurer, officer] = ['plain', 'keeps', 'lets'].map(uniqueEmail)
    add(member)
    add(treasurer, 'Treasurer')
    add(officer, 'Officer')
    const as = async (email: string) => {
      const page = await (await browser.newContext({ baseURL: GARDEN })).newPage()
      await signIn(page, email)
      return page
    }

    const plain = await as(member)
    await expect(group(plain, 'Your membership')).toHaveText(['Home', 'Your status', 'Your profile', "When you're free", 'Your name tag', 'Volunteer hours', 'Dues', 'Terms of membership'])
    await expect(group(plain, 'People')).toHaveText(['Member list', 'Friends', 'Committees'])
    await expect(sidebar(plain).getByRole('list', { name: 'Your duties' })).toHaveCount(0)
    await expect(sidebar(plain)).not.toContainText('Your duties')

    // Each has what the documents leave to them, and no more.
    await expect(group(await as(treasurer), 'Your duties')).toHaveText(["Everyone's dues", 'Application form'])
    const lets = await as(officer)
    await expect(group(lets, 'Your duties')).toHaveText(['People asking to join', "Everyone's volunteer hours", 'Advisors', 'Application form'])
  })

  test('has the page somebody is on marked, among their duties as well, by the title over it', async ({ page }) => {
    test.setTimeout(120_000)
    const both = uniqueEmail('both')
    add(both, 'Officer', 'Treasurer')
    await signIn(page, both)
    // The sidebar goes back to the page it is on as it wakes up, from wherever somebody has scrolled it to.
    await arrived(page)
    for (const title of ["Everyone's volunteer hours", "Everyone's dues"]) {
      await sidebar(page).getByRole('link', { name: title, exact: true }).click()
      await expect(page.getByRole('heading', { level: 1, name: title, exact: true }).last()).toBeVisible()
      await arrived(page)
      await expect(sidebar(page).locator('[aria-current]')).toHaveText([title])
    }
    for (const [path, title] of [
      ['/hours', 'Volunteer hours'],
      ['/dues/totals', "Everyone's dues"],
      ['/reminders/hours', "Everyone's volunteer hours"],
      ['/dues', 'Dues'],
      ['/', 'Home'],
      ['/status', 'Your status'],
      ['/tag', 'Your name tag'],
    ]) {
      await page.goto(path)
      await expect(sidebar(page).locator('[aria-current]')).toHaveText([title])
    }
  })
})
