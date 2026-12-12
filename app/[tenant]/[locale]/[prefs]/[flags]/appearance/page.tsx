import type { Metadata } from 'next'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { memberOf, type PageProps } from '@fairgarden/members/lib/member-page'
import ThemeToggle from '@fairgarden/members/lib/theme'
import { LanguageSwitch } from '@fairgarden/members/lib/ui/LanguageSwitch'
import { Page } from '@fairgarden/members/lib/ui/Page'

export async function generateMetadata(): Promise<Metadata> {
  return { title: await Locale.Appearance.text() }
}

/** How this browser shows the site. */
export default async function AppearancePage({ params }: PageProps) {
  await memberOf(params, '/appearance')
  return (
    <Page title={<Locale.Appearance />}>
      <LanguageSwitch signedIn />
      <ThemeToggle />
    </Page>
  )
}
