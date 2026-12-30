import type { Metadata } from 'next'
import { Button } from '@fairgarden/design/actions/button'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { findAvailability, lookedOverLongAgo } from '@fairgarden/members/lib/availability'
import { typedOf } from '@fairgarden/members/lib/availability-written'
import { dayIn } from '@fairgarden/members/lib/hours-written'
import { href, signInHref, type Place } from '@fairgarden/members/lib/href'
import { isAnswer, memberOf, type PageProps } from '@fairgarden/members/lib/member-page'
import { inStanding } from '@fairgarden/members/lib/standing'
import { Note, Page, Section, Stack } from '@fairgarden/members/lib/ui/Page'
import { viewerOf } from '@fairgarden/members/lib/viewer'
import { LocaleAvailability } from './_locales'
import { AvailabilityForm } from './_ui/AvailabilityForm'
import { AvailabilityWords } from './_ui/AvailabilityWords'
import { forgetTimes, keepTimes } from './actions'

export async function generateMetadata(): Promise<Metadata> {
  return { title: await Locale.WhenFree.text() }
}

/** When a member is usually free, which they say here, look over, and take back. Whether or not their membership is on hold: it is theirs. */
export default async function AvailabilityPage({ params, searchParams }: PageProps) {
  const { tenant, locale } = await params
  const place: Place = { tenant, locale }
  const { session } = await viewerOf(tenant)
  // Their session ended while they answered. Sent to sign in, as anybody else is, they would lose what they said.
  const isSignedOut = !session && (await isAnswer())
  const member = isSignedOut ? undefined : (await memberOf({ params, searchParams }, '/availability')).member
  const [kept, longAgo] = member ? await Promise.all([findAvailability(member.tenant, member.sub), lookedOverLongAgo(member.tenant, member.sub)]) : []
  return (
    <Page title={<Locale.WhenFree />} lede={<Locale.WhenFreeLede />}>
      <AvailabilityWords isOnHold={member !== undefined && !inStanding(member)} />
      <AvailabilityForm
        action={keepTimes.bind(null, place)}
        whose={member?.id ?? null}
        values={kept && typedOf(kept)}
        lookedOver={kept && dayIn(locale, kept.lookedOverAt.toISOString().slice(0, 10))}
        isOld={longAgo !== undefined}
        signIn={signInHref(place, '/availability')}
        again={href('/availability', place)}
      />
      {member && kept ? (
        <Section title={<LocaleAvailability.DeleteTimesTitle />}>
          <form action={forgetTimes.bind(null, place)}>
            <input type="hidden" name="whose" value={member.id} />
            <Stack tight>
              <Note>
                <LocaleAvailability.DeleteTimesNote />
              </Note>
              <Stack row>
                <Button type="submit" variant="text" destructive>
                  <LocaleAvailability.DeleteTimes />
                </Button>
              </Stack>
            </Stack>
          </form>
        </Section>
      ) : null}
    </Page>
  )
}
