import type { Metadata } from 'next'
import { Button } from '@fairgarden/design/actions/button'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { ProfileForm } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/ProfileForm'
import { findAnswers } from '@fairgarden/members/lib/answers'
import { memberOf, type PageProps } from '@fairgarden/members/lib/member-page'
import { AnswerList } from '@fairgarden/members/lib/ui/AnswerList'
import { Note, Page, Section } from '@fairgarden/members/lib/ui/Page'
import { forgetMyAnswers } from '../actions'
import { LocaleProfile } from './_locales'

export async function generateMetadata(): Promise<Metadata> {
  return { title: await Locale.YourProfile.text() }
}

/** What a member tells the others about themselves, and under it what they told whoever looked them over when they joined. */
export default async function ProfilePage({ params }: PageProps) {
  const { site, place, member } = await memberOf(params, '/profile')
  const kept = await findAnswers(site.tenant, member.sub)
  return (
    <Page title={<Locale.YourProfile />}>
      <ProfileForm place={place} nickname={member.nickname} bio={member.bio} />
      {kept?.handedInAt ? (
        <Section title={<LocaleProfile.YourAnswers />}>
          <Note>
            <LocaleProfile.YourAnswersNote />
          </Note>
          <AnswerList answers={kept.answers} />
          <form action={forgetMyAnswers.bind(null, place)}>
            <Button type="submit" variant="text">
              <Locale.DeleteMyAnswers />
            </Button>
          </form>
        </Section>
      ) : null}
    </Page>
  )
}
