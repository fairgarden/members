import type { Metadata } from 'next'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { ProfileForm } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/ProfileForm'
import { memberOf, type PageProps } from '@fairgarden/members/lib/member-page'
import { Page } from '@fairgarden/members/lib/ui/Page'

export async function generateMetadata(): Promise<Metadata> {
  return { title: await Locale.YourProfile.text() }
}

/** What a member tells the others about themselves. */
export default async function ProfilePage({ params }: PageProps) {
  const { place, member } = await memberOf(params, '/profile')
  return (
    <Page title={<Locale.YourProfile />}>
      <ProfileForm place={place} nickname={member.nickname} bio={member.bio} />
    </Page>
  )
}
