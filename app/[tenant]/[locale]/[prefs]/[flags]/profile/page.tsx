import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { Button } from '@fairgarden/design/actions/button'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { ProfileForm } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/ProfileForm'
import { findAnswers } from '@fairgarden/members/lib/answers'
import { href, idHref, signInHref, type Place } from '@fairgarden/members/lib/href'
import { Link } from '@fairgarden/members/lib/link'
import { canShow } from '@fairgarden/members/lib/auth'
import { calledBy } from '@fairgarden/members/lib/listing'
import { hasTag } from '@fairgarden/members/lib/meetings'
import { memberOf, type PageProps } from '@fairgarden/members/lib/member-page'
import { typedOf } from '@fairgarden/members/lib/profile'
import { drawnFor } from '@fairgarden/members/lib/saving'
import { SHOWING_ID, toldOfShowing } from '@fairgarden/members/lib/shown'
import { inStanding } from '@fairgarden/members/lib/standing'
import { AnswerList } from '@fairgarden/members/lib/ui/AnswerList'
import { CodeWay } from '@fairgarden/members/lib/ui/CodeWay'
import { FromAccount } from '@fairgarden/members/lib/ui/FromAccount'
import { Note, Page, Section, Stack } from '@fairgarden/members/lib/ui/Page'
import { pageOf } from '@fairgarden/members/lib/username'
import { viewerOf } from '@fairgarden/members/lib/viewer'
import { forgetMyAnswers } from '../actions'
import { LocaleProfile } from './_locales'
import { keepProfile } from './actions'

export async function generateMetadata(): Promise<Metadata> {
  return { title: await Locale.YourProfile.text() }
}

/** Whether a form was sent to be here, by a browser without JavaScript: the page is the answer to it. */
const isAnswer = async () => (await headers()).get('content-type')?.startsWith('multipart/form-data') === true

/** What a member tells the others about themselves, under it what the others see that their account keeps, and what they told whoever looked them over when they joined. */
export default async function ProfilePage({ params, searchParams }: PageProps) {
  const { tenant, locale } = await params
  const place: Place = { tenant, locale }
  // Their session ended while they wrote. Sent to sign in, as anybody else is, they would lose every word of it.
  const { site, session } = await viewerOf(tenant)
  const isSignedOut = !session && (await isAnswer())
  const member = isSignedOut ? undefined : (await memberOf({ params, searchParams }, '/profile')).member
  const [kept, shows, told] = member ? await Promise.all([findAnswers(member.tenant, member.sub), canShow(site), toldOfShowing()]) : []
  // The form is in the same place on the page either way: React finds by that which one an answer is for.
  return (
    <Page title={<Locale.YourProfile />} beside={member && inStanding(member) && hasTag(member) ? <CodeWay /> : undefined} lede={!member || inStanding(member) ? <Locale.ProfileLede /> : <Locale.ProfileLedeOnHold />}>
      {member ? (
        <Stack row>
          {inStanding(member) ? (
            <Button render={<Link href={pageOf(member)} />} nativeButton={false}>
              <Locale.SeeYourPage />
            </Button>
          ) : null}
          <Button render={<Link href="/availability" />} nativeButton={false}>
            <Locale.SayWhenFree />
          </Button>
        </Stack>
      ) : null}
      <ProfileForm
        action={keepProfile.bind(null, place)}
        signIn={signInHref(place, '/profile')}
        again={href('/profile', place)}
        whose={member?.id ?? null}
        values={member ? typedOf(member, locale) : null}
        drawn={member ? drawnFor(member) : {}}
        showable={{ roles: member?.roles ?? [], joinedAt: member?.joinedAt ?? null }}
      />
      {member ? (
        // Each way on leaves this service: the browser asks first where something in the form is not saved.
        <FromAccount
          id={SHOWING_ID}
          goesBy={calledBy(member)}
          // What is shown now is said whether or not the id service can be asked: others see it.
          showing={shows || member.shownEmail || member.shownPhone ? { shownEmail: member.shownEmail, shownPhone: member.shownPhone, change: shows ? href('/auth/show', place) : undefined, isOnHold: !inStanding(member) } : undefined}
          outcome={told && { told, signIn: signInHref(place, '/profile') }}
        >
          <Button render={<a href={idHref(site.issuer, '/account', locale)} />} nativeButton={false}>
            <Locale.GoToAccount />
          </Button>
        </FromAccount>
      ) : null}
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
